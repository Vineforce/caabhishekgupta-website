---
name: release-checks
description: Run all pre-commit verification checks (git add, verify, astro check, build, SEO audit) and prepare a clean PR summary.
---

# Release checks

Run these commands in order before reporting work as done or opening a PR:

```bash
git status
pnpm run verify
pnpm run check
pnpm run build
node .claude/skills/seo-page-audit/audit.mjs
```

- Fix every reported error before committing.
- Never commit `dist/` or `.env`.
- Never push directly to `main` or merge any PR.
