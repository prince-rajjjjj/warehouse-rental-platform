import { CurrencyPipe, DatePipe, PercentPipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { AdminService } from '@features/admin/admin.service';
import { extractError } from '@core/http/http-error';
import { AdminCoupon, AdminCouponRequest, CouponDiscountType } from '@shared/models';

@Component({
  selector: 'app-admin-coupons',
  imports: [
    CurrencyPipe,
    DatePipe,
    PercentPipe,
    ReactiveFormsModule,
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
          <p class="eyebrow">Admin tools</p>
          <h1>Coupons</h1>
          <p class="subtitle">
            Create platform-funded discounts. Coupon value is capped by GodownHub margin, so owner payout stays protected.
          </p>
        </div>
        <div class="actions">
          <a mat-stroked-button routerLink="/admin/users">Dashboard</a>
          <button mat-stroked-button type="button" (click)="load()" [disabled]="loading()">Refresh</button>
        </div>
      </header>

      @if (error()) {
        <p class="error">{{ error() }}</p>
      }
      @if (message()) {
        <p class="success">{{ message() }}</p>
      }

      <section class="layout">
        <mat-card class="form-card">
          <mat-card-header>
            <mat-card-title>{{ editing() ? 'Edit coupon' : 'New coupon' }}</mat-card-title>
          </mat-card-header>
          <mat-card-content>
            <form [formGroup]="form" (ngSubmit)="save()">
              <div class="grid two">
                <mat-form-field appearance="outline">
                  <mat-label>Code</mat-label>
                  <input matInput formControlName="code" placeholder="GODOWN10" />
                  <mat-error>Code is required</mat-error>
                </mat-form-field>

                <mat-form-field appearance="outline">
                  <mat-label>Type</mat-label>
                  <mat-select formControlName="discountType">
                    <mat-option value="Percentage">Percentage</mat-option>
                    <mat-option value="FixedAmount">Fixed amount</mat-option>
                  </mat-select>
                </mat-form-field>
              </div>

              <mat-form-field appearance="outline" class="full">
                <mat-label>Description</mat-label>
                <input matInput formControlName="description" placeholder="New renter welcome offer" />
              </mat-form-field>

              <div class="grid two">
                <mat-form-field appearance="outline">
                  <mat-label>Value</mat-label>
                  <input matInput type="number" min="0" step="0.01" formControlName="value" />
                  <mat-error>Enter a discount value</mat-error>
                </mat-form-field>

                <mat-form-field appearance="outline">
                  <mat-label>Minimum booking amount</mat-label>
                  <input matInput type="number" min="0" step="1" formControlName="minBookingAmount" />
                </mat-form-field>
              </div>

              <div class="grid two">
                <mat-form-field appearance="outline">
                  <mat-label>Total use limit</mat-label>
                  <input matInput type="number" min="1" step="1" formControlName="maxUses" />
                </mat-form-field>

                <mat-form-field appearance="outline">
                  <mat-label>Per-user use limit</mat-label>
                  <input matInput type="number" min="1" step="1" formControlName="maxUsesPerUser" />
                </mat-form-field>
              </div>

              <div class="grid two">
                <mat-form-field appearance="outline">
                  <mat-label>Valid from</mat-label>
                  <input matInput type="date" formControlName="validFrom" />
                </mat-form-field>

                <mat-form-field appearance="outline">
                  <mat-label>Valid until</mat-label>
                  <input matInput type="date" formControlName="validUntil" />
                </mat-form-field>
              </div>

              <label class="check">
                <input type="checkbox" formControlName="isActive" />
                Active coupon
              </label>

              <div class="form-actions">
                @if (editing()) {
                  <button mat-button type="button" (click)="resetForm()">Cancel edit</button>
                }
                <button mat-flat-button type="submit" [disabled]="saving() || form.invalid">
                  {{ saving() ? 'Saving...' : editing() ? 'Save changes' : 'Create coupon' }}
                </button>
              </div>
            </form>
          </mat-card-content>
        </mat-card>

        <div class="list">
          @if (loading()) {
            <p class="muted">Loading coupons...</p>
          } @else if (coupons().length === 0) {
            <mat-card>
              <mat-card-content>
                <h2>No coupons yet</h2>
                <p class="muted">Create the first promotion when you are ready to fund discounts from margin.</p>
              </mat-card-content>
            </mat-card>
          } @else {
            @for (coupon of coupons(); track coupon.id) {
              <mat-card class="coupon-card" [class.inactive]="!coupon.isActive">
                <mat-card-content>
                  <div class="coupon-head">
                    <div>
                      <h2>{{ coupon.code }}</h2>
                      <p class="muted">{{ coupon.description || 'No description' }}</p>
                    </div>
                    <span class="badge" [class.off]="!coupon.isActive">
                      {{ coupon.isActive ? 'Active' : 'Paused' }}
                    </span>
                  </div>

                  <div class="facts">
                    <span>
                      Discount
                      <strong>
                        @if (coupon.discountType === 'Percentage') {
                          {{ coupon.value / 100 | percent: '1.0-2' }}
                        } @else {
                          {{ coupon.value | currency: 'INR' : 'symbol' : '1.0-0' }}
                        }
                      </strong>
                    </span>
                    <span>
                      Used
                      <strong>{{ coupon.usedCount }}{{ coupon.maxUses ? ' / ' + coupon.maxUses : '' }}</strong>
                    </span>
                    <span>
                      Given
                      <strong>{{ coupon.discountGiven | currency: 'INR' : 'symbol' : '1.0-0' }}</strong>
                    </span>
                  </div>

                  <p class="muted window">
                    @if (coupon.validFrom || coupon.validUntil) {
                      {{ coupon.validFrom ? (coupon.validFrom | date: 'dd MMM yyyy') : 'Now' }}
                      to
                      {{ coupon.validUntil ? (coupon.validUntil | date: 'dd MMM yyyy') : 'No end date' }}
                    } @else {
                      No date window
                    }
                  </p>

                  <div class="card-actions">
                    <button mat-stroked-button type="button" (click)="edit(coupon)">Edit</button>
                    <button mat-stroked-button type="button" (click)="toggle(coupon)">
                      {{ coupon.isActive ? 'Pause' : 'Activate' }}
                    </button>
                  </div>
                </mat-card-content>
              </mat-card>
            }
          }
        </div>
      </section>
    </div>
  `,
  styles: `
    .page {
      max-width: 1180px;
      margin: 0 auto;
      padding: 32px 16px 72px;
    }
    .header {
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      gap: 20px;
      margin-bottom: 22px;
    }
    .actions,
    .form-actions,
    .card-actions {
      display: flex;
      flex-wrap: wrap;
      gap: 10px;
      justify-content: flex-end;
    }
    .eyebrow {
      margin: 0 0 6px;
      color: var(--gh-accent);
      font-size: 12px;
      font-weight: 800;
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
      font-size: 22px;
    }
    .subtitle,
    .muted {
      color: var(--gh-text-muted);
    }
    .subtitle {
      max-width: 760px;
      margin-top: 8px;
    }
    .layout {
      display: grid;
      grid-template-columns: minmax(340px, 0.8fr) minmax(0, 1fr);
      gap: 18px;
      align-items: start;
    }
    .form-card,
    .coupon-card {
      padding: 8px;
    }
    form,
    .list {
      display: grid;
      gap: 14px;
    }
    .grid {
      display: grid;
      gap: 12px;
    }
    .two {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
    .full {
      width: 100%;
    }
    .check {
      display: flex;
      align-items: center;
      gap: 10px;
      color: var(--gh-text);
      font-weight: 700;
    }
    .check input {
      width: 18px;
      height: 18px;
      accent-color: var(--gh-accent);
    }
    .coupon-card.inactive {
      opacity: 0.72;
    }
    .coupon-head {
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      gap: 16px;
    }
    .badge {
      padding: 4px 10px;
      border-radius: 999px;
      background: var(--gh-ok-bg);
      color: var(--gh-ok-text);
      font-size: 12px;
      font-weight: 800;
    }
    .badge.off {
      background: var(--gh-neutral-bg);
      color: var(--gh-text-muted);
    }
    .facts {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 10px;
      margin: 16px 0;
    }
    .facts span {
      display: grid;
      gap: 4px;
      padding: 12px;
      border: 1px solid var(--gh-border-soft);
      border-radius: 8px;
      color: var(--gh-text-muted);
      font-size: 12px;
    }
    .facts strong {
      color: var(--gh-text);
      font-size: 18px;
    }
    .window {
      margin-bottom: 14px;
    }
    .error {
      color: var(--gh-error);
    }
    .success {
      color: var(--gh-ok-text);
      font-weight: 700;
    }
    @media (max-width: 920px) {
      .layout,
      .two {
        grid-template-columns: 1fr;
      }
      .header {
        flex-direction: column;
      }
      .actions,
      .form-actions,
      .card-actions {
        justify-content: flex-start;
      }
    }
    @media (max-width: 560px) {
      .facts {
        grid-template-columns: 1fr;
      }
    }
  `,
})
export class AdminCoupons {
  private service = inject(AdminService);

  coupons = signal<AdminCoupon[]>([]);
  loading = signal(true);
  saving = signal(false);
  editing = signal<AdminCoupon | null>(null);
  error = signal<string | null>(null);
  message = signal<string | null>(null);

  form = new FormGroup({
    code: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.maxLength(40)] }),
    description: new FormControl('', { nonNullable: true, validators: [Validators.maxLength(240)] }),
    discountType: new FormControl<CouponDiscountType>('Percentage', { nonNullable: true }),
    value: new FormControl<number | null>(10, { validators: [Validators.required, Validators.min(0.01)] }),
    minBookingAmount: new FormControl<number | null>(null),
    maxUses: new FormControl<number | null>(null),
    maxUsesPerUser: new FormControl<number | null>(1),
    validFrom: new FormControl<string | null>(null),
    validUntil: new FormControl<string | null>(null),
    isActive: new FormControl(true, { nonNullable: true }),
  });

  constructor() {
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.error.set(null);
    this.service.getCoupons().subscribe({
      next: (coupons) => {
        this.coupons.set(coupons);
        this.loading.set(false);
      },
      error: (e) => {
        this.error.set(extractError(e));
        this.loading.set(false);
      },
    });
  }

  save(): void {
    if (this.form.invalid || this.saving()) return;

    const body = this.toRequest();
    this.saving.set(true);
    this.error.set(null);
    this.message.set(null);

    const current = this.editing();
    const request = current
      ? this.service.updateCoupon(current.id, body)
      : this.service.createCoupon(body);

    request.subscribe({
      next: () => {
        this.message.set(current ? 'Coupon updated.' : 'Coupon created.');
        this.saving.set(false);
        this.resetForm();
        this.load();
      },
      error: (e) => {
        this.error.set(extractError(e));
        this.saving.set(false);
      },
    });
  }

  edit(coupon: AdminCoupon): void {
    this.editing.set(coupon);
    this.form.setValue({
      code: coupon.code,
      description: coupon.description ?? '',
      discountType: coupon.discountType,
      value: coupon.value,
      minBookingAmount: coupon.minBookingAmount ?? null,
      maxUses: coupon.maxUses ?? null,
      maxUsesPerUser: coupon.maxUsesPerUser ?? null,
      validFrom: this.toDateInput(coupon.validFrom),
      validUntil: this.toDateInput(coupon.validUntil),
      isActive: coupon.isActive,
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  toggle(coupon: AdminCoupon): void {
    this.error.set(null);
    this.service.setCouponActive(coupon.id, !coupon.isActive).subscribe({
      next: () => {
        this.coupons.update((items) =>
          items.map((item) =>
            item.id === coupon.id ? { ...item, isActive: !coupon.isActive } : item,
          ),
        );
      },
      error: (e) => this.error.set(extractError(e)),
    });
  }

  resetForm(): void {
    this.editing.set(null);
    this.form.reset({
      code: '',
      description: '',
      discountType: 'Percentage',
      value: 10,
      minBookingAmount: null,
      maxUses: null,
      maxUsesPerUser: 1,
      validFrom: null,
      validUntil: null,
      isActive: true,
    });
  }

  private toRequest(): AdminCouponRequest {
    const raw = this.form.getRawValue();
    return {
      code: raw.code.trim().toUpperCase(),
      description: raw.description.trim() || null,
      discountType: raw.discountType,
      value: Number(raw.value ?? 0),
      minBookingAmount: raw.minBookingAmount === null ? null : Number(raw.minBookingAmount),
      maxUses: raw.maxUses === null ? null : Number(raw.maxUses),
      maxUsesPerUser: raw.maxUsesPerUser === null ? null : Number(raw.maxUsesPerUser),
      validFrom: raw.validFrom ? `${raw.validFrom}T00:00:00Z` : null,
      validUntil: raw.validUntil ? `${raw.validUntil}T23:59:59Z` : null,
      isActive: raw.isActive,
    };
  }

  private toDateInput(value?: string | null): string | null {
    return value ? value.slice(0, 10) : null;
  }
}
