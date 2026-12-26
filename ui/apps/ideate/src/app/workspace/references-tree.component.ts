import { Component, computed, input, output } from '@angular/core';
import type { TranscriptCitation } from '@ideate/api-client';
import { groupReferences } from './workspace-references';

@Component({
  selector: 'ideate-references-tree',
  template: `
    <div class="refs">
      @if (loading()) {
        <p class="muted">Loading references…</p>
      } @else if (groups().length === 0) {
        <p class="muted">No references yet. Links, papers, and videos from talk collect here.</p>
      } @else {
        @for (group of groups(); track group.kind) {
          <section>
            <h3>{{ group.label }}</h3>
            <ul>
              @for (row of group.rows; track row.id) {
                <li>
                  <div class="cite-chips">
                    @if (row.url) {
                      <a class="chip" [href]="row.url" target="_blank" rel="noopener noreferrer">{{ row.title }}</a>
                    } @else {
                      <span class="chip">{{ row.title }}</span>
                    }
                  </div>
                  @if (row.snippet) {
                    <p class="snippet">{{ row.snippet }}</p>
                  }
                  @if (row.messageId) {
                    <button type="button" class="jump" (click)="openMessage.emit(row.messageId)">Open in Chat</button>
                  }
                </li>
              }
            </ul>
          </section>
        }
      }
    </div>
  `,
  styles: `
    .refs { display: flex; flex-direction: column; gap: 0.75rem; padding: 0.5rem; }
    h3 { margin: 0 0 0.35rem; font-size: var(--mt-fs-sm); color: var(--mt-text-muted); font-weight: 700; }
    ul { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 0.55rem; }
    li { display: flex; flex-direction: column; gap: 0.2rem; }
    .cite-chips { display: flex; flex-wrap: wrap; gap: 0.25rem; }
    .chip {
      font-size: 0.65rem;
      border: 1px solid var(--mt-surface-border);
      border-radius: 99px;
      padding: 0.05rem 0.3rem;
      color: var(--mt-primary);
      text-decoration: none;
    }
    .snippet { margin: 0; color: var(--mt-text-muted); font-size: var(--mt-fs-sm); }
    .jump {
      align-self: flex-start;
      border: 0;
      background: transparent;
      color: var(--mt-primary);
      cursor: pointer;
      padding: 0;
      min-height: 2.75rem;
      font: inherit;
      font-size: var(--mt-fs-sm);
    }
    .muted { color: var(--mt-text-muted); font-size: var(--mt-fs-sm); margin: 0; }
  `,
})
export class ReferencesTreeComponent {
  readonly items = input<TranscriptCitation[]>([]);
  readonly loading = input(false);
  readonly openMessage = output<string>();
  readonly groups = computed(() => groupReferences(this.items()));
}
