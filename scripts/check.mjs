// scripts/check.mjs — the invariants in .claude/CLAUDE.md that a script can check.
// Run with `npm run check`. Prints every failure and exits 1 if there is one.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseDocument } from 'yaml';
import eslintTemplate from '../templates/eslint.config.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const MAINTAINER_NOTES = '.claude/CLAUDE.md';
const CHECKLIST = 'skills/conventions/references/review-checklist.md';
const SERVICE_SKILL = 'skills/service/SKILL.md';
const MAX_DESCRIPTION_CHARS = 250;
const MAX_TEMPLATE_COLUMNS = 100;
// With one of these beside package.json, Claude Code installs the dev dependencies
// on the machine of every user of the plugin.
const LOCKFILES = ['bun.lock', 'npm-shrinkwrap.json', 'package-lock.json'];

// The frontmatter keys this repo uses. `claude plugin validate` accepts a misspelled key
// in silence, and a misspelled `disable-model-invocation` changes who can run a skill.
const SKILL_KEYS = ['name', 'description', 'argument-hint', 'disable-model-invocation'];
const AGENT_KEYS = ['name', 'description', 'tools'];
// Skills whose SKILL.md is a procedure, not rules a diff can break.
const NOT_REVIEWED = ['component', 'debug', 'plan', 'review', 'setup'];
// Reference files that are not rule files, for the same reason.
const NOT_RULE_FILES = [CHECKLIST, 'skills/conventions/references/plan.md'];
// File names that mean "the project's own file", not a file in this repo.
const PROJECT_FILE_NAMES = ['CLAUDE.md', '.claude/CLAUDE.md', 'AGENTS.md'];
// A pointer written as a pattern (`skills/<name>/SKILL.md`) names no single file.
const PLACEHOLDER = /[<*…]/;
// Declarations the service skill quotes from the templates, word for word.
const QUOTED_CONTRACTS = [
  { template: 'templates/types/result.ts', pattern: /export interface ResultError<[\s\S]*?\n}\n/ },
  { template: 'templates/types/result.ts', pattern: /export type Result<[\s\S]*?;\n/ },
  { template: 'templates/lib/http.ts', pattern: /export type SharedErrorKey = .*;\n/ },
  { template: 'templates/lib/http.ts', pattern: /type HttpMethod = .*;\n/ },
  { template: 'templates/lib/http.ts', pattern: /interface RequestOptions<[\s\S]*?\n}\n/ },
];

const FRONTMATTER = /^---\n([\s\S]*?)\n---\n/;
const PLUGIN_ROOT_POINTER = /\$\{CLAUDE_PLUGIN_ROOT\}\/([^\s`]+)/g;
const MARKDOWN_POINTER = /`([^`\s]+\.md)`/g;
const TEMPLATE_POINTER = /`(templates\/[^`\s]+)`/g; // always written from the plugin root

const read = (file) => readFileSync(join(ROOT, file), 'utf8');
const exists = (file) => existsSync(join(ROOT, file));
const listFiles = (dir) =>
  readdirSync(join(ROOT, dir), { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile() && !entry.name.startsWith('.'))
    .map((entry) => join(entry.parentPath, entry.name).slice(ROOT.length + 1));

const skillNames = readdirSync(join(ROOT, 'skills')).filter((name) =>
  exists(`skills/${name}/SKILL.md`),
);
const skillFiles = skillNames.map((name) => `skills/${name}/SKILL.md`);
const agentFiles = listFiles('agents');
const instructionFiles = [
  ...listFiles('skills').filter((file) => file.endsWith('.md')),
  ...agentFiles,
  'README.md',
  MAINTAINER_NOTES,
];

const checkManifests = () => {
  const plugin = JSON.parse(read('.claude-plugin/plugin.json'));
  const marketplace = JSON.parse(read('.claude-plugin/marketplace.json'));
  const pinned = 'version' in plugin || marketplace.plugins.some((entry) => 'version' in entry);

  return pinned
    ? ['.claude-plugin: a `version` pins every install to its cached copy; leave it out']
    : [];
};

const checkLockfiles = () =>
  LOCKFILES.filter((file) => exists(file)).map(
    (file) => `${file}: makes every install of the plugin run a package install; delete it`,
  );

const frontmatterFailures = (file, data) => {
  const isSkill = file.startsWith('skills/');
  const expectedName = isSkill ? basename(dirname(file)) : basename(file, '.md');
  const { name, description } = data ?? {};
  if (name !== expectedName) return [`${file}: \`name\` is ${name}, expected ${expectedName}`];
  if (typeof description !== 'string') return [`${file}: missing \`description\``];

  const knownKeys = isSkill ? SKILL_KEYS : AGENT_KEYS;
  const failures = Object.keys(data)
    .filter((key) => !knownKeys.includes(key))
    .map((key) => `${file}: unknown frontmatter key \`${key}\`; a real one joins the list here`);
  if (/[<>]/.test(description)) failures.push(`${file}: angle brackets in \`description\``);
  if ('argument-hint' in data && typeof data['argument-hint'] !== 'string') {
    failures.push(`${file}: quote \`argument-hint\` so it parses as a string`);
  }
  if (data['disable-model-invocation'] === true) return failures;

  if (description.length > MAX_DESCRIPTION_CHARS) {
    failures.push(`${file}: \`description\` is ${description.length} chars, over the cap`);
  }
  if (!description.includes('Use ')) failures.push(`${file}: \`description\` has no "Use …"`);

  return failures;
};

