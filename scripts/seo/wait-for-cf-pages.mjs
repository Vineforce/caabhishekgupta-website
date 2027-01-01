#!/usr/bin/env node
/**
 * Waits for the Cloudflare Pages production deployment of GITHUB_SHA to succeed.
 * Cloudflare never builds "[skip ci]" commits (their deployment stays queued/idle), so
 * those are passed over in favour of the newest earlier commit that does get built.
 * Polls GET /accounts/{account_id}/pages/projects/{project}/deployments every 30s
 * and times out after 20 minutes.
 * --dry-run reports which variables are set (never their values) and makes no API call.
 */

import { execFileSync } from 'node:child_process';
import { ROOT_DIR, fetchWithTimeout, isDryRun, loadLocalEnv, safeMessage, sleep, withRetry } from './lib/common.mjs';

loadLocalEnv();

const POLL_INTERVAL_MS = 30_000;
const TIMEOUT_MS = 20 * 60 * 1000;
const SKIP_MARKER = /\[(?:ci[ -]skip|skip[ -]ci|cf-pages-skip)\]/i;

/** Commits on main from `sha` backwards (newest first) that Cloudflare is expected to build. */
function getBuildableCommits(sha) {
  const log = execFileSync('git', ['log', '--first-parent', '-n', '100', '--format=%H %s', sha], {
    cwd: ROOT_DIR,
    encoding: 'utf8',
  });
  return log
    .split('\n')
    .filter((line) => line && !SKIP_MARKER.test(line))
    .map((line) => line.split(' ', 1)[0]);
}

async function main() {
  const apiToken = process.env.CLOUDFLARE_API_TOKEN;
  const accountId = process.env.CLOUDFLARE_ACCOUNT_ID;
  const project = process.env.CLOUDFLARE_PAGES_PROJECT;
  const commitSha = process.env.GITHUB_SHA;

  if (isDryRun()) {
    const state = (v) => (v ? 'set' : 'MISSING');
    console.log(
      `[dry-run] Would poll Cloudflare Pages deployments every ${POLL_INTERVAL_MS / 1000}s (timeout ${TIMEOUT_MS / 60000} min) ` +
        `for commit ${commitSha || '(GITHUB_SHA not set)'}. CLOUDFLARE_API_TOKEN ${state(apiToken)}, ` +
        `CLOUDFLARE_ACCOUNT_ID ${state(accountId)}, CLOUDFLARE_PAGES_PROJECT ${state(project)}.`,
    );
    return;
  }

  if (!apiToken || !accountId || !project || !commitSha) {
    throw new Error(
      'Missing required env vars: CLOUDFLARE_API_TOKEN, CLOUDFLARE_ACCOUNT_ID, CLOUDFLARE_PAGES_PROJECT, GITHUB_SHA',
    );
  }

  const endpoint = `https://api.cloudflare.com/client/v4/accounts/${accountId}/pages/projects/${project}/deployments?env=production`;
  const deadline = Date.now() + TIMEOUT_MS;

  const commits = getBuildableCommits(commitSha);
  let targetSha = commits.shift();
  if (!targetSha) {
    throw new Error(`No commit that Cloudflare Pages builds found at or before ${commitSha}.`);
  }
  if (targetSha !== commitSha) {
    console.log(`Commit ${commitSha} is marked to skip CI; using the last built commit instead.`);
  }

  console.log(`Waiting for Cloudflare Pages deployment of commit ${targetSha}...`);

  while (Date.now() < deadline) {
    const data = await withRetry(
      async () => {
        const res = await fetchWithTimeout(endpoint, {
          headers: {
            Authorization: `Bearer ${apiToken}`,
            'Content-Type': 'application/json',
          },
        });
        if (!res.ok) {
          const err = new Error(`Cloudflare API returned HTTP ${res.status}`);
          err.status = res.status;
          throw err;
        }
        return res.json();
      },
      { label: 'Cloudflare Pages deployments poll' },
    );

    const deployments = Array.isArray(data?.result) ? data.result : [];
    const match = deployments.find(
      (d) =>
        d?.deployment_trigger?.metadata?.commit_hash === targetSha &&
        (!d.environment || d.environment === 'production'),
    );

    if (match?.is_skipped && commits.length > 0) {
      console.log(`Cloudflare skipped commit ${targetSha}; checking the previous commit ${commits[0]}.`);
      targetSha = commits.shift();
      continue;
    }

    if (match) {
      const stageName = match.latest_stage?.name || 'unknown';
      const stageStatus = match.latest_stage?.status || 'unknown';
      console.log(`Found deployment ${match.id}: stage=${stageName}, status=${stageStatus}`);

      if (stageStatus === 'success' && stageName === 'deploy') {
        console.log('Cloudflare Pages deployment succeeded.');
        return;
      }
      if (stageStatus === 'success' && !match.latest_stage?.name) {
        console.log('Cloudflare Pages deployment succeeded.');
        return;
      }
      if (stageStatus === 'failure' || stageStatus === 'canceled') {
        throw new Error(`Cloudflare Pages deployment ${match.id} ended with status: ${stageStatus}`);
      }
    } else {
      console.log('Deployment for commit not visible yet; waiting 30s...');
    }

    await sleep(POLL_INTERVAL_MS);
  }

  throw new Error(`Timed out after 20 minutes waiting for Cloudflare Pages deployment of ${targetSha}.`);
}

main().catch((err) => {
  console.error(safeMessage(err));
  process.exit(1);
});
