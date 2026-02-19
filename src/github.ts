import * as core from '@actions/core';
import * as github from '@actions/github';
import { PrDetails } from './types';

export async function fetchPrDetails(
  token: string,
  maxDiffChars: number
): Promise<PrDetails> {
  const context = github.context;
  const { owner, repo } = context.repo;
  const pullNumber = context.payload.pull_request?.number;

  if (!pullNumber) {
    throw new Error('Could not determine pull request number from event payload');
  }

  const reviewer = context.payload.review?.user?.login ?? 'unknown';
  const octokit = github.getOctokit(token);

  const { data: pr } = await octokit.rest.pulls.get({
    owner,
    repo,
    pull_number: pullNumber,
  });

  let diff: string;
  try {
    const diffResponse = await octokit.rest.pulls.get({
      owner,
      repo,
      pull_number: pullNumber,
      mediaType: { format: 'diff' },
    });
    diff = diffResponse.data as unknown as string;
  } catch {
    diff = 'Unable to retrieve diff.';
  }

  if (!diff || diff.trim().length === 0) {
    diff = 'No text diff available (binary or empty changes).';
  } else if (diff.length > maxDiffChars) {
    diff =
      diff.substring(0, maxDiffChars) +
      `\n\n[... diff truncated at ${maxDiffChars} characters ...]`;
  }

  core.info(`Fetched PR #${pullNumber}: ${pr.title}`);

  return {
    title: pr.title,
    number: pullNumber,
    author: pr.user?.login ?? 'unknown',
    reviewer,
    headBranch: pr.head.ref,
    baseBranch: pr.base.ref,
    htmlUrl: pr.html_url,
    additions: pr.additions,
    deletions: pr.deletions,
    changedFiles: pr.changed_files,
    diff,
  };
}