const checkFrontmatter = () =>
  [...skillFiles, ...agentFiles].flatMap((file) => {
    const match = read(file).match(FRONTMATTER);
    if (!match) return [`${file}: no frontmatter block`];

    const document = parseDocument(match[1], { strict: true, uniqueKeys: true });
    const [yamlError] = document.errors;
    if (yamlError) return [`${file}: ${yamlError.message.split('\n')[0]}`];

    return frontmatterFailures(file, document.toJS());
  });

// A model reads skill and agent files; everything else is a doc for people.
const isModelFile = (file) => file.startsWith('skills/') || file.startsWith('agents/');

// In a doc, a bare `SKILL.md` means "any skill's file".
const isGenericName = (file, pointer) =>
  PROJECT_FILE_NAMES.includes(pointer) || (pointer === 'SKILL.md' && !isModelFile(file));

const resolvesFrom = (file, pointer) => {
  if (exists(join(dirname(file), pointer))) return true;
  if (!isModelFile(file)) return exists(pointer); // a doc names paths from the repo root
  if (!file.includes('/references/')) return false;

  // A reference file names siblings, its skill's SKILL.md, or a path under skills/.
  return exists(join(dirname(file), '..', pointer)) || exists(join('skills', pointer));
};

const checkPointers = () =>
  instructionFiles.flatMap((file) => {
    const text = read(file);
    const rootPointers = [...text.matchAll(PLUGIN_ROOT_POINTER)]
      .map((match) => match[1])
      .filter((pointer) => !PLACEHOLDER.test(pointer));
    const markdownPointers = [...text.matchAll(MARKDOWN_POINTER)]
      .map((match) => match[1])
      .filter((pointer) => !pointer.includes('$') && !PLACEHOLDER.test(pointer))
      .filter((pointer) => !isGenericName(file, pointer));

    const templatePointers = [...text.matchAll(TEMPLATE_POINTER)]
      .map((match) => match[1])
      .filter((pointer) => !pointer.endsWith('.md') && !PLACEHOLDER.test(pointer));

    return [
      ...rootPointers.filter((pointer) => !exists(pointer)),
      ...markdownPointers.filter((pointer) => !resolvesFrom(file, pointer)),
      ...templatePointers.filter((pointer) => !exists(pointer)),
    ].map((pointer) => `${file}: \`${pointer}\` does not resolve`);
  });

const checkReadme = () => {
  const readme = read('README.md');
  const listed = [
    ...skillNames.map((name) => `skills/${name}/`),
    ...agentFiles,
    ...listFiles('templates'),
  ];

  return listed
    .filter((path) => !readme.includes(path))
    .map((path) => `README.md: does not list ${path}`);
};

const checkChecklist = () => {
  const checklist = read(CHECKLIST);
  const ruleFiles = [
    ...skillNames.filter((name) => !NOT_REVIEWED.includes(name)).map((name) => `${name}/SKILL.md`),
    ...listFiles('skills/conventions/references')
      .filter((file) => !NOT_RULE_FILES.includes(file))
      .map((file) => file.slice('skills/'.length)),
  ];
  const lintRules = eslintTemplate.flatMap((block) => Object.keys(block.rules ?? {}));

  return [
    ...ruleFiles.filter((file) => !checklist.includes(`\`${file}\``)),
    ...lintRules.filter((rule) => !checklist.includes(`\`${rule}\``)),
  ].map((missing) => `${CHECKLIST}: does not name ${missing}`);
};

const checkQuotedContracts = () => {
  const skill = read(SERVICE_SKILL);

  return QUOTED_CONTRACTS.flatMap(({ template, pattern }) => {
    const declaration = read(template).match(pattern)?.[0];
    if (!declaration) return [`${template}: nothing matches ${pattern}`];

    return skill.includes(declaration)
      ? []
      : [`${SERVICE_SKILL}: its copy of ${pattern} no longer matches ${template}`];
  });
};

const checkTemplateWidth = () =>
  listFiles('templates')
    .filter((file) => /\.(ts|mjs)$/.test(file))
    .flatMap((file) =>
      read(file)
        .split('\n')
        .map((line, index) => ({ line, number: index + 1 }))
        .filter(({ line }) => line.length > MAX_TEMPLATE_COLUMNS)
        .map(({ number }) => `${file}:${number}: over ${MAX_TEMPLATE_COLUMNS} columns`),
    );

const failures = [
  ...checkManifests(),
  ...checkLockfiles(),
  ...checkFrontmatter(),
  ...checkPointers(),
  ...checkReadme(),
  ...checkChecklist(),
  ...checkQuotedContracts(),
  ...checkTemplateWidth(),
];

if (failures.length > 0) {
  console.error(failures.join('\n'));
  console.error(`\n${failures.length} invariant(s) broken. ${MAINTAINER_NOTES} explains each one.`);
  process.exit(1);
}

console.log('All invariants hold.');
