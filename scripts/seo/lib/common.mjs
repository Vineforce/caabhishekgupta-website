import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

// googleapis is loaded only when Google auth is needed, so helpers such as
// notify-failure.mjs also run in workflows that skip `pnpm install`.
const require = createRequire(import.meta.url);

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const ROOT_DIR = path.resolve(__dirname, '../../..');

export const CANONICAL_HOST = 'https://www.caabhishekgupta.com';
export const SITEMAP_URL = `${CANONICAL_HOST}/sitemap-index.xml`;
// Public by design: IndexNow reads the same value from public/<key>.txt to prove site ownership.
export const INDEXNOW_KEY = '007622df848aaf2419d49bf51d954ba1';
export const INDEXNOW_KEY_LOCATION = `${CANONICAL_HOST}/${INDEXNOW_KEY}.txt`;
export const DEFAULT_SNAPSHOT_PATH = path.join(ROOT_DIR, 'seo-state/sitemap-snapshot.json');

// Every network call gets a deadline so a stalled request fails (and is retried)
// instead of hanging the job silently.
export const HTTP_TIMEOUT_MS = 30_000;
/** Pass as the second argument of every googleapis call: api.method(params, GOOGLE_OPTS) */
export const GOOGLE_OPTS = Object.freeze({ timeout: HTTP_TIMEOUT_MS });

export function fetchWithTimeout(url, init = {}) {
  return fetch(url, { ...init, signal: AbortSignal.timeout(HTTP_TIMEOUT_MS) });
}

/** Error text that is safe to log or post: no bearer tokens or private keys, max 500 chars. */
export function safeMessage(error) {
  const raw = error instanceof Error ? error.message : String(error);
  return raw
    .replace(/Bearer\s+[A-Za-z0-9._~+/=-]+/g, 'Bearer [redacted]')
    .replace(/-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z ]*PRIVATE KEY-----/g, '[redacted key]')
    .slice(0, 500);
}

export function loadLocalEnv() {
  const envPath = path.join(ROOT_DIR, '.env');
  if (fs.existsSync(envPath) && typeof process.loadEnvFile === 'function') {
    process.loadEnvFile(envPath);
  }
}

export function isDryRun(argv = process.argv.slice(2)) {
  return argv.includes('--dry-run');
}

export function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function normalizeUrl(rawUrl) {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.pathname.length > 1 && parsed.pathname.endsWith('/')) {
      parsed.pathname = parsed.pathname.slice(0, -1);
    }
    return parsed.toString();
  } catch {
    return rawUrl;
  }
}

function getHttpStatus(error) {
  if (!error || typeof error !== 'object') return null;
  if (typeof error.status === 'number') return error.status;
  if (typeof error.code === 'number') return error.code;
  if (error.response && typeof error.response.status === 'number') {
    return error.response.status;
  }
  return null;
}

export function isRetryableError(error) {
  const status = getHttpStatus(error);
  if (status === 429 || (status !== null && status >= 500 && status < 600)) {
    return true;
  }
  // Timeouts: AbortSignal.timeout() (fetch) and gaxios `timeout` (googleapis)
  const name = error?.name || error?.cause?.name;
  if (name === 'TimeoutError' || name === 'AbortError') return true;
  const code = error?.code || error?.cause?.code;
  if (
    code === 'ECONNRESET' ||
    code === 'ETIMEDOUT' ||
    code === 'ECONNABORTED' ||
    code === 'EAI_AGAIN' ||
    code === 'UND_ERR_CONNECT_TIMEOUT' ||
    code === 'UND_ERR_HEADERS_TIMEOUT' ||
    code === 'UND_ERR_BODY_TIMEOUT' ||
    code === 'UND_ERR_SOCKET'
  ) {
    return true;
  }
  if (/timed? ?out|aborted/i.test(error?.message || '')) return true;
  return error instanceof TypeError && /fetch failed/i.test(error.message);
}

const MAX_BACKOFF_MS = 10_000;

/**
 * Runs fn up to maxAttempts times. Retries only 429, 5xx, timeouts and network errors,
 * with capped exponential backoff. Any other error (400, 401, 403, 404...) fails at once.
 */
