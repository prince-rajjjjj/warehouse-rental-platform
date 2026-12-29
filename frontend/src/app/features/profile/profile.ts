import { DatePipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { AuthService } from '@core/auth/auth.service';
import { extractError } from '@core/http/http-error';
import { BookingService } from '@features/bookings/booking.service';
import { OwnerWarehouseService } from '@features/owner/owner-warehouse.service';
import { WarehouseService } from '@features/warehouses/warehouse.service';
import { Booking, OwnerWarehouse, PublicWarehouse, User } from '@shared/models';

@Component({
  selector: 'app-profile',
  imports: [
    DatePipe,
    ReactiveFormsModule,
    RouterLink,
    MatButtonModule,
    MatCardModule,
    MatFormFieldModule,
    MatInputModule,
  ],
  template: `
    <div class="wrap">
      <header class="head">
        <div>
          <p class="eyebrow">{{ user()?.role }} profile</p>
          <h1>{{ user()?.name || 'Profile' }}</h1>
        </div>
        <button mat-stroked-button type="button" (click)="refresh()" [disabled]="loading()">
          Refresh
        </button>
      </header>

      @if (error()) {
        <p class="error">{{ error() }}</p>
      }
      @if (message()) {
        <p class="success">{{ message() }}</p>
      }
      @if (verificationLink()) {
        <a mat-flat-button class="verify-link" [href]="verificationLink()" target="_blank" rel="noreferrer">
          Open verification link
        </a>
      }
      @if (user(); as u) {
        <div class="layout">
          <mat-card>
            <mat-card-header>
              <mat-card-title>Account details</mat-card-title>
            </mat-card-header>
            <mat-card-content>
              @if (activityLoading()) {
                <p class="muted">Loading account activity...</p>
              }
              @if (activityError()) {
                <p class="error">{{ activityError() }}</p>
              }

              @if (u.role === 'Owner') {
                <section class="summary" aria-label="Owner activity">
                  <div class="metric">
                    <span>{{ ownerWarehouses().length }}</span>
                    <p>Warehouse{{ ownerWarehouses().length === 1 ? '' : 's' }}</p>
                  </div>
                  <div class="metric">
                    <span>{{ approvedWarehouseCount() }}</span>
                    <p>Approved</p>
                  </div>
                  <div class="metric">
                    <span>{{ ownerBookings().length }}</span>
                    <p>Booking request{{ ownerBookings().length === 1 ? '' : 's' }}</p>
                  </div>
                </section>

                @if (ownerWarehouses().length > 0) {
                  <div class="mini-list">
                    <h3>Your warehouses</h3>
                    @for (w of ownerWarehouses().slice(0, 4); track w.id) {
                      <a class="mini-item" [routerLink]="['/owner', w.id, 'edit']">
                        <span>
                          <strong>{{ w.title }}</strong>
                          <small>{{ w.city }} · {{ w.sizeSqFt }} sq ft</small>
                        </span>
                        <span class="badge" [class.pending]="w.status !== 'Approved'">{{ w.status }}</span>
                      </a>
                    }
                    @if (ownerWarehouses().length > 4) {
                      <a class="see-all" routerLink="/owner">View all warehouses</a>
                    }
                  </div>
                }
              } @else {
                <section class="summary" aria-label="Renter activity">
                  <div class="metric">
                    <span>{{ renterBookings().length }}</span>
                    <p>Booking{{ renterBookings().length === 1 ? '' : 's' }}</p>
                  </div>
                  <div class="metric">
                    <span>{{ confirmedBookingCount() }}</span>
                    <p>Confirmed</p>
                  </div>
                  <div class="metric">
                    <span>{{ savedWarehouses().length }}</span>
                    <p>Saved warehouse{{ savedWarehouses().length === 1 ? '' : 's' }}</p>
                  </div>
                </section>
              }

              <dl class="details">
                <div>
                  <dt>Name</dt>
                  <dd>{{ u.name }}</dd>
                </div>
                <div>
                  <dt>Email</dt>
                  <dd class="editable">
                    @if (editingEmail()) {
                      <div class="edit-row" [formGroup]="contactForm">
                        <mat-form-field appearance="outline" class="compact">
                          <mat-label>Email</mat-label>
                          <input matInput type="email" formControlName="email" autocomplete="email" />
                          <mat-error>Enter a valid email</mat-error>
                        </mat-form-field>
                        <div class="edit-actions">
                          <button
                            mat-flat-button
                            type="button"
                            (click)="saveEmail()"
                            [disabled]="saving() === 'email'"
                          >
                            {{ saving() === 'email' ? 'Saving...' : 'Save' }}
                          </button>
                          <button
                            mat-stroked-button
                            type="button"
                            (click)="cancelEdit()"
                            [disabled]="saving() === 'email'"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    } @else {
                      <span class="contact-value">
                        <span>{{ u.email }}</span>
                        <span class="badge" [class.pending]="!u.emailVerified">
                          {{ u.emailVerified ? 'Verified' : 'Not verified' }}
                        </span>
                      </span>
                      <button mat-stroked-button type="button" class="mini" (click)="startEmailEdit(u)">
                        Edit
                      </button>
                    }
                  </dd>
                </div>
                <div>
                  <dt>Phone</dt>
                  <dd class="editable">
                    @if (editingPhone()) {
                      <div class="edit-row" [formGroup]="contactForm">
                        <mat-form-field appearance="outline" class="compact">
                          <mat-label>Phone</mat-label>
                          <input
                            matInput
                            formControlName="phone"
                            autocomplete="tel"
                            inputmode="numeric"
                            maxlength="10"
                          />
                          <mat-error>Enter a valid 10-digit Indian mobile number</mat-error>
                        </mat-form-field>
                        <div class="edit-actions">
                          <button
                            mat-flat-button
                            type="button"
                            (click)="savePhone()"
                            [disabled]="saving() === 'phone'"
                          >
                            {{ saving() === 'phone' ? 'Saving...' : 'Save' }}
                          </button>
                          <button
                            mat-stroked-button
                            type="button"
                            (click)="cancelEdit()"
                            [disabled]="saving() === 'phone'"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    } @else {
                      <span class="contact-value">
                        <span>{{ u.phone || 'Not added' }}</span>
                        @if (u.phone) {
                          <span class="badge" [class.pending]="!u.phoneVerified">
                            {{ u.phoneVerified ? 'Verified' : 'Not verified' }}
                          </span>
                        }
                      </span>
                      <button mat-stroked-button type="button" class="mini" (click)="startPhoneEdit(u)">
                        Edit
                      </button>
                    }
                  </dd>
                </div>
                <div>
                  <dt>Role</dt>
                  <dd>{{ u.role }}</dd>
                </div>
                <div>
                  <dt>Account ID</dt>
                  <dd>{{ u.id }}</dd>
                </div>
                <div>
                  <dt>Joined</dt>
                  <dd>{{ u.createdAt | date: 'dd MMM yyyy' }}</dd>
                </div>
              </dl>
            </mat-card-content>
          </mat-card>

          <mat-card class="profile-insights">
            <mat-card-header>
              <mat-card-title>Profile summary</mat-card-title>
            </mat-card-header>
            <mat-card-content>
              <div class="status-list">
                <div>
                  <span>Email</span>
                  <strong [class.ok]="u.emailVerified">{{ u.emailVerified ? 'Verified' : 'Needs verification' }}</strong>
                </div>
                <div>
                  <span>Phone</span>
                  <strong [class.ok]="u.phoneVerified">{{ u.phoneVerified ? 'Verified' : (u.phone ? 'Needs verification' : 'Not added') }}</strong>
                </div>
                <div>
                  <span>Member since</span>
                  <strong>{{ u.createdAt | date: 'dd MMM yyyy' }}</strong>
                </div>
              </div>

              @if (u.role === 'Owner') {
                <div class="activity-panel">
                  <h3>Owner activity</h3>
                  <div>
                    <span>Approved listings</span>
                    <strong>{{ approvedWarehouseCount() }}</strong>
                  </div>
                  <div>
                    <span>Waiting approval</span>
                    <strong>{{ ownerWarehouses().length - approvedWarehouseCount() }}</strong>
                  </div>
                  <div>
                    <span>Total requests</span>
                    <strong>{{ ownerBookings().length }}</strong>
                  </div>
                </div>
              } @else if (u.role === 'Renter') {
                <div class="activity-panel">
                  <h3>Renter activity</h3>
                  <div>
                    <span>Confirmed bookings</span>
                    <strong>{{ confirmedBookingCount() }}</strong>
                  </div>
                  <div>
                    <span>Total bookings</span>
                    <strong>{{ renterBookings().length }}</strong>
                  </div>
                  <div>
                    <span>Saved warehouses</span>
                    <strong>{{ savedWarehouses().length }}</strong>
                  </div>
                </div>
              } @else {
                <div class="activity-panel">
                  <h3>Admin activity</h3>
                  <div>
                    <span>Workspace</span>
                    <strong>Admin</strong>
                  </div>
                </div>
              }
            </mat-card-content>
          </mat-card>
        </div>
      } @else if (loading()) {
        <p class="muted">Loading profile...</p>
      }
    </div>
  `,
  styles: `
    .wrap {
      max-width: 980px;
      margin: 0 auto;
      padding: 40px 24px 72px;
    }
    .head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 16px;
      margin-bottom: 24px;
    }
    .eyebrow {
      margin: 0 0 6px;
      color: var(--gh-accent);
      font-weight: 700;
      text-transform: uppercase;
      font-size: 12px;
      letter-spacing: 0.08em;
    }
    h1 {
      margin: 0;
      font-size: clamp(2rem, 4vw, 3rem);
      font-weight: 800;
    }
    .layout {
      display: grid;
      grid-template-columns: minmax(0, 1.3fr) minmax(280px, 0.7fr);
      gap: 20px;
      align-items: start;
    }
    mat-card {
      padding: 8px;
    }
    .details {
      display: grid;
      gap: 14px;
      margin: 22px 0 20px;
    }
    .details > div {
      display: grid;
      grid-template-columns: 140px 1fr;
      gap: 16px;
      align-items: baseline;
      padding-bottom: 12px;
      border-bottom: 1px solid var(--gh-border-soft);
    }
    dt {
      color: var(--gh-text-muted);
      font-size: 14px;
    }
    dd {
      margin: 0;
      overflow-wrap: anywhere;
      font-weight: 600;
    }
    .editable {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
    }
    .contact-value {
      display: inline-flex;
      align-items: center;
      gap: 10px;
      min-width: 0;
      flex-wrap: wrap;
    }
    .badge {
      border: 1px solid color-mix(in srgb, var(--gh-success) 60%, transparent);
      color: var(--gh-success);
      border-radius: 999px;
      padding: 2px 8px;
      font-size: 12px;
      font-weight: 700;
    }
    .badge.pending {
      border-color: color-mix(in srgb, var(--gh-text-muted) 50%, transparent);
      color: var(--gh-text-muted);
    }
    .summary {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 12px;
      margin: 16px 0 20px;
    }
    .metric {
      border: 1px solid var(--gh-border-soft);
      border-radius: 8px;
      padding: 14px;
      min-width: 0;
    }
    .metric span {
      display: block;
      font-size: 28px;
      line-height: 1;
      font-weight: 800;
      color: var(--gh-accent);
    }
    .metric p {
      margin: 8px 0 0;
      color: var(--gh-text-muted);
      font-size: 13px;
    }
    .mini-list {
      display: grid;
      gap: 10px;
      margin: 4px 0 22px;
    }
    .mini-list h3 {
      margin: 0;
      font-size: 18px;
    }
    .mini-item {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      color: var(--gh-text);
      text-decoration: none;
      border: 1px solid var(--gh-border-soft);
      border-radius: 8px;
      padding: 12px;
    }
    .mini-item:hover {
      border-color: var(--gh-accent);
    }
    .mini-item span:first-child {
      display: grid;
      min-width: 0;
      gap: 4px;
    }
    .mini-item strong,
    .mini-item small {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .mini-item small {
      color: var(--gh-text-muted);
      font-weight: 500;
    }
    .see-all {
      color: var(--gh-accent);
      font-weight: 700;
      text-decoration: none;
    }
    .mini {
      flex: 0 0 auto;
      min-width: 64px;
      height: 34px;
    }
    .edit-row {
      display: grid;
      grid-template-columns: minmax(220px, 1fr) auto;
      gap: 12px;
      width: 100%;
      align-items: start;
    }
    .compact {
      width: 100%;
      margin-bottom: -20px;
    }
    .edit-actions {
      display: flex;
      gap: 8px;
      padding-top: 4px;
    }
    .profile-insights {
      position: sticky;
      top: 88px;
    }
    .status-list,
    .activity-panel {
      display: grid;
      gap: 12px;
      margin-top: 16px;
    }
    .status-list > div,
    .activity-panel > div {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 14px;
      padding: 12px 0;
      border-bottom: 1px solid var(--gh-border-soft);
    }
    .status-list span,
    .activity-panel span {
      color: var(--gh-text-muted);
      font-size: 14px;
    }
    .status-list strong,
    .activity-panel strong {
      text-align: right;
      font-weight: 800;
    }
    .status-list strong.ok {
      color: var(--gh-success);
    }
    .activity-panel {
      margin-top: 28px;
      padding-top: 6px;
    }
    .activity-panel h3 {
      margin: 0;
      font-size: 18px;
    }
    .error {
      color: var(--gh-error);
    }
    .success {
      color: var(--gh-success);
    }
    .verify-link {
      margin: 0 0 18px;
    }
    .muted {
      color: var(--gh-text-muted);
    }
    @media (max-width: 760px) {
      .head {
        align-items: flex-start;
        flex-direction: column;
      }
      .layout {
        grid-template-columns: 1fr;
      }
      .details > div {
        grid-template-columns: 1fr;
        gap: 4px;
      }
      .summary {
        grid-template-columns: 1fr;
      }
      .editable {
        align-items: flex-start;
      }
      .edit-row {
        grid-template-columns: 1fr;
      }
      .edit-actions {
        padding-top: 0;
      }
    }
  `,
})
export class Profile {
  private fb = inject(FormBuilder);
  private auth = inject(AuthService);
  private ownerWarehousesService = inject(OwnerWarehouseService);
  private bookingsService = inject(BookingService);
  private warehousesService = inject(WarehouseService);

  user = signal<User | null>(this.auth.user());
  ownerWarehouses = signal<OwnerWarehouse[]>([]);
  ownerBookings = signal<Booking[]>([]);
  renterBookings = signal<Booking[]>([]);
  savedWarehouses = signal<PublicWarehouse[]>([]);
  loading = signal(false);
  activityLoading = signal(false);
  error = signal<string | null>(null);
  activityError = signal<string | null>(null);
  message = signal<string | null>(null);
  verificationLink = signal<string | null>(null);
  editingEmail = signal(false);
  editingPhone = signal(false);
  saving = signal<'email' | 'phone' | null>(null);

  contactForm = this.fb.nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
    phone: ['', [Validators.pattern(/^[6-9]\d{9}$/)]],
  });

  constructor() {
    this.refresh();
  }

  refresh(): void {
    this.loading.set(true);
    this.error.set(null);
    this.message.set(null);
    this.verificationLink.set(null);
    this.auth.me().subscribe({
      next: (u) => {
        this.user.set(u);
        this.resetForm(u);
        this.loadActivity(u);
        this.loading.set(false);
      },
      error: (e) => {
        this.error.set(extractError(e));
        this.loading.set(false);
      },
    });
  }

  approvedWarehouseCount(): number {
    return this.ownerWarehouses().filter((w) => w.status === 'Approved').length;
  }

  confirmedBookingCount(): number {
    return this.renterBookings().filter((b) => b.status === 'Confirmed').length;
  }

  startEmailEdit(user: User): void {
    this.resetForm(user);
    this.message.set(null);
    this.verificationLink.set(null);
    this.error.set(null);
    this.editingEmail.set(true);
    this.editingPhone.set(false);
  }

  startPhoneEdit(user: User): void {
    this.resetForm(user);
    this.message.set(null);
    this.verificationLink.set(null);
    this.error.set(null);
    this.editingPhone.set(true);
    this.editingEmail.set(false);
  }

  cancelEdit(): void {
    const u = this.user();
    if (u) this.resetForm(u);
    this.editingEmail.set(false);
    this.editingPhone.set(false);
    this.error.set(null);
    this.verificationLink.set(null);
  }

  saveEmail(): void {
    const email = this.contactForm.controls.email;
    if (email.invalid) {
      email.markAsTouched();
      return;
    }

    this.saveContact('email');
  }

  savePhone(): void {
    const phone = this.contactForm.controls.phone;
    if (phone.invalid) {
      phone.markAsTouched();
      return;
    }

    this.saveContact('phone');
  }

  private saveContact(kind: 'email' | 'phone'): void {
    const u = this.user();
    if (!u) return;

    const value = this.contactForm.getRawValue();
    const email = kind === 'email' ? value.email.trim() : u.email;
    const phoneValue = kind === 'phone' ? value.phone.trim() : u.phone ?? '';
    const phone = phoneValue ? phoneValue : null;

    this.saving.set(kind);
    this.error.set(null);
    this.message.set(null);
    this.verificationLink.set(null);

    this.auth.updateContact({ email, phone }).subscribe({
      next: (response) => {
        const updated = response.user;
        const link =
          kind === 'email' ? response.emailVerificationLink ?? null : response.phoneVerificationLink ?? null;
        this.user.set(updated);
        this.resetForm(updated);
        this.editingEmail.set(false);
        this.editingPhone.set(false);
        this.saving.set(null);
        this.message.set(this.contactMessage(kind, updated, !!link, !!phone));
        this.verificationLink.set(link);
      },
      error: (e) => {
        this.error.set(extractError(e));
        this.saving.set(null);
      },
    });
  }

  private resetForm(user: User): void {
    this.contactForm.setValue({
      email: user.email,
      phone: user.phone ?? '',
    });
  }

  private contactMessage(kind: 'email' | 'phone', user: User, hasLink: boolean, hasPhone: boolean): string {
    if (kind === 'email') {
      if (user.emailVerified) return 'Email saved.';
      return hasLink
        ? 'Email updated but not verified yet. Open the verification link below.'
        : 'Email updated but not verified yet. Check the backend console for the verification link.';
    }

    if (!hasPhone) return 'Phone number removed.';
    if (user.phoneVerified) return 'Phone number saved.';
    return hasLink
      ? 'Phone number updated but not verified yet. Open the verification link below.'
      : 'Phone number updated but not verified yet. Check the backend console for the verification link.';
  }

  private loadActivity(user: User): void {
    this.activityLoading.set(true);
    this.activityError.set(null);
    this.ownerWarehouses.set([]);
    this.ownerBookings.set([]);
    this.renterBookings.set([]);
    this.savedWarehouses.set([]);

    if (user.role === 'Owner') {
      forkJoin({
        warehouses: this.ownerWarehousesService.getMine(),
        bookings: this.bookingsService.getForOwner(),
      }).subscribe({
        next: ({ warehouses, bookings }) => {
          this.ownerWarehouses.set(warehouses);
          this.ownerBookings.set(bookings);
          this.activityLoading.set(false);
        },
        error: (e) => {
          this.activityError.set(extractError(e));
          this.activityLoading.set(false);
        },
      });
      return;
    }

    if (user.role === 'Renter') {
      forkJoin({
        bookings: this.bookingsService.getMine(),
        saved: this.warehousesService.getSaved(),
      }).subscribe({
        next: ({ bookings, saved }) => {
          this.renterBookings.set(bookings);
          this.savedWarehouses.set(saved);
          this.activityLoading.set(false);
        },
        error: (e) => {
          this.activityError.set(extractError(e));
          this.activityLoading.set(false);
        },
      });
      return;
    }

    this.activityLoading.set(false);
  }
}
