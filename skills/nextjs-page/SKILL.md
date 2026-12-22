---
name: nextjs-page
description: Build a Next.js App Router page — thin server page, section components, metadata, one typed routes config. Use when adding a page, route, layout, landing section, SEO metadata, or sitemap entry.
---

# agent-craft Next.js Page

Every Next.js routing and metadata rule lives here. Call the Skill tool with `agent-craft:conventions` for the rules that apply to all code, unless it is already loaded. The server/client boundary rules are in `${CLAUDE_PLUGIN_ROOT}/skills/conventions/references/components.md`.

## Gates

- **The page file only composes sections.** No business logic, no markup beyond layout.
- **No layout wrapper or section base component invented for one page.** Use the repo's container, otherwise a plain `<section>`.
- **No route added without registering it** in the repo's typed routes config, when it has one.

## 1. The page

A thin server component, a named arrow-function `const` with a default export (Next.js requires it):

```tsx
// app/(marketing)/pricing/page.tsx
const PricingPage = () => (
  <>
    <section>
      <PricingHero />
    </section>
    <section>
      <PricingTable />
    </section>
  </>
);

export default PricingPage;
```

Wrap sections in the repo's layout or container component when one exists. The page's `metadata` export is step 4.

## 2. Sections

- Server components, colocated with the route; moved to shared `components/` only when a second route uses them.
- A section's markup is readable in its own file: content as a typed `as const` array in that file, data fetched by the section that renders it.
- Keep the tree page → section → primitive.
- Interactivity goes in a leaf: a section stays a server component and renders a small `'use client'` child.

## 3. Routing

- Route groups `(folder)` organize by domain without changing URLs (`(marketing)`, `(dashboard)`), each with its own `layout.tsx`.
- A route folder owns its feature code (see `agent-craft:feature`). Only code shared across routes goes to top-level folders.
- Use the framework's file conventions (`loading.tsx`, `error.tsx`, `not-found.tsx`, `sitemap.ts`, `robots.ts`, route handlers) instead of hand-rolling them.
- Navigation, `sitemap.ts`, and page metadata all read one typed routes config (`ROUTES.pricing`); a path is written once. A repo without one gets it the first time a second place needs a path: one `as const` object in a shared file (`lib/routes.ts`).

## 4. Metadata

- The root layout sets `metadataBase: new URL(siteConfig.url)` (relative Open Graph and canonical URLs break without it) and `title: { template: '%s - Site Name', default: 'Site Name — tagline' }`. Pages set a bare `title`; the home page omits it and gets `default`.
- Every page has `description`, `openGraph`, `twitter`, and `alternates.canonical`. Its path comes from the routes config (step 3), never a second string literal.
- The first pages write `metadata` as a literal object. Once three pages repeat the same shape, build it with one plain function:

```ts
// lib/page-metadata.ts
interface PageMetadataInput {
  title: string;
  description: string;
  path: string;
}

export const buildPageMetadata = ({ title, description, path }: PageMetadataInput): Metadata => ({
  title,
  description,
  alternates: { canonical: path },
  openGraph: { title, description, url: path, images: ['/og.jpg'] },
  twitter: { card: 'summary_large_image', title, description },
});
```

```tsx
// app/(marketing)/pricing/page.tsx
export const metadata = buildPageMetadata({
  title: 'Pricing',
  description: 'Plans for every team size.',
  path: ROUTES.pricing,
});
```

- JSON-LD is a plain `<script>` with `<` escaped:

```tsx
<script
  type="application/ld+json"
  dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }}
/>
```

## 5. Verify

- `rg "'use client'" <route folder>` matches only leaf components, never `page.tsx`, `layout.tsx`, or a section.
- `rg "export default" <route folder>` matches only Next.js file conventions.
- Every section that loads data has a loading, empty, and error state.
- The rendered `<title>` goes through the root template, and the canonical URL is absolute.
- The route appears in navigation and `sitemap.ts` without a second hardcoded path.
- The repo's `typecheck` and `lint` scripts pass.
