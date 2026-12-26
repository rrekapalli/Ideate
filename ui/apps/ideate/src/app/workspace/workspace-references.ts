import type { TranscriptCitation } from '@ideate/api-client';

export type ReferenceKind = 'youtube' | 'paper' | 'web' | 'search';

export type ReferenceGroup = {
  kind: ReferenceKind;
  label: string;
  rows: TranscriptCitation[];
};

const KIND_ORDER: ReferenceKind[] = ['youtube', 'paper', 'web', 'search'];

const KIND_LABEL: Record<ReferenceKind, string> = {
  youtube: 'YouTube',
  paper: 'Papers',
  web: 'Web',
  search: 'Search',
};

export function referenceKind(row: TranscriptCitation): ReferenceKind {
  const raw = (row.kind || '').toLowerCase();
  if (raw === 'youtube' || raw === 'paper' || raw === 'web' || raw === 'search') {
    return raw;
  }
  const url = (row.url || '').toLowerCase();
  if (url.includes('youtube.com') || url.includes('youtu.be')) {
    return 'youtube';
  }
  if (url.includes('doi.org')) {
    return 'paper';
  }
  return url ? 'web' : 'paper';
}

export function groupReferences(rows: TranscriptCitation[]): ReferenceGroup[] {
  const buckets = new Map<ReferenceKind, TranscriptCitation[]>();
  for (const kind of KIND_ORDER) {
    buckets.set(kind, []);
  }
  const seen = new Set<string>();
  for (const row of rows) {
    const key = (row.url || row.title || row.id).trim().toLowerCase();
    if (!key || seen.has(key)) {
      continue;
    }
    seen.add(key);
    buckets.get(referenceKind(row))?.push(row);
  }
  return KIND_ORDER
    .map((kind) => ({ kind, label: KIND_LABEL[kind], rows: buckets.get(kind) ?? [] }))
    .filter((group) => group.rows.length > 0);
}
