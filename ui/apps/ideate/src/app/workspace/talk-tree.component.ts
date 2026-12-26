import { Component, computed, input, output } from '@angular/core';
import { TalkRoot, TranscriptMessage } from '@ideate/api-client';

@Component({
  selector: 'ideate-talk-tree',
  template: `
    <div class="talk-tree">
      <div class="roots">
        @for (root of roots(); track root.id) {
          <button type="button" class="root" [class.on]="root.id === activeRootId()" (click)="pickRoot.emit(root)">
            {{ root.title }}
            <span>{{ root.kind }} · {{ archivedCount() }} archived</span>
          </button>
        }
        <button type="button" class="root add" (click)="newRoot.emit()">New talk</button>
      </div>
      @if (loading()) {
        <p class="muted">Loading talk…</p>
      } @else if (rows().length === 0) {
        <p class="muted">No messages on this talk yet.</p>
      }
      <ul>
        @for (row of rows(); track row.msg.id) {
          <li [style.paddingLeft.px]="row.depth * 12">
            <button type="button" class="msg" [class.on]="row.msg.id === tipId()" [class.archived]="row.msg.pathStatus === 'archived'" (click)="pick.emit(row.msg)">
              <strong>{{ row.msg.role === 'user' ? 'You' : 'Ideate' }}</strong>
              <span>{{ preview(row.msg) }}</span>
            </button>
            <span class="reorder">
              <button type="button" (click)="move(row.msg, -1)">Up</button>
              <button type="button" (click)="move(row.msg, 1)">Down</button>
            </span>
          </li>
        }
      </ul>
    </div>
  `,
  styles: `
    .talk-tree { display: flex; flex-direction: column; gap: 0.5rem; padding: 0.5rem; }
    .roots { display: flex; flex-wrap: wrap; gap: 0.3rem; }
    .root, .msg {
      border: 1px solid var(--mt-surface-border);
      background: var(--mt-surface-card);
      color: var(--mt-text);
      text-align: left;
      cursor: pointer;
      min-height: 2.75rem;
    }
    .root { padding: 0.25rem 0.45rem; font-size: var(--mt-fs-sm); }
    .root span { display: block; color: var(--mt-text-muted); font-size: 0.68rem; }
    .root.on, .msg.on { outline: 1px solid var(--mt-primary); }
    ul { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 0.25rem; }
    li { display: flex; gap: 0.25rem; align-items: stretch; }
    .msg { flex: 1; padding: 0.35rem 0.45rem; display: flex; flex-direction: column; gap: 0.1rem; }
    .msg span { color: var(--mt-text-muted); font-size: var(--mt-fs-sm); }
    .msg.archived { opacity: 0.5; }
    .reorder { display: flex; flex-direction: column; gap: 0.15rem; }
    .reorder button { min-height: 2.75rem; min-width: 2.75rem; font-size: 0.68rem; }
    .muted { color: var(--mt-text-muted); font-size: var(--mt-fs-sm); }
  `,
})
export class TalkTreeComponent {
  readonly roots = input<TalkRoot[]>([]);
  readonly messages = input<TranscriptMessage[]>([]);
  readonly loading = input(false);
  readonly activeRootId = input<string | null>(null);
  readonly tipId = input<string | null>(null);
  readonly pick = output<TranscriptMessage>();
  readonly pickRoot = output<TalkRoot>();
  readonly newRoot = output<void>();
  readonly reorder = output<{ message: TranscriptMessage; siblingOrder: number }>();

  readonly archivedCount = computed(() => this.messages().filter((m) => m.pathStatus === 'archived').length);

  readonly rows = computed(() => {
    const msgs = this.messages();
    const byParent = new Map<string, TranscriptMessage[]>();
    for (const m of msgs) {
      const key = m.parentId || '';
      const list = byParent.get(key) ?? [];
      list.push(m);
      byParent.set(key, list);
    }
    for (const list of byParent.values()) {
      list.sort((a, b) => (a.siblingOrder ?? 0) - (b.siblingOrder ?? 0));
    }
    const out: { msg: TranscriptMessage; depth: number }[] = [];
    const walk = (parent: string, depth: number) => {
      for (const child of byParent.get(parent) ?? []) {
        out.push({ msg: child, depth });
        walk(child.id, depth + 1);
      }
    };
    walk('', 0);
    for (const m of msgs) {
      if (!out.some((row) => row.msg.id === m.id)) {
        out.push({ msg: m, depth: 0 });
      }
    }
    return out;
  });

  preview(m: TranscriptMessage): string {
    const text = (m.talkSummary || m.content || '').replace(/\s+/g, ' ').trim();
    return text.length > 72 ? text.slice(0, 71) + '…' : text;
  }

  move(m: TranscriptMessage, delta: number) {
    this.reorder.emit({ message: m, siblingOrder: Math.max(1, (m.siblingOrder ?? 1) + delta) });
  }
}
