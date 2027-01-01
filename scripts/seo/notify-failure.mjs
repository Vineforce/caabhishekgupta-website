#!/usr/bin/env node
/**
 * Posts a short "run failed" Adaptive Card to Teams with a link to the GitHub Actions run.
 * Called by every SEO workflow in an `if: failure()` step, so failures outside the Node
 * scripts (pnpm install, Cloudflare wait, git push) are reported too. Skips if a script already
 * posted its own, more detailed alert in this run.
 *
 * Usage: node scripts/seo/notify-failure.mjs "<workflow name>" [--dry-run]
 */

import {
  failureAlreadyReported,
  getGitHubRunUrl,
  isDryRun,
  loadLocalEnv,
  postTeamsAdaptiveCard,
  safeMessage,
} from './lib/common.mjs';

loadLocalEnv();

async function main() {
  const dryRun = isDryRun();
  const workflow = process.argv.slice(2).find((a) => !a.startsWith('--')) || process.env.GITHUB_WORKFLOW || 'SEO workflow';

  if (failureAlreadyReported()) {
    console.log('A script already posted a failure alert for this run; not posting again.');
    return;
  }

  const runUrl = getGitHubRunUrl();
  const body = [
    {
      type: 'TextBlock',
      size: 'Medium',
      weight: 'Bolder',
      color: 'Attention',
      text: `SEO automation failed: ${workflow}`,
      wrap: true,
    },
    {
      type: 'TextBlock',
      text: `Commit ${(process.env.GITHUB_SHA || 'unknown').slice(0, 7)} on ${process.env.GITHUB_REF_NAME || 'unknown branch'}. Open the run to see which step failed.`,
      wrap: true,
    },
  ];
  if (runUrl) body.push({ type: 'TextBlock', text: `[View GitHub Actions run](${runUrl})`, wrap: true });

  await postTeamsAdaptiveCard(body, { dryRun, label: `${workflow} failure alert` });
}

main().catch((err) => {
  // Never fail the step that reports a failure; just log.
  console.error('notify-failure could not post to Teams:', safeMessage(err));
});
