import type { IdeaObject, JobRecord, TranscriptCitation, TranscriptMessage, UsageRollup } from '@ideate/api-client';

export type WorkspaceMetricCall = {
  id: string;
  createdAt: string;
  model: string;
  jobClass: string;
  inputTokens: number;
  outputTokens: number;
};

export type WorkspaceMetrics = {
  inputTokens: number;
  outputTokens: number;
  totalTokens: number;
  calls: number;
  costMinor: number;
  questions: number;
  replies: number;
  citations: number;
  cards: number;
  openQuestions: number;
  talkRoots: number;
  lastTurnMs: number | null;
  totalModelMs: number | null;
  spanMs: number | null;
  recent: WorkspaceMetricCall[];
};

export function formatCount(n: number): string {
  return new Intl.NumberFormat(undefined, { maximumFractionDigits: 0 }).format(n || 0);
}

export function formatDuration(ms: number | null): string {
  if (ms == null || !Number.isFinite(ms) || ms < 0) {
    return '—';
  }
  if (ms < 1000) {
    return `${Math.round(ms)}ms`;
  }
  const sec = ms / 1000;
  if (sec < 60) {
    return `${sec < 10 ? sec.toFixed(1) : Math.round(sec)}s`;
  }
  const min = Math.floor(sec / 60);
  const rem = Math.round(sec % 60);
  if (min < 60) {
    return rem ? `${min}m ${rem}s` : `${min}m`;
  }
  const hr = Math.floor(min / 60);
  const m = min % 60;
  return m ? `${hr}h ${m}m` : `${hr}h`;
}

export function jobDurationMs(job: Pick<JobRecord, 'createdAt' | 'finishedAt'>): number | null {
  if (!job.createdAt || !job.finishedAt) {
    return null;
  }
  const start = Date.parse(job.createdAt);
  const end = Date.parse(job.finishedAt);
  if (!Number.isFinite(start) || !Number.isFinite(end) || end < start) {
    return null;
  }
  return end - start;
}

export function conversationSpanMs(messages: TranscriptMessage[]): number | null {
  const times = messages
    .map((m) => Date.parse(m.createdAt))
    .filter((t) => Number.isFinite(t))
    .sort((a, b) => a - b);
  if (times.length < 2) {
    return times.length === 1 ? 0 : null;
  }
  return times[times.length - 1] - times[0];
}

export function citationCount(citations: Record<string, TranscriptCitation[]>): number {
  return Object.values(citations).reduce((sum, rows) => sum + (rows?.length ?? 0), 0);
}

export function deriveWorkspaceMetrics(input: {
  usage: UsageRollup | null;
  jobs: JobRecord[];
  messages: TranscriptMessage[];
  citations: Record<string, TranscriptCitation[]>;
  nodes: IdeaObject[];
  talkRootCount: number;
}): WorkspaceMetrics {
  const usage = input.usage;
  const recentEvents = usage?.recent ?? [];
  const inputTokens = usage?.inputTokens ?? recentEvents.reduce((s, r) => s + (r.inputTokens || 0), 0);
  const outputTokens = usage?.outputTokens ?? recentEvents.reduce((s, r) => s + (r.outputTokens || 0), 0);
  const durations = input.jobs
    .map((job) => ({ job, ms: jobDurationMs(job) }))
    .filter((row): row is { job: JobRecord; ms: number } => row.ms != null)
    .sort((a, b) => Date.parse(b.job.finishedAt || b.job.createdAt) - Date.parse(a.job.finishedAt || a.job.createdAt));
  const totalModelMs = durations.length ? durations.reduce((s, row) => s + row.ms, 0) : null;
  const visible = input.messages.filter((m) => m.role === 'user' || m.role === 'assistant');
  return {
    inputTokens,
    outputTokens,
    totalTokens: inputTokens + outputTokens,
    calls: usage?.calls ?? recentEvents.length,
    costMinor: usage?.estimatedCostMinorInr ?? recentEvents.reduce((s, r) => s + (r.estimatedCostMinor || 0), 0),
    questions: visible.filter((m) => m.role === 'user').length,
    replies: visible.filter((m) => m.role === 'assistant').length,
    citations: citationCount(input.citations) + input.nodes.filter((n) => n.type === 'citation').length,
    cards: input.nodes.length,
    openQuestions: input.nodes.filter((n) => n.type === 'question' && n.objectCategory !== 'abandoned').length,
    talkRoots: input.talkRootCount,
    lastTurnMs: durations[0]?.ms ?? null,
    totalModelMs,
    spanMs: conversationSpanMs(visible),
    recent: recentEvents.slice(0, 8).map((row) => ({
      id: row.id,
      createdAt: row.createdAt,
      model: row.model || row.provider,
      jobClass: row.jobClass,
      inputTokens: row.inputTokens,
      outputTokens: row.outputTokens,
    })),
  };
}
