import { PhotoGallery } from '@shared/components/photo-gallery/photo-gallery';
import { CurrencyPipe, DatePipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { AuthService } from '@core/auth/auth.service';
import { WarehouseService } from '@features/warehouses/warehouse.service';
import { PublicWarehouse, Review, UnavailableRange } from '@shared/models';
import { extractError } from '@core/http/http-error';
import { BookingPanel } from '@features/bookings/booking-panel/booking-panel';
import { StarRating } from '@shared/components/star-rating/star-rating';
import { toIsoDate } from '@shared/utils/date-utils';

interface AvailabilityDay {
  key: string;
  label: number | null;
  date: Date | null;
  state: 'available' | 'booked' | 'past' | 'blank';
}

interface AvailabilityMonth {
  key: string;
  label: string;
  days: AvailabilityDay[];
}

@Component({
  selector: 'app-warehouse-details',
  imports: [
    CurrencyPipe,
    RouterLink,
    MatCardModule,
    MatButtonModule,
    BookingPanel,
    PhotoGallery,
    StarRating,
    DatePipe,
  ],
  template: `
    <div class="page">
      <a mat-button routerLink="/warehouses">&larr; Back to search</a>

      @if (loading()) {
        <p>Loading...</p>
      } @else if (error()) {
        <p class="error">{{ error() }}</p>
      } @else if (w(); as w) {
        <div class="title-row">
          <h1>{{ w.title }}</h1>
          @if (w.isFeatured) {
            <span class="featured-badge">Featured</span>
          }
        </div>
        <p class="muted address-line">{{ displayAddress(w) }}</p>
        @if (auth.hasRole('Renter')) {
          <button mat-stroked-button type="button" (click)="toggleSaved()">
            {{ w.isSaved ? 'Saved warehouse' : 'Save warehouse' }}
          </button>
        }
        @if (w.verifiedDocumentTypes.length > 0) {
          <div class="verified-strip" aria-label="Verified warehouse documents">
            @for (type of w.verifiedDocumentTypes; track type) {
              <span>{{ documentTypeLabel(type) }} verified</span>
            }
          </div>
        }

        <app-photo-gallery [images]="w.imageUrls" [title]="w.title" />

        <div class="layout">
          <div>
            <h2>About this warehouse</h2>
            <p class="description">{{ w.description }}</p>

            <h2>Details</h2>
            <ul>
              <li>Size: {{ w.sizeSqFt }} sq ft</li>
              <li>Type: {{ w.type }}</li>
              <li>Listed by: {{ w.ownerName }}</li>
            </ul>

            <section class="availability">
              <div class="section-head">
                <div>
                  <h2>Availability</h2>
                  <p class="muted">Preview booked and open dates before you reserve.</p>
                </div>
                <div class="availability-actions">
                  <div class="legend" aria-label="Calendar legend">
                    <span><i class="open"></i> Available</span>
                    <span><i class="blocked"></i> Booked</span>
                  </div>
                  <button mat-stroked-button type="button" class="calendar-toggle" (click)="openAvailabilityCalendar()">
                    View 12 months
                  </button>
                </div>
              </div>

              @if (availabilityLoading()) {
                <p class="muted">Loading availability...</p>
              } @else {
                <div class="calendar-grid" aria-label="Warehouse availability calendar">
                  @for (month of previewMonths(); track month.key) {
                    <article class="calendar-month">
                      <h3>{{ month.label }}</h3>
                      <div class="weekday-row" aria-hidden="true">
                        <span>Mon</span>
                        <span>Tue</span>
                        <span>Wed</span>
                        <span>Thu</span>
                        <span>Fri</span>
                        <span>Sat</span>
                        <span>Sun</span>
                      </div>
                      <div class="day-grid">
                        @for (day of month.days; track day.key) {
                          @if (day.date) {
                            <span
                              class="day"
                              [class.booked]="day.state === 'booked'"
                              [class.past]="day.state === 'past'"
                              [attr.aria-label]="availabilityLabel(day)"
                            >
                              {{ day.label }}
                            </span>
                          } @else {
                            <span class="day blank" aria-hidden="true"></span>
                          }
                        }
                      </div>
                    </article>
                  }
                </div>
              }
            </section>

            @if (availabilityCalendarOpen()) {
              <div
                class="calendar-modal-backdrop"
                role="presentation"
                (click)="closeAvailabilityCalendar()"
              >
                <section
                  class="calendar-modal"
                  role="dialog"
                  aria-modal="true"
                  aria-label="12 month warehouse availability"
                  (click)="$event.stopPropagation()"
                >
                  <header class="calendar-modal-head">
                    <div>
                      <p class="eyebrow">Availability calendar</p>
                      <h2>{{ modalRangeLabel() }}</h2>
                    </div>
                    <button
                      type="button"
                      class="icon-button close"
                      (click)="closeAvailabilityCalendar()"
                      aria-label="Close calendar"
                    >
                      ×
                    </button>
                  </header>

                  <button
                    type="button"
                    class="swap-button swap-left"
                    (click)="shiftCalendarWindow(-6)"
                    aria-label="Show previous 6 months"
                  >
                    ←
                  </button>
                  <button
                    type="button"
                    class="swap-button swap-right"
                    (click)="shiftCalendarWindow(6)"
                    aria-label="Show next 6 months"
                  >
                    →
                  </button>

                  <div class="legend modal-legend" aria-label="Calendar legend">
                    <span><i class="open"></i> Available</span>
                    <span><i class="blocked"></i> Booked</span>
                  </div>

                  <div class="calendar-grid modal-grid" aria-label="Six month availability calendar">
                    @for (month of modalMonths(); track month.key) {
                      <article class="calendar-month">
                        <h3>{{ month.label }}</h3>
                        <div class="weekday-row" aria-hidden="true">
                          <span>Mon</span>
                          <span>Tue</span>
                          <span>Wed</span>
                          <span>Thu</span>
                          <span>Fri</span>
                          <span>Sat</span>
                          <span>Sun</span>
                        </div>
                        <div class="day-grid">
                          @for (day of month.days; track day.key) {
                            @if (day.date) {
                              <span
                                class="day"
                                [class.booked]="day.state === 'booked'"
                                [class.past]="day.state === 'past'"
                                [attr.aria-label]="availabilityLabel(day)"
                              >
                                {{ day.label }}
                              </span>
                            } @else {
                              <span class="day blank" aria-hidden="true"></span>
                            }
                          }
                        </div>
                      </article>
                    }
                  </div>
                </section>
              </div>
            }

            @if (amenities().length > 0) {
              <h2>Amenities</h2>
              <ul>
                @for (a of amenities(); track a) {
                  <li>{{ a }}</li>
                }
              </ul>
            }

            <h2>Reviews</h2>
            @if (w.averageRating !== null) {
              <p>
                <app-star-rating [value]="w.averageRating" />
                <strong>{{ w.averageRating.toFixed(1) }}</strong> out of 5 ({{ w.reviewCount }}
                {{ w.reviewCount === 1 ? 'review' : 'reviews' }})
              </p>
              @for (r of reviews(); track r.id) {
                <div class="review">
                  <div class="review-meta">
                    <app-star-rating [value]="r.rating" />
                    <strong>{{ r.reviewerName }}</strong>
                    <span class="review-date">{{ r.createdAt | date: 'dd MMM yyyy' }}</span>
                  </div>
                  @if (r.comment) {
                    <p>{{ r.comment }}</p>
                  }
                  @if (r.ownerReply) {
                    <div class="owner-reply">
                      <div class="owner-reply-meta">
                        <strong>Owner response</strong>
                        <span class="review-date">{{ r.ownerReplyAt | date: 'dd MMM yyyy' }}</span>
                      </div>
                      <p>{{ r.ownerReply }}</p>
                    </div>
                  }
                </div>
              }
            } @else {
              <p class="muted">No reviews yet.</p>
            }
          </div>

          <mat-card class="booking">
            <mat-card-content>
              <p class="price">
                {{ w.pricePerMonth | currency: 'INR' : 'symbol' : '1.0-0' }} <span>/ month</span>
              </p>

              @if (auth.hasRole('Renter')) {
                <app-booking-panel [warehouseId]="w.id" [pricePerMonth]="w.pricePerMonth" />
              } @else if (auth.user()) {
                <p class="muted">
                  Only renter accounts can book. Log in with a renter account to reserve.
                </p>
              } @else {
                <a mat-flat-button routerLink="/login">Log in to book</a>
              }
            </mat-card-content>
          </mat-card>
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
    .muted {
      color: var(--gh-text-muted);
    }
    .title-row {
      display: flex;
      align-items: flex-start;
      gap: 12px;
      flex-wrap: wrap;
    }
    .title-row h1 {
      margin-bottom: 0;
    }
    .featured-badge {
      margin-top: 12px;
      padding: 7px 11px;
      border-radius: 999px;
      background: var(--gh-accent-soft);
      color: var(--gh-accent);
      border: 1px solid color-mix(in srgb, var(--gh-accent) 35%, transparent);
      font-size: 12px;
      font-weight: 900;
      text-transform: uppercase;
      letter-spacing: 0.04em;
    }
    .error {
      color: var(--gh-error);
    }
    .layout {
      display: grid;
      grid-template-columns: 1fr 300px;
      gap: 24px;
      align-items: start;
    }
    .verified-strip {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      margin: 14px 0;
    }
    .verified-strip span {
      border: 1px solid color-mix(in srgb, var(--gh-accent) 42%, transparent);
      border-radius: 999px;
      padding: 6px 10px;
      background: var(--gh-accent-soft);
      color: var(--gh-accent);
      font-size: 12px;
      font-weight: 900;
    }
    .description {
      white-space: pre-line;
    }
    .availability {
      margin: 28px 0;
    }
    .section-head {
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      gap: 16px;
      margin-bottom: 14px;
    }
    .section-head h2,
    .section-head p {
      margin: 0;
    }
    .availability-actions {
      display: grid;
      justify-items: end;
      gap: 10px;
    }
    .legend {
      display: flex;
      flex-wrap: wrap;
      gap: 10px;
      color: var(--gh-text-muted);
      font-size: 12px;
      font-weight: 700;
    }
    .legend span {
      display: inline-flex;
      align-items: center;
      gap: 6px;
    }
    .legend i {
      width: 10px;
      height: 10px;
      border-radius: 999px;
      border: 1px solid var(--gh-border);
    }
    .legend .open {
      background: rgba(141, 238, 133, 0.18);
      border-color: rgba(141, 238, 133, 0.45);
    }
    .legend .blocked {
      background: rgba(255, 117, 117, 0.18);
      border-color: rgba(255, 117, 117, 0.55);
    }
    .calendar-toggle {
      white-space: nowrap;
    }
    .calendar-grid {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 12px;
    }
    .calendar-month {
      padding: 12px;
      border: 1px solid var(--gh-border-soft);
      border-radius: 12px;
      background: var(--gh-surface);
    }
    .calendar-month h3 {
      margin: 0 0 10px;
      font-size: 16px;
    }
    .weekday-row,
    .day-grid {
      display: grid;
      grid-template-columns: repeat(7, minmax(0, 1fr));
      gap: 5px;
    }
    .weekday-row {
      margin-bottom: 6px;
      color: var(--gh-text-muted);
      font-size: 10px;
      font-weight: 800;
      text-align: center;
      text-transform: uppercase;
    }
    .day {
      display: grid;
      place-items: center;
      min-height: 30px;
      border: 1px solid rgba(141, 238, 133, 0.34);
      border-radius: 8px;
      background: rgba(141, 238, 133, 0.1);
      color: var(--gh-text);
      font-size: 12px;
      font-weight: 800;
    }
    .day.booked {
      border-color: rgba(255, 117, 117, 0.45);
      background: rgba(255, 117, 117, 0.12);
      color: #ffb3b3;
    }
    .day.past {
      border-color: var(--gh-border-soft);
      background: rgba(255, 255, 255, 0.025);
      color: var(--gh-text-muted);
      opacity: 0.55;
    }
    .day.blank {
      border-color: transparent;
      background: transparent;
    }
    .calendar-modal-backdrop {
      position: fixed;
      inset: 0;
      z-index: 100;
      display: grid;
      place-items: center;
      padding: 24px;
      background: rgba(0, 0, 0, 0.68);
      backdrop-filter: blur(10px);
    }
    .calendar-modal {
      position: relative;
      width: min(980px, 96vw);
      max-height: min(860px, 92vh);
      overflow: auto;
      padding: 22px;
      border: 1px solid var(--gh-border);
      border-radius: 16px;
      background: color-mix(in srgb, var(--gh-surface) 92%, black);
      box-shadow: 0 28px 90px rgba(0, 0, 0, 0.55);
    }
    .calendar-modal-head {
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      gap: 16px;
      margin-bottom: 10px;
    }
    .calendar-modal-head h2,
    .calendar-modal-head p {
      margin: 0;
    }
    .eyebrow {
      color: var(--gh-accent);
      font-size: 12px;
      font-weight: 900;
      letter-spacing: 0.08em;
      text-transform: uppercase;
    }
    .icon-button,
    .swap-button {
      display: inline-grid;
      place-items: center;
      border: 1px solid var(--gh-border);
      border-radius: 999px;
      background: transparent;
      color: var(--gh-text);
      font: inherit;
      font-size: 20px;
      font-weight: 900;
      line-height: 1;
      cursor: pointer;
    }
    .icon-button {
      width: 36px;
      height: 36px;
    }
    .swap-button {
      position: fixed;
      top: 50%;
      z-index: 101;
      width: 54px;
      height: 54px;
      background: color-mix(in srgb, var(--gh-surface) 88%, black);
      font-size: 26px;
      box-shadow: 0 16px 40px rgba(0, 0, 0, 0.38);
      transform: translateY(-50%);
    }
    .swap-left {
      left: max(18px, calc((100vw - min(980px, 96vw)) / 2 - 74px));
    }
    .swap-right {
      right: max(18px, calc((100vw - min(980px, 96vw)) / 2 - 74px));
    }
    .icon-button:hover,
    .swap-button:hover {
      border-color: var(--gh-accent);
      color: var(--gh-accent);
      background: rgba(141, 238, 133, 0.08);
    }
    .icon-button.close {
      font-size: 24px;
    }
    .modal-legend {
      margin-bottom: 14px;
    }
    .modal-grid {
      grid-template-columns: repeat(3, minmax(0, 1fr));
    }
    .booking {
      position: sticky;
      top: 16px;
    }
    .price {
      font-size: 24px;
      font-weight: 600;
      margin-top: 0;
    }
    .price span {
      font-size: 14px;
      font-weight: 400;
      color: var(--gh-text-muted);
    }
    @media (max-width: 800px) {
      .layout {
        grid-template-columns: 1fr;
      }
      .calendar-grid {
        grid-template-columns: 1fr;
      }
      .section-head {
        display: grid;
      }
      .availability-actions {
        justify-items: start;
      }
      .calendar-modal {
        padding: 16px;
      }
      .calendar-modal-head {
        display: grid;
      }
      .swap-button {
        top: auto;
        bottom: 18px;
        width: 46px;
        height: 46px;
        transform: none;
      }
      .swap-left {
        left: 18px;
      }
      .swap-right {
        right: 18px;
      }
      .modal-grid {
        grid-template-columns: 1fr;
      }
    }
    .review {
      border-top: 1px solid var(--gh-border-soft);
      padding: 12px 0;
    }
    .review-meta,
    .owner-reply-meta {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      column-gap: 10px;
      row-gap: 4px;
    }
    .review-date {
      color: var(--gh-text-muted);
      font-size: 0.82em;
      font-weight: 600;
      line-height: 1.2;
    }
    .owner-reply {
      margin-top: 10px;
      padding: 12px;
      border: 1px solid color-mix(in srgb, var(--gh-accent) 30%, transparent);
      border-radius: 8px;
      background: var(--gh-accent-soft);
    }
    .owner-reply strong {
      color: var(--gh-accent);
    }
    .owner-reply p {
      margin: 6px 0 0;
    }
  `,
})
export class WarehouseDetails {
  private route = inject(ActivatedRoute);
  private service = inject(WarehouseService);
  reviews = signal<Review[]>([]);
  auth = inject(AuthService);

  w = signal<PublicWarehouse | null>(null);
  unavailable = signal<UnavailableRange[]>([]);
  availabilityLoading = signal(true);
  loading = signal(true);
  error = signal<string | null>(null);
  saving = signal(false);
  availabilityCalendarOpen = signal(false);
  calendarWindowOffset = signal(0);
  previewMonths = computed<AvailabilityMonth[]>(() => this.monthsFromOffset(0, 3));
  modalMonths = computed<AvailabilityMonth[]>(() => this.monthsFromOffset(this.calendarWindowOffset(), 6));
  modalRangeLabel = computed(() => {
    const months = this.modalMonths();
    const first = months[0]?.label ?? '';
    const last = months[months.length - 1]?.label ?? '';
    return first && last ? `${first} to ${last}` : 'Availability';
  });

  amenities() {
    const text = this.w()?.amenities;
    return text
      ? text
          .split(',')
          .map((a) => a.trim())
          .filter((a) => a)
      : [];
  }

  documentTypeLabel(type: string): string {
    switch (type) {
      case 'OwnershipProof':
        return 'Ownership';
      case 'FireSafetyCertificate':
        return 'Fire safety';
      case 'Insurance':
        return 'Insurance';
      case 'BusinessRegistration':
        return 'Business registration';
      default:
        return 'Compliance';
    }
  }

  displayAddress(w: PublicWarehouse): string {
    return [
      w.address,
      w.locality,
      w.landmark ? `Near ${w.landmark}` : null,
      w.city,
      w.state,
      w.postalCode,
    ]
      .filter((part): part is string => !!part?.trim())
      .filter((part, index, parts) => parts.indexOf(part) === index)
      .join(', ');
  }

  constructor() {
    const id = Number(this.route.snapshot.paramMap.get('id'));
    this.service.getOne(id).subscribe({
      next: (r) => {
        this.w.set(r);
        this.service.getReviews(id).subscribe({
          next: (list) => this.reviews.set(list),
          error: () => this.reviews.set([]),
        });
        this.loadAvailability(id);
        this.loading.set(false);
      },
      error: (e) => {
        this.error.set(e?.status === 404 ? 'This warehouse was not found.' : extractError(e));
        this.loading.set(false);
      },
    });
  }

  toggleSaved(): void {
    const warehouse = this.w();
    if (!warehouse || this.saving()) return;

    const next = !warehouse.isSaved;
    this.saving.set(true);
    const request = next
      ? this.service.save(warehouse.id)
      : this.service.unsave(warehouse.id);

    request.subscribe({
      next: () => {
        this.w.set({ ...warehouse, isSaved: next });
        this.saving.set(false);
      },
      error: (e) => {
        this.error.set(extractError(e));
        this.saving.set(false);
      },
    });
  }

  availabilityLabel(day: AvailabilityDay): string {
    if (!day.date) return '';

    const date = day.date.toLocaleDateString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
    const status = day.state === 'booked' ? 'booked' : day.state === 'past' ? 'past' : 'available';
    return `${date}, ${status}`;
  }

  openAvailabilityCalendar(): void {
    this.calendarWindowOffset.set(0);
    this.availabilityCalendarOpen.set(true);
  }

  closeAvailabilityCalendar(): void {
    this.availabilityCalendarOpen.set(false);
  }

  shiftCalendarWindow(months: number): void {
    this.calendarWindowOffset.update((current) => Math.max(0, current + months));
  }

  private loadAvailability(id: number): void {
    this.availabilityLoading.set(true);
    this.service.getAvailability(id).subscribe({
      next: (ranges) => {
        this.unavailable.set(ranges);
        this.availabilityLoading.set(false);
      },
      error: () => {
        this.unavailable.set([]);
        this.availabilityLoading.set(false);
      },
    });
  }

  private buildMonth(monthStart: Date): AvailabilityMonth {
    const label = monthStart.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });
    const firstWeekday = (monthStart.getDay() + 6) % 7;
    const daysInMonth = new Date(monthStart.getFullYear(), monthStart.getMonth() + 1, 0).getDate();
    const days: AvailabilityDay[] = [];

    for (let i = 0; i < firstWeekday; i++) {
      days.push({ key: `${monthStart.toISOString()}-blank-${i}`, label: null, date: null, state: 'blank' });
    }

    for (let day = 1; day <= daysInMonth; day++) {
      const date = new Date(monthStart.getFullYear(), monthStart.getMonth(), day);
      const iso = toIsoDate(date);
      days.push({
        key: iso,
        label: day,
        date,
        state: this.dayState(iso),
      });
    }

    return {
      key: `${monthStart.getFullYear()}-${monthStart.getMonth()}`,
      label,
      days,
    };
  }

  private monthsFromOffset(offset: number, count: number): AvailabilityMonth[] {
    const now = new Date();
    const start = new Date(now.getFullYear(), now.getMonth() + offset, 1);

    return Array.from({ length: count }, (_, index) =>
      this.buildMonth(new Date(start.getFullYear(), start.getMonth() + index, 1)),
    );
  }

  private dayState(iso: string): AvailabilityDay['state'] {
    const today = toIsoDate(new Date());
    if (iso < today) return 'past';
    if (this.unavailable().some((range) => iso >= range.start && iso < range.end)) return 'booked';
    return 'available';
  }
}
