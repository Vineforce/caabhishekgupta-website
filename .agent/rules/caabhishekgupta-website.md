# CA Abhishek Gupta Website Rules

Follow `AGENTS.md` at the repository root.

- Keep all practice copy, services, FAQs, and contact info in `src/data/`.
- Follow SEO, AEO (JSON-LD `@graph` + `FAQPage` + `Service`), and GEO (`llms.txt`, `llms-full.txt`, `robots.txt`) standards on every page.
- Never push directly to `main` or merge PRs; always work on a branch and run `pnpm run verify`, `pnpm run check`, `pnpm run build`, and `node .claude/skills/seo-page-audit/audit.mjs`.
