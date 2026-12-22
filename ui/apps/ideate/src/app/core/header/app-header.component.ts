import { Component, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { MtMenubarComponent, type MtMenubarItem } from '@ideate/ui';
import { HeaderThemeMenuComponent } from './header-theme-menu.component';
import { ShellContextService } from '../shell/shell-context.service';

@Component({
  selector: 'ideate-app-header',
  imports: [FormsModule, RouterLink, MtMenubarComponent, HeaderThemeMenuComponent],
  template: `
    <header class="app-header">
      <div class="header-container">
        <div class="header-left">
          <a class="app-title" routerLink="/">Ideate</a>
          <mt-menubar [items]="menuItems" ariaLabel="Main navigation" />
          @if (shell.workspaceName(); as wsName) {
            <span class="ws-chip" [title]="shell.workspaceMeta() || wsName">
              <span class="ws-chip-name">{{ wsName }}</span>
              @if (shell.workspacePersona(); as persona) {
                <span class="ws-chip-persona">{{ persona }}</span>
              }
              <button type="button" class="ws-chip-close" aria-label="Close workspace" (click)="closeWorkspace($event)">×</button>
            </span>
          }
        </div>
        <div class="header-right">
          @if (shell.searchEnabled()) {
            <div class="search-wrap">
              <input
                class="search"
                [ngModel]="shell.searchQuery()"
                (ngModelChange)="shell.searchQuery.set($event)"
                placeholder="Search objects, documents, and talk"
                aria-label="Search objects, documents, and talk"
                (focus)="submitSearch()"
                (click)="submitSearch()"
                (keydown.enter)="submitSearch()"
              />
              <span class="search-hint">Ctrl+P</span>
            </div>
          }
          <a class="profile-link" routerLink="/profile">Profile</a>
          <ideate-header-theme-menu />
        </div>
      </div>
    </header>
  `,
  styles: `
    :host { display: block; flex-shrink: 0; z-index: 1100; }
    .app-header {
      height: var(--mt-shell-header-height, 3rem);
      border-bottom: 1px solid var(--mt-surface-border, var(--surface-border));
      box-sizing: border-box;
    }
    html[data-mt-glass='on'] .app-header {
      background: var(--mt-glass-bg);
      backdrop-filter: blur(var(--mt-glass-blur));
    }
    .header-container {
      display: flex; justify-content: space-between; align-items: center;
      width: 100%; height: 100%; box-sizing: border-box;
      padding: 0 1rem; padding-inline-end: 4px;
      background-color: var(--mt-surface-card, #fff);
    }
    html[data-mt-glass='on'] .header-container { background: transparent; }
    .header-left { display: flex; align-items: center; gap: 0.75rem; min-width: 0; }
    .app-title {
      font-size: 1.35rem; font-weight: 700; letter-spacing: -0.02em;
      color: var(--primary-color); text-decoration: none;
    }
    .ws-chip {
      display: inline-flex; align-items: center; gap: 0.35rem; min-width: 0; max-width: 22rem;
      padding: 0.12rem 0.2rem 0.12rem 0.55rem;
      border-radius: var(--mt-panel-border-radius, 1px);
      border: 1px solid color-mix(in srgb, var(--mt-primary, #10b981) 30%, var(--mt-surface-border, var(--surface-border)));
      background: color-mix(in srgb, var(--mt-primary, #10b981) 12%, var(--mt-surface-card, #fff));
      color: var(--mt-text, var(--text-color));
      font-size: var(--mt-fs-sm); font-weight: 600;
    }
    .ws-chip-name { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .ws-chip-persona {
      flex: none; text-transform: capitalize; font-weight: 500;
      color: var(--mt-text-muted, var(--text-color-secondary));
    }
    .ws-chip-close {
      flex: none; width: 1.25rem; height: 1.25rem; border: 0; border-radius: var(--mt-panel-border-radius, 1px);
      background: transparent; color: var(--mt-text-muted, var(--text-color-secondary));
      cursor: pointer; font-size: 1rem; line-height: 1; padding: 0;
    }
    .ws-chip-close:hover { background: var(--surface-hover, #eee); color: var(--mt-text, var(--text-color)); }
    .header-right { display: flex; align-items: center; gap: 0.5rem; flex-shrink: 0; }
    .profile-link {
      color: var(--mt-text); text-decoration: none; font-size: var(--mt-fs-sm); font-weight: 650;
      min-height: 2.2rem; display: inline-flex; align-items: center; padding: 0 0.4rem;
    }
    .search-wrap { position: relative; display: flex; align-items: center; }
    .search {
      width: 16.5rem; background: var(--mt-input-bg); border: 1px solid var(--mt-surface-border);
      color: inherit; padding: var(--mt-input-padding); padding-inline-end: 3.4rem; font-size: var(--mt-fs);
      border-radius: var(--mt-panel-border-radius, 1px); min-height: var(--mt-control-height);
      box-sizing: border-box;
    }
    .search-hint {
      position: absolute; right: 0.4rem; pointer-events: none;
      font-size: 0.68rem; color: var(--mt-text-muted); letter-spacing: 0.02em;
    }
  `,
})
export class AppHeaderComponent {
  readonly shell = inject(ShellContextService);
  private readonly router = inject(Router);

  get menuItems(): MtMenubarItem[] {
    return [
      {
        label: 'Home',
        active: !this.shell.workspaceName(),
        command: () => this.goHome(),
      },
    ];
  }

  closeWorkspace(event: Event): void {
    event.preventDefault();
    event.stopPropagation();
    this.goHome();
  }

  private goHome(): void {
    this.shell.showHomeDashboard();
    void this.router.navigate(['/']);
  }

  submitSearch(): void {
    this.shell.searchSubmit.next(this.shell.searchQuery());
  }
}