export async function withRetry(fn, { maxAttempts = 3, baseDelayMs = 1000, label = 'API call' } = {}) {
  for (let attempt = 1; ; attempt++) {
    try {
      return await fn();
    } catch (error) {
      const status = getHttpStatus(error);
      const retryable = isRetryableError(error);
      if (attempt >= maxAttempts || !retryable) {
        console.error(
          `${label} failed${status ? ` (HTTP ${status})` : ''} after ${attempt} attempt(s)` +
            `${retryable ? '' : ', not retryable'}: ${safeMessage(error)}`,
        );
        throw error;
      }
      const delay = Math.min(baseDelayMs * 2 ** (attempt - 1), MAX_BACKOFF_MS) + Math.floor(Math.random() * 250);
      console.warn(
        `${label} failed${status ? ` (HTTP ${status})` : ''} (attempt ${attempt}/${maxAttempts}), retrying in ${delay}ms: ${safeMessage(error)}`,
      );
      await sleep(delay);
    }
  }
}

export function getGoogleAuth(scopes) {
  const raw = process.env.GSC_SERVICE_ACCOUNT_JSON;
  if (!raw) {
    throw new Error('Missing GSC_SERVICE_ACCOUNT_JSON environment variable.');
  }

  let credentials;
  try {
    credentials = JSON.parse(raw);
  } catch {
    try {
      credentials = JSON.parse(Buffer.from(raw, 'base64').toString('utf8'));
    } catch {
      throw new Error('GSC_SERVICE_ACCOUNT_JSON is neither valid JSON nor base64-encoded JSON.');
    }
  }

  if (!credentials?.client_email || typeof credentials.private_key !== 'string') {
    throw new Error('GSC_SERVICE_ACCOUNT_JSON must contain client_email and private_key.');
  }

  // google.auth.JWT has no getClient(): use the returned object directly as `auth`.
  // It refreshes its own access token, so never cache a token outside it.
  const { google } = require('googleapis');
  return new google.auth.JWT({
    email: credentials.client_email,
    key: credentials.private_key.replace(/\\n/g, '\n'),
    scopes,
  });
}

function decodeXmlEntities(str) {
  return str
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'");
}

function parseXmlBlocks(xml, tagName) {
  const blocks = [];
  const regex = new RegExp(`<${tagName}\\b[^>]*>([\\s\\S]*?)</${tagName}>`, 'gi');
  for (const match of xml.matchAll(regex)) {
    blocks.push(match[1]);
  }
  return blocks;
}

function extractTagValue(block, tagName) {
  const match = block.match(new RegExp(`<${tagName}\\b[^>]*>([\\s\\S]*?)</${tagName}>`, 'i'));
  return match ? decodeXmlEntities(match[1].trim()) : null;
}

export async function fetchSitemapUrls(sitemapUrl = SITEMAP_URL) {
  const visited = new Set();
  const entries = new Map();

  async function crawl(url) {
    if (visited.has(url)) return;
    visited.add(url);

    const res = await withRetry(
      async () => {
        const r = await fetchWithTimeout(url);
        if (!r.ok) {
          const err = new Error(`Failed to fetch sitemap ${url}: HTTP ${r.status}`);
          err.status = r.status;
          throw err;
        }
        return r;
      },
      { label: `Fetch sitemap ${url}` },
    );

    const xml = await res.text();
    const childSitemaps = parseXmlBlocks(xml, 'sitemap');
    if (childSitemaps.length > 0) {
      for (const block of childSitemaps) {
        const loc = extractTagValue(block, 'loc');
        if (loc) await crawl(loc);
      }
      return;
    }

    const urlBlocks = parseXmlBlocks(xml, 'url');
    for (const block of urlBlocks) {
      const loc = extractTagValue(block, 'loc');
      if (!loc) continue;
      const lastmod = extractTagValue(block, 'lastmod');
      const normalized = normalizeUrl(loc);
      entries.set(normalized, { url: normalized, lastmod: lastmod || null });
    }
  }

  await crawl(sitemapUrl);
  return Array.from(entries.values()).sort((a, b) => a.url.localeCompare(b.url));
}

