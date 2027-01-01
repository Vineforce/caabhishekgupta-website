#!/usr/bin/env node
/**
 * T2 — On every production deploy:
 *  1. Fetch the live sitemap(s) from production.
 *  2. Compare against seo-state/sitemap-snapshot.json to find new, changed, and removed URLs.
 *  3. Submit the sitemap index to Google Search Console.
 *  4. Ping IndexNow for new + changed URLs (batches of up to 10,000).
 *  5. Post a Teams Adaptive Card summary on every run (including zero changes or errors).
 */

import { google } from 'googleapis';
import {
  CANONICAL_HOST,
  GOOGLE_OPTS,
  INDEXNOW_KEY,
  INDEXNOW_KEY_LOCATION,
  SITEMAP_URL,
  fetchSitemapUrls,
  fetchWithTimeout,
  getGoogleAuth,
  isDryRun,
  loadLocalEnv,
  postFailureToTeams,
  postTeamsAdaptiveCard,
  readSnapshot,
  safeMessage,
  withRetry,
  writeSnapshot,
} from './lib/common.mjs';

loadLocalEnv();

const INDEXNOW_ENDPOINT = 'https://api.indexnow.org/indexnow';
const INDEXNOW_BATCH_SIZE = 10_000;
const INDEXNOW_PENDING = 'Pending';

function diffSitemaps(liveEntries, prevUrlsMap, nowIso) {
  const newUrls = [];
  const changedUrls = [];
  const removedUrls = [];
  const nextUrlsMap = {};

  const liveSet = new Set();
  for (const entry of liveEntries) {
    liveSet.add(entry.url);
    const prev = prevUrlsMap[entry.url];
    if (!prev) {
      newUrls.push(entry.url);
      nextUrlsMap[entry.url] = {
        lastmod: entry.lastmod,
        firstSeen: nowIso,
      };
    } else {
      const prevLastmod = prev.lastmod || null;
      const currLastmod = entry.lastmod || null;
      if (currLastmod !== null && currLastmod !== prevLastmod) {
        changedUrls.push(entry.url);
      }
      // Keep every other field (lastVerdict, lastCoverageState... written by the index check)
      nextUrlsMap[entry.url] = {
        ...prev,
        lastmod: currLastmod,
        firstSeen: prev.firstSeen || nowIso,
      };
    }
  }

  for (const oldUrl of Object.keys(prevUrlsMap)) {
    if (!liveSet.has(oldUrl)) {
      removedUrls.push(oldUrl);
    }
  }

  return { newUrls, changedUrls, removedUrls, nextUrlsMap };
}

async function submitSitemapToGoogle(dryRun) {
  const siteUrl = process.env.GSC_SITE_URL || 'sc-domain:caabhishekgupta.com';
  if (dryRun) {
    console.log(`[dry-run] Would submit sitemap ${SITEMAP_URL} to GSC property ${siteUrl}`);
    return 'dry-run (not sent)';
  }
  if (!process.env.GSC_SERVICE_ACCOUNT_JSON) {
    console.log('GSC_SERVICE_ACCOUNT_JSON is not configured yet; skipping GSC sitemap submit.');
    return 'Skipped (GSC not configured)';
  }

  const auth = getGoogleAuth(['https://www.googleapis.com/auth/webmasters']);
  const searchconsole = google.searchconsole({ version: 'v1', auth });

  await withRetry(
    () =>
      searchconsole.sitemaps.submit(
        {
          siteUrl,
          feedpath: SITEMAP_URL,
        },
        GOOGLE_OPTS,
      ),
    { label: 'GSC sitemaps.submit' },
  );

  console.log(`Submitted sitemap ${SITEMAP_URL} to ${siteUrl}`);
  return 'Submitted';
}

/** IndexNow rejects every URL until the key file is live, so check it before sending. */
async function isIndexNowKeyLive() {
  const res = await withRetry(() => fetchWithTimeout(INDEXNOW_KEY_LOCATION), { label: 'IndexNow key file' });
  return res.ok && (await res.text()).trim() === INDEXNOW_KEY;
}

