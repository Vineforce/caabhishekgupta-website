---
description: Verify content against shared SEO, AEO, and GEO standards (answer-first structure, JSON-LD, llms.txt sync, and fast indexing)
---

1. Read `.claude/skills/content-seo-aeo-geo/SKILL.md` and `docs/blog-automation/seo-blog-writer.md` (if authoring blog content).
2. Confirm answer-first summary, zero heading-level skips, `FAQPage` / `Article` / `JobPosting` / `BreadcrumbList` JSON-LD, and `llms.txt` coverage.
3. Run `pnpm run check`, `pnpm run build`, and `node .claude/skills/seo-page-audit/audit.mjs`.