export function getSnapshotPath() {
  return process.env.SEO_SNAPSHOT_PATH || DEFAULT_SNAPSHOT_PATH;
}

export function readSnapshot(snapshotPath = getSnapshotPath()) {
  if (!fs.existsSync(snapshotPath)) {
    return {
      updatedAt: null,
      urls: {},
      jobs: {},
      lastRun: null,
    };
  }
  const parsed = JSON.parse(fs.readFileSync(snapshotPath, 'utf8'));
  return {
    updatedAt: parsed.updatedAt || null,
    urls: parsed.urls || {},
    jobs: parsed.jobs || {},
    lastRun: parsed.lastRun || null,
  };
}

export function writeSnapshot(snapshot, snapshotPath = getSnapshotPath()) {
  fs.mkdirSync(path.dirname(snapshotPath), { recursive: true });
  snapshot.updatedAt = new Date().toISOString();
  fs.writeFileSync(snapshotPath, JSON.stringify(snapshot, null, 2) + '\n', 'utf8');
}

export function buildAdaptiveCardPayload(bodyBlocks) {
  return {
    type: 'message',
    attachments: [
      {
        contentType: 'application/vnd.microsoft.card.adaptive',
        content: {
          $schema: 'http://adaptivecards.io/schemas/adaptive-card.json',
          type: 'AdaptiveCard',
          version: '1.4',
          body: bodyBlocks,
        },
      },
    ],
  };
}

export async function postTeamsAdaptiveCard(bodyBlocks, { dryRun = false, label = 'Teams notification' } = {}) {
  const payload = buildAdaptiveCardPayload(bodyBlocks);
  if (dryRun) {
    console.log(`[dry-run] Would send ${label} to Teams:`);
    console.log(JSON.stringify(payload, null, 2));
    return { sent: false, dryRun: true };
  }

  const webhookUrl = process.env.TEAMS_WEBHOOK_URL;
  if (!webhookUrl) {
    console.warn(`TEAMS_WEBHOOK_URL not set; skipping ${label}.`);
    return { sent: false, skipped: true };
  }

  await withRetry(
    async () => {
      const res = await fetchWithTimeout(webhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const text = await res.text().catch(() => '');
        const err = new Error(`Teams webhook failed: HTTP ${res.status} ${text}`);
        err.status = res.status;
        throw err;
      }
    },
    { label },
  );

  console.log(`Teams: sent ${label}.`);
  return { sent: true };
}

// When a script has already posted its own failure alert, the workflow's generic
// "run failed" step reads this marker and skips, so Teams gets one message, not two.
const FAILURE_MARKER = process.env.RUNNER_TEMP
  ? path.join(process.env.RUNNER_TEMP, 'seo-failure-alert-sent')
  : null;

export function failureAlreadyReported() {
  return Boolean(FAILURE_MARKER && fs.existsSync(FAILURE_MARKER));
}

export function getGitHubRunUrl() {
  const server = process.env.GITHUB_SERVER_URL || 'https://github.com';
  const repo = process.env.GITHUB_REPOSITORY;
  const runId = process.env.GITHUB_RUN_ID;
  if (!repo || !runId) return null;
  return `${server}/${repo}/actions/runs/${runId}`;
}

export async function postFailureToTeams(scriptName, error, { dryRun = false } = {}) {
  const runUrl = getGitHubRunUrl();
  const message = safeMessage(error);
  const body = [
    {
      type: 'TextBlock',
      size: 'Medium',
      weight: 'Bolder',
      color: 'Attention',
      text: `SEO Automation Failed: ${scriptName}`,
      wrap: true,
    },
    {
      type: 'TextBlock',
      text: message,
      wrap: true,
    },
  ];

  if (runUrl) {
    body.push({
      type: 'TextBlock',
      text: `[View GitHub Actions run](${runUrl})`,
      wrap: true,
    });
  }

  try {
    const result = await postTeamsAdaptiveCard(body, { dryRun, label: `${scriptName} failure alert` });
    if (result.sent && FAILURE_MARKER) fs.writeFileSync(FAILURE_MARKER, scriptName);
  } catch (notifyErr) {
    console.error('Failed to send failure alert to Teams:', safeMessage(notifyErr));
  }
}
