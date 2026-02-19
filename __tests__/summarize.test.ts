import { summarizeDiff } from '../src/summarize';
import { PrDetails } from '../src/types';

const mockWarning = jest.fn();

jest.mock('@actions/core', () => ({
  warning: (...args: unknown[]) => mockWarning(...args),
}));

const mockCreate = jest.fn();

jest.mock('@anthropic-ai/sdk', () => {
  return jest.fn().mockImplementation(() => ({
    messages: { create: mockCreate },
  }));
});

const fakePr: PrDetails = {
  title: 'Add rate limiting',
  number: 42,
  author: 'bob',
  reviewer: 'jane',
  headBranch: 'feature/rate-limit',
  baseBranch: 'main',
  htmlUrl: 'https://github.com/org/repo/pull/42',
  additions: 100,
  deletions: 20,
  changedFiles: 3,
  diff: 'diff --git a/api.ts b/api.ts\n+rate limit logic',
};

describe('summarizeDiff', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('returns parsed bullet points from Claude response', async () => {
    mockCreate.mockResolvedValue({
      content: [
        {
          type: 'text',
          text: '- Added rate limiting middleware to the API gateway\n- Configured per-endpoint rate limits in a new config file\n- Added unit tests for rate limiting behavior',
        },
      ],
    });

    const result = await summarizeDiff('fake-key', fakePr);

    expect(result.bullets).toHaveLength(3);
    expect(result.bullets[0]).toBe('- Added rate limiting middleware to the API gateway');
    expect(mockCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        model: 'claude-haiku-4-5-20251001',
        max_tokens: 512,
      })
    );
  });

  it('returns fallback when Claude API fails', async () => {
    mockCreate.mockRejectedValue(new Error('Rate limited'));

    const result = await summarizeDiff('fake-key', fakePr);

    expect(result.bullets).toHaveLength(1);
    expect(result.bullets[0]).toContain('AI summary unavailable');
    expect(mockWarning).toHaveBeenCalled();
  });

  it('returns fallback when response has no bullet points', async () => {
    mockCreate.mockResolvedValue({
      content: [{ type: 'text', text: 'Here is a summary without bullet points.' }],
    });

    const result = await summarizeDiff('fake-key', fakePr);

    expect(result.bullets).toHaveLength(1);
    expect(result.bullets[0]).toContain('AI summary unavailable');
  });
});
