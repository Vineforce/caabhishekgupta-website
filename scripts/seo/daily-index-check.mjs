#!/usr/bin/env node
/**
 * T4 — Index check (scheduled weekly, Monday 10:00 IST):
 *  - Reads all URLs from the live sitemap.
 *  - Inspects each via Search Console URL Inspection API (<= 1 call start/sec, max 1,900/run).
 *  - Writes Today, History, and Summary tabs to Google Sheet INDEX_SHEET_ID.
 *  - Flags Dropped, Not indexed after 3 days, Canonical mismatch, Blocked/error.
 *  - Sends one Adaptive Card alert to Teams if anything is flagged (capped at 25 URLs).
 *  - On scheduled runs (or with --weekly-summary), posts a weekly summary card to Teams.
 */

import { google } from 'googleapis';
import {
  GOOGLE_OPTS,
  SITEMAP_URL,
  fetchSitemapUrls,
  getGoogleAuth,
  isDryRun,
  loadLocalEnv,
  normalizeUrl,
  postFailureToTeams,
  postTeamsAdaptiveCard,
  readSnapshot,
  safeMessage,
  sleep,
  withRetry,
  writeSnapshot,
} from './lib/common.mjs';

loadLocalEnv();

const MAX_INSPECTION_CALLS = 1900; // API limit: 2,000/day and 600/min per property
const THROTTLE_MS = 1050; // at most one call start per 1.05 s
const INSPECTION_CONCURRENCY = 4; // calls in flight; pacing above still caps the rate
const THREE_DAYS_MS = 3 * 24 * 60 * 60 * 1000;
const MAX_TEAMS_FLAGGED = 25;

const TODAY_HEADERS = [
  'Date',
  'URL',
  'Verdict',
  'Coverage State',
  'Indexing State',
  'Robots.txt State',
  'Page Fetch State',
  'Last Crawl Time',
  'Google Canonical',
  'User Canonical',
  'Rich Results Verdict',
  'Flags',
];

const HISTORY_HEADERS = TODAY_HEADERS;

const SUMMARY_HEADERS = [
  'Date',
  'Total URLs',
  'Indexed',
  'Not Indexed',
  'Canonical Mismatches',
];

const SUGGESTED_FIXES = [
  ['Crawled - currently not indexed', 'Improve the content: make it more useful and specific, add internal links to it'],
  ['Discovered - currently not indexed', 'Add internal links from strong pages; check it\'s in the sitemap'],
  ['Duplicate, Google chose different canonical than user', 'Fix the canonical tag or merge the duplicate content'],
  ['Alternate page with proper canonical tag', 'Expected, if this URL intentionally points elsewhere'],
  ["Excluded by 'noindex' tag", 'Remove noindex if the page should rank'],
  ['Blocked by robots.txt', 'Fix robots.txt'],
  ['Not found (404)', 'Restore the page, redirect it, or remove it from the sitemap'],
  ['Soft 404', 'Restore the page, redirect it, or remove it from the sitemap'],
  ['URL is unknown to Google', 'Make sure it\'s linked internally and in the sitemap; request indexing'],
];

function getSuggestedFix(coverageState, problemTypes) {
  const cov = (coverageState || '').toLowerCase();
  for (const [pattern, fix] of SUGGESTED_FIXES) {
    if (cov.includes(pattern.toLowerCase())) {
      return fix;
    }
  }
  if (problemTypes.includes('Canonical mismatch')) {
    return "Check the page's canonical tag";
  }
  if (problemTypes.includes('Blocked or error')) {
    return 'Check robots.txt, server fetch status, and meta robots tags';
  }
  return 'Inspect the URL in Search Console and review internal linking and content quality';
}

// "Submitted and indexed" and "Indexed, not submitted in sitemap" both count as indexed.
const INDEXED_COVERAGE = /^(submitted and indexed|indexed, not submitted)/i;

function isIndexed(verdict, coverageState) {
  return verdict === 'PASS' || INDEXED_COVERAGE.test(coverageState || '');
}

function isIndexedRow(row) {
  return isIndexed(row.verdict, row.coverageState);
}

