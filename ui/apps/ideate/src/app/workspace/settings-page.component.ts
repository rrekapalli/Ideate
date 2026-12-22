import { ChangeDetectionStrategy, Component, computed, effect, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { UsageEvent, UsageRollup, PERSONAS, lookupLabel, IdeateApi, WorkspaceSkill, WorkspaceWatch } from '@ideate/api-client';
import { MtButtonComponent, MtTabComponent, MtTabsComponent, type MtAppearancePreference } from '@ideate/ui';
import { AppearanceThemeControlsComponent } from '../core/theme/appearance-theme-controls.component';
import { ThemeService } from '../core/theme/theme.service';

@Component({
  selector: 'ideate-settings-page',
  imports: [FormsModule, AppearanceThemeControlsComponent, MtTabsComponent, MtTabComponent, MtButtonComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page">
      <header class="hero">
        <div class="kicker">
          <span class="id">Settings</span>
          @if (persona()) {
            <span class="pill">{{ lookupLabel(persona()) }}</span>
          }
          @if (branch()) {
            <span class="pill">{{ branch() }}</span>
          }
        </div>
        <div class="hero-row">
          <h1>{{ name() || 'Workspace settings' }}</h1>
        </div>
      </header>

      <mt-tabs [value]="pane()" (valueChange)="pane.set($event + '')">
        <mt-tab value="workspace" label="Workspace">
          <div class="pane stats">
            <section>
              <h2>This workspace</h2>
              <dl>
                <div>
                  <dt>Name</dt>
                  <dd>{{ name() || '—' }}</dd>
                </div>
                <div>
                  <dt>Persona</dt>
                  <dd>
                    <select (change)="onPersona($event)" [attr.aria-label]="'Persona'">
                      @for (p of personas; track p) {
                        <option [value]="p" [selected]="p === persona()">{{ lookupLabel(p) }}</option>
                      }
                    </select>
                    <p class="lead">Evidence stays evidence. This does not write a paper.</p>
                  </dd>
                </div>
                <div>
                  <dt>Active branch</dt>
                  <dd>{{ branch() || '—' }}</dd>
                </div>
                <div>
                  <dt>Clone</dt>
                  <dd class="clone">
                    <label>
                      Name
                      <input [value]="cloneName()" (input)="onCloneName($event)" aria-label="Clone name" />
                    </label>
                    <label>
                      Persona
                      <select (change)="onClonePersona($event)" aria-label="Clone persona">
                        @for (p of personas; track p) {
                          <option [value]="p" [selected]="p === clonePersonaValue()">{{ lookupLabel(p) }}</option>
                        }
                      </select>
                    </label>
                    <mt-button size="sm" variant="outlined" label="Clone workspace" [disabled]="!clonePersonaValue()" (clicked)="submitClone()" />
                    <p class="lead">Copies cards, branches, documents, reports, chat, and files into a new workspace.</p>
                  </dd>
                </div>
                <div>
                  <dt>Delete</dt>
                  <dd class="clone">
                    <mt-button size="sm" variant="outlined" label="Delete workspace" (clicked)="deleteWorkspace.emit()" />
                    <p class="lead">Removes this workspace and everything in it. This cannot be undone.</p>
                  </dd>
                </div>
              </dl>
            </section>
          </div>
        </mt-tab>
        <mt-tab value="ai" label="AI">
          <div class="pane stats">
            <section>
              <h2>Account model</h2>
              <label>Provider <input [(ngModel)]="aiProvider" /></label>
              <label>Model <input [(ngModel)]="aiModel" /></label>
              <label>Ollama URL <input [(ngModel)]="aiBase" /></label>
              <mt-button size="sm" label="Save account AI" (clicked)="saveAccountAi()" />
            </section>
            <section>
              <h2>Workspace override</h2>
              <label>Provider <input [(ngModel)]="wsProvider" /></label>
              <label>Model <input [(ngModel)]="wsModel" /></label>
              <mt-button size="sm" label="Save workspace AI" (clicked)="saveWorkspaceAi()" />
            </section>
            <section>
              <h2>Instructions</h2>
              <textarea [(ngModel)]="instructions" rows="5"></textarea>
              <mt-button size="sm" label="Save instructions" (clicked)="saveInstructions()" />
            </section>
            <section>
              <h2>Compare policy</h2>
              <label>
                <input type="checkbox" [(ngModel)]="compareGenerateAll" />
                Generate every listed compare model
              </label>
              <mt-button size="sm" label="Save compare policy" (clicked)="saveComparePolicy()" />
            </section>
          </div>
        </mt-tab>
        <mt-tab value="skills" label="Skills">
          <div class="pane stats">
            <section>
              <h2>Skills</h2>
              @for (s of skills(); track s.id) {
                <p>
                  <strong>{{ s.name }}</strong> — {{ s.body }}
                  <mt-button size="sm" variant="outlined" [label]="s.enabled ? 'Disable' : 'Enable'" (clicked)="toggleSkill(s)" />
                  <mt-button size="sm" variant="text" label="Delete" (clicked)="removeSkill(s.id)" />
                </p>
              } @empty {
                <p class="lead">No skills yet. Add a markdown procedure, then call it with /skill.</p>
              }
              <label>Name <input [(ngModel)]="skillName" /></label>
              <label>Body <textarea [(ngModel)]="skillBody" rows="3"></textarea></label>
              <mt-button size="sm" label="Add skill" (clicked)="addSkill()" />
            </section>
            <section>
              <h2>Watches</h2>
              @for (w of watches(); track w.id) {
                <p>
                  {{ w.kind }} {{ w.target || '' }}
                  <mt-button size="sm" variant="outlined" [label]="w.enabled ? 'Disable' : 'Enable'" (clicked)="toggleWatch(w)" />
                  <mt-button size="sm" variant="text" label="Delete" (clicked)="removeWatch(w.id)" />
                </p>
              } @empty {
                <p class="lead">No watches yet. Graph review, brief stale, credit, and URL watches queue Review proposals.</p>
              }
              <label>Kind
                <select [(ngModel)]="watchKind">
                  <option value="graph-review">Graph review</option>
                  <option value="brief-stale">Brief stale</option>
                  <option value="credit">Credit threshold</option>
                  <option value="url">URL</option>
                </select>
              </label>
              <label>Target <input [(ngModel)]="watchTarget" /></label>
              <mt-button size="sm" label="Add watch" (clicked)="addWatch()" />
              <mt-button size="sm" variant="outlined" label="Run watches" (clicked)="runWatches()" />
            </section>
            <section>
              <h2>Export and publish</h2>
              <mt-button size="sm" variant="outlined" label="Export workspace zip" (clicked)="exportZip()" />
              <mt-button size="sm" variant="outlined" label="Publish brief view" (clicked)="publishBrief()" />
              <p class="lead">Sharing, email, calendar, and MCP stay gated until auth is turned on. Published views are stored read-only.</p>
            </section>
          </div>
        </mt-tab>
        <mt-tab value="appearance" label="Appearance">
          <div class="pane stats">
            <section>
              <h2>Theme</h2>
              <p class="lead">Color, family, and type apply to this browser. They stay after refresh.</p>
              <div class="theme-wrap">
                <ideate-appearance-theme-controls [preference]="pref" (preferenceChange)="onPreferenceChange($event)" />
              </div>
            </section>
          </div>
        </mt-tab>
        <mt-tab value="usage" label="Usage">
          <div class="pane stats">
            <section>
              <h2>Tokens</h2>
              <div class="metrics">
                <div class="metric">
                  <span class="n">{{ totals().input }}</span>
                  <span class="l">input</span>
                </div>
                <div class="metric">
                  <span class="n">{{ totals().output }}</span>
                  <span class="l">output</span>
                </div>
                <div class="metric">
                  <span class="n">{{ totals().calls }}</span>
                  <span class="l">calls</span>
                </div>
                <div class="metric">
                  <span class="n">{{ rupees(totals().costMinor) }}</span>
                  <span class="l">est. INR</span>
                </div>
                <div class="metric">
                  <span class="n">{{ credits() }}</span>
                  <span class="l">credits</span>
                </div>
              </div>
            </section>
            <section>
              <h2>Account</h2>
              <dl>
                <div>
                  <dt>Credits</dt>
                  <dd>{{ credits() }}</dd>
                </div>
                <div>
                  <dt>Usage this workspace</dt>
                  <dd>{{ rupees(totals().costMinor) }} INR ({{ usageMinor() }} minor)</dd>
                </div>
                <div>
                  <dt>Auth</dt>
                  <dd>Dev bypass is on</dd>
                </div>
              </dl>
            </section>
            <section>
              <h2>All token events</h2>
              @if (events().length === 0) {
                <p class="lead">No AI token events in this workspace yet.</p>
              } @else {
                <table>
                  <thead>
                    <tr>
                      <th>When</th>
                      <th>Model</th>
                      <th>In</th>
                      <th>Out</th>
                      <th>Est. INR</th>
                      <th>Job</th>
                    </tr>
                  </thead>
                  <tbody>
                    @for (row of events(); track row.id) {
                      <tr>
                        <td>{{ when(row.createdAt) }}</td>
                        <td>{{ row.model || row.provider }}</td>
                        <td>{{ row.inputTokens }}</td>
                        <td>{{ row.outputTokens }}</td>
                        <td>{{ rupees(row.estimatedCostMinor) }}</td>
                        <td class="mono">{{ row.jobClass }}</td>
                      </tr>
                    }
                  </tbody>
                </table>
              }
            </section>
          </div>
        </mt-tab>
      </mt-tabs>
    </div>
  `,
  styles: `
    :host { display: flex; flex-direction: column; min-height: 0; height: 100%; }
    .page {
      display: flex;
      flex-direction: column;
      min-height: 0;
      height: 100%;
      overflow: auto;
      background: var(--mt-surface-card, #fff);
    }
    .hero { padding: 0.85rem 1.25rem 0.55rem; }
    .kicker { display: flex; flex-wrap: wrap; gap: 0.4rem; align-items: center; margin-bottom: 0.35rem; }
    .id {
      font-family: var(--font-family-mono, ui-monospace, monospace);
      font-weight: 700;
      color: var(--mt-primary, #10b981);
    }
    .pill {
      font-size: 0.72rem;
      color: var(--mt-text-muted);
      padding: 0.08rem 0.35rem;
      border: 1px solid var(--mt-surface-border, #e5e7eb);
      border-radius: 99px;
    }
    .hero-row { display: flex; gap: 1rem; align-items: flex-start; justify-content: space-between; }
    h1 { margin: 0; font-size: 1.45rem; line-height: 1.25; font-weight: 650; }
    .pane { padding: 0.75rem 1.35rem 1.6rem; max-width: 46rem; }
    .stats { display: flex; flex-direction: column; gap: 1.4rem; max-width: 52rem; }
    .stats h2 {
      margin: 0 0 0.65rem;
      font-size: 0.78rem;
      letter-spacing: 0.04em;
      text-transform: uppercase;
      color: var(--mt-text-muted);
    }
    .lead {
      margin: 0 0 0.85rem;
      font-size: 0.85rem;
      line-height: 1.45;
      color: var(--mt-text-muted);
    }
    dl { display: grid; gap: 0.45rem; margin: 0; }
    dl > div { display: grid; grid-template-columns: 9.5rem 1fr; gap: 0.6rem; font-size: 0.88rem; align-items: baseline; }
    dl > div:has(.clone) { align-items: start; }
    dt { color: var(--mt-text-muted); }
    dd { margin: 0; font-weight: 650; }
    dd select { font: inherit; font-weight: 650; }
    .clone { display: flex; flex-direction: column; align-items: flex-start; gap: 0.45rem; font-weight: 500; }
    .clone label { display: grid; gap: 0.2rem; font-size: 0.75rem; font-weight: 600; color: var(--mt-text-muted); }
    .clone input, .clone select { font: inherit; font-weight: 650; color: var(--mt-text); min-width: 16rem; }
    .clone .lead { margin: 0; }
    .metrics { display: flex; flex-wrap: wrap; gap: 0.7rem; }
    .metric {
      min-width: 6.5rem;
      padding: 0.55rem 0.7rem;
      background: color-mix(in srgb, var(--mt-text) 5%, transparent);
      border-radius: var(--mt-panel-border-radius, 2px);
    }
    .metric .n { display: block; font-size: 1.15rem; font-weight: 700; font-variant-numeric: tabular-nums; }
    .metric .l { font-size: 0.7rem; color: var(--mt-text-muted); text-transform: uppercase; letter-spacing: 0.04em; }
    label { display: grid; gap: 0.2rem; margin: 0.35rem 0; font-size: 0.8rem; }
    input, textarea, select { font: inherit; min-height: 2rem; }
    .theme-wrap {
      padding: 0.85rem 0.95rem;
      border: 1px solid var(--mt-surface-border, #e5e7eb);
      border-radius: var(--mt-panel-border-radius, 2px);
      background: color-mix(in srgb, var(--mt-text) 3%, transparent);
    }
    table { width: 100%; border-collapse: collapse; font-size: 0.8rem; }
    th, td { text-align: left; padding: 0.35rem 0.4rem; border-bottom: 1px solid var(--mt-surface-border, #e5e7eb); }
    th { color: var(--mt-text-muted); font-weight: 600; }
    .mono { font-family: var(--font-family-mono, ui-monospace, monospace); font-size: 0.78rem; word-break: break-all; }
  `,
})
export class SettingsPageComponent {
  private readonly theme = inject(ThemeService);
  private readonly api = inject(IdeateApi);
  readonly name = input('');
  readonly workspaceId = input('');
  readonly persona = input('');
  readonly branch = input('');
  readonly credits = input(0);
  readonly usageMinor = input(0);
  readonly usage = input<UsageRollup | null>(null);
  readonly personaChange = output<string>();
  readonly cloneRequest = output<{ name: string; persona: string }>();
  readonly deleteWorkspace = output<void>();
  readonly pane = signal('workspace');
  readonly cloneName = signal('');
  readonly clonePersonaValue = signal('');
  private cloneNameTouched = false;
  private clonePersonaTouched = false;
  readonly lookupLabel = lookupLabel;
  readonly personas = PERSONAS;
  pref: MtAppearancePreference = this.theme.getLastApplied();
  aiProvider = 'ollama';
  aiModel = '';
  aiBase = '';
  wsProvider = '';
  wsModel = '';
  instructions = '';
  skillName = '';
  skillBody = '';
  watchKind = 'graph-review';
  watchTarget = '';
  compareGenerateAll = false;
  readonly skills = signal<WorkspaceSkill[]>([]);
  readonly watches = signal<WorkspaceWatch[]>([]);

  constructor() {
    effect(() => {
      const next = this.name();
      if (!this.cloneNameTouched) {
        this.cloneName.set(next ? `${next} copy` : '');
      }
    });
    effect(() => {
      const next = this.persona();
      if (!this.clonePersonaTouched && next) {
        this.clonePersonaValue.set(next);
      }
    });
    effect(() => {
      const id = this.workspaceId();
      if (id) {
        this.loadHarness(id);
      }
    });
  }

  private loadHarness(id: string) {
    this.api.accountAiSettings().subscribe((s) => {
      this.aiProvider = s.provider || 'ollama';
      this.aiModel = s.model || '';
      this.aiBase = s.ollamaBaseUrl || '';
    });
    this.api.workspaceAiSettings(id).subscribe((s) => {
      this.wsProvider = s['provider'] || '';
      this.wsModel = s['model'] || '';
    });
    this.api.instructions(id).subscribe((s) => this.instructions = s.instructions || '');
    this.api.skills(id).subscribe((s) => this.skills.set(s));
    this.api.watches(id).subscribe((w) => this.watches.set(w));
    this.api.comparePolicy(id).subscribe((p) => this.compareGenerateAll = !!p.generateAll);
  }

  saveComparePolicy() {
    const id = this.workspaceId();
    if (!id) return;
    this.api.saveComparePolicy(id, this.compareGenerateAll).subscribe();
  }

  saveAccountAi() {
    this.api.saveAccountAiSettings({ provider: this.aiProvider, model: this.aiModel, ollamaBaseUrl: this.aiBase }).subscribe();
  }

  saveWorkspaceAi() {
    const id = this.workspaceId();
    if (!id) return;
    this.api.saveWorkspaceAiSettings(id, { provider: this.wsProvider, model: this.wsModel }).subscribe();
  }

  saveInstructions() {
    const id = this.workspaceId();
    if (!id) return;
    this.api.saveInstructions(id, this.instructions).subscribe();
  }

  addSkill() {
    const id = this.workspaceId();
    if (!id || !this.skillName.trim()) return;
    this.api.saveSkill(id, { name: this.skillName, body: this.skillBody }).subscribe(() => {
      this.skillName = '';
      this.skillBody = '';
      this.api.skills(id).subscribe((s) => this.skills.set(s));
    });
  }

  addWatch() {
    const id = this.workspaceId();
    if (!id) return;
    this.api.saveWatch(id, { kind: this.watchKind, target: this.watchTarget }).subscribe(() => {
      this.api.watches(id).subscribe((w) => this.watches.set(w));
    });
  }

  toggleSkill(skill: WorkspaceSkill) {
    const id = this.workspaceId();
    if (!id) return;
    this.api.updateSkill(id, skill.id, { enabled: !skill.enabled }).subscribe(() => {
      this.api.skills(id).subscribe((s) => this.skills.set(s));
    });
  }

  removeSkill(skillId: string) {
    const id = this.workspaceId();
    if (!id) return;
    this.api.deleteSkill(id, skillId).subscribe(() => {
      this.api.skills(id).subscribe((s) => this.skills.set(s));
    });
  }

  toggleWatch(watch: WorkspaceWatch) {
    const id = this.workspaceId();
    if (!id) return;
    this.api.updateWatch(id, watch.id, !watch.enabled).subscribe(() => {
      this.api.watches(id).subscribe((w) => this.watches.set(w));
    });
  }

  removeWatch(watchId: string) {
    const id = this.workspaceId();
    if (!id) return;
    this.api.deleteWatch(id, watchId).subscribe(() => {
      this.api.watches(id).subscribe((w) => this.watches.set(w));
    });
  }

  runWatches() {
    const id = this.workspaceId();
    if (!id) return;
    this.api.runWatches(id).subscribe();
  }

  exportZip() {
    const id = this.workspaceId();
    if (!id) return;
    this.api.exportWorkspaceZip(id).subscribe((blob) => {
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'ideate-workspace.zip';
      a.click();
      URL.revokeObjectURL(url);
    });
  }

  publishBrief() {
    const id = this.workspaceId();
    if (!id) return;
    this.api.brief(id).subscribe((b) => {
      this.api.publish(id, 'brief', b?.bodyMarkdown || '').subscribe();
    });
  }

  readonly events = computed<UsageEvent[]>(() => this.usage()?.recent ?? []);

  readonly totals = computed(() => {
    const rows = this.events();
    const fromRows = {
      input: rows.reduce((s, r) => s + (r.inputTokens || 0), 0),
      output: rows.reduce((s, r) => s + (r.outputTokens || 0), 0),
      calls: rows.length,
      costMinor: rows.reduce((s, r) => s + (r.estimatedCostMinor || 0), 0),
    };
    const rollup = this.usage();
    return {
      input: rollup?.inputTokens ?? fromRows.input,
      output: rollup?.outputTokens ?? fromRows.output,
      calls: rollup?.calls ?? fromRows.calls,
      costMinor: rollup?.estimatedCostMinorInr ?? fromRows.costMinor,
    };
  });

  onPreferenceChange(next: MtAppearancePreference): void {
    this.pref = this.theme.setAppearance(next);
  }

  onPersona(ev: Event): void {
    const next = (ev.target as HTMLSelectElement).value;
    if (next && next !== this.persona()) {
      this.personaChange.emit(next);
    }
  }

  onCloneName(ev: Event): void {
    this.cloneNameTouched = true;
    this.cloneName.set((ev.target as HTMLInputElement).value);
  }

  onClonePersona(ev: Event): void {
    this.clonePersonaTouched = true;
    this.clonePersonaValue.set((ev.target as HTMLSelectElement).value);
  }

  submitClone(): void {
    const persona = this.clonePersonaValue();
    if (!persona) {
      return;
    }
    this.cloneRequest.emit({ name: this.cloneName().trim(), persona });
  }

  rupees(minor: number): string {
    return ((minor || 0) / 100).toFixed(2);
  }

  when(raw?: string): string {
    if (!raw) return '—';
    const d = new Date(raw);
    if (Number.isNaN(d.getTime())) return raw;
    return d.toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
  }
}
