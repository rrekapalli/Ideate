import { Component, ElementRef, computed, inject, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { MtButtonComponent, MtConfirm, MtIconComponent, MtTableComponent } from '@ideate/ui';
import { IdeateApi, PERSONAS, Persona, WorkspaceSummary, lookupLabel, personaIcon } from '@ideate/api-client';
import { catchError, forkJoin, of, retry, switchMap, timer } from 'rxjs';
import { ShellContextService } from '../core/shell/shell-context.service';
import { ImportWizardComponent } from './import-wizard.component';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'ideate-home',
  imports: [FormsModule, RouterLink, MtButtonComponent, MtIconComponent, MtTableComponent, ImportWizardComponent],
  template: `
    <div class="page">
      <div class="scroll">
        <div class="inner">
          <header class="hero">
            <div>
              <p class="kicker">Home</p>
              <h1>Continue a thought</h1>
              <p class="lead">Open a workspace and keep growing the graph, or start a new one from a question. Pick a lens before you send.</p>
            </div>
            <div class="hero-actions">
              <mt-button size="sm" variant="text" icon="refresh" [label]="'Refresh'" (clicked)="reload()" />
              <mt-button size="sm" variant="outlined" label="Import chat" (clicked)="importOpen.set(true)" />
              <a routerLink="/profile">Profile</a>
              <mt-button size="sm" icon="add" [label]="'New workspace'" (clicked)="focusComposer()" />
            </div>
          </header>

          @if (error()) {
            <p class="err">{{ error() }}</p>
            <mt-button size="sm" variant="outlined" label="Retry" (clicked)="reload()" />
          }

          @if (importOpen()) {
            <ideate-import-wizard (closed)="importOpen.set(false)" (imported)="openImported($event)" />
          }

          <section class="home-panel panel">
            <h2>Clusters</h2>
            <div class="persona-filters">
              <button type="button" class="chip" [class.on]="clusterFilter() === 'all'" (click)="clusterFilter.set('all')">All folders</button>
              @for (c of clusters(); track c.id) {
                <button type="button" class="chip" [class.on]="clusterFilter() === c.id" (click)="clusterFilter.set(c.id)">{{ c.name }}</button>
                <button type="button" class="chip" (click)="renameCluster(c)">Rename</button>
                <button type="button" class="chip" (click)="removeCluster(c.id)">Delete</button>
              }
              <input [(ngModel)]="clusterName" aria-label="New folder name" placeholder="Folder name" />
              <button type="button" class="chip" (click)="addCluster()">New folder</button>
            </div>
          </section>

          <div class="lists">
            <section class="home-panel panel">
              <h2>Continue</h2>
              @if (recent().length === 0) {
                <p class="muted">No workspace yet. Ask a question below to start one.</p>
              } @else {
                <ul class="cards">
                  @for (ws of recent(); track ws.id) {
                    <li>
                      <button type="button" class="ws-card" (click)="open(ws)">
                        <span class="ws-card-top">
                          <mt-icon [name]="personaIcon(ws.persona)" [size]="14" [style.color]="'var(--ideate-persona-' + ws.persona + ')'" />
                          <span class="ws-name">{{ ws.name }}</span>
                        </span>
                        <span class="meta">{{ lookupLabel(ws.persona) }} · {{ ws.objectCount }} cards · {{ statusOf(ws) }}</span>
                      </button>
                    </li>
                  }
                </ul>
              }
            </section>
            <section class="home-panel panel">
              <h2>Needs attention</h2>
              @if (attention().length === 0) {
                <p class="muted">No open problems.</p>
              } @else {
                <ul class="cards">
                  @for (ws of attention(); track ws.id) {
                    <li>
                      <button type="button" class="ws-card" (click)="open(ws)">
                        <span class="ws-name">{{ ws.name }}</span>
                        <span class="meta">{{ ws.problemCount }} problems · {{ lookupLabel(ws.persona) }}</span>
                      </button>
                    </li>
                  }
                </ul>
              }
            </section>
          </div>

          <section class="home-panel panel table-panel">
            <div class="section-head">
              <h2>{{ filter() === 'all' ? 'All workspaces' : lookupLabel(filter()) + ' workspaces' }}</h2>
              <div class="persona-filters">
                <button type="button" class="chip" [class.on]="filter() === 'all'" (click)="filter.set('all')">All</button>
                @for (p of personas; track p) {
                  <button type="button" class="chip" [class.on]="filter() === p" (click)="filter.set(p)">
                    <mt-icon [name]="personaIcon(p)" [size]="12" [style.color]="'var(--ideate-persona-' + p + ')'" />
                    {{ lookupLabel(p) }}
                    <span class="count">{{ countByPersona()[p] }}</span>
                  </button>
                }
              </div>
            </div>
            <mt-table
              [columns]="columns"
              [value]="tableRows()"
              [actions]="true"
              dataKey="id"
              emptyMessage="No workspaces yet. Ask a question below to create one."
            >
              <ng-template #actions let-row>
                <div class="row-actions">
                  <select
                    class="cluster-assign"
                    aria-label="Folder"
                    (change)="assignRowCluster(row['id'], $event)"
                  >
                    <option value="" [selected]="!clusterOf(row['id'])">No folder</option>
                    @for (c of clusters(); track c.id) {
                      <option [value]="c.id" [selected]="clusterOf(row['id']) === c.id">{{ c.name }}</option>
                    }
                  </select>
                  <mt-button size="sm" [label]="'Open'" (clicked)="openById(row['id'])" />
                  <mt-button size="sm" variant="text" icon="recycle_bin" [label]="'Delete'" (clicked)="removeById(row['id'])" />
                </div>
              </ng-template>
            </mt-table>
          </section>
        </div>
      </div>

      <div class="dock">
        <div class="composer home-panel">
          <div class="composer-meta">
            <div>
              <p class="composer-kicker">Start a workspace</p>
              <p class="composer-lead">Which lens is this project? You must choose one.</p>
            </div>
            @if (busy()) {
              <span class="status">Creating workspace…</span>
            }
          </div>
          <div class="persona-pick" role="radiogroup" aria-label="Persona">
            @for (p of personas; track p) {
              <button
                type="button"
                class="chip"
                role="radio"
                [attr.aria-checked]="persona === p"
                [class.on]="persona === p"
                (click)="persona = p"
              >
                <mt-icon [name]="personaIcon(p)" [size]="12" [style.color]="'var(--ideate-persona-' + p + ')'" />
                {{ lookupLabel(p) }}
              </button>
            }
          </div>
          @if (rows().length === 0) {
            <div class="sparks">
              @for (s of sparks; track s) {
                <button type="button" class="spark" [disabled]="busy()" (click)="useSpark(s)">{{ s }}</button>
              }
            </div>
          }
          <div class="box" [class.busy]="busy()">
            <textarea
              #prompt
              rows="2"
              [(ngModel)]="draft"
              [disabled]="busy()"
              placeholder="Ask a question to start a workspace…"
              (keydown)="onPromptKey($event)"
              (input)="growPrompt()"
            ></textarea>
            <mt-button
              size="sm"
              icon="send"
              [label]="'Send'"
              [disabled]="busy() || !canStart()"
              (clicked)="startFromPrompt()"
            />
            <mt-button
              size="sm"
              variant="outlined"
              [label]="'Prompt Builder'"
              [disabled]="busy() || !canStart()"
              (clicked)="startFromPrompt(true)"
            />
          </div>
          <p class="composer-hint">
            Enter to create · Shift+Enter for a new line.
            @if (persona) {
              A new {{ lookupLabel(persona) }} workspace is named from your question.
            } @else {
              Choose a lens first. Nothing is pre-selected.
            }
          </p>
        </div>
      </div>
    </div>
  `,
  styles: `
    :host {
      display: flex; flex-direction: column; flex: 1; min-height: 0; height: 100%; overflow: hidden;
      background: var(--mt-surface-ground, var(--surface-ground, #f3f5f8));
      color: var(--mt-text, var(--text-color));
    }
    .page {
      display: flex; flex-direction: column; flex: 1; min-height: 0; height: 100%;
      background: var(--mt-surface-ground, var(--surface-ground, #f3f5f8));
    }
    .scroll { flex: 1; min-height: 0; overflow: auto; }
    .inner { max-width: 76rem; margin: 0 auto; padding: 0.75rem 1rem 1rem; }
    .hero { display: flex; justify-content: space-between; gap: 0.75rem; align-items: flex-start; margin-bottom: 0.7rem; }
    .hero-actions { display: flex; gap: 0.3rem; align-items: center; }
    .kicker {
      margin: 0 0 0.15rem; font-size: 0.72rem; font-weight: 700; letter-spacing: 0.06em;
      text-transform: uppercase; color: var(--mt-primary, #10b981);
    }
    h1, h2 { margin: 0; }
    h1 { font-size: 1.25rem; font-weight: 700; letter-spacing: -0.02em; line-height: 1.2; }
    h2 {
      font-size: 0.72rem; font-weight: 700; letter-spacing: 0.05em; text-transform: uppercase;
      color: var(--mt-text-muted);
    }
    .lead { margin: 0.2rem 0 0; color: var(--mt-text-muted); font-size: var(--mt-fs-sm); max-width: 40rem; }
    .err { color: var(--mt-severity-danger); margin: 0 0 0.5rem; font-size: var(--mt-fs-sm); }
    .muted { margin: 0.25rem 0 0; font-size: var(--mt-fs-sm); color: var(--mt-text-muted); }

    .lists { display: grid; grid-template-columns: 1fr 1fr; gap: 0.45rem; margin-bottom: 0.55rem; }
    @media (max-width: 40rem) { .lists { grid-template-columns: 1fr; } }
    .panel {
      border: 1px solid var(--mt-surface-border, var(--surface-border));
      background: var(--mt-surface-card, var(--surface-card, #fff));
      border-radius: var(--mt-panel-border-radius, 1px);
      padding: 0.5rem 0.55rem 0.55rem;
      min-width: 0;
    }
    .table-panel { padding-bottom: 0.35rem; }
    .section-head { display: flex; flex-direction: column; gap: 0.4rem; margin-bottom: 0.45rem; }
    .persona-filters, .persona-pick, .sparks { display: flex; flex-wrap: wrap; gap: 0.25rem; }
    .chip, .spark {
      display: inline-flex; align-items: center; gap: 0.28rem;
      border: 1px solid var(--surface-border); background: transparent; color: inherit;
      font: inherit; font-size: var(--mt-fs-sm); cursor: pointer;
      padding: 0.12rem 0.45rem; border-radius: var(--mt-panel-border-radius, 1px);
    }
    .chip:hover, .spark:hover { border-color: var(--mt-primary, #10b981); color: var(--mt-primary, #10b981); }
    .chip.on {
      border-color: color-mix(in srgb, var(--mt-primary, #10b981) 50%, var(--surface-border));
      background: color-mix(in srgb, var(--mt-primary, #10b981) 12%, transparent);
      font-weight: 650;
    }
    .chip .count { color: var(--mt-text-muted); font-variant-numeric: tabular-nums; }
    .cards { list-style: none; margin: 0.35rem 0 0; padding: 0; display: flex; flex-direction: column; gap: 0.3rem; }
    .ws-card {
      width: 100%; text-align: left; cursor: pointer; color: inherit; font: inherit;
      border: 1px solid transparent; border-radius: var(--mt-panel-border-radius, 1px);
      background: var(--surface-ground, var(--mt-surface-ground));
      padding: 0.45rem 0.55rem;
    }
    .ws-card:hover {
      background: var(--surface-hover, var(--mt-surface-hover));
      border-color: var(--surface-border, var(--mt-surface-border));
    }
    .ws-card-top { display: flex; align-items: center; gap: 0.35rem; }
    .ws-name { font-weight: 650; }
    .meta { display: block; margin-top: 0.12rem; font-size: var(--mt-fs-sm); color: var(--mt-text-muted); text-transform: capitalize; }
    .row-actions { display: flex; gap: 0.3rem; align-items: center; }
    .cluster-assign { min-height: 1.85rem; font: inherit; max-width: 8.5rem; }

    .dock {
      flex-shrink: 0;
      background: var(--mt-surface-card, var(--surface-card, #fff));
      border-top: 1px solid var(--mt-surface-border, var(--surface-border));
      padding: 0.7rem 1rem 0.8rem;
      display: flex;
      justify-content: center;
    }
    .composer {
      width: min(46rem, 92%);
      margin: 0 auto;
      padding: 0.7rem 0.85rem 0.65rem;
      border: 1px solid var(--mt-surface-border, var(--surface-border));
      border-radius: var(--mt-panel-border-radius, 1px);
      background: var(--mt-subtle-surface, color-mix(in srgb, var(--mt-text) 4%, var(--mt-surface-card, #fff)));
    }
    .composer-meta { display: flex; justify-content: space-between; align-items: flex-start; gap: 0.65rem; margin-bottom: 0.45rem; }
    .composer-kicker {
      margin: 0; font-size: 0.72rem; font-weight: 700; letter-spacing: 0.05em;
      text-transform: uppercase; color: var(--mt-primary, #10b981);
    }
    .composer-lead { margin: 0.15rem 0 0; font-size: var(--mt-fs-sm); color: var(--mt-text-muted); }
    .composer .chip { padding: 0.18rem 0.55rem; gap: 0.35rem; }
    .persona-pick { gap: 0.3rem; margin-bottom: 0.45rem; }
    .status { font-size: var(--mt-fs-sm); color: var(--mt-primary, #10b981); font-weight: 650; }
    .sparks { margin-bottom: 0.45rem; gap: 0.3rem; }
    .spark { max-width: 100%; padding: 0.18rem 0.55rem; }
    .box {
      display: flex; align-items: flex-end; gap: 0.45rem;
      border: 1px solid var(--mt-surface-border, var(--surface-border));
      border-radius: var(--mt-panel-border-radius, 1px);
      padding: 0.4rem 0.4rem 0.4rem 0.65rem;
      background: var(--mt-surface-card, var(--surface-card, #fff));
    }
    .box.busy { opacity: 0.72; }
    textarea {
      flex: 1; min-width: 0; border: 0; resize: none; outline: none;
      background: transparent; color: inherit; font: inherit;
      min-height: 2.5rem; max-height: 9rem; line-height: 1.45; padding: 0.3rem 0;
    }
    .composer-hint { margin: 0.4rem 0 0; text-align: center; font-size: 0.7rem; color: var(--mt-text-muted); }
  `,
})
export class HomeComponent {
  private readonly api = inject(IdeateApi);
  private readonly router = inject(Router);
  private readonly shell = inject(ShellContextService);
  private readonly confirm = inject(MtConfirm);
  private readonly promptEl = viewChild<ElementRef<HTMLTextAreaElement>>('prompt');
  readonly personas = PERSONAS;
  readonly lookupLabel = lookupLabel;
  readonly personaIcon = personaIcon;
  readonly sparks = [
    'Why does ice float on water?',
    'How can a steel ship float?',
    'What is pgvector useful for in search?',
  ];
  readonly rows = signal<WorkspaceSummary[]>([]);
  readonly credits = signal<number | null>(null);
  readonly error = signal('');
  readonly filter = signal<'all' | Persona>('all');
  readonly clusterFilter = signal<'all' | string>('all');
  readonly busy = signal(false);
  readonly importOpen = signal(false);
  readonly clusters = signal<{ id: string; name: string }[]>([]);
  clusterName = '';
  draft = '';
  persona: Persona | '' = '';
  readonly columns = [
    { field: 'name', header: 'Name' },
    { field: 'persona', header: 'Persona', width: '6.5rem' },
    { field: 'status', header: 'Status', width: '6.5rem' },
    { field: 'objects', header: 'Objects', width: '4.8rem' },
    { field: 'branches', header: 'Branches', width: '5rem' },
    { field: 'docs', header: 'Docs', width: '3.8rem' },
    { field: 'updated', header: 'Updated', width: '9.5rem' },
  ];