/** Compare canonicals ignoring protocol, host case, trailing slash and #fragment. */
function canonicalKey(rawUrl) {
  try {
    const u = new URL(rawUrl);
    const pathname = u.pathname.length > 1 ? u.pathname.replace(/\/+$/, '') : '/';
    return `${u.hostname.toLowerCase()}${pathname}${u.search}`;
  } catch {
    return normalizeUrl(String(rawUrl).trim()).toLowerCase();
  }
}

// Page fetch states that are not an error: fetched fine, or Google has not crawled it yet
// (that case is covered by "Not indexed after 3 days").
const FETCH_OK_STATES = new Set(['SUCCESSFUL', 'PAGE_FETCH_STATE_UNSPECIFIED']);

function evaluateFlags(row, prevEntry, nowMs) {
  const problems = [];
  const indexedNow = isIndexedRow(row);
  const wasIndexed = Boolean(prevEntry && isIndexed(prevEntry.lastVerdict, prevEntry.lastCoverageState));

  if (wasIndexed && !indexedNow && row.verdict !== 'ERROR') {
    problems.push('Dropped');
  }

  const firstSeenMs = prevEntry?.firstSeen ? Date.parse(prevEntry.firstSeen) : nowMs;
  if (!Number.isNaN(firstSeenMs) && nowMs - firstSeenMs >= THREE_DAYS_MS && !indexedNow) {
    problems.push('Not indexed after 3 days');
  }

  const urlKey = canonicalKey(row.url);
  const userKey = row.userCanonical ? canonicalKey(row.userCanonical) : '';
  const googleKey = row.googleCanonical ? canonicalKey(row.googleCanonical) : '';

  const hasCanonicalMismatch = Boolean(
    (googleKey && userKey && googleKey !== userKey) || (userKey && userKey !== urlKey),
  );

  if (hasCanonicalMismatch) {
    problems.push('Canonical mismatch');
  }

  const robotsBlocked = row.robotsTxtState === 'DISALLOWED';
  const fetchFailed = Boolean(row.pageFetchState) && !FETCH_OK_STATES.has(row.pageFetchState);
  const noindex =
    (row.indexingState || '').includes('BLOCKED') ||
    (row.coverageState || '').toLowerCase().includes('noindex');
  const inspectionError = row.verdict === 'ERROR';

  if (robotsBlocked || fetchFailed || noindex || inspectionError) {
    problems.push('Blocked or error');
  }

  return { problems, hasCanonicalMismatch };
}

/**
 * Inspects entries with call starts spaced at least `spacingMs` apart (the API allows
 * 600/min; we stay at <= 1/s) while a few calls are in flight. Sequential calls plus a
 * fixed sleep took 3-4 s per URL; this takes ~1 s per URL. Logs every 10 URLs.
 */
async function inspectPaced(entries, inspectFn, spacingMs) {
  const results = new Array(entries.length);
  let next = 0;
  let done = 0;
  let nextSlot = Date.now();

  async function worker() {
    while (next < entries.length) {
      const index = next++;
      const slot = Math.max(Date.now(), nextSlot);
      nextSlot = slot + spacingMs;
      const wait = slot - Date.now();
      if (wait > 0) await sleep(wait);
      results[index] = await inspectFn(entries[index], index);
      done++;
      if (done % 10 === 0 || done === entries.length) {
        console.log(`Inspected ${done}/${entries.length} URL(s)`);
      }
    }
  }

  const workers = Math.min(INSPECTION_CONCURRENCY, entries.length);
  await Promise.all(Array.from({ length: workers }, () => worker()));
  return results;
}

