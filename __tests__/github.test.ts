import { fetchPrDetails } from '../src/github';

const mockGetOctokit = jest.fn();
const mockInfo = jest.fn();

jest.mock('@actions/core', () => ({
  info: (...args: unknown[]) => mockInfo(...args),
}));

jest.mock('@actions/github', () => ({
  context: {
    repo: { owner: 'test-owner', repo: 'test-repo' },
    payload: {
      pull_request: { number: 42 },
      review: { user: { login: 'reviewer-jane' } },
    },
  },
  getOctokit: (...args: unknown[]) => mockGetOctokit(...args),
}));

const mockPrData = {
  title: 'Add new feature',
  html_url: 'https://github.com/test-owner/test-repo/pull/42',
  user: { login: 'author-bob' },
  head: { ref: 'feature/cool-thing' },
  base: { ref: 'main' },
  additions: 100,
  deletions: 20,
  changed_files: 5,
};

describe('fetchPrDetails', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('fetches PR metadata and diff', async () => {
    const mockGet = jest
      .fn()
      .mockResolvedValueOnce({ data: mockPrData })
      .mockResolvedValueOnce({ data: 'diff --git a/file.ts b/file.ts\n+new line' });

    mockGetOctokit.mockReturnValue({
      rest: { pulls: { get: mockGet } },
    });

    const result = await fetchPrDetails('fake-token', 90000);

    expect(result.title).toBe('Add new feature');
    expect(result.number).toBe(42);
    expect(result.author).toBe('author-bob');
    expect(result.reviewer).toBe('reviewer-jane');
    expect(result.headBranch).toBe('feature/cool-thing');
    expect(result.baseBranch).toBe('main');
    expect(result.additions).toBe(100);
    expect(result.deletions).toBe(20);
    expect(result.changedFiles).toBe(5);
    expect(result.diff).toContain('diff --git');
  });

  it('truncates diff when exceeding maxDiffChars', async () => {
    const longDiff = 'x'.repeat(200);
    const mockGet = jest
      .fn()
      .mockResolvedValueOnce({ data: mockPrData })
      .mockResolvedValueOnce({ data: longDiff });

    mockGetOctokit.mockReturnValue({
      rest: { pulls: { get: mockGet } },
    });

    const result = await fetchPrDetails('fake-token', 100);

    expect(result.diff).toHaveLength(100 + '\n\n[... diff truncated at 100 characters ...]'.length);
    expect(result.diff).toContain('truncated');
  });

  it('handles empty diff gracefully', async () => {
    const mockGet = jest
      .fn()
      .mockResolvedValueOnce({ data: mockPrData })
      .mockResolvedValueOnce({ data: '' });

    mockGetOctokit.mockReturnValue({
      rest: { pulls: { get: mockGet } },
    });

    const result = await fetchPrDetails('fake-token', 90000);

    expect(result.diff).toBe('No text diff available (binary or empty changes).');
  });

  it('handles diff fetch failure gracefully', async () => {
    const mockGet = jest
      .fn()
      .mockResolvedValueOnce({ data: mockPrData })
      .mockRejectedValueOnce(new Error('API error'));

    mockGetOctokit.mockReturnValue({
      rest: { pulls: { get: mockGet } },
    });

    const result = await fetchPrDetails('fake-token', 90000);

    expect(result.diff).toBe('Unable to retrieve diff.');
  });
});
