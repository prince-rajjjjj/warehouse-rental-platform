import { PhotoGallery } from '@shared/components/photo-gallery/photo-gallery';
import { CurrencyPipe, DatePipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { AuthService } from '@core/auth/auth.service';
import { WarehouseService } from '@features/warehouses/warehouse.service';
import { PublicWarehouse, Review } from '@shared/models';
import { extractError } from '@core/http/http-error';
import { BookingPanel } from '@features/bookings/booking-panel/booking-panel';
import { StarRating } from '@shared/components/star-rating/star-rating';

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
        <h1>{{ w.title }}</h1>
        <p class="muted">{{ w.address }}, {{ w.city }}</p>
        @if (auth.hasRole('Renter')) {
          <button mat-stroked-button type="button" (click)="toggleSaved()">
            {{ w.isSaved ? 'Saved warehouse' : 'Save warehouse' }}
          </button>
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
                  <div>
                    <app-star-rating [value]="r.rating" />
                    <strong>{{ r.reviewerName }}</strong>
                    <span class="muted">{{ r.createdAt | date: 'dd MMM yyyy' }}</span>
                  </div>
                  @if (r.comment) {
                    <p>{{ r.comment }}</p>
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
    .error {
      color: var(--gh-error);
    }
    .layout {
      display: grid;
      grid-template-columns: 1fr 300px;
      gap: 24px;
      align-items: start;
    }
    .description {
      white-space: pre-line;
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
    }
    .review {
      border-top: 1px solid var(--gh-border-soft);
      padding: 12px 0;
    }
  `,
})
export class WarehouseDetails {
  private route = inject(ActivatedRoute);
  private service = inject(WarehouseService);
  reviews = signal<Review[]>([]);
  auth = inject(AuthService);

  w = signal<PublicWarehouse | null>(null);
  loading = signal(true);
  error = signal<string | null>(null);
  saving = signal(false);

  amenities() {
    const text = this.w()?.amenities;
    return text
      ? text
          .split(',')
          .map((a) => a.trim())
          .filter((a) => a)
      : [];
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
}