async function ensureSheetTabs(sheets, spreadsheetId) {
  const meta = await withRetry(
    () => sheets.spreadsheets.get({ spreadsheetId }, GOOGLE_OPTS),
    { label: 'Sheets spreadsheets.get' },
  );

  const existingTitles = new Set(
    (meta.data.sheets || []).map((s) => s.properties?.title).filter(Boolean),
  );

  const requiredTabs = [
    { title: 'Today', headers: TODAY_HEADERS },
    { title: 'History', headers: HISTORY_HEADERS },
    { title: 'Summary', headers: SUMMARY_HEADERS },
  ];

  const missing = requiredTabs.filter((t) => !existingTitles.has(t.title));
  if (missing.length > 0) {
    await withRetry(
      () =>
        sheets.spreadsheets.batchUpdate({
          spreadsheetId,
          requestBody: {
            requests: missing.map((t) => ({
              addSheet: { properties: { title: t.title } },
            })),
          },
        }, GOOGLE_OPTS),
      { label: 'Sheets addSheet' },
    );
  }

  for (const tab of requiredTabs) {
    const headerRes = await withRetry(
      () =>
        sheets.spreadsheets.values.get({
          spreadsheetId,
          range: `${tab.title}!A1:Z1`,
        }, GOOGLE_OPTS),
      { label: `Sheets read header ${tab.title}` },
    );
    const firstRow = headerRes.data.values?.[0] || [];
    if (firstRow.length === 0) {
      await withRetry(
        () =>
          sheets.spreadsheets.values.update({
            spreadsheetId,
            range: `${tab.title}!A1`,
            valueInputOption: 'RAW',
            requestBody: { values: [tab.headers] },
          }, GOOGLE_OPTS),
        { label: `Sheets write header ${tab.title}` },
      );
    }
  }
}

function toSheetRow(row) {
  return [
    row.date,
    row.url,
    row.verdict,
    row.coverageState,
    row.indexingState,
    row.robotsTxtState,
    row.pageFetchState,
    row.lastCrawlTime,
    row.googleCanonical,
    row.userCanonical,
    row.richResultsVerdict,
    row.problems.join(', '),
  ];
}

async function writeToSheets(sheets, spreadsheetId, todayDate, sortedRows, summaryCounts) {
  await ensureSheetTabs(sheets, spreadsheetId);

  // Clear Today (rows 2+) and rewrite
  await withRetry(
    () =>
      sheets.spreadsheets.values.clear({
        spreadsheetId,
        range: 'Today!A2:Z',
      }, GOOGLE_OPTS),
    { label: 'Sheets clear Today' },
  );

  const values = sortedRows.map(toSheetRow);
  if (values.length > 0) {
    await withRetry(
      () =>
        sheets.spreadsheets.values.update({
          spreadsheetId,
          range: 'Today!A2',
          valueInputOption: 'RAW',
          requestBody: { values },
        }, GOOGLE_OPTS),
      { label: 'Sheets write Today' },
    );

    await withRetry(
      () =>
        sheets.spreadsheets.values.append({
          spreadsheetId,
          range: 'History!A1',
          valueInputOption: 'RAW',
          insertDataOption: 'INSERT_ROWS',
          requestBody: { values },
        }, GOOGLE_OPTS),
      { label: 'Sheets append History' },
    );
  }

  await withRetry(
    () =>
      sheets.spreadsheets.values.append({
        spreadsheetId,
        range: 'Summary!A1',
        valueInputOption: 'RAW',
        insertDataOption: 'INSERT_ROWS',
        requestBody: {
          values: [
            [
              todayDate,
              summaryCounts.total,
              summaryCounts.indexed,
              summaryCounts.notIndexed,
              summaryCounts.canonicalMismatches,
            ],
          ],
        },
      }, GOOGLE_OPTS),
    { label: 'Sheets append Summary' },
  );
}

async function buildFlaggedTeamsCard(flaggedRows, spreadsheetId) {
  const sheetUrl = spreadsheetId
    ? `https://docs.google.com/spreadsheets/d/${spreadsheetId}`
    : null;
  const shown = flaggedRows.slice(0, MAX_TEAMS_FLAGGED);

  const body = [
    {
      type: 'TextBlock',
      size: 'Medium',
      weight: 'Bolder',
      color: 'Attention',
      text: `Daily Index Check: ${flaggedRows.length} URL(s) Flagged`,
      wrap: true,
    },
  ];

  for (const row of shown) {
    const inspectUrl = `https://search.google.com/search-console/inspect?resource_id=sc-domain%3Acaabhishekgupta.com&id=${encodeURIComponent(row.url)}`;
    const fix = getSuggestedFix(row.coverageState, row.problems);
    body.push({
      type: 'TextBlock',
      separator: true,
      wrap: true,
      text:
        `**${row.url}**\n` +
        `- Problem: ${row.problems.join(', ')}\n` +
        `- Coverage: ${row.coverageState || 'Unknown'} | Last crawl: ${row.lastCrawlTime || 'Never'}\n` +
        `- Fix: ${fix}\n` +
        `- [Inspect in Search Console](${inspectUrl})`,
    });
  }

  if (flaggedRows.length > MAX_TEAMS_FLAGGED && sheetUrl) {
    body.push({
      type: 'TextBlock',
      separator: true,
      wrap: true,
      text: `Showing ${MAX_TEAMS_FLAGGED} of ${flaggedRows.length} flagged URLs. [View all in Google Sheet](${sheetUrl})`,
    });
  } else if (sheetUrl) {
    body.push({
      type: 'TextBlock',
      separator: true,
      wrap: true,
      text: `[Open Index Monitoring Sheet](${sheetUrl})`,
    });
  }

  return body;
}

