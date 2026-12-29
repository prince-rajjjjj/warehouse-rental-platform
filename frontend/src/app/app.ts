import { Component, inject, signal } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from '@core/auth/auth.service';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  template: `
    <header class="nav">
      <div class="nav-inner">
        <a routerLink="/" class="brand" aria-label="GodownHub home">
          <span class="logo"></span>
          GodownHub
        </a>

        <button
          type="button"
          class="menu-btn"
          aria-label="Menu"
          aria-controls="main-menu"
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

        <nav id="main-menu" class="links" [class.open]="menuOpen()" aria-label="Main" (click)="menuOpen.set(false)">
          <a routerLink="/warehouses" routerLinkActive="active">Browse</a>

          @if (auth.user(); as user) {
            @if (user.role === 'Renter') {
              <a routerLink="/bookings" routerLinkActive="active">My bookings</a>
            }
            @if (user.role === 'Owner') {
              <a routerLink="/owner" routerLinkActive="active" [routerLinkActiveOptions]="{ exact: true }">My warehouses</a>
              <a routerLink="/owner/bookings" routerLinkActive="active">Bookings</a>
              <a routerLink="/owner/earnings" routerLinkActive="active">Earnings</a>
            }
            @if (user.role === 'Admin') {
              <a routerLink="/admin" routerLinkActive="active" [routerLinkActiveOptions]="{ exact: true }">Approvals</a>
              <a routerLink="/admin/users" routerLinkActive="active">Dashboard</a>
            }
            @if (user.role === 'Renter') {
              <a class="user-link" routerLink="/renter/profile" routerLinkActive="active">{{ user.name }}</a>
            } @else if (user.role === 'Owner') {
              <a class="user-link" routerLink="/owner/profile" routerLinkActive="active">{{ user.name }}</a>
            } @else {
              <span class="user">{{ user.name }}</span>
            }
            <button type="button" class="logout" (click)="auth.logout()">Log out</button>
          } @else {
            <a routerLink="/login" routerLinkActive="active">Log in</a>
            <a routerLink="/register" routerLinkActive="active">Register</a>
          }
        </nav>
      </div>
    </header>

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
  `,
  styles: `
    :host { display: flex; flex-direction: column; min-height: 100vh; }
    main { flex: 1; }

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
      max-width: 1180px;
      height: 64px;
      margin: 0 auto;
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

    .links { display: flex; align-items: center; gap: 24px; }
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
    .logout {
      padding: 6px 0;
      font: inherit;
      font-size: 15px;
      font-weight: 500;
      color: var(--gh-text);
      background: none;
      border: 0;
      cursor: pointer;
    }
    .logout:hover { color: var(--gh-accent); }

    .menu-btn {
      display: none;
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
      .menu-btn { display: block; }
      .links {
        display: none;
        position: absolute;
        top: 64px;
        left: 0;
        right: 0;
        flex-direction: column;
        align-items: flex-start;
        gap: 14px;
        padding: 16px 24px 20px;
        background: #121515;
        border-bottom: 1px solid var(--gh-border);
      }
      .links.open { display: flex; }
      .footer-inner { flex-direction: column; align-items: flex-start; padding: 24px 16px; }
    }
  `,
})
export class App {
  auth = inject(AuthService);
  menuOpen = signal(false);
}
