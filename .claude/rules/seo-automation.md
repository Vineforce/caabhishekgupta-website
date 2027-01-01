---
paths:
  - "scripts/seo/**"
  - ".github/workflows/**"
---

# SEO automation rules

`scripts/seo/README.md` is the reference for workflows, state, secrets and manual setup. Read it first.

1. Every network call needs a timeout: `fetchWithTimeout()` for `fetch`, `GOOGLE_OPTS` as the second
   argument of every googleapis call. Retries go through `withRetry` (429, 5xx, timeouts, network only).
2. Log progress as the script runs (start, per batch, summary). A silent script looks hung in Actions.
3. Every script must support `--dry-run` that sends nothing and writes nothing. Test changes with it,
   plus `node --check <file>`.
4. Never log secrets. Pass error text through `safeMessage()` before logging or posting to Teams.
5. Workflows that touch the snapshot use concurrency group `seo-state` (`cancel-in-progress: false`),
   restore it from the `seo-state` branch, and save only `sitemap-snapshot.json` back with `if: always()`.
6. Every job has `timeout-minutes` and a final `if: failure()` step that runs `notify-failure.mjs`.
7. `GITHUB_TOKEN` pushes do not start workflows. To chain, use `gh workflow run ... --ref main`.
8. Respect Google quotas: URL Inspection 2,000 per day and 600 per minute; keep the 1 call-start per second pacing.
9. Do not change secrets, Search Console, Cloudflare settings or the `seo-state` branch by hand.
   If a fix needs one of those, stop and write the manual step for the user.
10. Update `scripts/seo/README.md` in the same change when behaviour, schedule or secrets change.