/**
 * Weekly summary. The check runs weekly, so "last week" is the newest Summary row dated
 * at least 6 days before today (not "8 rows back", which assumed daily runs).
 * `previousWeeklyIndexed` (from the snapshot, read before this run updated it) is the fallback.
 */
async function postWeeklySummary(sheets, spreadsheetId, previousWeeklyIndexed, indexedCount, allRows, dryRun, todayDate) {
  let lastWeekIndexed = previousWeeklyIndexed;
  if (!dryRun && sheets && spreadsheetId) {
    try {
      const res = await withRetry(
        () =>
          sheets.spreadsheets.values.get({
            spreadsheetId,
            range: 'Summary!A2:E',
          }, GOOGLE_OPTS),
        { label: 'Sheets read Summary for weekly report' },
      );
      const rows = res.data.values || [];
      const cutoff = Date.parse(todayDate) - 6 * 24 * 60 * 60 * 1000;
      const weekAgoRow = rows
        .filter((r) => !Number.isNaN(Date.parse(r[0])) && Date.parse(r[0]) <= cutoff)
        .at(-1);
      const parsed = weekAgoRow ? Number(weekAgoRow[2]) : NaN;
      if (!Number.isNaN(parsed)) lastWeekIndexed = parsed;
    } catch (err) {
      console.warn('Could not read Summary tab for weekly comparison:', safeMessage(err));
    }
  }

  const freq = new Map();
  for (const row of allRows) {
    for (const prob of row.problems) {
      freq.set(prob, (freq.get(prob) || 0) + 1);
    }
    if (!isIndexedRow(row) && row.coverageState) {
      freq.set(row.coverageState, (freq.get(row.coverageState) || 0) + 1);
    }
  }

  const topProblems = Array.from(freq.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5);

  const deltaText =
    lastWeekIndexed !== null
      ? `${indexedCount} this week vs ${lastWeekIndexed} last week (${indexedCount - lastWeekIndexed >= 0 ? '+' : ''}${indexedCount - lastWeekIndexed})`
      : `${indexedCount} this week (no prior week baseline yet)`;

  const body = [
    {
      type: 'TextBlock',
      size: 'Medium',
      weight: 'Bolder',
      text: `Weekly SEO Index Summary (${todayDate})`,
      wrap: true,
    },
    {
      type: 'FactSet',
      facts: [
        { title: 'Total URLs', value: String(allRows.length) },
        { title: 'Indexed', value: deltaText },
      ],
    },
    {
      type: 'TextBlock',
      weight: 'Bolder',
      text: 'Top 5 Problem Types',
      wrap: true,
    },
    {
      type: 'TextBlock',
      text:
        topProblems.length > 0
          ? topProblems.map(([name, count], idx) => `${idx + 1}. ${name}: ${count}`).join('\n')
          : 'No index problems recorded.',
      wrap: true,
    },
  ];

  await postTeamsAdaptiveCard(body, { dryRun, label: 'Weekly SEO summary' });
}

