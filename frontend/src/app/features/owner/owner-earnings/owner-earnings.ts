import { CurrencyPipe, DatePipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { BookingService } from '@features/bookings/booking.service';
import { extractError } from '@core/http/http-error';
import { Booking } from '@shared/models';

interface WarehouseEarning {
  warehouseId: number;
  title: string;
  city: string;
  bookings: number;
  revenue: number;
  latestBookingAt: string;
}

@Component({
  selector: 'app-owner-earnings',
  imports: [CurrencyPipe, DatePipe, RouterLink, MatButtonModule, MatCardModule],
  template: `
    <div class="page">
      <header class="header">
        <div>
          <p class="eyebrow">Owner dashboard</p>
          <h1>Earnings</h1>
        </div>
        <button mat-stroked-button type="button" (click)="load()" [disabled]="loading()">
          Refresh
        </button>
      </header>

      @if (error()) {
        <p class="error">{{ error() }}</p>
      }

      @if (loading()) {
        <p class="muted">Loading earnings...</p>
      } @else {
        <section class="summary" aria-label="Earnings summary">
          <mat-card>
            <mat-card-content>
              <strong>{{ totalEarnings() | currency: 'INR' : 'symbol' : '1.0-0' }}</strong>
              <span>Total earned</span>
            </mat-card-content>
          </mat-card>
          <mat-card>
            <mat-card-content>
              <strong>{{ thisMonthEarnings() | currency: 'INR' : 'symbol' : '1.0-0' }}</strong>
              <span>This month</span>
            </mat-card-content>
          </mat-card>
          <mat-card>
            <mat-card-content>
              <strong>{{ paidBookings().length }}</strong>
              <span>Paid bookings</span>
            </mat-card-content>
          </mat-card>
          <mat-card>
            <mat-card-content>
              <strong>{{ pendingAmount() | currency: 'INR' : 'symbol' : '1.0-0' }}</strong>
              <span>Awaiting payment</span>
            </mat-card-content>
          </mat-card>
        </section>

        @if (bookings().length === 0) {
          <mat-card class="empty">
            <mat-card-content>
              <h2>No bookings yet</h2>
              <p class="muted">Your earnings will appear here after renters book your warehouses.</p>
              <a mat-flat-button routerLink="/owner">View warehouses</a>
            </mat-card-content>
          </mat-card>
        } @else if (paidBookings().length === 0) {
          <mat-card class="empty">
            <mat-card-content>
              <h2>No paid bookings yet</h2>
              <p class="muted">
                You have booking activity, but earnings are counted after payment is confirmed.
              </p>
              <a mat-flat-button routerLink="/owner/bookings">Review bookings</a>
            </mat-card-content>
          </mat-card>
        } @else {
          <div class="layout">
            <mat-card>
              <mat-card-header>
                <mat-card-title>Warehouse earnings</mat-card-title>
              </mat-card-header>
              <mat-card-content>
                <div class="breakdown">
                  @for (item of warehouseBreakdown(); track item.warehouseId) {
                    <article class="warehouse-row">
                      <div>
                        <h3>{{ item.title }}</h3>
                        <p>{{ item.city }} · {{ item.bookings }} paid booking{{ item.bookings === 1 ? '' : 's' }}</p>
                      </div>
                      <div class="amount">
                        <strong>{{ item.revenue | currency: 'INR' : 'symbol' : '1.0-0' }}</strong>
                        <span>Latest {{ item.latestBookingAt | date: 'dd MMM yyyy' }}</span>
                      </div>
                    </article>
                  }
                </div>
              </mat-card-content>
            </mat-card>

            <mat-card>
              <mat-card-header>
                <mat-card-title>Recent paid bookings</mat-card-title>
              </mat-card-header>
              <mat-card-content>
                <div class="recent">
                  @for (b of recentPaidBookings(); track b.id) {
                    <article class="booking-row">
                      <div>
                        <h3>{{ b.warehouseTitle }}</h3>
                        <p>
                          {{ b.renterName || 'Renter' }} ·
                          {{ b.startDate | date: 'dd MMM' }} to {{ b.endDate | date: 'dd MMM yyyy' }}
                        </p>
                      </div>
                      <div class="amount">
                        <strong>{{ payout(b) | currency: 'INR' : 'symbol' : '1.0-0' }}</strong>
                        <span>{{ b.status }}</span>
                        <a [routerLink]="['/bookings', b.id, 'receipt']">Receipt</a>
                      </div>
                    </article>
                  }
                </div>
              </mat-card-content>
            </mat-card>
          </div>
        }
      }
    </div>
  `,
  styles: `
    .page {
      max-width: 1080px;
      margin: 0 auto;
      padding: 32px 16px 72px;
    }
    .header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 16px;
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
    h1 {
      margin: 0;
      font-size: clamp(2rem, 4vw, 3rem);
      font-weight: 800;
    }
    .summary {
      display: grid;
      grid-template-columns: repeat(4, minmax(0, 1fr));
      gap: 14px;
      margin-bottom: 20px;
    }
    mat-card {
      padding: 8px;
    }
    .summary mat-card-content {
      display: grid;
      gap: 8px;
    }
    .summary strong {
      font-size: clamp(1.4rem, 2vw, 2rem);
      line-height: 1.1;
      color: var(--gh-accent);
    }
    .summary span,
    .muted,
    .warehouse-row p,
    .booking-row p,
    .amount span {
      color: var(--gh-text-muted);
    }
    .layout {
      display: grid;
      grid-template-columns: minmax(0, 1.15fr) minmax(320px, 0.85fr);
      gap: 18px;
      align-items: start;
    }
    .breakdown,
    .recent {
      display: grid;
      gap: 12px;
    }
    .warehouse-row,
    .booking-row {
      display: grid;
      grid-template-columns: minmax(0, 1fr) auto;
      gap: 16px;
      align-items: center;
      padding: 14px 0;
      border-bottom: 1px solid var(--gh-border-soft);
    }
    .warehouse-row:last-child,
    .booking-row:last-child {
      border-bottom: 0;
    }
    h2,
    h3 {
      margin: 0;
    }
    h3 {
      font-size: 16px;
    }
    p {
      margin: 6px 0 0;
    }
    .amount {
      display: grid;
      justify-items: end;
      gap: 4px;
      white-space: nowrap;
    }
    .amount strong {
      font-size: 18px;
    }
    .amount span {
      font-size: 12px;
    }
    .amount a {
      font-size: 12px;
      font-weight: 700;
      text-decoration: none;
    }
    .empty {
      max-width: 560px;
    }
    .empty a {
      margin-top: 16px;
    }
    .error {
      color: var(--gh-error);
    }
    @media (max-width: 860px) {
      .summary {
        grid-template-columns: repeat(2, minmax(0, 1fr));
      }
      .layout {
        grid-template-columns: 1fr;
      }
    }
    @media (max-width: 560px) {
      .header {
        align-items: flex-start;
        flex-direction: column;
      }
      .summary {
        grid-template-columns: 1fr;
      }
      .warehouse-row,
      .booking-row {
        grid-template-columns: 1fr;
      }
      .amount {
        justify-items: start;
      }
    }
  `,
})
export class OwnerEarnings {
  private bookingsService = inject(BookingService);
  private paidStatuses = new Set(['Confirmed', 'Completed']);

  bookings = signal<Booking[]>([]);
  loading = signal(true);
  error = signal<string | null>(null);

  paidBookings = computed(() => this.bookings().filter((b) => this.paidStatuses.has(b.status)));
  totalEarnings = computed(() => this.paidBookings().reduce((sum, b) => sum + this.payout(b), 0));
  pendingAmount = computed(() =>
    this.bookings()
      .filter((b) => b.status === 'PendingPayment')
      .reduce((sum, b) => sum + this.payout(b), 0),
  );
  thisMonthEarnings = computed(() => {
    const now = new Date();
    return this.paidBookings()
      .filter((b) => {
        const created = new Date(b.createdAt);
        return created.getMonth() === now.getMonth() && created.getFullYear() === now.getFullYear();
      })
      .reduce((sum, b) => sum + this.payout(b), 0);
  });
  warehouseBreakdown = computed(() => {
    const map = new Map<number, WarehouseEarning>();

    for (const booking of this.paidBookings()) {
      const current = map.get(booking.warehouseId);
      if (!current) {
        map.set(booking.warehouseId, {
          warehouseId: booking.warehouseId,
          title: booking.warehouseTitle,
          city: booking.warehouseCity,
          bookings: 1,
          revenue: this.payout(booking),
          latestBookingAt: booking.createdAt,
        });
        continue;
      }

      current.bookings += 1;
      current.revenue += this.payout(booking);
      if (new Date(booking.createdAt) > new Date(current.latestBookingAt)) {
        current.latestBookingAt = booking.createdAt;
      }
    }

    return Array.from(map.values()).sort((a, b) => b.revenue - a.revenue);
  });
  recentPaidBookings = computed(() =>
    [...this.paidBookings()]
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, 6),
  );

  constructor() {
    this.load();
  }

  payout(b: Booking): number {
    return b.ownerPayoutAmount || b.totalAmount;
  }

  load(): void {
    this.loading.set(true);
    this.error.set(null);

    this.bookingsService.getForOwner().subscribe({
      next: (list) => {
        this.bookings.set(list);
        this.loading.set(false);
      },
      error: (e) => {
        this.error.set(extractError(e));
        this.loading.set(false);
      },
    });
  }
}