  readonly countByPersona = computed(() => {
    const counts = Object.fromEntries(PERSONAS.map((p) => [p, 0])) as Record<Persona, number>;
    for (const ws of this.rows()) counts[ws.persona] += 1;
    return counts;
  });
  readonly recent = computed(() => this.rows().slice(0, 5));
  readonly attention = computed(() => this.rows().filter((w) => w.problemCount > 0).slice(0, 5));
  readonly filtered = computed(() => {
    const f = this.filter();
    const cluster = this.clusterFilter();
    return this.rows().filter((w) => {
      if (f !== 'all' && w.persona !== f) return false;
      if (cluster !== 'all' && (w.clusterId || '') !== cluster) return false;
      return true;
    });
  });
  readonly tableRows = computed(() =>
    this.filtered().map((ws) => ({
      id: ws.id,
      name: ws.name,
      persona: lookupLabel(ws.persona),
      status: this.statusOf(ws),
      objects: ws.objectCount,
      branches: ws.branchCount,
      docs: ws.documentCount,
      updated: this.activityLabel(ws),
    })),
  );

  constructor() {
    this.shell.showHomeDashboard();
    this.reload();
    this.shell.requestCreateWorkspace.subscribe(() => this.focusComposer());
    this.shell.workspacesChanged.subscribe(() => this.reload());
  }

