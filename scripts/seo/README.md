# SEO indexing and monitoring automation

Automation for `https://www.caabhishekgupta.com`: Google Search Console, IndexNow, the Google
Indexing API for `JobPosting` pages, and a weekly index check. Cloudflare Pages builds and
deploys the site; GitHub Actions only runs these SEO tasks around those deploys.

## Workflows (times in IST)

| Workflow | When it runs | What it does |
| --- | --- | --- |
| `seo-on-deploy.yml` (SEO On Deploy) | Dispatched by the lastmod workflow after it commits new dates (at most twice a day), plus manual runs. It no longer runs on every push to `main`. | Waits (max 20 min) until Cloudflare reports the production deployment of this exact commit as successful, then submits the sitemap to Search Console, pings IndexNow for new/changed URLs, sends Indexing API notifications for job pages, and saves the snapshot. |
| `seo-daily-index-check.yml` (SEO Daily Index Check) | Every **Monday 10:00 AM IST** (`30 4 * * 1`, 04:30 UTC), plus manual runs. Scheduled workflows run only from the default branch. | Inspects every sitemap URL with the URL Inspection API, writes the Google Sheet, alerts Teams about flagged URLs, and posts the weekly summary (scheduled runs only). |
| `seo-update-lastmod.yml` (Update Sitemap Lastmod) | Twice a day at **12:00 noon and 12:00 midnight IST** (`30 6,18 * * *`, 06:30 and 18:30 UTC), plus manual runs. Scheduled workflows run only from the default branch and GitHub may start them some minutes late. | First checks whether `src/pages/**` or `src/data/**` (not `src/data/lastmod.json`) changed on `main` since the commit the last successful run saw; if not, it stops there. Otherwise it regenerates `src/data/lastmod.json` from git history and commits it if it changed. Cloudflare builds that commit as well (one extra build per batch of changes). Then it dispatches SEO On Deploy so the new dates are announced once they are live. Manual runs skip the change check. |

Because SEO On Deploy only runs after a lastmod commit, a change merged at, say, 13:00 IST is
announced to Search Console and IndexNow after the 00:00 IST run, so up to about 12 hours later.
Run **Update Sitemap Lastmod** by hand (Actions tab, Run workflow) to announce something at once.
If SEO On Deploy fails, it is not retried automatically on the next push any more: re-run it from
the Actions tab after fixing the cause (job pages whose Indexing API call failed are still retried
on the next run, because the snapshot only records successful calls).

All jobs have `timeout-minutes` (deploy 30, index check 30, lastmod 10). If any step fails,
Teams gets a short message with a link to the run (once per run).

## State: the `seo-state` branch

`seo-state/sitemap-snapshot.json` lives on the orphan branch `seo-state`, not on `main`.
The deploy and index-check workflows restore it before running and commit it back
afterwards (`if: always()`, only that file). Both share the concurrency group `seo-state`,
so runs queue instead of overwriting each other.

The snapshot holds, per URL: `lastmod`, `firstSeen` (kept across runs), and the last
index result (`lastVerdict`, `lastCoverageState`, `lastInspectedAt`). It also holds the job
pages last sent to the Indexing API: an entry is saved only after a successful call, so
failed notifications are retried on the next deploy.

Cloudflare Pages must not build the `seo-state` branch (see "Manual setup").

## Scripts

