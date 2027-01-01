---
name: seo-automation-ops
description: Diagnose, test, or update the SEO GitHub Actions workflows and scripts/seo/ for caabhishekgupta.com.
---

# SEO automation operations

Read `scripts/seo/README.md` first (workflows, schedule in IST, `seo-state` branch, secrets, manual setup). Rules for editing are in `.claude/rules/seo-automation.md`.

## Diagnose or test

1. Check GitHub Actions logs (`gh run view <id> --log-failed`) without printing secrets.
2. Reproduce locally with `--dry-run`:
   ```bash
   node scripts/seo/on-deploy.mjs --dry-run
   node scripts/seo/daily-index-check.mjs --dry-run
   ```
3. Validate syntax with `node --check <file>`.
4. Never edit or force-push the `seo-state` branch by hand, and never raise Search Console inspection rate above 1 call/sec.
