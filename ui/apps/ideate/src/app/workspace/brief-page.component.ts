import { Component, input, output } from '@angular/core';
import { MtButtonComponent } from '@ideate/ui';
import { IdeaObject, WorkspaceBrief } from '@ideate/api-client';
import { MdViewComponent } from '../shared/md-view.component';

@Component({
  selector: 'ideate-brief-page',
  imports: [MtButtonComponent, MdViewComponent],
  template: `
    <div class="brief-page">
      <header>
        <div>
          <p class="kicker">Brief</p>
          <h1>Workspace brief</h1>
        </div>
        <div class="actions">
          <mt-button size="sm" variant="outlined" [label]="pinned() ? 'Unpin from assemble' : 'Pin to assemble'" (clicked)="pin.emit(!pinned())" />
          <mt-button size="sm" variant="outlined" label="Capture" (clicked)="capture.emit()" />
          <mt-button size="sm" [label]="'Refresh from cards'" (clicked)="refresh.emit()" />
        </div>
      </header>
      @if (brief()?.status === 'stale') {
        <p class="stale">Cards changed since this brief was generated. Refresh to catch up.</p>
      }
      @if (!brief()) {
        <div class="empty mt-state">
          <h3>No brief yet</h3>
          <p>Generate a readable brief from the current cards.</p>
          <mt-button size="sm" label="Generate brief" (clicked)="refresh.emit()" />
        </div>
      } @else {
        <div class="layout">
          <nav>
            @for (heading of headings(); track heading) {
              <button type="button" (click)="jump(heading)">{{ heading }}</button>
            }
          </nav>
          <article>
            <ideate-md [source]="brief()!.bodyMarkdown" />
            @if (cardLinks().length) {
              <div class="card-links">
                @for (card of cardLinks(); track card.id) {
                  <button type="button" (click)="openCard.emit(card)">{{ card.displayId }}</button>
                }
              </div>
            }
          </article>
        </div>
      }
    </div>
  `,
  styles: `
    :host, .brief-page { display: flex; flex-direction: column; height: 100%; min-height: 0; background: var(--mt-surface-card); }
    header { display: flex; justify-content: space-between; gap: 1rem; padding: 0.85rem 1.2rem 0.5rem; }
    .kicker { margin: 0; color: var(--mt-primary); font-weight: 700; font-size: var(--mt-fs-sm); }
    h1 { margin: 0.15rem 0 0; font-size: 1.35rem; }
    .actions { display: flex; gap: 0.4rem; align-items: flex-start; }
    .stale { margin: 0 1.2rem 0.6rem; padding: 0.45rem 0.6rem; border: 1px solid var(--mt-primary); color: var(--mt-text); }
    .layout { display: grid; grid-template-columns: 12rem 1fr; gap: 1rem; padding: 0 1.2rem 1.2rem; min-height: 0; overflow: auto; }
    nav { display: flex; flex-direction: column; gap: 0.25rem; }
    nav button { text-align: left; border: 0; background: transparent; color: var(--mt-text-muted); cursor: pointer; min-height: 2.75rem; }
    article { max-width: 68ch; }
    .card-links { display: flex; flex-wrap: wrap; gap: 0.35rem; margin-top: 0.8rem; }
    .card-links button {
      border: 1px solid var(--mt-surface-border);
      background: var(--mt-surface-card);
      color: var(--mt-primary);
      cursor: pointer;
      min-height: 2.75rem;
      padding: 0 0.55rem;
    }
    .empty { padding: 1.2rem; }
  `,
})
export class BriefPageComponent {
  readonly brief = input<WorkspaceBrief | null>(null);
  readonly cards = input<IdeaObject[]>([]);
  readonly pinned = input(false);
  readonly refresh = output<void>();
  readonly pin = output<boolean>();
  readonly capture = output<void>();
  readonly openCard = output<IdeaObject>();

  headings(): string[] {
    const body = this.brief()?.bodyMarkdown ?? '';
    return [...body.matchAll(/^##\s+(.+)$/gm)].map((m) => m[1].trim());
  }

  jump(heading: string) {
    const nodes = Array.from(document.querySelectorAll('.brief-page h2'));
    nodes.find((n) => n.textContent?.trim() === heading)?.scrollIntoView({ block: 'start' });
  }

  cardLinks(): IdeaObject[] {
    const body = this.brief()?.bodyMarkdown ?? '';
    return this.cards().filter((card) => card.displayId && body.includes(card.displayId));
  }
}
