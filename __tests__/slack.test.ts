import { buildSlackPayload, postToSlack } from '../src/slack';
import { PrDetails, PrSummary } from '../src/types';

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
  diff: 'some diff',
};

const fakeSummary: PrSummary = {
  bullets: [
    '- Added rate limiting to the API',
    '- New config file for rate limits',
    '- Tests for rate limiting',
  ],
};

describe('buildSlackPayload', () => {
  it('builds a valid Block Kit payload', () => {
    const payload = buildSlackPayload(fakePr, fakeSummary);

    expect(payload.text).toContain('#42');
    expect(payload.text).toContain('Add rate limiting');
    expect(payload.text).toContain('jane');

    expect(payload.blocks).toHaveLength(7);
    expect(payload.blocks[0]).toMatchObject({ type: 'header' });
    expect(payload.blocks[1]).toMatchObject({ type: 'section' });
    expect(payload.blocks[3]).toMatchObject({ type: 'divider' });

    const summaryBlock = payload.blocks[4] as { type: string; text: { text: string } };
    expect(summaryBlock.text.text).toContain('Added rate limiting');
    expect(summaryBlock.text.text).toContain('AI Summary');

    const actionsBlock = payload.blocks[6] as { type: string; elements: { url: string }[] };
    expect(actionsBlock.type).toBe('actions');
    expect(actionsBlock.elements[0].url).toBe(fakePr.htmlUrl);
  });

  it('includes all bullet points in summary block', () => {
    const payload = buildSlackPayload(fakePr, fakeSummary);
    const summaryBlock = payload.blocks[4] as { text: { text: string } };

    for (const bullet of fakeSummary.bullets) {
      expect(summaryBlock.text.text).toContain(bullet);
    }
  });
});

describe('postToSlack', () => {
  const originalFetch = global.fetch;

  afterEach(() => {
    global.fetch = originalFetch;
  });

  it('posts payload to webhook URL', async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      status: 200,
      text: () => Promise.resolve('ok'),
    }) as jest.Mock;

    const payload = buildSlackPayload(fakePr, fakeSummary);
    await postToSlack('https://hooks.slack.com/test', payload);

    expect(global.fetch).toHaveBeenCalledWith(
      'https://hooks.slack.com/test',
      expect.objectContaining({
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
      })
    );
  });

  it('throws on non-ok response', async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: false,
      status: 403,
      text: () => Promise.resolve('invalid_token'),
    }) as jest.Mock;

    const payload = buildSlackPayload(fakePr, fakeSummary);

    await expect(
      postToSlack('https://hooks.slack.com/test', payload)
    ).rejects.toThrow('Slack webhook failed (403): invalid_token');
  });
});
