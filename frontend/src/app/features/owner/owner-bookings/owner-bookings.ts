import { CurrencyPipe, DatePipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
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
    RouterLink,
    MatButtonModule,
    MatCardModule,
    MatFormFieldModule,
    MatSelectModule,
  ],
  template: `
    <div class="page">
      <div class="header">
        <div>
          <p class="eyebrow">Owner workspace</p>
          <h1>Bookings</h1>
          <p class="subtitle">Monitor renter requests, payment status, and upcoming warehouse use.</p>
        </div>
        <div class="header-actions">
          <a mat-stroked-button routerLink="/owner/earnings">Earnings</a>
          <button mat-stroked-button (click)="load()" [disabled]="loading()">Refresh</button>
        </div>
      </div>

      @if (error()) {
        <p class="error">{{ error() }}</p>
      }

      @if (loading()) {
        <p class="muted">Loading bookings...</p>
      } @else if (items().length === 0) {
        <mat-card class="empty">
          <mat-card-content>
            <h2>No bookings yet</h2>
            <p class="muted">Booking requests will appear here when renters reserve your warehouses.</p>
            <a mat-flat-button routerLink="/owner">Review warehouses</a>
          </mat-card-content>
        </mat-card>
      } @else {
        <div class="summary">
          <mat-card>
            <mat-card-content>
              <div class="label">All requests</div>
              <div class="number">{{ items().length }}</div>
            </mat-card-content>
          </mat-card>
          <mat-card>
            <mat-card-content>
              <div class="label">Paid bookings</div>
              <div class="number">{{ confirmedCount() }}</div>
            </mat-card-content>
          </mat-card>
          <mat-card>
            <mat-card-content>
              <div class="label">Confirmed amount</div>
              <div class="number">
                {{ confirmedTotal() | currency: 'INR' : 'symbol' : '1.0-0' }}
              </div>
            </mat-card-content>
          </mat-card>
          <mat-card>
            <mat-card-content>
              <div class="label">Awaiting payment</div>
              <div class="number">{{ awaitingCount() }}</div>
            </mat-card-content>
          </mat-card>
          <mat-card>
            <mat-card-content>
              <div class="label">In progress</div>
              <div class="number">{{ inProgressCount() }}</div>
            </mat-card-content>
          </mat-card>
        </div>

        <div class="toolbar">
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
          <p class="muted">{{ visible().length }} showing</p>
        </div>

        @if (visible().length === 0) {
          <p class="muted">No bookings match this filter.</p>
        }

        <div class="list">
          @for (b of visible(); track b.id) {
            <mat-card class="card">
              <mat-card-content>
                <div class="booking-head">
                  <div>
                    <h2>{{ b.warehouseTitle }}</h2>
                    <p class="muted">{{ b.warehouseCity }} · Booked {{ b.createdAt | date: 'dd MMM yyyy' }}</p>
                  </div>
                  <div class="amount">
                    <strong>{{ payout(b) | currency: 'INR' : 'symbol' : '1.0-0' }}</strong>
                    <span>{{ b.days }} day{{ b.days === 1 ? '' : 's' }}</span>
                  </div>
                </div>

                <div class="chips">
                  <span class="badge" [class]="'badge ' + b.status">{{ label(b.status) }}</span>
                  @if (phase(b); as p) {
                    <span class="phase">{{ p }}</span>
                  }
                </div>

                <dl class="details">
                  <div>
                    <dt>Dates</dt>
                    <dd>{{ b.startDate | date: 'dd MMM yyyy' }} to {{ b.endDate | date: 'dd MMM yyyy' }}</dd>
                  </div>
                  <div>
                    <dt>Renter</dt>
                    <dd>{{ b.renterName || 'Renter' }}</dd>
                  </div>
                </dl>

                @if (b.reviewRating) {
                  <section class="review-box">
                    <div class="review-head">
                      <div>
                        <span class="stars">{{ stars(b.reviewRating) }}</span>
                        <strong>{{ b.reviewRating }}/5</strong>
                      </div>
                      @if (b.reviewCreatedAt) {
                        <span class="muted">{{ b.reviewCreatedAt | date: 'dd MMM yyyy' }}</span>
                      }
                    </div>
                    @if (b.reviewComment) {
                      <p class="review-comment">{{ b.reviewComment }}</p>
                    } @else {
                      <p class="muted">Renter left a rating without a written comment.</p>
                    }

                    <label class="reply-field">
                      <span>Owner response</span>
                      <textarea
                        rows="3"
                        maxlength="1000"
                        placeholder="Reply publicly to this review"
                        [value]="replyDraft(b)"
                        (input)="updateReplyDraft(b.id, $any($event.target).value)"
                      ></textarea>
                    </label>
                    <div class="reply-actions">
                      @if (b.reviewOwnerReplyAt) {
                        <span class="muted">Last replied {{ b.reviewOwnerReplyAt | date: 'dd MMM yyyy, h:mm a' }}</span>
                      }
                      <button
                        mat-stroked-button
                        type="button"
                        (click)="saveReply(b)"
                        [disabled]="savingReplyId() === b.id"
                      >
                        {{ savingReplyId() === b.id ? 'Saving...' : 'Save response' }}
                      </button>
                    </div>
                  </section>
                }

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
                  <div class="card-actions">
                    <a mat-stroked-button [routerLink]="['/bookings', b.id, 'chat']">
                      Open chat
                      @if (b.unreadMessageCount > 0) {
                        <span class="unread">{{ b.unreadMessageCount }}</span>
                      }
                    </a>
                    <a mat-stroked-button [routerLink]="['/bookings', b.id, 'receipt']">
                      View receipt
                    </a>
                  </div>
                } @else if (b.status === 'PendingPayment') {
                  <p class="muted">Contact details appear after the renter pays.</p>
                  <div class="card-actions">
                    <a mat-stroked-button [routerLink]="['/bookings', b.id, 'chat']">
                      Open chat
                      @if (b.unreadMessageCount > 0) {
                        <span class="unread">{{ b.unreadMessageCount }}</span>
                      }
                    </a>
                  </div>
                } @else {
                  <div class="card-actions">
                    <a mat-stroked-button [routerLink]="['/bookings', b.id, 'chat']">
                      Open chat
                      @if (b.unreadMessageCount > 0) {
                        <span class="unread">{{ b.unreadMessageCount }}</span>
                      }
                    </a>
                  </div>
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
      padding: 32px 16px 72px;
      max-width: 1040px;
      margin: 0 auto;
    }
    .header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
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
    h2 {
      font-size: 20px;
    }
    .subtitle {
      margin: 8px 0 0;
      color: var(--gh-text-muted);
    }
    .header-actions {
      display: flex;
      flex-wrap: wrap;
      justify-content: flex-end;
      gap: 10px;
    }
    .summary {
      display: grid;
      grid-template-columns: repeat(5, minmax(0, 1fr));
      gap: 14px;
      margin: 16px 0 20px;
    }
    .summary mat-card-content {
      display: grid;
      gap: 8px;
    }
    .number {
      color: var(--gh-accent);
      font-size: clamp(1.4rem, 2vw, 2rem);
      font-weight: 800;
      line-height: 1;
    }
    .label {
      color: var(--gh-text-muted);
      font-size: 13px;
    }
    .toolbar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      margin-bottom: 8px;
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
    .booking-head {
      display: grid;
      grid-template-columns: minmax(0, 1fr) auto;
      gap: 16px;
      align-items: start;
    }
    .amount {
      display: grid;
      justify-items: end;
      gap: 4px;
      white-space: nowrap;
    }
    .amount strong {
      font-size: 22px;
    }
    .amount span {
      color: var(--gh-text-muted);
      font-size: 12px;
    }
    .chips {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      align-items: center;
      margin: 16px 0;
    }
    .details {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 12px;
      margin: 0;
    }
    .details div {
      padding: 12px;
      border: 1px solid var(--gh-border-soft);
      border-radius: 8px;
    }
    dt {
      color: var(--gh-text-muted);
      font-size: 12px;
    }
    dd {
      margin: 4px 0 0;
      font-weight: 700;
    }
    .contact a {
      color: inherit;
    }
    .review-box {
      display: grid;
      gap: 10px;
      margin-top: 14px;
      padding: 14px;
      border: 1px solid var(--gh-border-soft);
      border-radius: 8px;
      background: rgba(255, 255, 255, 0.02);
    }
    .review-head,
    .reply-actions {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      flex-wrap: wrap;
    }
    .review-head > div {
      display: flex;
      align-items: center;
      gap: 8px;
    }
    .stars {
      color: var(--gh-accent);
      letter-spacing: 0.03em;
      font-weight: 900;
    }
    .review-comment {
      margin: 0;
      white-space: pre-line;
    }
    .reply-field {
      display: grid;
      gap: 6px;
      color: var(--gh-accent);
      font-size: 13px;
      font-weight: 800;
    }
    .reply-field textarea {
      width: 100%;
      resize: vertical;
      min-height: 88px;
      padding: 12px;
      border: 1px solid var(--gh-border);
      border-radius: 8px;
      background: var(--gh-surface);
      color: var(--gh-text);
      font: inherit;
      font-weight: 500;
    }
    .reply-field textarea:focus {
      border-color: var(--gh-accent);
      outline: none;
      box-shadow: 0 0 0 2px rgba(141, 238, 133, 0.14);
    }
    .card-actions {
      display: flex;
      justify-content: flex-end;
      margin-top: 14px;
    }
    .muted {
      color: var(--gh-text-muted);
    }
    .error {
      color: var(--gh-error);
    }
    .phase {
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
    .unread {
      display: inline-grid;
      place-items: center;
      min-width: 18px;
      height: 18px;
      margin-left: 6px;
      padding: 0 5px;
      border-radius: 999px;
      background: var(--gh-accent);
      color: #071007;
      font-size: 11px;
      font-weight: 800;
      line-height: 1;
    }
    .empty {
      max-width: 560px;
    }
    .empty p {
      margin: 10px 0 18px;
    }
    @media (max-width: 900px) {
      .summary {
        grid-template-columns: repeat(2, minmax(0, 1fr));
      }
      .header {
        flex-direction: column;
      }
      .header-actions {
        justify-content: flex-start;
      }
    }
    @media (max-width: 620px) {
      .summary,
      .details,
      .booking-head {
        grid-template-columns: 1fr;
      }
      .toolbar {
        align-items: flex-start;
        flex-direction: column;
      }
      .filter {
        width: 100%;
      }
      .amount {
        justify-items: start;
      }
      .card-actions {
        justify-content: flex-start;
      }
    }
  `,
})
export class OwnerBookings {
  private service = inject(BookingService);

