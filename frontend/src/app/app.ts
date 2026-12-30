import { Component, inject, signal } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from '@core/auth/auth.service';
import { UserRole } from '@shared/models';

interface SidebarItem {
  label: string;
  link: string;
  iconPath: string;
  exact?: boolean;
}

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  template: `
    <div class="shell" [class.with-sidebar]="auth.user()">
      <header class="nav">
        <div class="nav-inner">
          @if (auth.user()) {
            <button
              type="button"
              class="menu-btn"
              aria-label="Menu"
              aria-controls="account-menu"
              [attr.aria-expanded]="menuOpen()"
              (click)="menuOpen.set(!menuOpen())"
            >
              <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
                @if (menuOpen()) {
                  <path fill="currentColor" d="M19 6.41 17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z" />
                } @else {
                  <path fill="currentColor" d="M3 6h18v2H3zm0 5h18v2H3zm0 5h18v2H3z" />
                }
              </svg>
            </button>
          }

          <a routerLink="/" class="brand" aria-label="GodownHub home">
            <span class="logo"></span>
            GodownHub
          </a>

          <nav id="main-menu" class="links" aria-label="Main">
            <a routerLink="/warehouses" routerLinkActive="active">Browse</a>

            @if (auth.user(); as user) {
              @if (user.role === 'Renter') {
                <a class="user-link" routerLink="/renter/profile" routerLinkActive="active">{{ user.name }}</a>
              } @else if (user.role === 'Owner') {
                <a class="user-link" routerLink="/owner/profile" routerLinkActive="active">{{ user.name }}</a>
              } @else {
                <a class="user-link" routerLink="/admin/users" routerLinkActive="active">{{ user.name }}</a>
              }
              <button type="button" class="logout-icon" aria-label="Log out" title="Log out" (click)="auth.logout()">
                <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
                  <path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4m7 14 5-5-5-5m5 5H9" />
                </svg>
              </button>
            } @else {
              <a routerLink="/login" routerLinkActive="active">Log in</a>
              <a routerLink="/register" routerLinkActive="active">Register</a>
            }
          </nav>
        </div>
      </header>

      <div class="body">
        @if (auth.user(); as user) {
          <aside class="icon-rail" [class.hidden]="menuOpen()" aria-label="Quick account navigation">
            @for (item of sidebarItems(user.role); track item.link) {
              <a
                [routerLink]="item.link"
                routerLinkActive="active"
                [routerLinkActiveOptions]="{ exact: item.exact === true }"
                [attr.aria-label]="item.label"
                [title]="item.label"
              >
                <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
                  <path [attr.d]="item.iconPath" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
                </svg>
                <span>{{ item.label }}</span>
              </a>
            }
          </aside>

          @if (menuOpen()) {
            <button
              type="button"
              class="sidebar-backdrop"
              aria-label="Close account menu"
              (click)="menuOpen.set(false)"
            ></button>
          }

          <aside id="account-menu" class="sidebar" [class.open]="menuOpen()" aria-label="Account navigation">
            <nav class="side-links">
              @for (item of sidebarItems(user.role); track item.link) {
                <a
                  [routerLink]="item.link"
                  routerLinkActive="active"
                  [routerLinkActiveOptions]="{ exact: item.exact === true }"
                  (click)="menuOpen.set(false)"
                >
                  <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
                    <path [attr.d]="item.iconPath" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
                  </svg>
                  <span>{{ item.label }}</span>
                </a>
              }
            </nav>
          </aside>
        }

        <div class="content">
        <main>
          <router-outlet />
        </main>

        <footer class="footer">
          <div class="footer-inner">
            <div class="footer-brand">
              <strong>GodownHub</strong>
              <span>Find it. Book it. Store it.</span>
            </div>
            <p>Verified spaces for renters and owners.</p>
            <a routerLink="/warehouses">Browse warehouses</a>
          </div>
        </footer>
        </div>
      </div>
    </div>
  `,
  styles: `
    :host { display: block; min-height: 100vh; }
    .shell {
      min-height: 100vh;
    }
    .body {
      min-height: calc(100vh - 64px);
    }
    .content {
      display: flex;
      flex-direction: column;
      min-width: 0;
      min-height: 100vh;
    }
    main { flex: 1; }

    .icon-rail {
      position: fixed;
      left: 18px;
      top: 50%;
      z-index: 45;
      display: grid;
      gap: 14px;
      transform: translateY(-50%);
    }
    .icon-rail a {
      position: relative;
      display: flex;
      align-items: center;
      gap: 12px;
      width: 46px;
      min-height: 46px;
      padding: 0 12px;
      color: var(--gh-text);
      text-decoration: none;
      border: 1px solid transparent;
      border-radius: 999px;
      background: rgba(15, 17, 17, 0.58);
      backdrop-filter: blur(8px);
      overflow: hidden;
      transition:
        width 180ms ease,
        color 180ms ease,
        background 180ms ease,
        border-color 180ms ease,
        transform 180ms ease,
        box-shadow 180ms ease;
    }
    .icon-rail a.active {
      color: var(--gh-accent);
      background: rgba(111, 241, 127, 0.08);
      border-color: color-mix(in srgb, var(--gh-accent) 24%, transparent);
    }
    .icon-rail a:hover {
      width: 224px;
      color: var(--gh-accent);
      background: var(--gh-accent-soft);
      border-color: color-mix(in srgb, var(--gh-accent) 30%, transparent);
      box-shadow: 0 12px 28px rgba(0, 0, 0, 0.25);
      transform: translateY(-4px);
    }
    .icon-rail a:focus-visible {
      outline: 2px solid color-mix(in srgb, var(--gh-accent) 45%, transparent);
      outline-offset: 3px;
    }
    .icon-rail svg {
      flex: 0 0 auto;
    }
    .icon-rail span {
      flex: 0 0 auto;
      opacity: 0;
      transform: translateX(-6px);
      white-space: nowrap;
      font-weight: 700;
      transition:
        opacity 150ms ease,
        transform 150ms ease;
    }
    .icon-rail a:hover span {
      opacity: 1;
      transform: translateX(0);
    }

    .sidebar {
      position: fixed;
      top: 64px;
      left: 0;
      z-index: 60;
      width: min(290px, 86vw);
      height: calc(100vh - 64px);
      padding: 34px 20px;
      background: rgba(15, 17, 17, 0.94);
      backdrop-filter: blur(10px);
      overflow-y: auto;
      display: flex;
      align-items: center;
      transform: translateX(-105%);
      transition: transform 180ms ease;
      box-shadow: 18px 0 40px rgba(0, 0, 0, 0.32);
    }
    .sidebar.open {
      transform: translateX(0);
    }
    .icon-rail.hidden {
      display: none;
    }
    .sidebar-backdrop {
      position: fixed;
      inset: 64px 0 0;
      z-index: 55;
      background: rgba(0, 0, 0, 0.16);
      border: 0;
      cursor: pointer;
    }
    .side-links {
      width: 100%;
      display: grid;
      gap: 8px;
    }
    .side-links a {
      display: flex;
      align-items: center;
      gap: 12px;
      min-height: 44px;
      padding: 0 12px;
      color: var(--gh-text);
      text-decoration: none;
      border: 1px solid transparent;
      border-radius: 8px;
    }
    .side-links a:hover {
      color: var(--gh-accent);
      background: rgba(255, 255, 255, 0.035);
    }
    .side-links a.active {
      color: var(--gh-accent);
      background: var(--gh-accent-soft);
      border-color: color-mix(in srgb, var(--gh-accent) 30%, transparent);
    }
    .side-links svg {
      flex: 0 0 auto;
    }

    .nav {
      position: sticky;
      top: 0;
      z-index: 50;
      background: rgba(15, 17, 17, 0.88);
      backdrop-filter: blur(10px);
      border-bottom: 1px solid var(--gh-border-soft);
    }
    .nav-inner {
      position: relative;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 16px;
      height: 64px;
      padding: 0 24px;
    }
    .brand {
      display: flex;
      align-items: center;
      gap: 10px;
      font-size: 20px;
      font-weight: 700;
      letter-spacing: -0.01em;
      color: var(--gh-text);
      text-decoration: none;
    }
    .logo {
      width: 14px;
      height: 14px;
      border-radius: 4px;
      background: var(--gh-accent);
      box-shadow: 0 0 14px rgba(111, 241, 127, 0.55);
    }
    .links {
      display: flex;
      align-items: center;
      gap: 24px;
      margin-left: auto;
    }
    .links a {
      padding: 6px 0;
      font-size: 15px;
      font-weight: 500;
      color: var(--gh-text);
      text-decoration: none;
      border-bottom: 2px solid transparent;
    }
    .links a:hover { color: var(--gh-accent); }
    .links a.active { color: var(--gh-accent); border-bottom-color: var(--gh-accent); }
    .user { font-size: 14px; color: var(--gh-text-muted); }
    .user-link {
      color: var(--gh-accent);
      font-weight: 700;
    }
    .logout-icon {
      display: grid;
      place-items: center;
      width: 36px;
      height: 36px;
      color: var(--gh-text);
      background: none;
      border: 0;
      border-radius: 8px;
      cursor: pointer;
    }
    .logout-icon:hover {
      color: var(--gh-accent);
      background: rgba(255, 255, 255, 0.04);
    }

    .menu-btn {
      display: block;
      padding: 6px;
      color: var(--gh-text);
      background: none;
      border: 0;
      border-radius: 8px;
      cursor: pointer;
    }

    .footer { margin-top: auto; border-top: 1px solid var(--gh-border-soft); }
    .footer-inner {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 16px;
      max-width: 1180px;
      margin: 0 auto;
      padding: 28px 24px;
      font-size: 14px;
      color: var(--gh-text-muted);
    }
    .footer-inner p { margin: 0; }
    .footer-brand { display: flex; flex-direction: column; gap: 2px; }
    .footer-brand strong { font-size: 16px; color: var(--gh-text); }

    @media (max-width: 780px) {
      .nav-inner { padding: 0 16px; }
      .links {
        gap: 16px;
      }
      .footer-inner { flex-direction: column; align-items: flex-start; padding: 24px 16px; }
    }
    @media (max-width: 900px) {
      .icon-rail {
        display: none;
      }
      .nav-inner {
        padding: 0 16px;
      }
    }
    @media (max-width: 520px) {
      .links {
        gap: 12px;
      }
      .links a {
        font-size: 14px;
      }
      .user-link {
        max-width: 120px;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
    }
  `,
})
export class App {
  auth = inject(AuthService);
  menuOpen = signal(false);

