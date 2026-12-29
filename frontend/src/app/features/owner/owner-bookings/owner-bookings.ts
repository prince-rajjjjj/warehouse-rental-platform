import { CurrencyPipe, DatePipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatSelectModule } from '@angular/material/select';
import { BookingService } from '@features/bookings/booking.service';
import { extractError } from '@core/http/http-error';
import { Booking } from '@shared/models';
import { toIsoDate } from '@shared/utils/date-utils';

type Filter = 'All' | 'Confirmed' | 'Completed' | 'PendingPayment' | 'Closed';

@Component({
  selector: 'app-owner-bookings',
  imports: [
    CurrencyPipe,
    DatePipe,
    MatButtonModule,
    MatCardModule,
    MatFormFieldModule,
    MatSelectModule,
  ],
  template: `
    <div class="page">
      <div class="header">
        <h1>Bookings</h1>
        <button mat-stroked-button (click)="load()" [disabled]="loading()">Refresh</button>
      </div>

      @if (error()) {
        <p class="error">{{ error() }}</p>
      }

      @if (loading()) {
        <p>Loading...</p>
      } @else if (items().length === 0) {
        <p>No one has booked your warehouses yet.</p>
      } @else {
        <div class="summary">
          <mat-card>
            <mat-card-content>
              <div class="number">{{ confirmedCount() }}</div>
              <div class="label">Confirmed bookings</div>
            </mat-card-content>
          </mat-card>
          <mat-card>
            <mat-card-content>
              <div class="number">
                {{ confirmedTotal() | currency: 'INR' : 'symbol' : '1.0-0' }}
              </div>
              <div class="label">Total confirmed amount</div>
            </mat-card-content>
          </mat-card>
          <mat-card>
            <mat-card-content>
              <div class="number">{{ awaitingCount() }}</div>
              <div class="label">Awaiting payment</div>
            </mat-card-content>
          </mat-card>
        </div>

        <mat-form-field appearance="outline" class="filter">
          <mat-label>Show</mat-label>
          <mat-select [value]="filter()" (selectionChange)="filter.set($event.value)">
            <mat-option value="All">All bookings</mat-option>
            <mat-option value="Confirmed">Confirmed</mat-option>
            <mat-option value="Completed">Completed</mat-option>
            <mat-option value="PendingPayment">Awaiting payment</mat-option>
            <mat-option value="Closed">Cancelled or expired</mat-option>
          </mat-select>
        </mat-form-field>

        @if (visible().length === 0) {
          <p class="muted">No bookings match this filter.</p>
        }

        <div class="list">
          @for (b of visible(); track b.id) {
            <mat-card class="card">
              <mat-card-header>
                <mat-card-title>{{ b.warehouseTitle }}</mat-card-title>
                <mat-card-subtitle>{{ b.warehouseCity }}</mat-card-subtitle>
              </mat-card-header>
              <mat-card-content>
                <p>
                  <span class="badge" [class]="'badge ' + b.status">{{ label(b.status) }}</span>
                  @if (phase(b); as p) {
                    <span class="phase">{{ p }}</span>
                  }
                </p>
                <p>
                  {{ b.startDate | date: 'dd MMM yyyy' }} to
                  {{ b.endDate | date: 'dd MMM yyyy' }} ({{ b.days }} days)
                </p>
                <p class="total">{{ b.totalAmount | currency: 'INR' : 'symbol' : '1.0-0' }}</p>

                <p class="renter">
                  Renter: <strong>{{ b.renterName }}</strong>
                </p>
                @if (b.status === 'Confirmed' || b.status === 'Completed') {
                  <p class="contact">
                    @if (b.renterEmail) {
                      <a [href]="'mailto:' + b.renterEmail">{{ b.renterEmail }}</a>
                    }
                    @if (b.renterPhone) {
                      <span>
                        &middot; <a [href]="'tel:' + b.renterPhone">{{ b.renterPhone }}</a></span
                      >
                    }
                  </p>
                } @else if (b.status === 'PendingPayment') {
                  <p class="muted">Contact details appear after the renter pays.</p>
                }
              </mat-card-content>
            </mat-card>
          }
        </div>
      }
    </div>
  `,
  styles: `
    .page {
      padding: 24px 16px;
      max-width: 900px;
      margin: 0 auto;
    }
    .header {
      display: flex;
      justify-content: space-between;
      align-items: center;
    }
    .summary {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
      gap: 16px;
      margin: 16px 0;
    }
    .number {
      font-size: 24px;
      font-weight: 600;
    }
    .label {
      color: var(--gh-text-muted);
      font-size: 13px;
    }
    .filter {
      width: 260px;
    }
    .list {
      display: flex;
      flex-direction: column;
      gap: 16px;
    }
    .card {
      padding: 8px;
    }
    .total {
      font-weight: 600;
    }
    .contact a {
      color: inherit;
    }
    .muted {
      color: var(--gh-text-muted);
    }
    .error {
      color: var(--gh-error);
    }
    .phase {
      margin-left: 8px;
      font-size: 13px;
      color: var(--gh-text-muted);
    }
    .badge {
      padding: 2px 10px;
      border-radius: 12px;
      font-size: 12px;
      background: var(--gh-border-soft);
    }
    .badge.PendingPayment {
      background: var(--gh-warn-bg);
      color: var(--gh-warn-text);
    }
    .badge.Confirmed {
      background: var(--gh-ok-bg);
      color: var(--gh-ok-text);
    }
    .badge.Completed {
      background: var(--gh-neutral-bg);
      color: var(--gh-text-muted);
    }
    .badge.Cancelled,
    .badge.Expired,
    .badge.Rejected {
      background: var(--gh-neutral-bg);
      color: var(--gh-text-muted);
    }
  `,
})
export class OwnerBookings {
  private service = inject(BookingService);

  items = signal<Booking[]>([]);
  loading = signal(true);
  error = signal<string | null>(null);
  filter = signal<Filter>('All');

  // computed() values are recalculated automatically when the signals they read change.
  visible = computed(() => {
    const f = this.filter();
    return this.items().filter((b) => {
      if (f === 'All') return true;
      if (f === 'Closed') return ['Cancelled', 'Expired', 'Rejected'].includes(b.status);
      return b.status === f;
    });
  });

  confirmed = computed(() =>
    this.items().filter((b) => b.status === 'Confirmed' || b.status === 'Completed'),
  );
  confirmedCount = computed(() => this.confirmed().length);
  confirmedTotal = computed(() => this.confirmed().reduce((sum, b) => sum + b.totalAmount, 0));
  awaitingCount = computed(() => this.items().filter((b) => b.status === 'PendingPayment').length);

  constructor() {
    this.load();
  }

  label(status: string): string {
    return status === 'PendingPayment' ? 'Awaiting payment' : status;
  }

  // For paid bookings: has the rental started, is it running, or is it over?
  phase(b: Booking): string {
    if (b.status === 'Completed') return 'Rental ended';
    if (b.status !== 'Confirmed') return '';
    const today = toIsoDate(new Date());
    if (today < b.startDate) return 'Upcoming';
    if (today >= b.endDate) return 'Completed';
    return 'In progress';
  }

  load(): void {
    this.loading.set(true);
    this.error.set(null);
    this.service.getForOwner().subscribe({
      next: (list) => {
        this.items.set(list);
        this.loading.set(false);
      },
      error: (e) => {
        this.error.set(extractError(e));
        this.loading.set(false);
      },
    });
  }
}