async function pingIndexNow(urls, dryRun) {
  if (urls.length === 0) {
    console.log('No new or changed URLs; skipping IndexNow.');
    return 'Skipped (0 URLs)';
  }

  const host = new URL(CANONICAL_HOST).host;
  const batches = [];
  for (let i = 0; i < urls.length; i += INDEXNOW_BATCH_SIZE) {
    batches.push(urls.slice(i, i + INDEXNOW_BATCH_SIZE));
  }

  if (dryRun) {
    console.log(
      `[dry-run] Would POST ${urls.length} URL(s) in ${batches.length} batch(es) to ${INDEXNOW_ENDPOINT}`,
    );
    return `dry-run (${urls.length} URLs)`;
  }

  if (!(await isIndexNowKeyLive())) {
    console.warn(`::warning::IndexNow key file is not live at ${INDEXNOW_KEY_LOCATION}; will retry on the next run.`);
    return `${INDEXNOW_PENDING} (key file not live, ${urls.length} URLs)`;
  }

  for (let i = 0; i < batches.length; i++) {
    const batch = batches[i];
    const payload = {
      host,
      key: INDEXNOW_KEY,
      keyLocation: INDEXNOW_KEY_LOCATION,
      urlList: batch,
    };

    await withRetry(
      async () => {
        const res = await fetchWithTimeout(INDEXNOW_ENDPOINT, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json; charset=utf-8' },
          body: JSON.stringify(payload),
        });
        if (!res.ok) {
          const text = await res.text().catch(() => '');
          const err = new Error(`IndexNow batch ${i + 1} failed: HTTP ${res.status} ${text}`);
          err.status = res.status;
          throw err;
        }
      },
      { label: `IndexNow batch ${i + 1}` },
    );
    console.log(`IndexNow batch ${i + 1}/${batches.length}: accepted ${batch.length} URL(s).`);
  }

  console.log(`Pinged IndexNow for ${urls.length} URL(s) in ${batches.length} batch(es).`);
  return `Submitted (${urls.length} URLs)`;
}

async function main() {
  const dryRun = isDryRun();
  const nowIso = new Date().toISOString();
  console.log(`on-deploy started${dryRun ? ' (dry run)' : ''} at ${nowIso}`);

  const liveEntries = await fetchSitemapUrls(SITEMAP_URL);
  console.log(`Fetched ${liveEntries.length} URL(s) from ${SITEMAP_URL}`);

  const snapshot = readSnapshot();
  const { newUrls, changedUrls, removedUrls, nextUrlsMap } = diffSitemaps(
    liveEntries,
    snapshot.urls,
    nowIso,
  );

  console.log(`Diff: new=${newUrls.length}, changed=${changedUrls.length}, removed=${removedUrls.length}`);
  if (dryRun) {
    console.log('New URLs:', newUrls);
    console.log('Changed URLs:', changedUrls);
    console.log('Removed URLs:', removedUrls);
  }

  let sitemapStatus = 'Not run';
  let indexNowStatus = 'Not run';
  let hadError = false;

  try {
    sitemapStatus = await submitSitemapToGoogle(dryRun);
  } catch (err) {
    hadError = true;
    sitemapStatus = `Failed: ${safeMessage(err)}`;
    console.error('Sitemap submission error:', safeMessage(err));
  }

  const urlsToPing = [...newUrls, ...changedUrls];
  try {
    indexNowStatus = await pingIndexNow(urlsToPing, dryRun);
  } catch (err) {
    hadError = true;
    indexNowStatus = `Failed: ${safeMessage(err)}`;
    console.error('IndexNow error:', safeMessage(err));
  }

  // URLs IndexNow did not accept keep their old snapshot state, so the next run sends them again.
  if (/^(Failed|Pending)/.test(indexNowStatus)) {
    for (const url of newUrls) delete nextUrlsMap[url];
    for (const url of changedUrls) nextUrlsMap[url] = snapshot.urls[url];
  }

  // --save-snapshot lets a local dry run update a local snapshot copy (SEO_SNAPSHOT_PATH),
  // to check that a second run with no changes reports new=0, changed=0. Nothing is sent.
  if (!dryRun || process.argv.includes('--save-snapshot')) {
    snapshot.urls = nextUrlsMap;
    writeSnapshot(snapshot);
    console.log(`Snapshot saved (${Object.keys(nextUrlsMap).length} URLs).`);
  }

  const hasChanges = newUrls.length > 0 || changedUrls.length > 0 || removedUrls.length > 0;
  const statusText = hadError
    ? 'Completed with errors'
    : hasChanges
      ? 'URL changes detected'
      : 'Zero changes (no new, changed, or removed URLs)';

  const body = [
    {
      type: 'TextBlock',
      size: 'Medium',
      weight: 'Bolder',
      color: hadError ? 'Attention' : hasChanges ? 'Good' : 'Default',
      text: 'CA Abhishek Gupta SEO Deploy Summary',
      wrap: true,
    },
    {
      type: 'FactSet',
      facts: [
        { title: 'Status', value: statusText },
        { title: 'New URLs', value: String(newUrls.length) },
        { title: 'Changed URLs', value: String(changedUrls.length) },
        { title: 'Removed URLs', value: String(removedUrls.length) },
        { title: 'GSC Sitemap', value: sitemapStatus },
        { title: 'IndexNow', value: indexNowStatus },
      ],
    },
  ];

  await postTeamsAdaptiveCard(body, { dryRun, label: 'SEO deploy summary' });

  console.log(`Summary: sitemap=${sitemapStatus}; IndexNow=${indexNowStatus}; new=${newUrls.length}, changed=${changedUrls.length}, removed=${removedUrls.length}`);
  if (hadError) {
    process.exitCode = 1;
  }
}

main().catch(async (err) => {
  console.error('on-deploy failed:', safeMessage(err));
  await postFailureToTeams('on-deploy.mjs', err, { dryRun: isDryRun() });
  process.exit(1);
});
