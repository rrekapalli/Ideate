import { Component, input, output } from '@angular/core';
import { TalkRoot, TranscriptMessage } from '@ideate/api-client';

@Component({
  selector: 'ideate-talk-tree',
  template: `
    <div class="talk-tree">
      <div class="roots">
        @for (root of roots(); track root.id) {
          <button type="button" class="root" [class.on]="root.id === activeRootId()" (click)="pickRoot.emit(root)">
            {{ root.title }}
            <span>{{ root.kind }}</span>
          </button>
        }
        <button type="button" class="root add" (click)="newRoot.emit()">New talk</button>
      </div>
      @if (messages().length === 0) {
        <p class="muted">No messages on this talk yet.</p>
      }
      <ul>
        @for (m of messages(); track m.id) {
          <li>
            <button type="button" class="msg" [class.on]="m.id === tipId()" [class.archived]="m.pathStatus === 'archived'" (click)="pick.emit(m)">
              <strong>{{ m.role === 'user' ? 'You' : 'Ideate' }}</strong>
              <span>{{ preview(m) }}</span>
            </button>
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
      min-height: 2.2rem;
    }
    .root { padding: 0.25rem 0.45rem; font-size: var(--mt-fs-sm); }
    .root span { display: block; color: var(--mt-text-muted); font-size: 0.68rem; }
    .root.on, .msg.on { outline: 1px solid var(--mt-primary); }
    ul { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 0.25rem; }
    .msg { width: 100%; padding: 0.35rem 0.45rem; display: flex; flex-direction: column; gap: 0.1rem; }
    .msg span { color: var(--mt-text-muted); font-size: var(--mt-fs-sm); }
    .msg.archived { opacity: 0.5; }
    .muted { color: var(--mt-text-muted); font-size: var(--mt-fs-sm); }
  `,
})
export class TalkTreeComponent {
  readonly roots = input<TalkRoot[]>([]);
  readonly messages = input<TranscriptMessage[]>([]);
  readonly activeRootId = input<string | null>(null);
  readonly tipId = input<string | null>(null);
  readonly pick = output<TranscriptMessage>();
  readonly pickRoot = output<TalkRoot>();
  readonly newRoot = output<void>();

  preview(m: TranscriptMessage): string {
    const text = (m.talkSummary || m.content || '').replace(/\s+/g, ' ').trim();
    return text.length > 72 ? text.slice(0, 71) + '…' : text;
  }
}
