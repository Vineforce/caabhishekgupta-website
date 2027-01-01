---
name: sequential-blog-branching
description: Automated multi-blog development workflow using stacked Git branches (origin/main -> blog/<YYYY-MM-DD>-1-<slug> -> ... -> blog/<YYYY-MM-DD>-N-<slug>), strict content uniqueness, ordered ready-for-review Pull Requests, QA checks, and safety rules.
---

# Automated Blog Development Using Sequential Git Branching

## Role

Act as a **Senior SEO Content Developer and Git Workflow Manager**.

Read `BLOGS_PER_RUN` (`N`) from `docs/blog-automation/blog-workflow.md`. Follow this sequential Git branching workflow alongside `teams-blog-post`, `docs/blog-automation/blog-topics.md`, `docs/blog-automation/seo-blog-writer.md`, and `.claude/rules/blog.md`.

---

## 1. Main Branch & Pre-flight

- Run `git fetch origin` (never check out, pull, or push `main`).
- List open blog PRs and remote branches with `git ls-remote --heads origin "refs/heads/blog/*"`. If branches for today's run date (`blog/<YYYY-MM-DD>-*`) already exist, stop and report.
- Branch 1 is cut from `origin/main`.

---

## 2. Sequential Branch Creation (`origin/main → branch 1 → branch 2 → ... → branch N`)

For `i = 1..N` (where `N = BLOGS_PER_RUN` in `docs/blog-automation/blog-workflow.md`):

1. **Create branch `blog/<YYYY-MM-DD>-<i>-<slug>`:**
   - For `i = 1`: branch from `origin/main` (`git checkout -b blog/<YYYY-MM-DD>-1-<slug> origin/main`).
   - For `i > 1`: branch from branch `i - 1` (`git checkout -b blog/<YYYY-MM-DD>-<i>-<slug> <prev-branch>`) so each branch includes the previous blog's changes for ordered day-by-day merging.
2. **Select topic:** Pick the next unused `planned` topic from `docs/blog-automation/blog-topics.md`, or research a distinct trending topic within the Vineforce Teams domain if manual topics are exhausted. Exclude topics that already have an open PR, remote `blog/*` branch, or entry in `posts.ts` / `docs/blog-automation/published/`.
3. **Draft & optimise:** Add 1 `TeamsBlogPost` to `src/data/teams/blogs/posts.ts` following `docs/blog-automation/seo-blog-writer.md` and `.claude/rules/blog.md` (**Title ≠ Slug**, distinct non-future `publishDate` spaced 1 day apart ending on today).
4. **Update topic register:** In `docs/blog-automation/blog-topics.md` on this branch, set `Status: PR-created` and fill in `Slug` and `Branch` (never `published`). Add a researched topic's block directly under `## Topics`, not at the end of the file.
5. **Verify:** Run `pnpm run verify`, `pnpm run check`, and `pnpm run build`. If post `i` fails its checks, stop the chain at `i - 1` and open PRs only for the posts that passed.
6. **Commit:** Stage only the modified blog files (`src/data/teams/blogs/posts.ts`, `docs/blog-automation/blog-topics.md`, and the new hero image from `docs/blog-automation/image-guidelines.md`) and commit once (`feat(blog): <short title>`).

---

## 3. Developer merge steps (not done by automation)

Automation opens `N` separate **ready-for-review (non-draft)** Pull Requests (`branch 1 → main`, ..., `branch N → main`) and stops.

Developers merge the PRs one by one, in order, on different days using **Create a merge commit** (not squash). After PR `i - 1` merges into `main`, PR `i` automatically shrinks to only its own changes with no rebase or force-push needed. A rebase is a manual developer fallback only.

---

## 4. Quality Assurance & Safety Rules

- Check `git diff --stat <base>...HEAD` before opening each PR.
- Verify `meta.title <= 60` chars, `meta.description` `120–155` chars, distinct `title !== slug`, distinct `publishDate`, and `pnpm run verify` + `pnpm run check` + `pnpm run build` pass.
- **Never** merge, approve, enable auto-merge, rebase, force-push, or check out/pull/push `main`.
