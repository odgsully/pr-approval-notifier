import { PrDetails, PrSummary, SlackPayload } from './types';

export function buildSlackPayload(
  prDetails: PrDetails,
  summary: PrSummary
): SlackPayload {
  const fallbackText = `PR #${prDetails.number} "${prDetails.title}" approved by ${prDetails.reviewer}`;

  const blocks: Record<string, unknown>[] = [
    {
      type: 'header',
      text: {
        type: 'plain_text',
        text: '\u2705 PR Approved',
        emoji: true,
      },
    },
    {
      type: 'section',
      fields: [
        {
          type: 'mrkdwn',
          text: `*PR:*\n<${prDetails.htmlUrl}|#${prDetails.number} ${prDetails.title}>`,
        },
        {
          type: 'mrkdwn',
          text: `*Author:*\n${prDetails.author}`,
        },
        {
          type: 'mrkdwn',
          text: `*Approved by:*\n${prDetails.reviewer}`,
        },
        {
          type: 'mrkdwn',
          text: `*Branch:*\n\`${prDetails.headBranch}\` \u2192 \`${prDetails.baseBranch}\``,
        },
      ],
    },
    {
      type: 'section',
      text: {
        type: 'mrkdwn',
        text: `*Changes:* \`${prDetails.changedFiles} files\` | \`+${prDetails.additions}\` | \`-${prDetails.deletions}\``,
      },
    },
    { type: 'divider' },
    {
      type: 'section',
      text: {
        type: 'mrkdwn',
        text: `*\ud83e\udd16 AI Summary*\n${summary.bullets.join('\n')}`,
      },
    },
    { type: 'divider' },
    {
      type: 'actions',
      elements: [
        {
          type: 'button',
          text: {
            type: 'plain_text',
            text: 'View Pull Request',
            emoji: true,
          },
          url: prDetails.htmlUrl,
          style: 'primary',
        },
      ],
    },
  ];

  return { text: fallbackText, blocks };
}

export async function postToSlack(
  webhookUrl: string,
  payload: SlackPayload
): Promise<void> {
  const response = await fetch(webhookUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  const body = await response.text();

  if (!response.ok || body !== 'ok') {
    throw new Error(`Slack webhook failed (${response.status}): ${body}`);
  }
}
