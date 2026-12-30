import { CurrencyPipe } from '@angular/common';
import { Component, OnInit, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthService } from '@core/auth/auth.service';
import { WarehouseService } from '@features/warehouses/warehouse.service';
import { ImageUrlPipe } from '@shared/pipes/image-url.pipe';
import { PublicWarehouse } from '@shared/models';
import { StarRating } from '@shared/components/star-rating/star-rating';

@Component({
  selector: 'app-warehouse-card',
  imports: [CurrencyPipe, RouterLink, ImageUrlPipe, StarRating],
  template: `
    <article class="card">
      <div class="media">
        @if (auth.hasRole('Renter')) {
          <button
            type="button"
            class="save"
            [class.saved]="saved()"
            [disabled]="saving()"
            (click)="toggleSaved($event)"
          >
            {{ saved() ? 'Saved' : 'Save' }}
          </button>
        }

        @if (warehouse().isFeatured) {
          <span class="featured-badge">Featured</span>
        }

        @if (warehouse().imageUrls.length > 0) {
          <img
            [src]="warehouse().imageUrls[0] | imageUrl"
            [alt]="warehouse().title"
            loading="lazy"
          />
        } @else {
          <div class="placeholder">No photo yet</div>
        }
      </div>

      <div class="body">
        <span class="city">{{ warehouse().city }}</span>
        <h3 class="title">{{ warehouse().title }}</h3>
        <p class="meta">{{ warehouse().sizeSqFt }} sq ft &middot; {{ warehouse().type }}</p>
        <p class="price">
          {{ warehouse().pricePerMonth | currency: 'INR' : 'symbol' : '1.0-0' }}
          <span>/ month</span>
        </p>

        @if (warehouse().averageRating !== null) {
          <p class="rating">
            <app-star-rating [value]="warehouse().averageRating ?? 0" />
            <span
              >{{ (warehouse().averageRating ?? 0).toFixed(1) }} ({{
                warehouse().reviewCount
              }})</span
            >
          </p>
        } @else {
          <p class="rating none">No reviews yet</p>
        }

        <a class="view" [routerLink]="['/warehouse', warehouse().id]">View Details</a>
      </div>
    </article>
  `,
  styles: `
    :host {
      display: block;
    }

    .card {
      position: relative;
      height: 100%;
      display: flex;
      flex-direction: column;
      background: var(--gh-surface);
      border: 1px solid var(--gh-border);
      border-radius: 14px;
      overflow: hidden;
      transition:
        transform 0.2s ease,
        border-color 0.2s ease,
        box-shadow 0.2s ease;
    }
    .card:hover {
      transform: translateY(-4px);
      border-color: var(--gh-accent);
      box-shadow: 0 14px 30px rgba(0, 0, 0, 0.5);
    }

    .media {
      position: relative;
      aspect-ratio: 16 / 10;
      overflow: hidden;
      background: var(--gh-surface-2);
    }
    .media img {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
      object-fit: cover;
    }
    .placeholder {
      height: 100%;
      display: flex;
      align-items: center;
      justify-content: center;
      color: var(--gh-text-muted);
      font-size: 14px;
    }
    .save {
      position: absolute;
      top: 10px;
      right: 10px;
      z-index: 3;
      padding: 7px 12px;
      border: 1px solid rgba(255, 255, 255, 0.28);
      border-radius: 999px;
      color: var(--gh-text);
      background: rgba(15, 17, 17, 0.82);
      font: inherit;
      font-size: 13px;
      font-weight: 700;
      cursor: pointer;
    }
    .save.saved {
      color: #111;
      background: var(--gh-accent);
      border-color: var(--gh-accent);
    }
    .save:disabled {
      opacity: 0.7;
      cursor: wait;
    }
    .featured-badge {
      position: absolute;
      left: 10px;
      top: 10px;
      z-index: 3;
      padding: 7px 10px;
      border-radius: 999px;
      background: rgba(141, 238, 133, 0.92);
      color: #101412;
      font-size: 12px;
      font-weight: 900;
      text-transform: uppercase;
      letter-spacing: 0.04em;
    }

    .body {
      flex: 1;
      display: flex;
      flex-direction: column;
      padding: 16px 18px 18px;
    }
    .city {
      color: var(--gh-accent);
      font-size: 13px;
      font-weight: 600;
    }
    .title {
      margin: 4px 0 6px;
      font-size: 18px;
      line-height: 1.3;
      display: -webkit-box;
      -webkit-line-clamp: 2;
      -webkit-box-orient: vertical;
      overflow: hidden;
      min-height: 2.6em;
    }
    .meta {
      margin: 0 0 6px;
      color: var(--gh-text-muted);
      font-size: 14px;
    }
    .price {
      margin: 0 0 8px;
      color: var(--gh-amber);
      font-weight: 700;
      font-size: 16px;
    }
    .price span {
      font-weight: 400;
      font-size: 13px;
      color: var(--gh-text-muted);
    }
    .rating {
      margin: 0 0 12px;
      font-size: 13px;
      color: var(--gh-text-muted);
      display: flex;
      align-items: center;
      gap: 6px;
    }
    .rating.none {
      display: block;
    }
    .view {
      margin-top: auto;
      text-align: center;
      font-weight: 600;
      text-decoration: none;
    }
    .view:hover {
      text-decoration: underline;
    }
    /* The link covers the whole card, so the card is one big click target. */
    .view::after {
      content: '';
      position: absolute;
      inset: 0;
      z-index: 1;
    }

    @media (prefers-reduced-motion: reduce) {
      .card {
        transition: none;
      }
      .card:hover {
        transform: none;
      }
    }
  `,
})
export class WarehouseCard {
  warehouse = input.required<PublicWarehouse>();
  auth = inject(AuthService);
  private service = inject(WarehouseService);

  saved = signal(false);
  saving = signal(false);

  ngOnInit(): void {
    this.saved.set(this.warehouse().isSaved);
  }

  toggleSaved(event: MouseEvent): void {
    event.preventDefault();
    event.stopPropagation();
    if (this.saving()) return;

    const next = !this.saved();
    this.saving.set(true);
    const request = next
      ? this.service.save(this.warehouse().id)
      : this.service.unsave(this.warehouse().id);

    request.subscribe({
      next: () => {
        this.saved.set(next);
        this.warehouse().isSaved = next;
        this.saving.set(false);
      },
      error: () => this.saving.set(false),
    });
  }
}
