import { ChangeDetectionStrategy, Component, computed, ElementRef, HostListener, inject, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs';
import { AuthService } from '../core/services/auth.service';
import { PageTitleService } from '../core/services/page-title.service';
import { studentInitials } from '../core/utils/text';
import { Icon, IconName } from '../shared/icon';
import { animateRouteEnter } from '../shared/motion/motion';

interface NavItem {
  label: string;
  path: string;
  icon: IconName;
  group: 'main' | 'insights';
}

const COLLAPSE_KEY = 'codementor.sidebarCollapsed';

@Component({
  selector: 'cm-shell-layout',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, FormsModule, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="cm-shell" [class.nav-open]="navOpen()" [class.sidebar-collapsed]="collapsed()">
      <aside class="cm-sidebar" aria-label="Primary navigation">
        <div class="cm-sidebar-head">
          <a routerLink="/dashboard" class="cm-logo" [attr.title]="collapsed() ? 'CodeMentor' : null">
            <span class="mark"><cm-icon name="terminal" [size]="17" /></span>
            <span class="cm-logo-text">CodeMentor</span>
          </a>
          <button type="button" class="cm-collapse-btn d-none d-lg-inline-flex"
                  [attr.aria-label]="collapsed() ? 'Expand sidebar' : 'Collapse sidebar'"
                  [attr.aria-expanded]="!collapsed()"
                  [title]="collapsed() ? 'Expand sidebar' : 'Collapse sidebar'"
                  (click)="toggleCollapsed()">
            <cm-icon [name]="collapsed() ? 'chevron-right' : 'chevron-left'" [size]="16" />
          </button>
        </div>

        <nav>
          <div class="cm-nav-section-label">Workspace</div>
          @for (item of mainNav; track item.path) {
            <a [routerLink]="item.path" routerLinkActive="active" class="cm-nav-link"
               [attr.title]="collapsed() ? item.label : null">
              <cm-icon [name]="item.icon" [size]="18" />
              <span class="cm-nav-label">{{ item.label }}</span>
            </a>
          }

          <div class="cm-nav-section-label mt-2">Insights &amp; Account</div>
          @for (item of insightNav; track item.path) {
            <a [routerLink]="item.path" routerLinkActive="active" class="cm-nav-link"
               [attr.title]="collapsed() ? item.label : null">
              <cm-icon [name]="item.icon" [size]="18" />
              <span class="cm-nav-label">{{ item.label }}</span>
            </a>
          }

          <button type="button" class="cm-nav-link logout"
                  [attr.title]="collapsed() ? 'Logout' : null"
                  (click)="auth.logout()">
            <cm-icon name="logout" [size]="18" />
            <span class="cm-nav-label">Logout</span>
          </button>
        </nav>

        <a routerLink="/profile" class="cm-sidebar-foot" [attr.title]="collapsed() ? (auth.student()?.displayName ?? 'Profile') : null">
          <span class="avatar" aria-hidden="true">{{ initials() }}</span>
          <div class="min-w-0 cm-sidebar-meta">
            <div class="name">{{ auth.student()?.displayName }}</div>
            <div class="email">{{ auth.student()?.email }}</div>
          </div>
        </a>
      </aside>

      <div class="cm-backdrop" (click)="navOpen.set(false)"></div>

      <div class="cm-main">
        <header class="cm-topbar">
          <button type="button" class="cm-icon-btn d-lg-none" aria-label="Open navigation" (click)="navOpen.set(true)">
            <cm-icon name="menu" [size]="20" />
          </button>

          <div class="cm-breadcrumb">
            <span class="section d-none d-sm-inline">{{ pageTitle.section() }}</span>
            <span class="sep d-none d-sm-inline" aria-hidden="true">/</span>
            <span class="cm-topbar-title">{{ pageTitle.title() }}</span>
          </div>

          <form class="cm-topbar-search d-none d-md-block" role="search" (ngSubmit)="searchSubmissions()">
            <span class="search-icon"><cm-icon name="search" [size]="15" /></span>
            <input type="search" [(ngModel)]="quickQuery" name="quickQuery"
                   placeholder="Search submissions…" aria-label="Search submissions by title" />
          </form>

          <div class="cm-topbar-user">
            <span class="cm-badge accent d-none d-xl-inline-flex"
                  title="Scores come from static source analysis; submitted code is never compiled or executed">
              <cm-icon name="shield" [size]="13" /> Static analysis
            </span>

            <div class="position-relative">
              <button type="button" class="cm-user-trigger" aria-haspopup="menu" [attr.aria-expanded]="menuOpen()"
                      (click)="toggleMenu($event)">
                <span class="avatar sm" aria-hidden="true">{{ initials() }}</span>
                <span class="d-none d-sm-inline">{{ firstName() }}</span>
                <cm-icon name="chevron-down" [size]="14" />
              </button>

              @if (menuOpen()) {
                <div class="cm-dropdown cm-animate-in" role="menu">
                  <div class="cm-dropdown-head">
                    <div class="fw-650 small text-truncate" style="color:var(--cm-white)">{{ auth.student()?.displayName }}</div>
                    <div class="text-muted-cm text-truncate" style="font-size:0.74rem">{{ auth.student()?.email }}</div>
                  </div>
                  <a routerLink="/profile" class="cm-dropdown-item" role="menuitem" (click)="menuOpen.set(false)">
                    <cm-icon name="user" [size]="15" /> Profile &amp; Stats
                  </a>
                  <a routerLink="/submit" class="cm-dropdown-item" role="menuitem" (click)="menuOpen.set(false)">
                    <cm-icon name="code" [size]="15" /> Submit Code
                  </a>
                  <a routerLink="/submissions" class="cm-dropdown-item" role="menuitem" (click)="menuOpen.set(false)">
                    <cm-icon name="list" [size]="15" /> Submission History
                  </a>
                  <hr class="my-1" style="border-color:var(--cm-border-subtle)">
                  <button type="button" class="cm-dropdown-item danger" role="menuitem" (click)="auth.logout()">
                    <cm-icon name="logout" [size]="15" /> Logout
                  </button>
                </div>
              }
            </div>
          </div>
        </header>

        <main #routeStage class="cm-content" id="main">
          <router-outlet />
        </main>
      </div>
    </div>
  `,
})
export class ShellLayout {
  protected readonly auth = inject(AuthService);
  protected readonly pageTitle = inject(PageTitleService);
  private readonly router = inject(Router);
  private readonly routeStage = viewChild<ElementRef<HTMLElement>>('routeStage');

  protected readonly navOpen = signal(false);
  protected readonly menuOpen = signal(false);
  protected readonly collapsed = signal(this.readCollapsed());
  protected quickQuery = '';

  protected readonly mainNav: NavItem[] = [
    { label: 'Overview', path: '/dashboard', icon: 'grid', group: 'main' },
    { label: 'Submit Code', path: '/submit', icon: 'code', group: 'main' },
    { label: 'Submission History', path: '/submissions', icon: 'list', group: 'main' },
  ];

  protected readonly insightNav: NavItem[] = [
    { label: 'Skill Tracker', path: '/skills', icon: 'target', group: 'insights' },
    { label: 'Analytics', path: '/analytics', icon: 'chart', group: 'insights' },
    { label: 'Profile', path: '/profile', icon: 'user', group: 'insights' },
  ];

  protected readonly firstName = computed(() => this.auth.student()?.displayName?.trim().split(/\s+/)[0] || 'Student');

  protected readonly initials = computed(() => studentInitials(this.auth.student()?.displayName));

  constructor() {
    this.router.events.pipe(filter((e) => e instanceof NavigationEnd), takeUntilDestroyed()).subscribe(() => {
      this.navOpen.set(false);
      this.menuOpen.set(false);
      const q = this.router.parseUrl(this.router.url).queryParams['q'];
      this.quickQuery = typeof q === 'string' ? q : '';
      animateRouteEnter(this.routeStage()?.nativeElement);
    });
  }

  protected toggleCollapsed(): void {
    const next = !this.collapsed();
    this.collapsed.set(next);
    try { localStorage.setItem(COLLAPSE_KEY, next ? '1' : '0'); } catch { /* ignore */ }
  }

  protected toggleMenu(event: MouseEvent): void {
    event.stopPropagation();
    this.menuOpen.update((v) => !v);
  }

  protected searchSubmissions(): void {
    const q = this.quickQuery.trim();
    void this.router.navigate(['/submissions'], { queryParams: q ? { q } : {} });
  }

  @HostListener('document:click')
  protected onDocumentClick(): void {
    if (this.menuOpen()) this.menuOpen.set(false);
  }

  @HostListener('document:keydown.escape')
  protected onEscape(): void {
    this.navOpen.set(false);
    this.menuOpen.set(false);
  }

  private readCollapsed(): boolean {
    try { return localStorage.getItem(COLLAPSE_KEY) === '1'; } catch { return false; }
  }
}
