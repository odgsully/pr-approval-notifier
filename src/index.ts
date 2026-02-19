import * as core from '@actions/core';
import * as github from '@actions/github';
import { fetchPrDetails } from './github';
import { summarizeDiff } from './summarize';
import { buildSlackPayload, postToSlack } from './slack';

async function run(): Promise<void> {
  try {
    const event = github.context.eventName;
    if (event !== 'pull_request_review') {
      core.setFailed(
        `This action only supports pull_request_review events, got: ${event}`
      );
      return;
    }

    const payload = github.context.payload;
    if (
      payload.action !== 'submitted' ||
      payload.review?.state !== 'approved'
    ) {
      core.info('Review is not an approval. Skipping.');
      return;
    }

    const slackWebhookUrl = core.getInput('slack_webhook_url', {
      required: true,
    });
    const anthropicApiKey = core.getInput('anthropic_api_key', {
      required: true,
    });
    const githubToken = core.getInput('github_token', { required: true });
    const maxDiffChars = parseInt(
      core.getInput('max_diff_chars') || '90000',
      10
    );

    core.setSecret(slackWebhookUrl);
    core.setSecret(anthropicApiKey);

    core.startGroup('Fetching PR details');
    const prDetails = await fetchPrDetails(githubToken, maxDiffChars);
    core.info(`PR #${prDetails.number}: ${prDetails.title}`);
    core.info(
      `${prDetails.changedFiles} files, +${prDetails.additions} -${prDetails.deletions}`
    );
    core.endGroup();

    core.startGroup('Generating AI summary');
    const summary = await summarizeDiff(anthropicApiKey, prDetails);
    core.info(`Generated ${summary.bullets.length} bullet points`);
    core.endGroup();

    core.startGroup('Posting to Slack');
    const slackPayload = buildSlackPayload(prDetails, summary);
    await postToSlack(slackWebhookUrl, slackPayload);
    core.info('Slack message posted successfully');
    core.endGroup();
  } catch (error) {
    if (error instanceof Error) {
      core.setFailed(error.message);
    } else {
      core.setFailed('An unexpected error occurred');
    }
  }
}

run();