  private icons = {
    user: 'M20 21a8 8 0 0 0-16 0M12 13a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z',
    calendar: 'M8 2v4m8-4v4M3 10h18M5 4h14a2 2 0 0 1 2 2v14H3V6a2 2 0 0 1 2-2Z',
    heart: 'M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.6l-1-1a5.5 5.5 0 1 0-7.8 7.8l1 1L12 21l7.8-7.6 1-1a5.5 5.5 0 0 0 0-7.8Z',
    search: 'm21 21-4.3-4.3M10.5 18a7.5 7.5 0 1 1 0-15 7.5 7.5 0 0 1 0 15Z',
    warehouse: 'M3 21V8l9-5 9 5v13M7 21v-8h10v8M7 13h10M7 17h10',
    plus: 'M12 5v14M5 12h14',
    chart: 'M4 19V5m0 14h16M8 16v-5m4 5V8m4 8v-7',
    shield: 'M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z',
    users: 'M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm22 10v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75',
    message: 'M21 15a4 4 0 0 1-4 4H8l-5 3V7a4 4 0 0 1 4-4h10a4 4 0 0 1 4 4v8Z',
    ticket: 'M4 7a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v3a2 2 0 0 0 0 4v3a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-3a2 2 0 0 0 0-4V7Zm8-1v12',
  };