| Script | Purpose |
| --- | --- |
| `on-deploy.mjs` | Diffs the live sitemap against the snapshot, submits `https://www.caabhishekgupta.com/sitemap-index.xml` to Search Console, pings IndexNow (`host: www.caabhishekgupta.com`, key file `public/<key>.txt`, must match `INDEXNOW_KEY` in `lib/common.mjs`) for new URLs and URLs whose sitemap `lastmod` changed. URLs IndexNow does not accept, or that wait for the key file to go live, are sent again on the next run. Posts a Teams summary when something changed or failed. If the sitemap submit fails, the snapshot is still saved, and the job fails at the end. |
| `jobs-indexing.mjs` | Fetches every sitemap URL and sends `URL_UPDATED` only for pages whose live HTML contains `JobPosting` JSON-LD (new, or title/datePosted/validThrough changed). Sends `URL_DELETED` only for URLs previously confirmed as job pages that lost the JSON-LD or return 404/410. Logs `latestUpdate.notifyTime` for each call, or a warning if Google returns none. |
| `daily-index-check.mjs` | URL Inspection for every sitemap URL (at most one call start per second, up to 4 in flight, capped at 1,900 calls; about 2.5 minutes for 138 URLs). Writes the Today (cleared and rewritten), History (appended) and Summary (appended) tabs, creating them if missing. Flags: **Dropped**, **Not indexed after 3 days** (from `firstSeen`), **Canonical mismatch** (ignores protocol, host case, trailing slash), **Blocked or error** (robots disallowed, fetch error, noindex, inspection error). Teams alert lists at most 25 URLs with problem, coverage state, last crawl and an inspect link. |
| `generate-lastmod.mjs` | Builds `src/data/lastmod.json` from frontmatter `updatedDate`/`lastUpdated`/`dateModified`, otherwise the latest git commit date of the page and the `~/data` files it imports. Never uses the build date. Needs full git history. |
| `wait-for-cf-pages.mjs` | Polls the Cloudflare Pages API every 30 s (20 min timeout) for the production deployment of `GITHUB_SHA`. Cloudflare does not build `[skip ci]` commits, so if that commit is one, it waits for the newest earlier commit that is built. |
| `notify-failure.mjs` | Posts the "run failed" Teams card with the run link, unless a script already posted its own failure alert. |
| `lib/common.mjs` | Auth (`google.auth.JWT`), sitemap parsing, snapshot I/O, Teams cards, and `withRetry` (max 3 attempts; retries 429, 5xx, timeouts and network errors only; capped backoff). Every `fetch` has a 30 s `AbortSignal.timeout`, and every Google call gets `{ timeout: 30000 }`. Error text is redacted before it is logged or posted. |

## Secrets (GitHub → Settings → Secrets and variables → Actions)

| Secret | Used by | Notes |
| --- | --- | --- |
| `GSC_SITE_URL` | deploy, index check | `sc-domain:caabhishekgupta.com` |
| `GSC_SERVICE_ACCOUNT_JSON` | deploy, index check | Service account JSON (raw or base64). |
| `INDEX_SHEET_ID` | index check | Google Sheet ID. |
| `TEAMS_WEBHOOK_URL` | all | Incoming webhook that accepts Adaptive Cards. |
| `CLOUDFLARE_API_TOKEN` | deploy | Pages: Read is enough. |
| `CLOUDFLARE_ACCOUNT_ID` | deploy | |
| `CLOUDFLARE_PAGES_PROJECT` | deploy | Pages project name. |

Google scopes used: `webmasters` (sitemap submit), `webmasters.readonly` (URL Inspection),
`spreadsheets` (index check only), `indexing` (jobs script only).

## Manual setup (outside the code)

1. Search Console: add the service account as **Owner** of `sc-domain:caabhishekgupta.com`.
   The Indexing API requires Owner; sitemaps and URL Inspection need at least Full.
2. Share the Google Sheet with the service account as **Editor**.
3. Cloudflare Pages → project → Settings → Builds → Branch control: production branch
   `main`; preview deployments set to **Custom branches**, include `*`, exclude `seo-state`
   (it has no `package.json`, so its builds always fail). Snapshot commits also start with
   `[skip ci]` as a backup.
4. GitHub → Settings → Actions → General → Workflow permissions: allow `GITHUB_TOKEN`
   to write (it pushes the snapshot and lastmod commits and dispatches the deploy workflow).

## Running locally

Put the secrets in a git-ignored `.env` at the repository root (never commit it). The
scripts load it automatically. Every script supports `--dry-run`: it reads the live
sitemap and pages but sends nothing to Google, IndexNow, Sheets or Teams, and writes no
snapshot or lastmod file.

```bash
node scripts/seo/on-deploy.mjs --dry-run
node scripts/seo/jobs-indexing.mjs --dry-run
node scripts/seo/daily-index-check.mjs --dry-run [--weekly-summary]
node scripts/seo/generate-lastmod.mjs --dry-run
node scripts/seo/wait-for-cf-pages.mjs --dry-run
node scripts/seo/notify-failure.mjs "Test" --dry-run
```

To check that a second deploy with no content changes reports `new=0, changed=0`, run
against a local copy of the snapshot. `--save-snapshot` updates that copy only:

```bash
git show origin/seo-state:sitemap-snapshot.json > /tmp/snapshot.json
SEO_SNAPSHOT_PATH=/tmp/snapshot.json node scripts/seo/on-deploy.mjs --dry-run --save-snapshot
SEO_SNAPSHOT_PATH=/tmp/snapshot.json node scripts/seo/on-deploy.mjs --dry-run --save-snapshot
```
