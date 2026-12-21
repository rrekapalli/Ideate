import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { MtButtonComponent, type MtAppearancePreference } from '@ideate/ui';
import { IdeateApi } from '@ideate/api-client';
import { AppearanceThemeControlsComponent } from '../core/theme/appearance-theme-controls.component';
import { ThemeService } from '../core/theme/theme.service';

@Component({
  selector: 'ideate-profile-page',
  imports: [FormsModule, RouterLink, MtButtonComponent, AppearanceThemeControlsComponent],
  template: `
    <div class="profile-page">
      <header>
        <p class="kicker">Profile</p>
        <h1>Account and appearance</h1>
        <p class="lead">Theme, frosted glass, and defaults live here. Workspace Settings still keep a shortcut.</p>
      </header>
      <section class="home-panel">
        <h2>Appearance</h2>
        <ideate-appearance-theme-controls [preference]="pref" (preferenceChange)="onPref($event)" />
      </section>
      <section class="home-panel">
        <h2>Account</h2>
        <dl>
          <div><dt>Name</dt><dd>{{ me()?.displayName || '—' }}</dd></div>
          <div><dt>Email</dt><dd>{{ me()?.email || '—' }}</dd></div>
          <div><dt>Credits</dt><dd>{{ credits() }}</dd></div>
        </dl>
        <mt-button size="sm" variant="outlined" label="Export account zip" (clicked)="exportZip()" />
      </section>
      <section class="home-panel">
        <h2>Defaults</h2>
        <label>Provider <input [(ngModel)]="provider" /></label>
        <label>Model <input [(ngModel)]="model" /></label>
        <label>Effort
          <select [(ngModel)]="effort">
            <option value="low">Low</option>
            <option value="medium">Medium</option>
            <option value="high">High</option>
          </select>
        </label>
        <mt-button size="sm" label="Save defaults" (clicked)="saveDefaults()" />
      </section>
      <a routerLink="/">Back to Home</a>
    </div>
  `,
  styles: `
    :host { display: block; height: 100%; overflow: auto; }
    .profile-page { max-width: 46rem; margin: 0 auto; padding: 1rem 1.1rem 2rem; display: flex; flex-direction: column; gap: 0.85rem; }
    .kicker { margin: 0; color: var(--mt-primary); font-weight: 700; }
    h1 { margin: 0.15rem 0; }
    .lead { color: var(--mt-text-muted); }
    section { padding: 0.85rem 1rem; border: 1px solid var(--mt-surface-border); background: var(--mt-surface-card); }
    h2 { margin: 0 0 0.6rem; font-size: 0.8rem; text-transform: uppercase; letter-spacing: 0.04em; color: var(--mt-text-muted); }
    dl { display: grid; gap: 0.35rem; }
    dl > div { display: grid; grid-template-columns: 7rem 1fr; }
    dt { color: var(--mt-text-muted); }
    dd { margin: 0; font-weight: 650; }
    label { display: grid; gap: 0.2rem; margin-bottom: 0.45rem; font-size: var(--mt-fs-sm); }
    input, select { font: inherit; min-height: 2.2rem; }
  `,
})
export class ProfilePageComponent implements OnInit {
  private readonly api = inject(IdeateApi);
  private readonly theme = inject(ThemeService);
  readonly me = signal<{ displayName: string; email: string } | null>(null);
  readonly credits = signal(0);
  pref: MtAppearancePreference = this.theme.getLastApplied();
  provider = 'ollama';
  model = '';
  effort = 'medium';

  ngOnInit() {
    this.api.me().subscribe((m) => this.me.set(m));
    this.api.credits().subscribe((c) => this.credits.set(c.balance));
    this.api.accountAiSettings().subscribe((s) => {
      this.provider = s.provider || 'ollama';
      this.model = s.model || '';
    });
    try {
      this.effort = localStorage.getItem('ideate.defaultEffort') || 'medium';
    } catch {
      /* ignore */
    }
  }

  onPref(pref: MtAppearancePreference) {
    this.pref = this.theme.setAppearance(pref);
  }

  saveDefaults() {
    this.api.saveAccountAiSettings({ provider: this.provider, model: this.model }).subscribe();
    try {
      localStorage.setItem('ideate.defaultEffort', this.effort);
    } catch {
      /* ignore */
    }
  }

  exportZip() {
    this.api.exportAccountZip().subscribe((blob) => {
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'ideate-account.zip';
      a.click();
      URL.revokeObjectURL(url);
    });
  }
}