  sidebarItems(role: UserRole): SidebarItem[] {
    if (role === 'Renter') {
      return [
        { label: 'My bookings', link: '/bookings', iconPath: this.icons.calendar, exact: true },
        { label: 'Account details', link: '/renter/profile', iconPath: this.icons.user },
        { label: 'Saved warehouses', link: '/saved', iconPath: this.icons.heart },
        { label: 'Browse warehouses', link: '/warehouses', iconPath: this.icons.search },
      ];
    }

    if (role === 'Owner') {
      return [
        { label: 'My warehouses', link: '/owner', iconPath: this.icons.warehouse, exact: true },
        { label: 'Add warehouse', link: '/owner/new', iconPath: this.icons.plus },
        { label: 'Booking requests', link: '/owner/bookings', iconPath: this.icons.calendar },
        { label: 'Earnings dashboard', link: '/owner/earnings', iconPath: this.icons.chart },
        { label: 'Account details', link: '/owner/profile', iconPath: this.icons.user },
      ];
    }

    return [
      { label: 'Review queue', link: '/admin', iconPath: this.icons.shield, exact: true },
      { label: 'Chat moderation', link: '/admin/chat', iconPath: this.icons.message },
      { label: 'Coupons', link: '/admin/coupons', iconPath: this.icons.ticket },
      { label: 'User dashboard', link: '/admin/users', iconPath: this.icons.users },
      { label: 'Browse warehouses', link: '/warehouses', iconPath: this.icons.search },
    ];
  }
}
