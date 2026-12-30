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
              <mat-card-header>
                <mat-card-title>{{ w.title }}</mat-card-title>
                <mat-card-subtitle>{{ w.address }}, {{ w.city }}</mat-card-subtitle>
              </mat-card-header>
              <mat-card-content>
                <div class="topline">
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
                <dl>
                  <div>
                    <dt>Size</dt>
                    <dd>{{ w.sizeSqFt | number }} sq ft</dd>
                  </div>
                  <div>
                    <dt>Rent</dt>
                    <dd>{{ w.pricePerMonth | currency: 'INR' : 'symbol' : '1.0-0' }} / month</dd>
                  </div>
                  <div>
                    <dt>Photos</dt>
                    <dd>{{ w.imageUrls.length }} public · {{ w.images.length }} total</dd>
                  </div>
                  <div>
                    <dt>Created</dt>
                    <dd>{{ w.createdAt | date: 'dd MMM yyyy' }}</dd>
                  </div>
                </dl>
                <p class="amenities">{{ w.amenities || 'No amenities listed yet.' }}</p>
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
      grid-template-columns: repeat(auto-fill, minmax(310px, 1fr));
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
      height: 170px;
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
    .card mat-card-header {
      min-height: 118px;
      padding: 8px 16px 0;
    }
    .card mat-card-title {
      display: -webkit-box;
      min-height: 2.42em;
      overflow: hidden;
      -webkit-line-clamp: 2;
      -webkit-box-orient: vertical;
      line-height: 1.21;
    }
    .card mat-card-subtitle {
      display: -webkit-box;
      min-height: 2.8em;
      overflow: hidden;
      -webkit-line-clamp: 2;
      -webkit-box-orient: vertical;
      line-height: 1.4;
    }
    .card mat-card-content {
      display: flex;
      flex: 1;
      flex-direction: column;
    }
    .topline {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      margin: 4px 0 14px;
      color: var(--gh-text-muted);
    }
    dl {
      display: grid;
      gap: 10px;
      margin: 0;
    }
    dl div {
      display: flex;
      justify-content: space-between;
      gap: 12px;
      padding-bottom: 8px;
      border-bottom: 1px solid var(--gh-border-soft);
    }
    dt {
      color: var(--gh-text-muted);
    }
    dd {
      margin: 0;
      font-weight: 700;
      text-align: right;
    }
    .amenities {
      display: -webkit-box;
      min-height: 4.5em;
      margin: 20px 0 0;
      overflow: hidden;
      -webkit-line-clamp: 3;
      -webkit-box-orient: vertical;
      line-height: 1.5;
    }
    .card mat-card-actions {
      margin-top: auto;
      padding: 8px 16px 12px;
    }
    .amenities,
    .note,
    .muted {
      color: var(--gh-text-muted);
    }
    .note {
      margin-bottom: 0;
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
      dl div {
        align-items: flex-start;
        flex-direction: column;
      }
      dd {
        text-align: left;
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

  primaryImage(w: OwnerWarehouse): string | null {
    return w.imageUrls[0] ?? w.images.find((i) => i.status === 'Approved')?.url ?? null;
  }
}
