import { Component, inject, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MtButtonComponent } from '@ideate/ui';
import { IdeateApi } from '@ideate/api-client';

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
      <input type="file" accept=".json,.txt,.md" (change)="onFile($event)" />
      @if (proposal(); as p) {
        <p>{{ p.threads.length }} talks proposed for “{{ p.workspaceHint }}”.</p>
        <ul>
          @for (t of p.threads; track t.title) {
            <li>{{ t.title }}</li>
          }
        </ul>
        <mt-button size="sm" label="Confirm import" (clicked)="confirm()" />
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
  `,
})
export class ImportWizardComponent {
  private readonly api = inject(IdeateApi);
  readonly closed = output<void>();
  readonly imported = output<string>();
  source = 'chatgpt';
  payload = '';
  readonly proposal = signal<{ importJobId: string; threads: { title: string }[]; workspaceHint: string } | null>(null);
  readonly error = signal('');

  onFile(ev: Event) {
    const file = (ev.target as HTMLInputElement).files?.[0];
    if (!file) return;
    file.text().then((text) => {
      this.payload = text;
      this.api.proposeImport(this.source, text).subscribe({
        next: (p) => this.proposal.set(p),
        error: () => this.error.set('Could not read that export.'),
      });
    });
  }

  confirm() {
    const p = this.proposal();
    if (!p) return;
    this.api.createWorkspace(p.workspaceHint || 'Imported talks', 'researcher').subscribe({
      next: (ws) => {
        this.api.applyImport(ws.id, p.importJobId, ws.mainstreamBranchId).subscribe({
          next: () => this.imported.emit(ws.id),
          error: () => this.error.set('Import apply failed.'),
        });
      },
      error: () => this.error.set('Could not create a workspace for the import.'),
    });
  }
}
