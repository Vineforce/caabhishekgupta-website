---
description: Sequential Git branching workflow for Vineforce Teams blog batches using BLOGS_PER_RUN from docs/blog-automation/blog-workflow.md.
---

Follow [docs/blog-automation/blog-workflow.md](../../docs/blog-automation/blog-workflow.md) and [.claude/skills/sequential-blog-branching/SKILL.md](../../.claude/skills/sequential-blog-branching/SKILL.md):

1. Run `git fetch origin` and check `git ls-remote --heads origin "refs/heads/blog/*"` (plus open PRs) before starting.
2. Create `BLOGS_PER_RUN` stacked branches (`blog/<YYYY-MM-DD>-1-<slug>` from `origin/main`, `blog/<YYYY-MM-DD>-2-<slug>` from branch 1, etc.).
3. Run `pnpm run verify`, `pnpm run check`, and `pnpm run build` on each branch.
4. Open one **ready-for-review (non-draft)** PR per post to `main` and stop. Never merge, approve, rebase, force-push, or push to `main`.
