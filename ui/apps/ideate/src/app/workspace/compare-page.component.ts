import { Component, input, output } from '@angular/core';
import { MtButtonComponent } from '@ideate/ui';
import { TranscriptMessage } from '@ideate/api-client';
import { MdViewComponent } from '../shared/md-view.component';

@Component({
  selector: 'ideate-compare-page',
  imports: [MtButtonComponent, MdViewComponent],
  template: `
    <div class="compare-page">
      <header>
        <div>
          <p class="kicker">Compare</p>
          <h1>Same path, more than one model</h1>
          <p class="lead">Writes stay held until you Keep a column. Credit estimate: {{ estimate() }}.</p>
        </div>
      </header>
      @if (columns().length === 0) {
        <div class="empty mt-state">
          <h3>No compare running</h3>
          <p>Use Compare in the composer with at least two models.</p>
        </div>
      } @else {
        <div class="cols">
          @for (col of columns(); track col.id) {
            <section class="col">
              <header>
                <strong>{{ col.modelId || col.provider || 'Model' }}</strong>
                <span>{{ col.role }}</span>
              </header>
              @if (!col.content) {
                <div class="skel" aria-busy="true">Generating…</div>
              } @else {
                <ideate-md [source]="col.content" />
              }
              @if (preview(col).length) {
                <ul class="preview">
                  @for (card of preview(col); track card) {
                    <li>{{ card }}</li>
                  }
                </ul>
              }
              @if (col.role === 'assistant') {
                <div class="keep">
                  <mt-button size="sm" label="Keep" (clicked)="keep.emit(col)" />
                  <mt-button size="sm" variant="outlined" label="Continue" (clicked)="continueFrom.emit(col)" />
                </div>
              }
            </section>
          }
        </div>
      }
    </div>
  `,
  styles: `
    :host, .compare-page { display: flex; flex-direction: column; height: 100%; min-height: 0; }
    header { padding: 0.85rem 1.2rem 0.4rem; }
    .kicker { margin: 0; color: var(--mt-primary); font-weight: 700; }
    h1 { margin: 0.15rem 0; font-size: 1.3rem; }
    .lead { margin: 0; color: var(--mt-text-muted); }
    .cols { display: grid; grid-auto-flow: column; grid-auto-columns: minmax(16rem, 1fr); gap: 0.7rem; padding: 0.7rem 1.2rem 1.2rem; overflow: auto; min-height: 0; }
    .col {
      display: flex; flex-direction: column; min-height: 18rem;
      border: 1px solid var(--mt-surface-border); background: var(--mt-surface-card); padding: 0.6rem;
    }
    .col header { display: flex; justify-content: space-between; padding: 0 0 0.4rem; }
    .skel { color: var(--mt-text-muted); }
    .keep { margin-top: auto; display: flex; gap: 0.35rem; padding-top: 0.6rem; }
    .empty { padding: 1.2rem; }
    .preview { margin: 0.45rem 0 0; padding-left: 1.1rem; color: var(--mt-text-muted); font-size: var(--mt-fs-sm); }
  `,
})
export class ComparePageComponent {
  readonly columns = input<TranscriptMessage[]>([]);
  readonly estimate = input('2 NORMAL turns');
  readonly keep = output<TranscriptMessage>();
  readonly continueFrom = output<TranscriptMessage>();

  preview(col: TranscriptMessage): string[] {
    if (!col.proposedCardsJson) {
      return [];
    }
    try {
      const parsed = JSON.parse(col.proposedCardsJson);
      return Array.isArray(parsed) ? parsed.map((row) => String(row)) : [];
    } catch {
      return [];
    }
  }
}
