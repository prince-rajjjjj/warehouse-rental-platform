import { CurrencyPipe, DatePipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { AuthService } from '@core/auth/auth.service';
import { extractError } from '@core/http/http-error';
import { BookingService } from '@features/bookings/booking.service';
import { Booking } from '@shared/models';

@Component({
  selector: 'app-booking-receipt',
  imports: [CurrencyPipe, DatePipe, RouterLink, MatButtonModule, MatCardModule],
  template: `
    <div class="page">
      @if (backLink(); as link) {
        <a class="back-link no-print" [routerLink]="link">
          <span class="back-icon" aria-hidden="true">&larr;</span>
          Back to bookings
        </a>
      }

      <header class="toolbar">
        <div>
          <p class="eyebrow">GodownHub receipt</p>
          <h1>Receipt</h1>
        </div>
        <div class="actions no-print">
          <button mat-stroked-button type="button" (click)="print()" [disabled]="!canDownload()">
            Print / save PDF
          </button>
        </div>
      </header>

      @if (error()) {
        <p class="error no-print">{{ error() }}</p>
      }

      @if (loading()) {
        <p class="muted">Loading receipt...</p>
      } @else if (booking(); as b) {
        @if (!canDownload()) {
          <p class="warning no-print">Receipt is available only after payment is confirmed.</p>
        }

        <mat-card class="receipt">
          <mat-card-content>
            <div class="receipt-head">
              <div>
                <strong class="brand">GodownHub</strong>
                <p>Warehouse rental receipt</p>
              </div>
              <div class="status">
                <span [class.paid]="canDownload()">{{ b.status }}</span>
                <small>{{ b.receiptNumber }}</small>
              </div>
            </div>

            <section class="identity">
              <div>
                <span>Receipt ID</span>
                <strong>{{ b.receiptNumber }}</strong>
              </div>
              <div>
                <span>Booking ID</span>
                <strong>#{{ b.id }}</strong>
              </div>
            </section>

            <section class="section">
              <h2>Booking details</h2>
              <dl>
                <div>
                  <dt>Warehouse</dt>
                  <dd>{{ b.warehouseTitle }}</dd>
                </div>
                <div>
                  <dt>City</dt>
                  <dd>{{ b.warehouseCity }}</dd>
                </div>
                <div>
                  <dt>Rental dates</dt>
                  <dd>{{ b.startDate | date: 'dd MMM yyyy' }} to {{ b.endDate | date: 'dd MMM yyyy' }}</dd>
                </div>
                <div>
                  <dt>Duration</dt>
                  <dd>{{ b.days }} day{{ b.days === 1 ? '' : 's' }}</dd>
                </div>
              </dl>
            </section>

            <section class="section">
              <h2>Party verification</h2>
              <dl>
                <div>
                  <dt>Issued to</dt>
                  <dd>{{ b.renterName || currentUser()?.name || 'Renter' }}</dd>
                </div>
                <div>
                  <dt>Renter account ID</dt>
                  <dd>#{{ b.renterId }}</dd>
                </div>
                <div>
                  <dt>Issued by</dt>
                  <dd>{{ b.ownerName || 'Warehouse owner' }}</dd>
                </div>
                <div>
                  <dt>Owner account ID</dt>
                  <dd>#{{ b.ownerId }}</dd>
                </div>
                @if (b.renterEmail) {
                  <div>
                    <dt>Renter email</dt>
                    <dd>{{ b.renterEmail }}</dd>
                  </div>
                }
                @if (b.renterPhone) {
                  <div>
                    <dt>Renter phone</dt>
                    <dd>{{ b.renterPhone }}</dd>
                  </div>
                }
              </dl>
            </section>

            <section class="section total-section">
              <div>
                @if (b.discountAmount > 0) {
                  <span>Subtotal {{ b.grossAmount | currency: 'INR' : 'symbol' : '1.0-0' }}</span>
                  <span>
                    {{ b.couponCode }} discount -{{ b.discountAmount | currency: 'INR' : 'symbol' : '1.0-0' }}
                  </span>
                }
                <span>Total paid</span>
                <strong>{{ b.totalAmount | currency: 'INR' : 'symbol' : '1.0-0' }}</strong>
              </div>
              <p>Generated on {{ today() | date: 'dd MMM yyyy, h:mm a' }}</p>
            </section>

            <p class="fineprint">
              This receipt is generated from the GodownHub demo booking record. Payment confirmation is
              represented by the booking status shown above.
            </p>
          </mat-card-content>
        </mat-card>
      }
    </div>
  `,
  styles: `
    .page {
      max-width: 860px;
      margin: 0 auto;
      padding: 32px 16px 72px;
    }
    .toolbar {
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
    h2,
    p {
      margin: 0;
    }
    h1 {
      font-size: clamp(2rem, 4vw, 3rem);
      font-weight: 800;
    }
    h2 {
      font-size: 18px;
    }
    .actions {
      display: flex;
      flex-wrap: wrap;
      justify-content: flex-end;
      gap: 10px;
    }
    .back-link {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      margin-bottom: 18px;
      color: var(--gh-accent);
      font-weight: 700;
      text-decoration: none;
    }
    .back-icon {
      display: inline-grid;
      place-items: center;
      width: 24px;
      height: 24px;
      border: 1px solid color-mix(in srgb, var(--gh-accent) 60%, transparent);
      border-radius: 999px;
      font-size: 16px;
      line-height: 1;
      transition:
        background 160ms ease,
        transform 160ms ease;
    }
    .back-link:hover .back-icon {
      background: var(--gh-accent-soft);
      transform: translateX(-2px);
    }
    .receipt {
      padding: 14px;
    }
    .receipt-head {
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      gap: 20px;
      padding-bottom: 22px;
      border-bottom: 1px solid var(--gh-border-soft);
    }
    .brand {
      display: block;
      margin-bottom: 6px;
      color: var(--gh-accent);
      font-size: 28px;
      line-height: 1;
    }
    .status {
      display: grid;
      justify-items: end;
      gap: 6px;
    }
    .status span {
      border: 1px solid var(--gh-border-soft);
      border-radius: 999px;
      padding: 4px 12px;
      color: var(--gh-text-muted);
      font-size: 12px;
      font-weight: 700;
    }
    .status span.paid {
      border-color: color-mix(in srgb, var(--gh-success) 60%, transparent);
      color: var(--gh-success);
    }
    .status small,
    .muted,
    .fineprint,
    .receipt-head p,
    .total-section p {
      color: var(--gh-text-muted);
    }
    .section {
      padding: 22px 0;
      border-bottom: 1px solid var(--gh-border-soft);
    }
    .identity {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 14px;
      padding: 18px 0 0;
    }
    .identity div {
      border: 1px solid var(--gh-border-soft);
      border-radius: 8px;
      padding: 14px;
    }
    .identity span {
      display: block;
      color: var(--gh-text-muted);
      font-size: 12px;
    }
    .identity strong {
      display: block;
      margin-top: 6px;
      overflow-wrap: anywhere;
    }
    dl {
      display: grid;
      gap: 12px;
      margin: 14px 0 0;
    }
    dl div {
      display: grid;
      grid-template-columns: 160px minmax(0, 1fr);
      gap: 16px;
    }
    dt {
      color: var(--gh-text-muted);
    }
    dd {
      margin: 0;
      font-weight: 700;
      overflow-wrap: anywhere;
    }
    .total-section {
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      gap: 20px;
    }
    .total-section div {
      display: grid;
      gap: 6px;
    }
    .total-section span {
      color: var(--gh-text-muted);
    }
    .total-section strong {
      color: var(--gh-accent);
      font-size: 32px;
      line-height: 1;
    }
    .fineprint {
      margin-top: 18px;
      font-size: 12px;
    }
    .error {
      color: var(--gh-error);
    }
    .warning {
      margin-bottom: 16px;
      color: var(--gh-warn-text);
    }
    @media (max-width: 640px) {
      .toolbar,
      .receipt-head,
      .total-section {
        flex-direction: column;
      }
      .actions,
      .status {
        justify-content: flex-start;
        justify-items: start;
      }
      dl div {
        grid-template-columns: 1fr;
        gap: 4px;
      }
      .identity {
        grid-template-columns: 1fr;
      }
    }
    @media print {
      :host {
        color: #111;
      }
      .no-print,
      .toolbar .actions {
        display: none !important;
      }
      .page {
        max-width: none;
        padding: 0;
      }
      .receipt {
        border: 0;
        box-shadow: none;
      }
    }
  `,
})
export class BookingReceipt {
  private route = inject(ActivatedRoute);
  private bookings = inject(BookingService);
  private auth = inject(AuthService);

  booking = signal<Booking | null>(null);
  loading = signal(true);
  error = signal<string | null>(null);
  today = signal(new Date());
  currentUser = this.auth.user;

  canDownload = computed(() => {
    const b = this.booking();
    return !!b && (b.status === 'Confirmed' || b.status === 'Completed');
  });
  backLink = computed(() => {
    const role = this.currentUser()?.role;
    if (role === 'Owner') return '/owner/bookings';
    if (role === 'Renter') return '/bookings';
    return '/';
  });

  constructor() {
    const id = Number(this.route.snapshot.paramMap.get('id'));
    if (!Number.isInteger(id) || id <= 0) {
      this.error.set('Invalid booking receipt.');
      this.loading.set(false);
      return;
    }

    this.bookings.getOne(id).subscribe({
      next: (booking) => {
        this.booking.set(booking);
        this.loading.set(false);
      },
      error: (e) => {
        this.error.set(extractError(e));
        this.loading.set(false);
      },
    });
  }

  print(): void {
    if (!this.canDownload()) return;
    window.print();
  }
}
