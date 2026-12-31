import { CurrencyPipe, DatePipe, DecimalPipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { OwnerWarehouseService } from '@features/owner/owner-warehouse.service';
import { OwnerWarehouse } from '@shared/models';
import { ImageUrlPipe } from '@shared/pipes/image-url.pipe';
import { extractError } from '@core/http/http-error';

@Component({
  selector: 'app-owner-dashboard',
  imports: [RouterLink, CurrencyPipe, DatePipe, DecimalPipe, ImageUrlPipe, MatButtonModule, MatCardModule],
  template: `
    <div class="page">
      <div class="header">
        <div>
          <p class="eyebrow">Owner workspace</p>
          <h1>My warehouses</h1>
          <p class="subtitle">Track listings, approval status, pricing, photos, and availability.</p>
        </div>
        <div class="header-actions">
          <a mat-stroked-button routerLink="/owner/bookings">Bookings</a>
          <a mat-stroked-button routerLink="/owner/earnings">Earnings</a>
          <a mat-flat-button routerLink="/owner/new">Add warehouse</a>
        </div>
      </div>

      @if (error()) {
        <p class="error">{{ error() }}</p>
      }

      @if (loading()) {
        <p class="muted">Loading warehouses...</p>
      } @else if (items().length === 0) {
        <mat-card class="empty">
          <mat-card-content>
            <h2>No warehouses yet</h2>
            <p class="muted">Add your first warehouse so renters can discover and book it.</p>
            <a mat-flat-button routerLink="/owner/new">Add warehouse</a>
          </mat-card-content>
        </mat-card>
      } @else {
        <section class="stats" aria-label="Warehouse summary">
          <mat-card>
            <mat-card-content>
              <strong>{{ items().length }}</strong>
              <span>Total warehouses</span>
            </mat-card-content>
          </mat-card>
          <mat-card>
            <mat-card-content>
              <strong>{{ approvedCount() }}</strong>
              <span>Live listings</span>
            </mat-card-content>
          </mat-card>
          <mat-card>
            <mat-card-content>
              <strong>{{ pendingCount() }}</strong>
              <span>Waiting approval</span>
            </mat-card-content>
          </mat-card>
          <mat-card>
            <mat-card-content>
              <strong>{{ totalSpace() | number }}</strong>
              <span>Total sq ft</span>
            </mat-card-content>
          </mat-card>
        </section>

        <div class="grid">
          @for (w of items(); track w.id) {
            <mat-card class="card">
              @if (primaryImage(w); as image) {
                <img class="cover" [src]="image | imageUrl" [alt]="w.title" />
              } @else {
                <div class="cover placeholder">No photo</div>
              }
              <mat-card-content>
                <div class="badge-row">
                  <span
                    class="badge"
                    [class.pending]="w.status === 'Pending'"
                    [class.approved]="w.status === 'Approved'"
                    [class.rejected]="w.status === 'Rejected'"
                    >{{ w.status }}</span
                  >
                  <span>{{ w.type }}</span>
                  @if (w.isFeatured) {
                    <span class="badge featured">Featured</span>
                  }
                </div>

                <h2 class="listing-title">{{ w.title }}</h2>
                <p class="address">{{ displayAddress(w) }}</p>

                <div class="quick-facts">
                  <div>
                    <span>Rent</span>
                    <strong>{{ w.pricePerMonth | currency: 'INR' : 'symbol' : '1.0-0' }}/mo</strong>
                  </div>
                  <div>
                    <span>Size</span>
                    <strong>{{ w.sizeSqFt | number }} sq ft</strong>
                  </div>
                </div>

                <div class="card-meta">
                  <div>
                    <span>Photos</span>
                    <strong>{{ w.imageUrls.length }} public · {{ w.images.length }} total</strong>
                  </div>
                  <div>
                    <span>Created</span>
                    <strong>{{ w.createdAt | date: 'dd MMM yyyy' }}</strong>
                  </div>
                </div>

                <p class="amenities">{{ amenitiesPreview(w) }}</p>
                @if (photoCount(w, 'Draft') > 0) {
                  <p class="note">
                    {{ photoCount(w, 'Draft') }} photo(s) not submitted yet. Open Edit and click
                    Save.
                  </p>
                }
                @if (photoCount(w, 'Pending') > 0) {
                  <p class="note">{{ photoCount(w, 'Pending') }} photo(s) waiting for approval.</p>
                }
              </mat-card-content>
              <mat-card-actions>
                <a mat-button [routerLink]="['/owner', w.id, 'edit']">Edit</a>
                <button mat-button (click)="remove(w)">Delete</button>
                <a mat-button [routerLink]="['/owner', w.id, 'availability']">Availability</a>
              </mat-card-actions>
            </mat-card>
          }
        </div>
      }
    </div>
  `,
  styles: `
    .page {
      padding: 32px 16px 72px;
      max-width: 1120px;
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
    .stats {
      display: grid;
      grid-template-columns: repeat(4, minmax(0, 1fr));
      gap: 14px;
      margin-bottom: 20px;
    }
    .stats mat-card-content {
      display: grid;
      gap: 8px;
    }
    .stats strong {
      color: var(--gh-accent);
      font-size: clamp(1.4rem, 2vw, 2rem);
      line-height: 1;
    }
    .stats span {
      color: var(--gh-text-muted);
      font-size: 13px;
    }
    .grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
      gap: 16px;
      align-items: stretch;
    }
    .card {
      display: flex;
      flex-direction: column;
      height: 100%;
      padding: 8px;
      overflow: hidden;
    }
    .cover {
      display: block;
      width: calc(100% + 16px);
      height: 150px;
      margin: -8px -8px 8px;
      object-fit: cover;
      background: var(--gh-border-soft);
    }
    .placeholder {
      display: grid;
      place-items: center;
      color: var(--gh-text-muted);
      font-weight: 700;
    }
    .card mat-card-content {
      display: flex;
      flex: 1;
      flex-direction: column;
      padding: 10px 16px 6px;
    }
    .listing-title {
      display: -webkit-box;
      margin: 10px 0 6px;
      overflow: hidden;
      -webkit-line-clamp: 2;
      -webkit-box-orient: vertical;
      color: var(--gh-text);
      font-size: 23px;
      font-weight: 800;
      line-height: 1.16;
    }
    .address {
      display: -webkit-box;
      min-height: 2.7em;
      margin: 0 0 14px;
      overflow: hidden;
      -webkit-line-clamp: 2;
      -webkit-box-orient: vertical;
      color: var(--gh-text-muted);
      font-size: 14px;
      font-weight: 600;
      line-height: 1.35;
    }
    .badge-row {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 8px;
      min-height: 26px;
      color: var(--gh-text-muted);
    }
    .quick-facts {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 10px;
      margin: 0 0 10px;
    }
    .quick-facts div {
      min-width: 0;
      border: 1px solid var(--gh-border-soft);
      border-radius: 8px;
      padding: 10px;
      background: color-mix(in srgb, var(--gh-surface) 88%, black);
    }
    .quick-facts span,
    .card-meta span {
      display: block;
      color: var(--gh-text-muted);
      font-size: 12px;
      font-weight: 700;
    }
    .quick-facts strong {
      display: block;
      margin-top: 4px;
      overflow: hidden;
      color: var(--gh-text);
      font-size: 17px;
      line-height: 1.2;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .card-meta {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 12px;
      padding: 10px 0;
      border-bottom: 1px solid var(--gh-border-soft);
      border-top: 1px solid var(--gh-border-soft);
    }
    .card-meta strong {
      display: block;
      margin-top: 3px;
      overflow: hidden;
      color: var(--gh-text);
      font-size: 13px;
      font-weight: 700;
      line-height: 1.25;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .amenities {
      display: -webkit-box;
      min-height: 2.7em;
      margin: 12px 0 0;
      overflow: hidden;
      -webkit-line-clamp: 2;
      -webkit-box-orient: vertical;
      font-size: 14px;
      line-height: 1.35;
    }
    .card mat-card-actions {
      margin-top: auto;
      padding: 8px 12px 10px;
      gap: 2px;
    }
    .amenities,
    .note,
    .muted {
      color: var(--gh-text-muted);
    }
    .note {
      margin: 8px 0 0;
      font-size: 12px;
      line-height: 1.35;
    }
    .error {
      color: var(--gh-error);
    }
    .badge {
      padding: 2px 10px;
      border-radius: 12px;
      font-size: 12px;
      background: var(--gh-border-soft);
    }
    .badge.pending {
      background: var(--gh-warn-bg);
      color: var(--gh-warn-text);
    }
    .badge.approved {
      background: var(--gh-ok-bg);
      color: var(--gh-ok-text);
    }
    .badge.rejected {
      background: var(--gh-bad-bg);
      color: var(--gh-bad-text);
    }
    .badge.featured {
      background: var(--gh-accent-soft);
      color: var(--gh-accent);
      border: 1px solid color-mix(in srgb, var(--gh-accent) 35%, transparent);
      font-weight: 800;
    }
    .empty {
      max-width: 560px;
    }
    .empty p {
      margin: 10px 0 18px;
    }
    @media (max-width: 820px) {
      .header {
        flex-direction: column;
      }
      .header-actions {
        justify-content: flex-start;
      }
      .stats {
        grid-template-columns: repeat(2, minmax(0, 1fr));
      }
    }
    @media (max-width: 520px) {
      .stats {
        grid-template-columns: 1fr;
      }
      .quick-facts,
      .card-meta {
        grid-template-columns: 1fr;
      }
    }
  `,
})
export class OwnerDashboard {
  private service = inject(OwnerWarehouseService);

  items = signal<OwnerWarehouse[]>([]);
  loading = signal(true);
  error = signal<string | null>(null);
  approvedCount = computed(() => this.items().filter((w) => w.status === 'Approved').length);
  pendingCount = computed(() => this.items().filter((w) => w.status === 'Pending').length);
  totalSpace = computed(() => this.items().reduce((sum, w) => sum + w.sizeSqFt, 0));

  constructor() {
    this.service.getMine().subscribe({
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

  remove(w: OwnerWarehouse): void {
    if (!confirm(`Delete "${w.title}"?`)) return;
    this.error.set(null);
    this.service.delete(w.id).subscribe({
      next: () => this.items.update((list) => list.filter((x) => x.id !== w.id)),
      error: (e) => this.error.set(extractError(e)),
    });
  }

  photoCount(w: OwnerWarehouse, status: string): number {
    return w.images.filter((i) => i.status === status).length;
  }

  displayAddress(w: OwnerWarehouse): string {
    return [w.address, w.locality, w.city, w.state, w.postalCode]
      .filter((part): part is string => !!part?.trim())
      .filter((part, index, parts) => parts.indexOf(part) === index)
      .join(', ');
  }

  amenitiesPreview(w: OwnerWarehouse): string {
    return w.amenities
      ?.split(',')
      .map((item) => item.trim())
      .filter(Boolean)
      .slice(0, 4)
      .join(' · ') || 'No amenities listed yet.';
  }

  primaryImage(w: OwnerWarehouse): string | null {
    return w.imageUrls[0] ?? w.images.find((i) => i.status === 'Approved')?.url ?? null;
  }
}
