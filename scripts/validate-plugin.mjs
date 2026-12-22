// scripts/validate-plugin.mjs — `claude plugin validate`, strict about everything but `version`.
// The manifests leave `version` out on purpose, so installs track commits, and the validator
// warns about that. `--strict` would fail on it; this fails on any error and any other warning.
// Run with `npm run validate`. Needs the `claude` CLI on PATH.
import { execFileSync } from 'node:child_process';

const EXPECTED_WARNING = /^No version specified\./;

const readReport = () => {
  try {
    return execFileSync('claude', ['plugin', 'validate', '.', '--json'], { encoding: 'utf8' });
  } catch (error) {
    // A failed validation exits 1 and still prints its report.
    if (typeof error.stdout === 'string' && error.stdout.includes('{')) return error.stdout;

    console.error(`Could not run \`claude plugin validate\`: ${error.message}`);
    process.exit(1);
  }
};

const output = readReport();
const report = JSON.parse(output.slice(output.indexOf('{')));
const sections = [report.manifest, ...(report.contents ?? [])];
const isReadable = sections.every(
  (section) => Array.isArray(section?.errors) && Array.isArray(section?.warnings),
);
if (typeof report.success !== 'boolean' || !isReadable) {
  console.error('Unrecognized report from `claude plugin validate --json`. Read it by hand.');
  process.exit(1);
}

const problems = sections.flatMap((section) => [
  ...section.errors.map((entry) => `error    ${section.file} → ${entry.path}: ${entry.message}`),
  ...section.warnings
    .filter((entry) => !EXPECTED_WARNING.test(entry.message))
    .map((entry) => `warning  ${section.file} → ${entry.path}: ${entry.message}`),
]);
if (problems.length > 0 || !report.success) {
  console.error(problems.join('\n') || 'Validation failed. Run `claude plugin validate .`.');
  process.exit(1);
}

const provided = Object.entries(report.provides ?? {})
  .filter(([, names]) => names.length > 0)
  .map(([kind, names]) => `${kind}: ${names.length}`);
console.log(`Plugin is valid (${provided.join(', ')}).`);
