# Blog Publishing Workflow — CA Abhishek Gupta (`caabhishekgupta.com`)

> **Status:** Ready for future blog rollout. Automated blog workflows (`record-published-blog.yml`, `social-share-blog.yml`, `teams-blog-pr-notify.yml`) are installed in `.github/workflows/` and gated until the blog section is enabled.

## Standard Flow (Once Blog Section Is Enabled)

1. Pick the next topic from `docs/blog-automation/blog-topics.md` and `keyword-research.md`.
2. Create a sequential branch using `.claude/skills/sequential-blog-branching/SKILL.md`.
3. Draft the article following `docs/blog-automation/seo-blog-writer.md` and `.claude/skills/content-seo-aeo-geo/SKILL.md`.
4. Generate/optimize the hero image per `docs/blog-automation/image-guidelines.md`.
5. Run `pnpm run check && pnpm run build && node .claude/skills/seo-page-audit/audit.mjs`.
6. Open a PR to `main`; upon merge, `seo-on-deploy.yml`, `record-published-blog.yml`, and `social-share-blog.yml` handle indexing and social distribution.
