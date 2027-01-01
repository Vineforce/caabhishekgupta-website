# CA Abhishek Gupta (`https://www.caabhishekgupta.com`)

Official repository for **CA Abhishek Gupta**, Chartered Accountant (Direct Tax, GST, Audit & Corporate Compliance), built with **Astro 7** and plain CSS (`src/styles/global.css`), and deployed to **Cloudflare Pages**.

---

## Task 1 – Website Setup & Configuration

- **Framework & Hosting:** Astro 7 (`static`), plain CSS, Wrangler / Cloudflare Pages (`dist/`, `wrangler.jsonc`, Node `>=22.23.4` pinned in `.nvmrc`, `pnpm@12.26.0`).
- **Content & Data:**
  - Site & founder metadata: `src/data/site.ts`
  - Home & FAQ content: `src/data/home.ts`
  - Practice areas & services: `src/data/services.ts`
  - Machine-readable LLM overview: `src/pages/llms.txt.ts`, `src/pages/llms-full.txt.ts`
  - Crawler rules: `public/robots.txt`
- **Common Commands (`package.json`):**

| Command | Purpose |
| :--- | :--- |
| `pnpm run dev` | Start local Astro dev server (`localhost:4321`) |
| `pnpm run verify` | Run repository verification checks (`scripts/verify.mjs`) |
| `pnpm run check` | Run TypeScript and Astro diagnostics (`astro check`) |
| `pnpm run build` | Build production static output (`dist/`) |
| `pnpm run preview` | Preview production output locally |
| `pnpm run format` | Format `./src` with Prettier |
| `pnpm run deploy` | Build and deploy `dist/` via Wrangler Pages |

---

## Task 2 – SEO Implementation

### On-Page, Sitemap & GEO/AEO (Active)
- **Structured Data & Meta:** Page metadata, Open Graph, canonical URLs (`trailingSlash: 'never'`), and JSON-LD (`ProfessionalService`, `FAQPage`, `BreadcrumbList`).
- **Sitemap & LLM Readiness:** XML sitemap generated via `@astrojs/sitemap`; `/llms.txt` and `/llms-full.txt` generated dynamically on build.
- **Page Audit:** Run `node .claude/skills/seo-page-audit/audit.mjs` after `pnpm run build`.

### Google Search Console API & Microsoft Teams Notifications (Configured — Secret-Gated)
- **Active Workflows:** `.github/workflows/seo-on-deploy.yml`, `.github/workflows/seo-daily-index-check.yml`, `.github/workflows/seo-update-lastmod.yml`.
- **Note on Gated Blog Workflows:** `.github/workflows/record-published-blog.yml`, `.github/workflows/social-share-blog.yml`, and `.github/workflows/teams-blog-pr-notify.yml` are installed to keep the 6-workflow structure uniform across all 5 sites, and are gated (`if: false`) until the blog section is launched.

---

## Task 3 – Blog Automation (Scaffolded for Future Rollout)

- **Playbook & Standards (`docs/blog-automation/`):** All 8 standard docs (`README.md`, `seo-blog-writer.md`, `keyword-research.md`, `blog-topics.md`, `blog-workflow.md`, `image-guidelines.md`, `SKILLS.md`, `SOCIAL-SETUP.md`) are pre-configured for future blog rollout.
- **AI Skills & Rules:** `.claude/skills/content-seo-aeo-geo/SKILL.md` and `.agent/workflows/content-seo-aeo-geo.md` enforce answer-first structure, `Article` + `FAQPage` + `BreadcrumbList` JSON-LD, `llms.txt` sync, and fast indexing.

---

## Task 4 – Case Study Automation

- Reserved for future client case-study publishing aligned with ICAI guidelines.

---

## Task 5 – Social Media Automation

- `.github/workflows/social-share-blog.yml` and `docs/blog-automation/SOCIAL-SETUP.md` are pre-staged and gated (`if: false`) until the blog section is enabled.

---

## Task 6 – Technical Improvements & Updates

- **Standardized Tooling:** `pnpm@12.26.0`, `astro@^7.5.8`, and `pnpm-workspace.yaml` security overrides (`css-what`, `domutils`, `ws`, `postcss`).
- **AI Content Governance:** Shared `content-seo-aeo-geo` skill in `.claude/skills/` and `.agent/workflows/`.
