import { CurrencyPipe, DatePipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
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
    MatButtonModule,
    MatCardModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
  ],
  template: `
    <div class="page">
      <h1>Admin dashboard</h1>

      @if (error()) {
        <p class="error">{{ error() }}</p>
      }

      <div class="stats">
        @for (c of cards(); track c.label) {
          <mat-card>
            <mat-card-content>
              <div class="number">{{ c.value }}</div>
              <div class="label">{{ c.label }}</div>
            </mat-card-content>
          </mat-card>
        }
        @if (stats(); as s) {
          <mat-card>
            <mat-card-content>
              <div class="number">
                {{ s.confirmedAmount | currency: 'INR' : 'symbol' : '1.0-0' }}
              </div>
              <div class="label">Confirmed booking amount</div>
            </mat-card-content>
          </mat-card>
        }
      </div>

      <h2>Users</h2>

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
        <p>Loading...</p>
      } @else if (visible().length === 0) {
        <p class="muted">No users match.</p>
      } @else {
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Name</th>
                <th>Email</th>
                <th>Role</th>
                <th>Joined</th>
                <th>Status</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              @for (u of visible(); track u.id) {
                <tr>
                  <td>
                    {{ u.name }}
                    @if (isMe(u)) {
                      <span class="muted">(you)</span>
                    }
                  </td>
                  <td>{{ u.email }}</td>
                  <td>{{ u.role }}</td>
                  <td>{{ u.createdAt | date: 'dd MMM yyyy' }}</td>
                  <td>
                    <span class="badge" [class.blocked]="u.isBlocked">
                      {{ u.isBlocked ? 'Blocked' : 'Active' }}
                    </span>
                  </td>
                  <td>
                    @if (canBlock(u)) {
                      <button mat-button [disabled]="busyId() === u.id" (click)="toggle(u)">
                        {{ u.isBlocked ? 'Unblock' : 'Block' }}
                      </button>
                    }
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      }
    </div>
  `,
  styles: `
    .page {
      padding: 24px 16px;
      max-width: 1000px;
      margin: 0 auto;
    }
    .stats {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(170px, 1fr));
      gap: 12px;
      margin-bottom: 24px;
    }
    .number {
      font-size: 24px;
      font-weight: 600;
    }
    .label {
      color: var(--gh-text-muted);
      font-size: 13px;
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
      padding: 10px 12px;
      border-bottom: 1px solid var(--gh-border-soft);
    }
    th {
      font-size: 13px;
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
