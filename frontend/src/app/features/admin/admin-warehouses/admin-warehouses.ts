import { CurrencyPipe, DatePipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { forkJoin, Observable } from 'rxjs';
import { AdminService } from '@features/admin/admin.service';
import { ImageUrlPipe } from '@shared/pipes/image-url.pipe';
import { AdminWarehouse } from '@shared/models';
import { extractError } from '@core/http/http-error';

@Component({
  selector: 'app-admin-warehouses',
  imports: [CurrencyPipe, DatePipe, ImageUrlPipe, RouterLink, MatCardModule, MatButtonModule],
  template: `
    <div class="page">
      <header class="header">
        <div>
          <p class="eyebrow">Admin control</p>
          <h1>Review queue</h1>
          <p class="subtitle">
            Approve new listings, changed warehouse details, photos, and compliance documents.
          </p>
        </div>
        <div class="header-actions">
          <a mat-stroked-button routerLink="/admin/users">Dashboard</a>
          <button mat-stroked-button type="button" (click)="load()" [disabled]="busy() || loading()">
            Refresh
          </button>
        </div>
      </header>

      @if (error()) {
        <p class="error">{{ error() }}</p>
      }

      @if (loading()) {
        <p class="muted">Loading review queue...</p>
      } @else if (items().length === 0) {
        <mat-card class="empty">
          <mat-card-content>
            <h2>Nothing is waiting for review</h2>
            <p class="muted">New owner listings and pending photos will appear here.</p>
            <a mat-flat-button routerLink="/admin/users">Open dashboard</a>
          </mat-card-content>
        </mat-card>
      } @else {
        <section class="stats" aria-label="Review summary">
          <mat-card>
            <mat-card-content>
              <strong>{{ items().length }}</strong>
              <span>Total items</span>
            </mat-card-content>
          </mat-card>
          <mat-card>
            <mat-card-content>
              <strong>{{ listingReviewCount() }}</strong>
              <span>Listing reviews</span>
            </mat-card-content>
          </mat-card>
          <mat-card>
            <mat-card-content>
              <strong>{{ photoOnlyCount() }}</strong>
              <span>Media/doc reviews</span>
            </mat-card-content>
          </mat-card>
          <mat-card>
            <mat-card-content>
              <strong>{{ pendingPhotoCount() }}</strong>
              <span>Pending photos</span>
            </mat-card-content>
          </mat-card>
          <mat-card>
            <mat-card-content>
              <strong>{{ pendingDocumentCount() }}</strong>
              <span>Pending documents</span>
            </mat-card-content>
          </mat-card>
        </section>

        <div class="list">
          @for (w of items(); track w.id) {
            <mat-card class="card">
              <mat-card-content>
                <div class="card-head">
                  <div>
                    <h2>{{ w.title }}</h2>
                    <p class="muted">{{ displayAddress(w) }}</p>
                  </div>
                  <span class="tag" [class.listing]="w.listingNeedsReview">
                    {{ w.listingNeedsReview ? 'New or changed listing' : reviewLabel(w) }}
                  </span>
                </div>

                <p class="description">{{ w.description }}</p>

                <dl class="facts">
                  <div>
                    <dt>Size</dt>
                    <dd>{{ w.sizeSqFt }} sq ft</dd>
                  </div>
                  <div>
                    <dt>Type</dt>
                    <dd>{{ w.type }}</dd>
                  </div>
                  <div>
                    <dt>Rent</dt>
                    <dd>{{ w.pricePerMonth | currency: 'INR' : 'symbol' : '1.0-0' }} / month</dd>
                  </div>
                  <div>
                    <dt>Owner</dt>
                    <dd>{{ w.ownerName }}</dd>
                  </div>
                </dl>

                @if (w.amenities) {
                  <p class="amenities">Amenities: {{ w.amenities }}</p>
                }
                <p class="muted">Contact: {{ w.ownerEmail }}</p>

                @if (w.imageUrls.length > 0) {
                  <h3>Photos already public</h3>
                  <div class="thumbs">
                    @for (url of w.imageUrls; track url) {
                      <img [src]="url | imageUrl" alt="Approved photo" />
                    }
                  </div>
                }

                <h3>New photos to review</h3>
                @if (w.pendingImages.length === 0) {
                  <p class="muted">No new photos.</p>
                } @else {
                  <div class="thumbs">
                    @for (img of w.pendingImages; track img.id) {
                      <div class="thumb">
                        <a [href]="img.url | imageUrl" target="_blank" rel="noopener">
                          <img [src]="img.url | imageUrl" alt="Photo to review" />
                        </a>
                        <button mat-button [disabled]="busy()" (click)="rejectPhoto(img.id)">
                          Reject photo
                        </button>
                      </div>
                    }
                  </div>
                }

                <h3>Documents to review</h3>
                @if (w.pendingDocuments.length === 0) {
                  <p class="muted">No new documents.</p>
                } @else {
                  <div class="documents">
                    @for (doc of w.pendingDocuments; track doc.id) {
                      <div class="document-card">
                        <div>
                          <strong>{{ doc.title }}</strong>
                          <span>{{ doc.typeLabel }}</span>
                          <span>File: {{ doc.originalFileName }}</span>
                          @if (doc.expiresOn) {
                            <span>Expires: {{ doc.expiresOn }}</span>
                          }
                        </div>
                        <div class="document-actions">
                          <a mat-button [href]="doc.url | imageUrl" target="_blank" rel="noopener">
                            Open
                          </a>
                          <button mat-button [disabled]="busy()" (click)="approveDocument(doc.id)">
                            Approve
                          </button>
                          <button mat-button [disabled]="busy()" (click)="rejectDocument(doc.id)">
                            Reject
                          </button>
                        </div>
                      </div>
                    }
                  </div>
                }
              </mat-card-content>
              <mat-card-actions>
                <button mat-flat-button [disabled]="busy()" (click)="decide(w, true)">
                  {{ w.listingNeedsReview ? 'Approve' : 'Approve photos' }}
                </button>
                <button mat-button [disabled]="busy()" (click)="decide(w, false)">
                  {{ w.listingNeedsReview ? 'Reject' : 'Reject all photos' }}
                </button>
              </mat-card-actions>
            </mat-card>
          }
        </div>
      }

      @if (!loading()) {
        <section class="featured-admin" aria-label="Featured warehouse controls">
          <div class="section-head">
            <div>
              <h2>Featured listings</h2>
              <p class="muted">Promoted approved warehouses appear first in renter search.</p>
            </div>
          </div>

          @if (approvedItems().length === 0) {
            <mat-card class="empty">
              <mat-card-content>
                <h3>No approved warehouses yet</h3>
                <p class="muted">Approve a listing before it can be featured.</p>
              </mat-card-content>
            </mat-card>
          } @else {
            <div class="featured-list">
              @for (w of approvedItems(); track w.id) {
                <mat-card class="featured-row">
                  <mat-card-content>
                    <div>
                      <h3>{{ w.title }}</h3>
                      <p class="muted">{{ w.city }} · {{ w.sizeSqFt }} sq ft · {{ w.ownerName }}</p>
                    </div>
                    <div class="featured-status">
                      @if (w.isFeatured) {
                        <span class="tag featured">Featured until {{ w.featuredUntil | date: 'dd MMM yyyy' }}</span>
                        <button mat-button type="button" [disabled]="busy()" (click)="unfeature(w)">
                          Remove
                        </button>
                      } @else {
                        <span class="muted">Not featured</span>
                        <button mat-flat-button type="button" [disabled]="busy()" (click)="feature(w)">
                          Feature 30 days
                        </button>
                      }
                    </div>
                  </mat-card-content>
                </mat-card>
              }
            </div>
          }
        </section>
      }
    </div>
  `,
  styles: `
    .page {
      padding: 32px 16px 72px;
      max-width: 1080px;
      margin: 0 auto;
    }
    .header {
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
    h3 {
      margin: 0;
    }
    h1 {
      font-size: clamp(2rem, 4vw, 3rem);
      font-weight: 800;
    }
    h2 {
      font-size: 22px;
    }
    h3 {
      margin: 18px 0 10px;
      font-size: 15px;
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
      grid-template-columns: repeat(5, minmax(0, 1fr));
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
    .list {
      display: flex;
      flex-direction: column;
      gap: 16px;
    }
    .featured-admin {
      margin-top: 32px;
    }
    .section-head {
      display: flex;
      justify-content: space-between;
      gap: 16px;
      margin-bottom: 12px;
    }
    .section-head p {
      margin: 6px 0 0;
    }
    .featured-list {
      display: grid;
      gap: 10px;
    }
    .featured-row mat-card-content {
      display: grid;
      grid-template-columns: minmax(0, 1fr) auto;
      gap: 16px;
      align-items: center;
    }
    .featured-status {
      display: flex;
      align-items: center;
      justify-content: flex-end;
      gap: 10px;
    }
    .tag.featured {
      background: var(--gh-accent-soft);
      color: var(--gh-accent);
      border: 1px solid color-mix(in srgb, var(--gh-accent) 35%, transparent);
    }
    .card {
      padding: 8px;
    }
    .card-head {
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      gap: 16px;
      margin-bottom: 16px;
    }
    .description {
      margin: 0 0 16px;
    }
    .facts {
      display: grid;
      grid-template-columns: repeat(4, minmax(0, 1fr));
      gap: 12px;
      margin: 0 0 14px;
    }
    .facts div {
      border: 1px solid var(--gh-border-soft);
      border-radius: 8px;
      padding: 12px;
    }
    dt {
      color: var(--gh-text-muted);
      font-size: 12px;
    }
    dd {
      margin: 4px 0 0;
      font-weight: 700;
    }
    .amenities {
      color: var(--gh-text-muted);
    }
    .muted {
      color: var(--gh-text-muted);
    }
    .error {
      color: var(--gh-error);
    }
    .tag {
      flex: 0 0 auto;
      padding: 2px 10px;
      border-radius: 12px;
      font-size: 12px;
      background: var(--gh-info-bg);
      color: var(--gh-info-text);
    }
    .tag.listing {
      background: var(--gh-warn-bg);
      color: var(--gh-warn-text);
    }
    .thumbs {
      display: flex;
      flex-wrap: wrap;
      gap: 12px;
    }
    .thumb {
      display: flex;
      flex-direction: column;
      align-items: flex-start;
    }
    img {
      width: 180px;
      height: 130px;
      object-fit: cover;
      border-radius: 8px;
      display: block;
    }
    .documents {
      display: grid;
      gap: 10px;
    }
    .document-card {
      display: grid;
      grid-template-columns: minmax(0, 1fr) auto;
      gap: 12px;
      align-items: center;
      border: 1px solid var(--gh-border-soft);
      border-radius: 8px;
      padding: 12px;
    }
    .document-card div:first-child {
      display: grid;
      gap: 3px;
    }
    .document-card span {
      color: var(--gh-text-muted);
      font-size: 13px;
    }
    .document-actions {
      display: flex;
      flex-wrap: wrap;
      justify-content: flex-end;
      gap: 6px;
    }
    .empty {
      max-width: 560px;
    }
    .empty p {
      margin: 10px 0 18px;
    }
    @media (max-width: 860px) {
      .header,
      .card-head {
        flex-direction: column;
      }
      .header-actions {
        justify-content: flex-start;
      }
      .stats,
      .facts {
        grid-template-columns: repeat(2, minmax(0, 1fr));
      }
      .document-card {
        grid-template-columns: 1fr;
      }
      .featured-row mat-card-content {
        grid-template-columns: 1fr;
      }
      .featured-status {
        justify-content: flex-start;
      }
      .document-actions {
        justify-content: flex-start;
      }
    }
    @media (max-width: 560px) {
      .stats,
      .facts {
        grid-template-columns: 1fr;
      }
      img {
        width: 100%;
        height: auto;
        aspect-ratio: 4 / 3;
      }
      .thumb {
        width: 100%;
      }
    }
  `,
})
export class AdminWarehouses {
  private service = inject(AdminService);

  items = signal<AdminWarehouse[]>([]);
  approvedItems = signal<AdminWarehouse[]>([]);
  loading = signal(true);
  error = signal<string | null>(null);
  busy = signal(false);
  listingReviewCount = computed(() => this.items().filter((w) => w.listingNeedsReview).length);
  photoOnlyCount = computed(() => this.items().filter((w) => !w.listingNeedsReview).length);
  pendingPhotoCount = computed(() =>
    this.items().reduce((sum, w) => sum + w.pendingImages.length, 0),
  );
  pendingDocumentCount = computed(() =>
    this.items().reduce((sum, w) => sum + w.pendingDocuments.length, 0),
  );

  constructor() {
    this.load();
  }

  decide(w: AdminWarehouse, approve: boolean): void {
    if (!approve && !confirm(`Reject "${w.title}"?`)) return;
    this.run(approve ? this.service.approve(w.id) : this.service.reject(w.id));
  }

  rejectPhoto(imageId: number): void {
    if (!confirm('Reject this photo?')) return;
    this.run(this.service.rejectImage(imageId));
  }

  approveDocument(documentId: number): void {
    this.run(this.service.approveDocument(documentId));
  }

  rejectDocument(documentId: number): void {
    if (!confirm('Reject this document?')) return;
    this.run(this.service.rejectDocument(documentId));
  }

  feature(w: AdminWarehouse): void {
    this.run(this.service.featureWarehouse(w.id, 30));
  }

  unfeature(w: AdminWarehouse): void {
    this.run(this.service.unfeatureWarehouse(w.id));
  }

  reviewLabel(w: AdminWarehouse): string {
    if (w.pendingImages.length > 0 && w.pendingDocuments.length > 0) return 'New photos and documents';
    if (w.pendingDocuments.length > 0) return 'New documents only';
    return 'New photos only';
  }

  displayAddress(w: AdminWarehouse): string {
    return [w.address, w.locality, w.city, w.state, w.postalCode]
      .filter((part): part is string => !!part?.trim())
      .filter((part, index, parts) => parts.indexOf(part) === index)
      .join(', ');
  }

  // Runs a decision, then reloads the list so the screen shows what the server says.
  private run(request$: Observable<unknown>): void {
    this.busy.set(true);
    this.error.set(null);
    request$.subscribe({
      next: () => {
        this.busy.set(false);
        this.load();
      },
      error: (e) => {
        this.error.set(extractError(e));
        this.busy.set(false);
        this.load();
      },
    });
  }

  load(): void {
    this.loading.set(true);
    forkJoin({
      pending: this.service.getPending(),
      approved: this.service.getApprovedWarehouses(),
    }).subscribe({
      next: ({ pending, approved }) => {
        this.items.set(pending);
        this.approvedItems.set(approved);
        this.loading.set(false);
      },
      error: (e) => {
        this.error.set(extractError(e));
        this.loading.set(false);
      },
    });
  }
}
