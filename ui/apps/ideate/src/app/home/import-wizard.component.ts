import { Component, inject, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MtButtonComponent } from '@ideate/ui';
import { IdeateApi, PERSONAS, Persona, lookupLabel } from '@ideate/api-client';
import { concatMap, from, last, of } from 'rxjs';

@Component({
  selector: 'ideate-import-wizard',
  imports: [FormsModule, MtButtonComponent],
  template: `
    <div class="import-wizard home-panel">
      <h2>Import a chat export</h2>
      <p class="lead">ChatGPT, Claude, or Copilot files. Gemini only when you provide a file. Review the proposed talks before they land.</p>
      <label>Source
        <select [(ngModel)]="source">
          <option value="chatgpt">ChatGPT</option>
          <option value="claude">Claude</option>
          <option value="copilot">Copilot</option>
          <option value="gemini">Gemini</option>
        </select>
      </label>
      <label>Persona
        <select [(ngModel)]="persona">
          <option value="">Choose a lens</option>
          @for (p of personas; track p) {
            <option [value]="p">{{ lookupLabel(p) }}</option>
          }
        </select>
      </label>
      <label>
        <input type="checkbox" [(ngModel)]="splitWorkspaces" />
        One workspace per selected talk
      </label>
      <input type="file" accept=".json,.txt,.md" (change)="onFile($event)" />
      @if (proposal(); as p) {
        <p>{{ selectedCount() }} of {{ p.threads.length }} talks selected for “{{ p.workspaceHint }}”.</p>
        <ul>
          @for (t of p.threads; track t.title) {
            <li>
              <label>
                <input type="checkbox" [checked]="isSelected(t.title)" (change)="toggleThread(t.title)" />
                {{ t.title }}
              </label>
            </li>
          }
        </ul>
        <mt-button size="sm" label="Confirm import" [disabled]="!canConfirm()" (clicked)="confirm()" />
      }
      @if (error()) {
        <p class="err">{{ error() }}</p>
      }
      <mt-button size="sm" variant="text" label="Close" (clicked)="closed.emit()" />
    </div>
  `,
  styles: `
    .import-wizard { padding: 0.9rem 1rem; border: 1px solid var(--mt-surface-border); background: var(--mt-surface-card); display: grid; gap: 0.5rem; }
    .lead, .err { margin: 0; color: var(--mt-text-muted); }
    .err { color: var(--mt-danger, #b91c1c); }
    label { display: grid; gap: 0.2rem; }
    ul { margin: 0; padding-left: 0; list-style: none; display: grid; gap: 0.25rem; }
    li label { display: flex; gap: 0.4rem; align-items: center; min-height: 2.75rem; }
  `,
})
export class ImportWizardComponent {
  private readonly api = inject(IdeateApi);
  readonly closed = output<void>();
  readonly imported = output<string>();
  readonly personas = PERSONAS;
  readonly lookupLabel = lookupLabel;
  source = 'chatgpt';
  persona: Persona | '' = '';
  splitWorkspaces = false;
  payload = '';
  readonly selected = signal<string[]>([]);
  readonly proposal = signal<{ importJobId: string; threads: { title: string }[]; workspaceHint: string } | null>(null);
  readonly error = signal('');

  onFile(ev: Event) {
    const file = (ev.target as HTMLInputElement).files?.[0];
    if (!file) {
      this.error.set('Choose an export file first.');
      return;
    }
    file.text().then((text) => {
      this.payload = text;
      this.api.proposeImport(this.source, text).subscribe({
        next: (p) => {
          this.proposal.set(p);
          this.selected.set(p.threads.map((t) => t.title));
          this.error.set('');
        },
        error: () => this.error.set('Could not read that export.'),
      });
    });
  }

  isSelected(title: string): boolean {
    return this.selected().includes(title);
  }

  toggleThread(title: string) {
    this.selected.update((cur) => cur.includes(title) ? cur.filter((t) => t !== title) : [...cur, title]);
  }

  selectedCount(): number {
    return this.selected().length;
  }

  canConfirm(): boolean {
    return !!this.persona && this.selected().length > 0 && !!this.proposal();
  }

  confirm() {
    const p = this.proposal();
    const persona = this.persona;
    if (!p || !persona || this.selected().length === 0) {
      this.error.set('Choose a lens and at least one talk.');
      return;
    }
    const titles = this.selected();
    if (!this.splitWorkspaces) {
      this.api.createWorkspace(p.workspaceHint || 'Imported talks', persona).subscribe({
        next: (ws) => {
          this.api.applyImport(ws.id, p.importJobId, ws.mainstreamBranchId, titles).subscribe({
            next: () => this.imported.emit(ws.id),
            error: () => this.error.set('Import apply failed.'),
          });
        },
        error: () => this.error.set('Could not create a workspace for the import.'),
      });
      return;
    }
    from(titles).pipe(
      concatMap((title) => this.api.createWorkspace(title, persona).pipe(
        concatMap((ws) => this.api.applyImport(ws.id, p.importJobId, ws.mainstreamBranchId, [title]).pipe(
          concatMap(() => of(ws.id)),
        )),
      )),
      last(),
    ).subscribe({
      next: (id) => this.imported.emit(id),
      error: () => this.error.set('Import apply failed.'),
    });
  }
}
