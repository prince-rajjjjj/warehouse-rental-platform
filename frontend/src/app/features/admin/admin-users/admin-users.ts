import { CurrencyPipe, DatePipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { AuthService } from '@core/auth/auth.service';
import { extractError } from '@core/http/http-error';
import { AdminService } from '@features/admin/admin.service';
import { AdminStats, AdminUser, UserRole } from '@shared/models';

@Component({
  selector: 'app-admin-users',
  imports: [
    CurrencyPipe,
    DatePipe,
    RouterLink,
    MatButtonModule,
    MatCardModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
  ],
  template: `
    <div class="page">
      <header class="header">
        <div>
          <p class="eyebrow">Admin control</p>
          <h1>Dashboard</h1>
          <p class="subtitle">Review platform health, users, bookings, and listing approval status.</p>
        </div>
        <div class="header-actions">
          <a mat-stroked-button routerLink="/admin">Review listings</a>
          <button mat-stroked-button type="button" (click)="load()" [disabled]="loading()">Refresh</button>
        </div>
      </header>

      @if (error()) {
        <p class="error">{{ error() }}</p>
      }

      <div class="stats">
        @for (c of cards(); track c.label) {
          <mat-card>
            <mat-card-content>
              <div class="label">{{ c.label }}</div>
              <div class="number">{{ c.value }}</div>
            </mat-card-content>
          </mat-card>
        }
        @if (stats(); as s) {
          <mat-card>
            <mat-card-content>
              <div class="label">Confirmed amount</div>
              <div class="number">
                {{ s.confirmedAmount | currency: 'INR' : 'symbol' : '1.0-0' }}
              </div>
            </mat-card-content>
          </mat-card>
        }
      </div>

      @if (stats(); as s) {
        <section class="charts" aria-label="Admin dashboard charts">
          <mat-card class="chart-card">
            <mat-card-content>
              <div class="chart-head">
                <div>
                  <h2>User mix</h2>
                  <p class="muted">Owners, renters, and admins</p>
                </div>
              </div>
              <div class="donut-row">
                <div class="donut" [style.background]="userMixGradient()">
                  <span>{{ s.totalUsers }}</span>
                  <small>users</small>
                </div>
                <div class="legend-list">
                  @for (item of userMix(); track item.label) {
                    <span>
                      <i [style.background]="item.color"></i>
                      {{ item.label }}
                      <strong>{{ item.value }}</strong>
                    </span>
                  }
                </div>
              </div>
            </mat-card-content>
          </mat-card>

          <mat-card class="chart-card">
            <mat-card-content>
              <div class="chart-head">
                <div>
                  <h2>Listing status</h2>
                  <p class="muted">Approval pipeline</p>
                </div>
                <strong>{{ listingTotal() }}</strong>
              </div>
              <div class="bar-list">
                @for (item of listingBars(); track item.label) {
                  <div class="bar-row">
                    <div class="bar-label">
                      <span>{{ item.label }}</span>
                      <strong>{{ item.value }}</strong>
                    </div>
                    <div class="bar-track">
                      <span [style.width.%]="item.percent" [style.background]="item.color"></span>
                    </div>
                  </div>
                }
              </div>
            </mat-card-content>
          </mat-card>

          <mat-card class="chart-card">
            <mat-card-content>
              <div class="chart-head">
                <div>
                  <h2>Bookings</h2>
                  <p class="muted">Confirmed vs total requests</p>
                </div>
              </div>
              <div class="progress-wrap">
                <div class="progress-ring" [style.background]="bookingGradient()">
                  <span>{{ bookingRate() }}%</span>
                  <small>confirmed</small>
                </div>
                <div class="booking-facts">
                  <span>Total <strong>{{ s.totalBookings }}</strong></span>
                  <span>Confirmed <strong>{{ s.confirmedBookings }}</strong></span>
                  <span>Other <strong>{{ otherBookings() }}</strong></span>
                </div>
              </div>
            </mat-card-content>
          </mat-card>

          <mat-card class="chart-card revenue-card">
            <mat-card-content>
              <div class="chart-head">
                <div>
                  <h2>Revenue signal</h2>
                  <p class="muted">Confirmed booking amount</p>
                </div>
              </div>
              <p class="revenue">
                {{ s.confirmedAmount | currency: 'INR' : 'symbol' : '1.0-0' }}
              </p>
              <div class="revenue-meter">
                <span [style.width.%]="revenueMeter()"></span>
              </div>
              <p class="muted">
                {{ s.confirmedBookings }} confirmed booking{{ s.confirmedBookings === 1 ? '' : 's' }}
              </p>
            </mat-card-content>
          </mat-card>
        </section>
      }

      <section class="panel">
        <div class="section-head">
          <div>
            <h2>Users</h2>
            <p class="muted">{{ visible().length }} of {{ users().length }} users showing</p>
          </div>
          <div class="mini-stats">
            <span>{{ activeUsers() }} active</span>
            <span>{{ blockedUsers() }} blocked</span>
          </div>
        </div>

        <div class="filters">
          <mat-form-field appearance="outline" class="search">
            <mat-label>Search name or email</mat-label>
            <input matInput [value]="search()" (input)="search.set($any($event.target).value)" />
          </mat-form-field>

          <mat-form-field appearance="outline">
            <mat-label>Role</mat-label>
            <mat-select [value]="roleFilter()" (selectionChange)="roleFilter.set($event.value)">
              <mat-option value="All">All roles</mat-option>
              <mat-option value="Renter">Renters</mat-option>
              <mat-option value="Owner">Owners</mat-option>
              <mat-option value="Admin">Admins</mat-option>
            </mat-select>
          </mat-form-field>
        </div>

        @if (loading()) {
          <p class="muted">Loading users...</p>
        } @else if (visible().length === 0) {
          <p class="muted">No users match.</p>
        } @else {
          <div class="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>User</th>
                  <th>Role</th>
                  <th>Joined</th>
                  <th>Status</th>
                  <th class="action-cell">Action</th>
                </tr>
              </thead>
              <tbody>
                @for (u of visible(); track u.id) {
                  <tr>
                    <td>
                      <strong>{{ u.name }}</strong>
                      @if (isMe(u)) {
                        <span class="muted"> (you)</span>
                      }
                      <small>{{ u.email }}</small>
                    </td>
                    <td>
                      <span class="role">{{ u.role }}</span>
                    </td>
                    <td>{{ u.createdAt | date: 'dd MMM yyyy' }}</td>
                    <td>
                      <span class="badge" [class.blocked]="u.isBlocked">
                        {{ u.isBlocked ? 'Blocked' : 'Active' }}
                      </span>
                    </td>
                    <td class="action-cell">
                      @if (canBlock(u)) {
                        <button mat-button [disabled]="busyId() === u.id" (click)="toggle(u)">
                          {{ u.isBlocked ? 'Unblock' : 'Block' }}
                        </button>
                      } @else {
                        <span class="muted">Protected</span>
                      }
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        }
      </section>
    </div>
  `,
  styles: `
    .page {
      padding: 32px 16px 72px;
      max-width: 1120px;
      margin: 0 auto;
    }
    .header,
    .section-head {
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      gap: 20px;
      margin-bottom: 20px;
    }
    .eyebrow {
      margin: 0 0 6px;
      color: var(--gh-accent);
      font-size: 12px;
      font-weight: 700;
      letter-spacing: 0.08em;
      text-transform: uppercase;
    }
    h1,
    h2 {
      margin: 0;
    }
    h1 {
      font-size: clamp(2rem, 4vw, 3rem);
      font-weight: 800;
    }
    .subtitle {
      margin: 8px 0 0;
      color: var(--gh-text-muted);
    }
    .header-actions,
    .mini-stats {
      display: flex;
      flex-wrap: wrap;
      justify-content: flex-end;
      gap: 10px;
    }
    .mini-stats span {
      border: 1px solid var(--gh-border-soft);
      border-radius: 999px;
      color: var(--gh-text-muted);
      font-size: 13px;
      padding: 6px 12px;
    }
    .stats {
      display: grid;
      grid-template-columns: repeat(5, minmax(0, 1fr));
      gap: 14px;
      margin-bottom: 22px;
    }
    .stats mat-card-content {
      display: grid;
      gap: 8px;
    }
    .number {
      color: var(--gh-accent);
      font-size: clamp(1.35rem, 2vw, 2rem);
      font-weight: 800;
      line-height: 1;
    }
    .label {
      color: var(--gh-text-muted);
      font-size: 13px;
    }
    .charts {
      display: grid;
      grid-template-columns: repeat(4, minmax(0, 1fr));
      gap: 14px;
      margin-bottom: 22px;
    }
    .chart-card mat-card-content {
      display: grid;
      gap: 16px;
      min-height: 230px;
    }
    .chart-head {
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      gap: 12px;
    }
    .chart-head h2,
    .chart-head p {
      margin: 0;
    }
    .chart-head h2 {
      font-size: 18px;
    }
    .chart-head strong {
      color: var(--gh-accent);
      font-size: 24px;
      line-height: 1;
    }
    .donut-row,
    .progress-wrap {
      display: grid;
      grid-template-columns: 120px minmax(0, 1fr);
      gap: 16px;
      align-items: center;
    }
    .donut,
    .progress-ring {
      position: relative;
      display: grid;
      place-items: center;
      width: 120px;
      height: 120px;
      border-radius: 999px;
    }
    .donut::after,
    .progress-ring::after {
      content: '';
      position: absolute;
      inset: 16px;
      border-radius: inherit;
      background: var(--gh-surface);
      border: 1px solid var(--gh-border-soft);
    }
    .donut span,
    .donut small,
    .progress-ring span,
    .progress-ring small {
      position: relative;
      z-index: 1;
      line-height: 1;
    }
    .donut span,
    .progress-ring span {
      font-size: 24px;
      font-weight: 900;
    }
    .donut small,
    .progress-ring small {
      margin-top: 28px;
      color: var(--gh-text-muted);
      font-size: 11px;
      font-weight: 800;
      text-transform: uppercase;
    }
    .legend-list,
    .booking-facts {
      display: grid;
      gap: 10px;
    }
    .legend-list span,
    .booking-facts span {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      color: var(--gh-text-muted);
      font-size: 13px;
    }
    .legend-list i {
      width: 10px;
      height: 10px;
      border-radius: 999px;
      flex: 0 0 auto;
    }
    .legend-list strong,
    .booking-facts strong {
      color: var(--gh-text);
    }
    .bar-list {
      display: grid;
      gap: 14px;
      align-content: center;
    }
    .bar-row {
      display: grid;
      gap: 7px;
    }
    .bar-label {
      display: flex;
      align-items: center;
      justify-content: space-between;
      color: var(--gh-text-muted);
      font-size: 13px;
    }
    .bar-label strong {
      color: var(--gh-text);
    }
    .bar-track,
    .revenue-meter {
      height: 10px;
      overflow: hidden;
      border-radius: 999px;
      background: rgba(255, 255, 255, 0.05);
      border: 1px solid var(--gh-border-soft);
    }
    .bar-track span,
    .revenue-meter span {
      display: block;
      height: 100%;
      min-width: 4px;
      border-radius: inherit;
    }
    .revenue-card mat-card-content {
      align-content: start;
    }
    .revenue {
      margin: 0;
      color: var(--gh-accent);
      font-size: clamp(1.8rem, 3vw, 2.6rem);
      font-weight: 900;
      line-height: 1;
    }
    .revenue-meter span {
      background: linear-gradient(90deg, var(--gh-accent), #f4d27b);
    }
    .panel {
      border: 1px solid var(--gh-border);
      border-radius: 8px;
      padding: 18px;
      background: color-mix(in srgb, var(--gh-surface) 75%, transparent);
    }
    .filters {
      display: flex;
      flex-wrap: wrap;
      gap: 12px;
    }
    .search {
      min-width: 280px;
    }
    .table-wrap {
      overflow-x: auto;
    }
    table {
      width: 100%;
      border-collapse: collapse;
    }
    th,
    td {
      text-align: left;
      padding: 14px 12px;
      border-bottom: 1px solid var(--gh-border-soft);
      vertical-align: middle;
    }
    th {
      font-size: 13px;
      color: var(--gh-text-muted);
    }
    td strong,
    td small {
      display: block;
    }
    td small {
      margin-top: 3px;
      color: var(--gh-text-muted);
    }
    .muted {
      color: var(--gh-text-muted);
    }
    .error {
      color: var(--gh-error);
    }
    .badge {
      padding: 2px 10px;
      border-radius: 12px;
      font-size: 12px;
      background: var(--gh-ok-bg);
      color: var(--gh-ok-text);
    }
    .badge.blocked {
      background: var(--gh-bad-bg);
      color: var(--gh-bad-text);
    }
    .role {
      border: 1px solid var(--gh-border-soft);
      border-radius: 999px;
      padding: 3px 10px;
      font-size: 12px;
      color: var(--gh-text-muted);
    }
    .action-cell {
      text-align: right;
      white-space: nowrap;
    }
    @media (max-width: 900px) {
      .header,
      .section-head {
        flex-direction: column;
      }
      .header-actions,
      .mini-stats {
        justify-content: flex-start;
      }
      .stats {
        grid-template-columns: repeat(2, minmax(0, 1fr));
      }
      .charts {
        grid-template-columns: repeat(2, minmax(0, 1fr));
      }
    }
    @media (max-width: 560px) {
      .stats,
      .charts {
        grid-template-columns: 1fr;
      }
      .donut-row,
      .progress-wrap {
        grid-template-columns: 1fr;
      }
      .search {
        min-width: 100%;
      }
    }
  `,
})
export class AdminUsers {
  private service = inject(AdminService);
  private auth = inject(AuthService);

  users = signal<AdminUser[]>([]);
  stats = signal<AdminStats | null>(null);
  loading = signal(true);
  error = signal<string | null>(null);
  busyId = signal<number | null>(null);

  search = signal('');
  roleFilter = signal<'All' | UserRole>('All');

  cards = computed(() => {
    const s = this.stats();
    if (!s) return [];
    return [
      { label: 'Users', value: s.totalUsers },
      { label: 'Owners', value: s.owners },
      { label: 'Renters', value: s.renters },
      { label: 'Listings waiting', value: s.pendingListings },
      { label: 'Listings approved', value: s.approvedListings },
      { label: 'Listings rejected', value: s.rejectedListings },
      { label: 'Bookings', value: s.totalBookings },
      { label: 'Confirmed bookings', value: s.confirmedBookings },
    ];
  });
  userMix = computed(() => {
    const s = this.stats();
    if (!s) return [];
    const admins = Math.max(0, s.totalUsers - s.owners - s.renters);
    return [
      { label: 'Owners', value: s.owners, color: '#8dee85' },
      { label: 'Renters', value: s.renters, color: '#78a6ff' },
      { label: 'Admins', value: admins, color: '#f4d27b' },
    ];
  });
  userMixGradient = computed(() => {
    const total = this.stats()?.totalUsers ?? 0;
    if (total === 0) return 'conic-gradient(var(--gh-border-soft) 0 100%)';

    let cursor = 0;
    const stops = this.userMix().map((item) => {
      const start = cursor;
      cursor += (item.value / total) * 100;
      return `${item.color} ${start}% ${cursor}%`;
    });
    return `conic-gradient(${stops.join(', ')})`;
  });
  listingTotal = computed(() => {
    const s = this.stats();
    return s ? s.pendingListings + s.approvedListings + s.rejectedListings : 0;
  });
  listingBars = computed(() => {
    const s = this.stats();
    if (!s) return [];
    const total = Math.max(1, this.listingTotal());
    return [
      { label: 'Approved', value: s.approvedListings, color: '#8dee85' },
      { label: 'Waiting', value: s.pendingListings, color: '#f4d27b' },
      { label: 'Rejected', value: s.rejectedListings, color: '#ff7575' },
    ].map((item) => ({ ...item, percent: Math.round((item.value / total) * 100) }));
  });
  bookingRate = computed(() => {
    const s = this.stats();
    if (!s || s.totalBookings === 0) return 0;
    return Math.round((s.confirmedBookings / s.totalBookings) * 100);
  });
  bookingGradient = computed(() => {
    const rate = this.bookingRate();
    return `conic-gradient(var(--gh-accent) 0 ${rate}%, rgba(255, 255, 255, 0.07) ${rate}% 100%)`;
  });
  otherBookings = computed(() => {
    const s = this.stats();
    return s ? Math.max(0, s.totalBookings - s.confirmedBookings) : 0;
  });
  revenueMeter = computed(() => {
    const amount = this.stats()?.confirmedAmount ?? 0;
    if (amount <= 0) return 0;
    return Math.max(12, Math.min(100, Math.round((amount / 500000) * 100)));
  });
  activeUsers = computed(() => this.users().filter((u) => !u.isBlocked).length);
  blockedUsers = computed(() => this.users().filter((u) => u.isBlocked).length);

  visible = computed(() => {
    const text = this.search().trim().toLowerCase();
    const role = this.roleFilter();
    return this.users().filter(
      (u) =>
        (role === 'All' || u.role === role) &&
        (!text || u.name.toLowerCase().includes(text) || u.email.toLowerCase().includes(text)),
    );
  });

  constructor() {
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.error.set(null);
    this.service.getStats().subscribe({
      next: (s) => this.stats.set(s),
      error: (e) => this.error.set(extractError(e)),
    });
    this.service.getUsers().subscribe({
      next: (list) => {
        this.users.set(list);
        this.loading.set(false);
      },
      error: (e) => {
        this.error.set(extractError(e));
        this.loading.set(false);
      },
    });
  }

  isMe(u: AdminUser): boolean {
    return u.id === this.auth.user()?.id;
  }

  // The server also refuses these two cases. We hide the button so the admin never sees it.
  canBlock(u: AdminUser): boolean {
    return u.role !== 'Admin' && !this.isMe(u);
  }

  toggle(u: AdminUser): void {
    const block = !u.isBlocked;
    const question = block
      ? `Block ${u.name}? They won't be able to log in.`
      : `Unblock ${u.name}?`;
    if (!confirm(question)) return;

    this.busyId.set(u.id);
    this.error.set(null);
    this.service.setBlocked(u.id, block).subscribe({
      next: () => {
        this.users.update((list) =>
          list.map((x) => (x.id === u.id ? { ...x, isBlocked: block } : x)),
        );
        this.busyId.set(null);
      },
      error: (e) => {
        this.error.set(extractError(e));
        this.busyId.set(null);
      },
    });
  }
}