  canStart(): boolean {
    return !!this.draft.trim() && !!this.persona;
  }

  reload(): void {
    this.error.set('');
    forkJoin({
      rows: this.api.dashboard().pipe(retry({ count: 3, delay: (_err, retryCount) => timer(350 * retryCount) })),
      credits: this.api.credits().pipe(
        catchError(() => of({ accountId: '', plan: '', balance: 0 })),
      ),
    }).subscribe({
      next: ({ rows, credits }) => {
        this.rows.set(rows);
        this.credits.set(credits.balance);
        this.shell.credits.set(credits.balance);
        this.shell.usageMinor.set(rows.reduce((n, w) => n + w.usageMinor, 0));
        this.error.set('');
        this.api.clusters().pipe(retry({ count: 2, delay: (_err, retryCount) => timer(350 * retryCount) }))
          .subscribe((c) => this.clusters.set(c));
      },
      error: (err) => this.error.set(err?.error?.error ?? 'Could not load workspaces.'),
    });
  }

  focusComposer(): void {
    queueMicrotask(() => this.promptEl()?.nativeElement.focus());
  }

  useSpark(text: string): void {
    this.draft = text;
    this.growPrompt();
    this.focusComposer();
  }

  onPromptKey(ev: KeyboardEvent): void {
    if (ev.key === 'Enter' && !ev.shiftKey) {
      ev.preventDefault();
      this.startFromPrompt();
    }
  }

