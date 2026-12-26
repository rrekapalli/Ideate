import { conversationSpanMs, deriveWorkspaceMetrics, formatDuration, jobDurationMs } from './workspace-metrics';
import type { IdeaObject, JobRecord, TranscriptMessage, UsageRollup } from '@ideate/api-client';

function job(partial: Partial<JobRecord> & Pick<JobRecord, 'id'>): JobRecord {
  return {
    workspaceId: 'ws',
    jobClass: 'NORMAL',
    status: 'applied',
    resultObjectIds: [],
    createdAt: '2026-12-26T10:00:00.000Z',
    finishedAt: '2026-12-26T10:00:04.200Z',
    ...partial,
  };
}

function msg(partial: Partial<TranscriptMessage> & Pick<TranscriptMessage, 'id' | 'role'>): TranscriptMessage {
  return {
    workspaceId: 'ws',
    branchId: 'br',
    content: 'hello',
    createdAt: '2026-12-26T10:00:00.000Z',
    ...partial,
  };
}

function card(partial: Partial<IdeaObject> & Pick<IdeaObject, 'id' | 'type'>): IdeaObject {
  return {
    workspaceId: 'ws',
    branchId: 'br',
    displayId: 'Q-1',
    origin: 'original',
    objectCategory: 'active',
    title: 'Question',
    summary: '',
    body: '',
    version: 1,
    tags: [],
    derivedFrom: [],
    createdAt: '',
    updatedAt: '',
    ...partial,
  };
}

describe('workspace metrics', () => {
  it('formats durations for the metrics drawer', () => {
    expect(formatDuration(null)).toBe('—');
    expect(formatDuration(420)).toBe('420ms');
    expect(formatDuration(4200)).toBe('4.2s');
    expect(formatDuration(125000)).toBe('2m 5s');
  });

  it('reads job duration and conversation span', () => {
    expect(jobDurationMs(job({ id: 'j1' }))).toBe(4200);
    expect(jobDurationMs(job({ id: 'j2', finishedAt: undefined }))).toBeNull();
    expect(
      conversationSpanMs([
        msg({ id: 'u1', role: 'user', createdAt: '2026-12-26T10:00:00.000Z' }),
        msg({ id: 'a1', role: 'assistant', createdAt: '2026-12-26T10:02:00.000Z' }),
      ]),
    ).toBe(120000);
  });

  it('rolls tokens, questions, citations, and last-turn time', () => {
    const usage: UsageRollup = {
      estimatedCostMinorInr: 42,
      inputTokens: 1200,
      outputTokens: 300,
      calls: 2,
      recent: [
        {
          id: 'e1',
          provider: 'ollama',
          model: 'llama3.2',
          jobClass: 'NORMAL',
          inputTokens: 800,
          outputTokens: 200,
          estimatedCostMinor: 20,
          createdAt: '2026-12-26T10:00:04.000Z',
        },
      ],
    };
    const metrics = deriveWorkspaceMetrics({
      usage,
      jobs: [job({ id: 'j1' }), job({ id: 'j0', createdAt: '2026-12-26T09:00:00.000Z', finishedAt: '2026-12-26T09:00:10.000Z' })],
      messages: [
        msg({ id: 'u1', role: 'user' }),
        msg({ id: 'a1', role: 'assistant', createdAt: '2026-12-26T10:00:04.000Z' }),
      ],
      citations: { a1: [{ id: 'c1', messageId: 'a1', title: 'Paper', retrievedAt: '2026-12-26T10:00:04.000Z' }] },
      nodes: [
        card({ id: 'q1', type: 'question' }),
        card({ id: 'h1', type: 'hypothesis', displayId: 'H-1' }),
        card({ id: 'cit1', type: 'citation', displayId: 'CIT-1' }),
      ],
      talkRootCount: 1,
    });
    expect(metrics.totalTokens).toBe(1500);
    expect(metrics.questions).toBe(1);
    expect(metrics.replies).toBe(1);
    expect(metrics.citations).toBe(2);
    expect(metrics.cards).toBe(3);
    expect(metrics.openQuestions).toBe(1);
    expect(metrics.lastTurnMs).toBe(4200);
    expect(metrics.totalModelMs).toBe(14200);
    expect(metrics.recent[0]?.model).toBe('llama3.2');
  });
});
