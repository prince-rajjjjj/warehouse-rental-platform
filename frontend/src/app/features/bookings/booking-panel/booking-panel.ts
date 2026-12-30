import { CurrencyPipe } from '@angular/common';
import { Component, OnInit, inject, input, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { DateAdapter, MAT_DATE_FORMATS, MAT_DATE_LOCALE } from '@angular/material/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { BookingService } from '@features/bookings/booking.service';
import { WarehouseService } from '@features/warehouses/warehouse.service';
import { CouponPreview, UnavailableRange } from '@shared/models';
import { AppDateAdapter, APP_DATE_FORMATS } from '@shared/date/date-adapter';
import { daysBetween, toIsoDate } from '@shared/utils/date-utils';
import { extractError } from '@core/http/http-error';
import { DateMaskDirective } from '@shared/date/date-mask.directive';

const MIN_DAYS = 7;
const MAX_DAYS = 365;

@Component({
  selector: 'app-booking-panel',
  imports: [
    ReactiveFormsModule,
    CurrencyPipe,
    MatButtonModule,
    MatDatepickerModule,
    MatFormFieldModule,
    MatInputModule,
    DateMaskDirective,
  ],
  providers: [
    { provide: DateAdapter, useClass: AppDateAdapter },
    { provide: MAT_DATE_FORMATS, useValue: APP_DATE_FORMATS },
    { provide: MAT_DATE_LOCALE, useValue: 'en-GB' },
  ],
  template: `
    <div [formGroup]="range">
      <mat-form-field appearance="outline" class="full" subscriptSizing="dynamic">
        <mat-label>Start date</mat-label>
        <input
          matInput
          appDateMask
          maxlength="10"
          inputmode="numeric"
          [matDatepicker]="startPicker"
          formControlName="start"
          placeholder="DD/MM/YYYY"
          [min]="today"
          [matDatepickerFilter]="startFilter"
        />
        <mat-hint>DD/MM/YYYY</mat-hint>
        <mat-datepicker-toggle matIconSuffix [for]="startPicker" />
        <mat-datepicker #startPicker />
        <mat-error>{{ startError() }}</mat-error>
      </mat-form-field>

      <mat-form-field appearance="outline" class="full" subscriptSizing="dynamic">
        <mat-label>End date</mat-label>
        <input
          matInput
          appDateMask
          maxlength="10"
          inputmode="numeric"
          [matDatepicker]="endPicker"
          formControlName="end"
          placeholder="DD/MM/YYYY"
          [min]="minEnd()"
          [matDatepickerFilter]="endFilter"
        />
        <mat-hint>DD/MM/YYYY, at least {{ minDays }} days after start</mat-hint>
        <mat-datepicker-toggle matIconSuffix [for]="endPicker" />
        <mat-datepicker #endPicker [startAt]="minEnd()" />
        <mat-error>{{ endError() }}</mat-error>
      </mat-form-field>
    </div>

    @if (days() > 0 && range.valid) {
      <div class="coupon">
        <mat-form-field appearance="outline" class="coupon-field" subscriptSizing="dynamic">
          <mat-label>Coupon code</mat-label>
          <input matInput [formControl]="couponCode" placeholder="GODOWN10" />
        </mat-form-field>
        <button
          mat-stroked-button
          type="button"
          [disabled]="couponApplying() || !couponCode.value?.trim()"
          (click)="applyCoupon()"
        >
          {{ couponApplying() ? 'Applying...' : appliedCoupon() ? 'Update' : 'Apply' }}
        </button>
      </div>
      @if (couponMessage()) {
        <p class="coupon-message" [class.error]="couponError()">{{ couponMessage() }}</p>
      }
      <div class="summary">
        <div>{{ days() }} days</div>
        <div class="line">
          <span>Subtotal</span>
          <strong>{{ grossTotal() | currency: 'INR' : 'symbol' : '1.0-0' }}</strong>
        </div>
        @if (appliedCoupon(); as coupon) {
          <div class="line discount">
            <span>{{ coupon.couponCode }} discount</span>
            <strong>-{{ coupon.discountAmount | currency: 'INR' : 'symbol' : '1.0-0' }}</strong>
          </div>
        }
        <div class="total">{{ payableTotal() | currency: 'INR' : 'symbol' : '1.0-0' }}</div>
        <div class="note">Final price is confirmed by the server.</div>
      </div>
    }

    @if (problem(); as p) {
      <p class="error">{{ p }}</p>
    }
    @if (error()) {
      <p class="error">{{ error() }}</p>
    }

    <button mat-flat-button class="full cta" [disabled]="!canReserve()" (click)="reserve()">
      {{ loading() ? 'Reserving...' : 'Reserve' }}
    </button>
    <p class="note">Your dates are held for 15 minutes while you pay.</p>
  `,
  styles: `
    .full {
      width: 100%;
    }
    .summary {
      margin: 8px 0 16px;
      display: grid;
      gap: 6px;
    }
    .coupon {
      display: grid;
      grid-template-columns: minmax(0, 1fr) auto;
      gap: 10px;
      align-items: start;
      margin: 10px 0 8px;
    }
    .coupon-field {
      width: 100%;
    }
    .line {
      display: flex;
      justify-content: space-between;
      gap: 12px;
      color: var(--gh-text-muted);
      font-size: 13px;
    }
    .line strong {
      color: var(--gh-text);
      white-space: nowrap;
    }
    .line.discount,
    .line.discount strong,
    .coupon-message {
      color: var(--gh-accent);
    }
    .total {
      font-size: 22px;
      font-weight: 600;
    }
    .note {
      color: var(--gh-text-muted);
      font-size: 12px;
      margin: 4px 0;
    }
    .error {
      color: var(--gh-error);
      margin: 8px 0;
    }
    .coupon-message {
      margin: 0 0 8px;
      font-size: 12px;
      font-weight: 700;
    }
    @media (max-width: 560px) {
      .coupon {
        grid-template-columns: 1fr;
      }
    }
  `,
})
export class BookingPanel implements OnInit {
  private bookings = inject(BookingService);
  private warehouses = inject(WarehouseService);
  private router = inject(Router);

  warehouseId = input.required<number>();
  pricePerMonth = input.required<number>();

  minDays = MIN_DAYS;
  today = new Date();
  unavailable = signal<UnavailableRange[]>([]);
  loading = signal(false);
  error = signal<string | null>(null);
  couponApplying = signal(false);
  appliedCoupon = signal<CouponPreview | null>(null);
  couponMessage = signal<string | null>(null);
  couponError = signal(false);

  range = new FormGroup({
    start: new FormControl<Date | null>(null),
    end: new FormControl<Date | null>(null),
  });
  couponCode = new FormControl<string>('');

  ngOnInit(): void {
    this.loadAvailability();
    this.range.valueChanges.subscribe(() => this.clearCoupon());
    this.couponCode.valueChanges.subscribe(() => {
      this.appliedCoupon.set(null);
      this.couponMessage.set(null);
      this.couponError.set(false);
    });
  }

  // Start day: greyed out if it falls inside a booked period.
  startFilter = (d: Date | null): boolean => {
    if (!d) return true;
    const day = toIsoDate(d);
    return !this.unavailable().some((r) => day >= r.start && day < r.end);
  };

  // End (checkout) day: greyed out if it would end inside or at the end of a booked period.
  endFilter = (d: Date | null): boolean => {
    if (!d) return true;
    const day = toIsoDate(d);
    return !this.unavailable().some((r) => day > r.start && day <= r.end);
  };

  // Earliest allowed end date: start date plus the minimum number of days.
  minEnd(): Date {
    const base = this.range.value.start ?? this.today;
    return new Date(base.getFullYear(), base.getMonth(), base.getDate() + MIN_DAYS);
  }

  startError(): string {
    const c = this.range.controls.start;
    if (c.hasError('matDatepickerParse')) return 'Enter a valid date as DD/MM/YYYY';
    if (c.hasError('matDatepickerMin')) return "The start date can't be in the past";
    if (c.hasError('matDatepickerFilter')) return 'This date is already booked';
    return '';
  }

  endError(): string {
    const c = this.range.controls.end;
    if (c.hasError('matDatepickerParse')) return 'Enter a valid date as DD/MM/YYYY';
    if (c.hasError('matDatepickerMin'))
      return `End date must be at least ${MIN_DAYS} days after the start date`;
    if (c.hasError('matDatepickerFilter')) return 'This date is not available';
    return '';
  }

  days(): number {
    const { start, end } = this.range.value;
    return start && end ? daysBetween(start, end) : 0;
  }

  grossTotal(): number {
    return Math.round(((this.pricePerMonth() * this.days()) / 30) * 100) / 100;
  }

  payableTotal(): number {
    return this.appliedCoupon()?.totalAmount ?? this.grossTotal();
  }

  applyCoupon(): void {
    const { start, end } = this.range.value;
    const code = this.couponCode.value?.trim();
    if (!start || !end || !code || this.problem() || this.range.invalid) return;

    this.couponApplying.set(true);
    this.couponMessage.set(null);
    this.couponError.set(false);

    this.bookings
      .previewCoupon({
        warehouseId: this.warehouseId(),
        startDate: toIsoDate(start),
        endDate: toIsoDate(end),
        couponCode: code,
      })
      .subscribe({
        next: (quote) => {
          this.appliedCoupon.set(quote);
          this.couponCode.setValue(quote.couponCode, { emitEvent: false });
          this.couponMessage.set(quote.message);
          this.couponError.set(false);
          this.couponApplying.set(false);
        },
        error: (e) => {
          this.appliedCoupon.set(null);
          this.couponMessage.set(extractError(e));
          this.couponError.set(true);
          this.couponApplying.set(false);
        },
      });
  }

  // Problems the fields can't show on their own.
  problem(): string | null {
    const { start, end } = this.range.value;
    if (!start || !end || this.range.invalid) return null;

    if (this.days() > MAX_DAYS) return `The maximum booking is ${MAX_DAYS} days.`;

    const s = toIsoDate(start);
    const e = toIsoDate(end);
    if (this.unavailable().some((r) => s < r.end && e > r.start)) {
      return 'Some days between these dates are already booked.';
    }
    return null;
  }

  canReserve(): boolean {
    const { start, end } = this.range.value;
    return !!start && !!end && this.range.valid && !this.problem() && !this.loading() && !this.couponApplying();
  }

  reserve(): void {
    const { start, end } = this.range.value;
    if (!start || !end || !this.canReserve()) return;

    this.loading.set(true);
    this.error.set(null);

    this.bookings
      .create({
        warehouseId: this.warehouseId(),
        startDate: toIsoDate(start),
        endDate: toIsoDate(end),
        couponCode: this.appliedCoupon()?.couponCode ?? null,
      })
      .subscribe({
        next: () => this.router.navigateByUrl('/bookings'),
        error: (e) => {
          this.error.set(extractError(e));
          this.loading.set(false);
          if (e?.status === 409) this.loadAvailability();
        },
      });
  }

  private loadAvailability(): void {
    this.warehouses.getAvailability(this.warehouseId()).subscribe({
      next: (r) => this.unavailable.set(r),
      error: () => this.unavailable.set([]),
    });
  }

  private clearCoupon(): void {
    if (!this.appliedCoupon() && !this.couponMessage()) return;
    this.appliedCoupon.set(null);
    this.couponMessage.set(null);
    this.couponError.set(false);
  }
}
