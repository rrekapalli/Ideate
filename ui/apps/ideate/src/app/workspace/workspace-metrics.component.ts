import { Component, computed, input } from '@angular/core';
import type { IdeaObject, JobRecord, TranscriptCitation, TranscriptMessage, UsageRollup } from '@ideate/api-client';
import { deriveWorkspaceMetrics, formatCount, formatDuration } from './workspace-metrics';

@Component({
  selector: 'ideate-workspace-metrics',
  template: `
    <div class="metrics">
      @if (loading()) {
        <p class="muted">Loading project metrics…</p>
      }
      <section>
        <h3>Tokens</h3>
        <dl>
          <div><dt>Input</dt><dd>{{ formatCount(metrics().inputTokens) }}</dd></div>
          <div><dt>Output</dt><dd>{{ formatCount(metrics().outputTokens) }}</dd></div>
          <div><dt>Total used</dt><dd>{{ formatCount(metrics().totalTokens) }}</dd></div>
          <div><dt>Model calls</dt><dd>{{ formatCount(metrics().calls) }}</dd></div>
          <div><dt>Est. cost</dt><dd>{{ rupees(metrics().costMinor) }}</dd></div>
        </dl>
      </section>
      <section>
        <h3>Time</h3>
        <dl>
          <div><dt>Last turn</dt><dd>{{ formatDuration(metrics().lastTurnMs) }}</dd></div>
          <div><dt>Total model time</dt><dd>{{ formatDuration(metrics().totalModelMs) }}</dd></div>
          <div><dt>Conversation span</dt><dd>{{ formatDuration(metrics().spanMs) }}</dd></div>
        </dl>
      </section>
      <section>
        <h3>Talk</h3>
        <dl>
          <div><dt>Questions</dt><dd>{{ formatCount(metrics().questions) }}</dd></div>
          <div><dt>Replies</dt><dd>{{ formatCount(metrics().replies) }}</dd></div>
          <div><dt>Citations</dt><dd>{{ formatCount(metrics().citations) }}</dd></div>
          <div><dt>Talk roots</dt><dd>{{ formatCount(metrics().talkRoots) }}</dd></div>
        </dl>
      </section>
      <section>
        <h3>Graph</h3>
        <dl>
          <div><dt>Cards</dt><dd>{{ formatCount(metrics().cards) }}</dd></div>
          <div><dt>Open questions</dt><dd>{{ formatCount(metrics().openQuestions) }}</dd></div>
        </dl>
      </section>
      <section>
        <h3>Recent calls</h3>
        @for (row of metrics().recent; track row.id) {
          <div class="call">
            <span class="when">{{ when(row.createdAt) }}</span>
            <span class="model">{{ row.model || 'model' }}</span>
            <span class="tok">{{ formatCount(row.inputTokens) }} in · {{ formatCount(row.outputTokens) }} out</span>
          </div>
        } @empty {
          <p class="muted">No model calls in this workspace yet.</p>
        }
      </section>
    </div>
  `,
  styles: `
    :host { display: block; min-height: 0; }
    .metrics { display: flex; flex-direction: column; gap: 0.75rem; padding: 0.55rem 0.65rem 0.8rem; }
    h3 {
      margin: 0 0 0.3rem;
      font-size: var(--mt-fs-xs);
      font-weight: 700;
      letter-spacing: 0.04em;
      text-transform: uppercase;
      color: var(--mt-text-muted);
    }
    dl { margin: 0; display: flex; flex-direction: column; gap: 0.18rem; }
    dl > div { display: flex; justify-content: space-between; gap: 0.6rem; font-size: var(--mt-fs-sm); }
    dt { color: var(--mt-text-muted); }
    dd { margin: 0; font-variant-numeric: tabular-nums; font-weight: 650; }
    .call {
      display: grid;
      grid-template-columns: 1fr;
      gap: 0.05rem;
      padding: 0.28rem 0;
      border-bottom: 1px solid var(--mt-surface-border);
      font-size: var(--mt-fs-xs);
    }
    .when, .tok { color: var(--mt-text-muted); }
    .model { font-weight: 650; }
    .muted { margin: 0; color: var(--mt-text-muted); font-size: var(--mt-fs-sm); }
  `,
})
export class WorkspaceMetricsComponent {
  readonly usage = input<UsageRollup | null>(null);
  readonly jobs = input<JobRecord[]>([]);
  readonly messages = input<TranscriptMessage[]>([]);
  readonly citations = input<Record<string, TranscriptCitation[]>>({});
  readonly nodes = input<IdeaObject[]>([]);
  readonly talkRootCount = input(0);
  readonly loading = input(false);
  readonly formatCount = formatCount;
  readonly formatDuration = formatDuration;
  readonly metrics = computed(() =>
    deriveWorkspaceMetrics({
      usage: this.usage(),
      jobs: this.jobs(),
      messages: this.messages(),
      citations: this.citations(),
      nodes: this.nodes(),
      talkRootCount: this.talkRootCount(),
    }),
  );

  rupees(minor: number): string {
    return '₹' + ((minor || 0) / 100).toFixed(2);
  }

  when(raw?: string): string {
    if (!raw) return '';
    const d = new Date(raw);
    if (Number.isNaN(d.getTime())) return '';
    return d.toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
  }
}
