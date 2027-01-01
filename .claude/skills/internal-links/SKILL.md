---
name: internal-links
description: Audit internal links across caabhishekgupta.com pages and fix orphan pages or broken paths.
---

# Internal links

1. Ensure `dist/` is built (`pnpm run build`).
2. Run the orphan and link check:

```bash
node .claude/skills/internal-links/orphans.mjs
```

3. Every practice page and service section should be linked from navigation or contextual body links using clean paths without `.html` or trailing slashes (e.g., `/services`, `/services#direct-tax`).
4. Re-run `orphans.mjs` and `release-checks` after edits.
