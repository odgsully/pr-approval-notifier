import * as core from '@actions/core';
import Anthropic from '@anthropic-ai/sdk';
import { PrDetails, PrSummary } from './types';

const SYSTEM_PROMPT = `You are a code review assistant. Given a pull request diff, produce exactly 3 to 5 bullet points that summarize the most important changes. Each bullet should be a single concise sentence. Focus on what changed and why it matters. Do not include code snippets. Output only the bullet points, one per line, each starting with "- ".`;

export async function summarizeDiff(
  apiKey: string,
  prDetails: PrDetails
): Promise<PrSummary> {
  try {
    const client = new Anthropic({ apiKey });

    const userMessage = `PR Title: ${prDetails.title}
Branch: ${prDetails.headBranch} -> ${prDetails.baseBranch}
Files changed: ${prDetails.changedFiles} (+${prDetails.additions} -${prDetails.deletions})

Diff:
${prDetails.diff}`;

    const response = await client.messages.create({
      model: 'claude-haiku-4-5-20251001',
      max_tokens: 512,
      temperature: 0.3,
      system: SYSTEM_PROMPT,
      messages: [{ role: 'user', content: userMessage }],
    });

    const textBlock = response.content.find((block) => block.type === 'text');
    if (!textBlock || textBlock.type !== 'text') {
      core.warning('No text content in Claude response');
      return { bullets: ['AI summary unavailable - see the PR diff for details.'] };
    }

    const bullets = textBlock.text
      .split('\n')
      .map((line) => line.trim())
      .filter((line) => line.startsWith('- '));

    if (bullets.length === 0) {
      core.warning('Could not parse bullet points from Claude response');
      return { bullets: ['AI summary unavailable - see the PR diff for details.'] };
    }

    return { bullets };
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    core.warning(`Claude API call failed: ${message}`);
    return { bullets: ['AI summary unavailable - see the PR diff for details.'] };
  }
}