  growPrompt(): void {
    const el = this.promptEl()?.nativeElement;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 128)}px`;
  }

  startFromPrompt(builder = false): void {
    const question = this.draft.trim();
    if (!question || this.busy()) return;
    if (!this.persona) {
      this.error.set('Choose a lens before starting a workspace.');
      return;
    }
    this.busy.set(true);
    this.error.set('');
    const name = nameFromQuestion(question);
    const persona = this.persona;
    this.api
      .createWorkspace(name, persona)
      .pipe(
        switchMap((ws) =>
          this.api.turn(ws.id, { content: question, mode: builder ? 'prompt-builder' : 'explore' }).pipe(
            catchError(() => of(null)),
            switchMap(() => of(ws)),
          ),
        ),
      )
      .subscribe({
        next: (ws) => {
          this.busy.set(false);
          this.draft = '';
          this.shell.workspacesChanged.next();
          if (builder) {
            sessionStorage.setItem('ideate.builderDraft', question);
          }
          void this.router.navigate(['/workspaces', ws.id]);
        },
        error: (err) => {
          this.busy.set(false);
          this.error.set(err?.error?.error ?? 'Could not create workspace');
        },
      });
  }

  open(ws: WorkspaceSummary): void {
    void this.router.navigate(['/workspaces', ws.id]);
  }

  openImported(id: string): void {
    this.importOpen.set(false);
    void this.router.navigate(['/workspaces', id]);
  }

  addCluster(): void {
    const name = this.clusterName.trim();
    if (!name) return;
    this.api.saveCluster(name).subscribe(() => {
      this.clusterName = '';
      this.api.clusters().subscribe((c) => this.clusters.set(c));
    });
  }

  renameCluster(cluster: { id: string; name: string }): void {
    const name = this.clusterName.trim() || cluster.name;
    if (!name || name === cluster.name) return;
    this.api.renameCluster(cluster.id, name).subscribe(() => {
      this.clusterName = '';
      this.api.clusters().subscribe((c) => this.clusters.set(c));
    });
  }

  removeCluster(clusterId: string): void {
    this.api.deleteCluster(clusterId).subscribe(() => {
      if (this.clusterFilter() === clusterId) this.clusterFilter.set('all');
      this.reload();
    });
  }

  clusterOf(id: unknown): string {
    return this.rows().find((w) => w.id === id)?.clusterId || '';
  }

  assignRowCluster(id: unknown, ev: Event): void {
    const workspaceId = String(id ?? '');
    const clusterId = (ev.target as HTMLSelectElement).value;
    if (!workspaceId) return;
    this.api.assignCluster(workspaceId, clusterId).subscribe(() => this.reload());
  }

  openById(id: unknown): void {
    const ws = this.rows().find((w) => w.id === id);
    if (ws) this.open(ws);
  }

  removeById(id: unknown): void {
    const ws = this.rows().find((w) => w.id === id);
    if (!ws) return;
    this.confirm.confirm({
      header: 'Delete workspace?',
      message: `Delete “${ws.name}”? Cards, documents, and history in this workspace will be removed. This cannot be undone.`,
      acceptLabel: 'Delete',
      rejectLabel: 'Cancel',
      danger: true,
      accept: () => {
        this.api.deleteWorkspace(ws.id).subscribe({
          next: () => {
            this.shell.workspacesChanged.next();
            this.reload();
          },
          error: (err) => this.error.set(err?.error?.error ?? 'Could not delete workspace'),
        });
      },
    });
  }

  statusOf(ws: WorkspaceSummary): string {
    if (ws.problemCount > 0) return 'Needs review';
    if (ws.objectCount === 0) return 'Empty';
    if (ws.lastActivity) return 'Active';
    return 'Ready';
  }

  activityLabel(ws: WorkspaceSummary): string {
    const raw = ws.lastActivity || ws.createdAt;
    if (!raw) return '—';
    return new Date(raw).toLocaleString();
  }
}

function nameFromQuestion(question: string): string {
  const trimmed = question.replace(/\s+/g, ' ').trim().replace(/[?!.]+$/, '');
  if (!trimmed) return 'New workspace';
  if (trimmed.length <= 48) return trimmed;
  return `${trimmed.slice(0, 47).trim()}…`;
}
