import { Component, computed, input } from '@angular/core';
import { NgDiagramNodeTemplate, NgDiagramPortComponent, type Node } from 'ng-diagram';
import { TranscriptMessage } from '@ideate/api-client';

export type TalkMapNodeData = { message: TranscriptMessage; cardCount: number; onPath: boolean };

@Component({
  selector: 'ideate-talk-map-node',
  imports: [NgDiagramPortComponent],
  template: `
    <div class="talk-node" [class.user]="msg().role === 'user'" [class.archived]="msg().pathStatus === 'archived'" [class.on-path]="data().onPath">
      <div class="who">{{ msg().role === 'user' ? 'You' : 'Ideate' }}</div>
      <p>{{ summary() }}</p>
      <div class="meta">
        @if (msg().modelId) {
          <span class="chip">{{ msg().modelId }}</span>
        }
        @if (data().cardCount) {
          <span class="chip">{{ data().cardCount }} cards</span>
        }
      </div>
      <ng-diagram-port class="port port-top" id="top" side="top" type="both" />
      <ng-diagram-port class="port port-bottom" id="bottom" side="bottom" type="both" />
    </div>
  `,
  styles: `
    :host, .talk-node { display: block; position: relative; }
    .talk-node {
      width: 11.5rem;
      min-height: 4.4rem;
      padding: 0.4rem 0.5rem 0.45rem;
      border: 1px solid var(--mt-surface-border);
      border-radius: var(--mt-panel-border-radius, 2px);
      background: var(--mt-surface-card);
      color: var(--mt-text);
    }
    .talk-node.user { background: color-mix(in srgb, var(--mt-primary) 10%, var(--mt-surface-card)); }
    .talk-node.on-path { outline: 1px solid var(--mt-primary); }
    .talk-node.archived { opacity: 0.45; }
    .who { font-size: var(--mt-fs-xs); font-weight: 650; color: var(--mt-text-muted); }
    p { margin: 0.15rem 0 0.3rem; font-size: var(--mt-fs-sm); line-height: 1.3; }
    .meta { display: flex; flex-wrap: wrap; gap: 0.25rem; }
    .chip {
      font-size: 0.65rem;
      padding: 0.05rem 0.3rem;
      border: 1px solid var(--mt-surface-border);
      border-radius: 99px;
      color: var(--mt-text-muted);
    }
    .port { position: absolute; }
    .port-top { top: 0; left: 50%; transform: translate(-50%, -50%); }
    .port-bottom { bottom: 0; left: 50%; transform: translate(-50%, 50%); }
  `,
})
export class TalkMapNodeComponent implements NgDiagramNodeTemplate<TalkMapNodeData> {
  readonly node = input.required<Node<TalkMapNodeData>>();
  readonly data = computed(() => this.node().data);
  readonly msg = computed(() => this.data().message);
  readonly summary = computed(() => {
    const m = this.msg();
    const text = (m.talkSummary || m.content || '').replace(/\s+/g, ' ').trim();
    return text.length > 90 ? text.slice(0, 89) + '…' : text || 'Empty turn';
  });
}