  items = signal<Booking[]>([]);
  loading = signal(true);
  error = signal<string | null>(null);
  filter = signal<Filter>('All');
  replyDrafts = signal<Record<number, string>>({});
  savingReplyId = signal<number | null>(null);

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
  confirmedTotal = computed(() => this.confirmed().reduce((sum, b) => sum + this.payout(b), 0));
  awaitingCount = computed(() => this.items().filter((b) => b.status === 'PendingPayment').length);
  inProgressCount = computed(() => this.confirmed().filter((b) => this.phase(b) === 'In progress').length);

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

  stars(rating: number): string {
    return '★'.repeat(rating) + '☆'.repeat(Math.max(0, 5 - rating));
  }

  payout(b: Booking): number {
    return b.ownerPayoutAmount || b.totalAmount;
  }

  replyDraft(b: Booking): string {
    const drafts = this.replyDrafts();
    return drafts[b.id] ?? b.reviewOwnerReply ?? '';
  }

  updateReplyDraft(bookingId: number, value: string): void {
    this.replyDrafts.update((drafts) => ({ ...drafts, [bookingId]: value }));
  }

  saveReply(b: Booking): void {
    if (this.savingReplyId()) return;

    const reply = this.replyDraft(b).trim();
    this.savingReplyId.set(b.id);
    this.error.set(null);
    this.service.replyToReview(b.id, { reply: reply || null }).subscribe({
      next: () => {
        const now = reply ? new Date().toISOString() : null;
        this.items.update((items) =>
          items.map((item) =>
            item.id === b.id
              ? { ...item, reviewOwnerReply: reply || null, reviewOwnerReplyAt: now }
              : item,
          ),
        );
        this.replyDrafts.update((drafts) => ({ ...drafts, [b.id]: reply }));
        this.savingReplyId.set(null);
      },
      error: (e) => {
        this.error.set(extractError(e));
        this.savingReplyId.set(null);
      },
    });
  }

  load(): void {
    this.loading.set(true);
    this.error.set(null);
    this.service.getForOwner().subscribe({
      next: (list) => {
        this.items.set(list);
        this.replyDrafts.set(
          Object.fromEntries(list.map((b) => [b.id, b.reviewOwnerReply ?? ''])),
        );
        this.loading.set(false);
      },
      error: (e) => {
        this.error.set(extractError(e));
        this.loading.set(false);
      },
    });
  }
}
