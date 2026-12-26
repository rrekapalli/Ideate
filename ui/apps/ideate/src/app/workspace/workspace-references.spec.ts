import { groupReferences, referenceKind } from './workspace-references';
import type { TranscriptCitation } from '@ideate/api-client';

function row(partial: Partial<TranscriptCitation> & Pick<TranscriptCitation, 'id' | 'title'>): TranscriptCitation {
  return {
    messageId: 'msg',
    retrievedAt: '2026-12-26T10:00:00.000Z',
    ...partial,
  };
}

describe('workspace references', () => {
  it('classifies YouTube, papers, and search hits', () => {
    expect(referenceKind(row({ id: '1', title: 'Video', url: 'https://youtu.be/abc' }))).toBe('youtube');
    expect(referenceKind(row({ id: '2', title: 'Paper', url: 'https://doi.org/10.1/xyz' }))).toBe('paper');
    expect(referenceKind(row({ id: '3', title: 'Hit', url: 'https://example.com', kind: 'search' }))).toBe('search');
  });

  it('groups unique URLs and keeps YouTube first', () => {
    const groups = groupReferences([
      row({ id: 'a', title: 'Wiki', url: 'https://en.wikipedia.org/wiki/Escape_velocity', kind: 'web' }),
      row({ id: 'b', title: 'Snail', url: 'https://www.youtube.com/watch?v=0ca7oEA1WsA', kind: 'youtube' }),
      row({ id: 'c', title: 'Snail again', url: 'https://www.youtube.com/watch?v=0ca7oEA1WsA', kind: 'youtube' }),
    ]);
    expect(groups.map((g) => g.kind)).toEqual(['youtube', 'web']);
    expect(groups[0].rows).toHaveLength(1);
    expect(groups[0].rows[0].title).toBe('Snail');
  });
});