async function main() {
  const dryRun = isDryRun();
  const todayDate = new Date().toISOString().slice(0, 10);
  const nowMs = Date.now();
  const siteUrl = process.env.GSC_SITE_URL || 'sc-domain:caabhishekgupta.com';
  const spreadsheetId = process.env.INDEX_SHEET_ID || '';
  console.log(`daily-index-check started${dryRun ? ' (dry run)' : ''} at ${new Date(nowMs).toISOString()} for ${siteUrl}`);

  const sitemapEntries = await fetchSitemapUrls(SITEMAP_URL);
  console.log(`Fetched ${sitemapEntries.length} URL(s) from ${SITEMAP_URL}`);
  const targetEntries = sitemapEntries.slice(0, MAX_INSPECTION_CALLS);
  if (sitemapEntries.length > MAX_INSPECTION_CALLS) {
    console.warn(
      `Sitemap has ${sitemapEntries.length} URLs; capping inspection at ${MAX_INSPECTION_CALLS} calls.`,
    );
  }

  const snapshot = readSnapshot();
  const prevUrls = snapshot.urls || {};
  const previousWeeklyIndexed = snapshot.lastRun?.weeklyIndexedCount ?? null;

  let searchconsole = null;
  let sheets = null;
  if (!dryRun) {
    if (!spreadsheetId) {
      throw new Error('Missing INDEX_SHEET_ID environment variable.');
    }
    const auth = getGoogleAuth([
      'https://www.googleapis.com/auth/webmasters.readonly',
      'https://www.googleapis.com/auth/spreadsheets',
    ]);
    searchconsole = google.searchconsole({ version: 'v1', auth });
    sheets = google.sheets({ version: 'v4', auth });
  }

  const inspectOne = async (entry) => {
    if (dryRun) {
      return {
        date: todayDate,
        url: entry.url,
        verdict: 'DRY_RUN',
        coverageState: 'DRY_RUN (not queried)',
        indexingState: 'DRY_RUN',
        robotsTxtState: 'ALLOWED',
        pageFetchState: 'SUCCESSFUL',
        lastCrawlTime: entry.lastmod || '',
        googleCanonical: entry.url,
        userCanonical: entry.url,
        richResultsVerdict: '',
      };
    }

    try {
      const res = await withRetry(
        () =>
          searchconsole.urlInspection.index.inspect(
            {
              requestBody: {
                inspectionUrl: entry.url,
                siteUrl,
                languageCode: 'en-US',
              },
            },
            GOOGLE_OPTS,
          ),
        { label: `URL Inspection ${entry.url}` },
      );

      const idxRes = res.data.inspectionResult?.indexStatusResult || {};
      const richRes = res.data.inspectionResult?.richResultsResult || {};
      return {
        date: todayDate,
        url: entry.url,
        verdict: idxRes.verdict || 'VERDICT_UNSPECIFIED',
        coverageState: idxRes.coverageState || '',
        indexingState: idxRes.indexingState || '',
        robotsTxtState: idxRes.robotsTxtState || '',
        pageFetchState: idxRes.pageFetchState || '',
        lastCrawlTime: idxRes.lastCrawlTime || '',
        googleCanonical: idxRes.googleCanonical || '',
        userCanonical: idxRes.userCanonical || '',
        richResultsVerdict: richRes.verdict || '',
      };
    } catch (err) {
      const status = err?.status ?? err?.response?.status;
      if (status === 401 || status === 403) {
        // Same answer for every URL: stop instead of making 138 failing calls.
        throw new Error(
          `URL Inspection returned HTTP ${status} for ${siteUrl}: the service account needs at least ` +
            `Full permission on this Search Console property. ${safeMessage(err)}`,
        );
      }
      // One URL failing (after retries) must not lose the whole run: record it and go on.
      return {
        date: todayDate,
        url: entry.url,
        verdict: 'ERROR',
        coverageState: `Inspection failed: ${safeMessage(err)}`,
        indexingState: '',
        robotsTxtState: '',
        pageFetchState: '',
        lastCrawlTime: '',
        googleCanonical: '',
        userCanonical: '',
        richResultsVerdict: '',
      };
    }
  };

  const startedAt = Date.now();
  const rawRows = await inspectPaced(targetEntries, inspectOne, dryRun ? 0 : THROTTLE_MS);
  console.log(`Inspection finished in ${Math.round((Date.now() - startedAt) / 1000)}s.`);

  const inspectedRows = rawRows.map((row) => {
    const { problems, hasCanonicalMismatch } = dryRun
      ? { problems: [], hasCanonicalMismatch: false }
      : evaluateFlags(row, prevUrls[row.url], nowMs);
    return { ...row, problems, hasCanonicalMismatch };
  });

  // Sort problems first, then non-indexed, then indexed
  const sortedRows = [...inspectedRows].sort((a, b) => {
    const aScore = a.problems.length > 0 ? 0 : isIndexedRow(a) ? 2 : 1;
    const bScore = b.problems.length > 0 ? 0 : isIndexedRow(b) ? 2 : 1;
    if (aScore !== bScore) return aScore - bScore;
    return a.url.localeCompare(b.url);
  });

  const indexedCount = sortedRows.filter(isIndexedRow).length;
  const notIndexedCount = sortedRows.length - indexedCount;
  const canonicalMismatchCount = sortedRows.filter((r) => r.hasCanonicalMismatch).length;
  const flaggedRows = sortedRows.filter((r) => r.problems.length > 0);
  const sendWeeklySummary = process.env.GITHUB_EVENT_NAME === 'schedule' || process.argv.includes('--weekly-summary');
  let sheetError = null;

  if (dryRun) {
    console.log(`[dry-run] Inspected ${sortedRows.length} URL(s) from ${SITEMAP_URL}.`);
    console.log('[dry-run] First 3 rows:');
    console.log(JSON.stringify(sortedRows.slice(0, 3), null, 2));
    console.log('[dry-run] Summary:', {
      date: todayDate,
      total: sortedRows.length,
      indexed: indexedCount,
      notIndexed: notIndexedCount,
      canonicalMismatches: canonicalMismatchCount,
      flagged: flaggedRows.length,
    });
  } else {
    console.log(`Writing ${sortedRows.length} row(s) to Google Sheet (Today, History, Summary)...`);
    try {
      await writeToSheets(sheets, spreadsheetId, todayDate, sortedRows, {
        total: sortedRows.length,
        indexed: indexedCount,
        notIndexed: notIndexedCount,
        canonicalMismatches: canonicalMismatchCount,
      });
      console.log('Google Sheet updated.');
    } catch (err) {
      // Keep going: the snapshot and the Teams alert matter more than the Sheet.
      const status = err?.status ?? err?.response?.status;
      sheetError =
        status === 403 || status === 404
          ? `Google Sheets returned HTTP ${status}: share the Sheet (INDEX_SHEET_ID) with the service account as Editor.`
          : `Google Sheets write failed: ${safeMessage(err)}`;
      console.error(sheetError);
    }

    // Update snapshot with latest index status and firstSeen
    const nextUrls = { ...prevUrls };
    for (const row of sortedRows) {
      if (row.verdict === 'ERROR') continue; // keep the last real result for "Dropped"
      const existing = nextUrls[row.url] || {
        lastmod: null,
        firstSeen: new Date(nowMs).toISOString(),
      };
      nextUrls[row.url] = {
        ...existing,
        lastVerdict: row.verdict,
        lastCoverageState: row.coverageState,
        lastInspectedAt: todayDate,
      };
    }
    snapshot.urls = nextUrls;
    snapshot.lastRun = {
      date: todayDate,
      total: sortedRows.length,
      indexed: indexedCount,
      weeklyIndexedCount: sendWeeklySummary ? indexedCount : snapshot.lastRun?.weeklyIndexedCount ?? null,
    };
    writeSnapshot(snapshot);
    console.log('Snapshot saved.');
  }

  if (flaggedRows.length > 0 || sheetError) {
    const cardBody = await buildFlaggedTeamsCard(flaggedRows, spreadsheetId);
    if (sheetError) cardBody.push({ type: 'TextBlock', color: 'Attention', wrap: true, text: sheetError });
    await postTeamsAdaptiveCard(cardBody, { dryRun, label: 'Index check alert' });
  } else {
    console.log('No URLs flagged; no Teams alert.');
  }

  if (sendWeeklySummary) {
    await postWeeklySummary(sheets, spreadsheetId, previousWeeklyIndexed, indexedCount, sortedRows, dryRun, todayDate);
  } else {
    console.log('Weekly summary is sent on scheduled runs (or with --weekly-summary); skipping.');
  }

  console.log(
    `Summary: ${sortedRows.length} inspected, ${indexedCount} indexed, ${notIndexedCount} not indexed, ` +
      `${canonicalMismatchCount} canonical mismatch(es), ${flaggedRows.length} flagged` +
      `${sheetError ? ', Sheet write FAILED' : ''}.`,
  );
  if (sheetError) process.exitCode = 1;
}

main().catch(async (err) => {
  console.error('daily-index-check failed:', safeMessage(err));
  await postFailureToTeams('daily-index-check.mjs', err, { dryRun: isDryRun() });
  process.exit(1);
});
