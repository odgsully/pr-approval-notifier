export interface PrDetails {
  title: string;
  number: number;
  author: string;
  reviewer: string;
  headBranch: string;
  baseBranch: string;
  htmlUrl: string;
  additions: number;
  deletions: number;
  changedFiles: number;
  diff: string;
}

export interface PrSummary {
  bullets: string[];
}

export interface SlackPayload {
  text: string;
  blocks: Record<string, unknown>[];
}
