import { Component, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { OwnerWarehouseService } from '@features/owner/owner-warehouse.service';
import {
  WarehouseRequest,
  WarehouseType,
  WarehouseImage,
  WarehouseDocument,
  WarehouseDocumentType,
} from '@shared/models';
import { extractError } from '@core/http/http-error';
import { firstValueFrom } from 'rxjs';
import { ImageUrlPipe } from '@shared/pipes/image-url.pipe';

@Component({
  selector: 'app-warehouse-form',
  imports: [
    ReactiveFormsModule,
    RouterLink,
    MatCardModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatButtonModule,
    ImageUrlPipe,
  ],
  template: `
    <div class="page">
      <mat-card class="card">
        <mat-card-header>
          <mat-card-title>{{ isEdit ? 'Edit warehouse' : 'Add warehouse' }}</mat-card-title>
        </mat-card-header>
        <mat-card-content>
          <form [formGroup]="form" (ngSubmit)="submit()">
            <mat-form-field appearance="outline">
              <mat-label>Title</mat-label>
              <input matInput formControlName="title" />
              <mat-error>Title must be 5 to 200 characters</mat-error>
            </mat-form-field>

            <mat-form-field appearance="outline">
              <mat-label>Description</mat-label>
              <textarea matInput rows="4" formControlName="description"></textarea>
              <mat-error>Description must be at least 20 characters</mat-error>
            </mat-form-field>

            <div class="row">
              <mat-form-field appearance="outline">
                <mat-label>City</mat-label>
                <input matInput formControlName="city" />
                <mat-error>City is required</mat-error>
              </mat-form-field>

              <mat-form-field appearance="outline">
                <mat-label>Type</mat-label>
                <mat-select formControlName="type">
                  @for (t of types; track t) {
                    <mat-option [value]="t">{{ t }}</mat-option>
                  }
                </mat-select>
              </mat-form-field>
            </div>

            <mat-form-field appearance="outline">
              <mat-label>Address</mat-label>
              <input matInput formControlName="address" />
              <mat-error>Address is required</mat-error>
            </mat-form-field>

            <div class="row">
              <mat-form-field appearance="outline">
                <mat-label>Size (sq ft)</mat-label>
                <input matInput type="number" formControlName="sizeSqFt" />
                <mat-error>Enter a size of at least 1</mat-error>
              </mat-form-field>

              <mat-form-field appearance="outline">
                <mat-label>Price per month (INR)</mat-label>
                <input matInput type="number" formControlName="pricePerMonth" />
                <mat-error>Enter a price of at least 1</mat-error>
              </mat-form-field>
            </div>

            <div class="row">
              <mat-form-field appearance="outline">
                <mat-label>Latitude (optional)</mat-label>
                <input matInput type="number" formControlName="latitude" />
                <mat-error>Between -90 and 90</mat-error>
              </mat-form-field>

              <mat-form-field appearance="outline">
                <mat-label>Longitude (optional)</mat-label>
                <input matInput type="number" formControlName="longitude" />
                <mat-error>Between -180 and 180</mat-error>
              </mat-form-field>
            </div>

            <mat-form-field appearance="outline">
              <mat-label>Amenities (optional)</mat-label>
              <input
                matInput
                formControlName="amenities"
                placeholder="Loading dock, CCTV, Power backup"
              />
            </mat-form-field>

            @if (isEdit) {
              <div class="images">
                <h3>Photos</h3>
                <div class="thumbs">
                  @for (img of images(); track img.id; let i = $index) {
                    <div class="thumb" [class.cover]="img.isCover">
                      <div class="photo-frame">
                        <img [src]="img.url | imageUrl" alt="Warehouse photo" />
                        @if (img.isCover) {
                          <span class="cover-badge">Cover</span>
                        }
                      </div>
                      <span class="photo-status" [class]="'photo-status ' + img.status">{{
                        statusLabel(img.status)
                      }}</span>
                      <div class="photo-actions">
                        <button
                          type="button"
                          mat-button
                          aria-label="Move photo left"
                          [disabled]="i === 0 || imageSaving()"
                          (click)="moveImage(i, -1)"
                        >
                          ←
                        </button>
                        <button
                          type="button"
                          mat-button
                          aria-label="Move photo right"
                          [disabled]="i === images().length - 1 || imageSaving()"
                          (click)="moveImage(i, 1)"
                        >
                          →
                        </button>
                        <button
                          type="button"
                          mat-button
                          [disabled]="img.isCover || imageSaving()"
                          (click)="setCover(img)"
                        >
                          Cover
                        </button>
                        <button type="button" mat-button [disabled]="imageSaving()" (click)="removeImage(img)">
                          Remove
                        </button>
                      </div>
                    </div>
                  }
                </div>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  multiple
                  [disabled]="uploading()"
                  (change)="onFilesSelected($event)"
                />
                <p class="hint">
                  JPG, PNG or WebP, up to 5 MB each, up to 8 photos. New photos stay private until
                  you click
                  <strong>Save</strong>, and then an admin must approve them before anyone else can
                  see them.
                </p>
                @if (imageError()) {
                  <p class="error">{{ imageError() }}</p>
                }
              </div>

              <div class="documents">
                <h3>Compliance documents</h3>
                @if (documents().length === 0) {
                  <p class="hint">No documents uploaded yet.</p>
                } @else {
                  <div class="document-list">
                    @for (doc of documents(); track doc.id) {
                      <div class="document-row">
                        <div>
                          <strong>{{ doc.title }}</strong>
                          <span>{{ doc.typeLabel }}</span>
                          @if (doc.expiresOn) {
                            <span>Expires {{ doc.expiresOn }}</span>
                          }
                        </div>
                        <span class="document-status" [class]="doc.status">
                          {{ documentStatusLabel(doc) }}
                        </span>
                        <a mat-button [href]="doc.url | imageUrl" target="_blank" rel="noopener">
                          Open
                        </a>
                        <button
                          type="button"
                          mat-button
                          [disabled]="documentSaving()"
                          (click)="removeDocument(doc)"
                        >
                          Remove
                        </button>
                      </div>
                    }
                  </div>
                }

                <div class="document-upload">
                  <mat-form-field appearance="outline">
                    <mat-label>Document type</mat-label>
                    <mat-select formControlName="documentType">
                      @for (type of documentTypes; track type.value) {
                        <mat-option [value]="type.value">{{ type.label }}</mat-option>
                      }
                    </mat-select>
                  </mat-form-field>

                  <mat-form-field appearance="outline">
                    <mat-label>Title</mat-label>
                    <input matInput formControlName="documentTitle" />
                  </mat-form-field>

                  <mat-form-field appearance="outline">
                    <mat-label>Expiry date</mat-label>
                    <input matInput type="date" formControlName="documentExpiresOn" />
                  </mat-form-field>
                </div>

                <input
                  type="file"
                  accept="application/pdf,image/jpeg,image/png,image/webp"
                  [disabled]="documentSaving()"
                  (change)="onDocumentSelected($event)"
                />
                <p class="hint">
                  PDF, JPG, PNG or WebP, up to 10 MB. Documents stay private to admins; renters see
                  only verified badges after approval.
                </p>
                @if (documentError()) {
                  <p class="error">{{ documentError() }}</p>
                }
              </div>
            } @else {
              <p class="hint">Save the warehouse first, then you can add photos.</p>
            }

            @if (error()) {
              <p class="error">{{ error() }}</p>
            }

            <div class="actions">
              <a mat-button routerLink="/owner">Cancel</a>
              <button mat-flat-button type="submit" [disabled]="loading()">
                {{ loading() ? 'Saving...' : 'Save' }}
              </button>
            </div>
          </form>
        </mat-card-content>
      </mat-card>
    </div>
  `,
  styles: `
    .page {
      display: flex;
      justify-content: center;
      padding: 24px 16px;
    }
    .card {
      width: 100%;
      max-width: 720px;
      padding: 16px;
    }
    form {
      display: flex;
      flex-direction: column;
      gap: 4px;
      margin-top: 16px;
    }
    .row {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 16px;
    }
    .actions {
      display: flex;
      justify-content: flex-end;
      gap: 8px;
    }
    .error {
      color: var(--gh-error);
      margin: 0 0 8px;
    }
    .thumbs {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(180px, 1fr));
      gap: 12px;
      margin: 8px 0;
    }
    .thumb {
      border: 1px solid var(--gh-border);
      border-radius: 8px;
      padding: 8px;
    }
    .thumb.cover {
      border-color: var(--gh-accent);
      background: rgba(144, 238, 144, 0.06);
    }
    .photo-frame {
      position: relative;
      width: 100%;
      height: 100px;
      overflow: hidden;
      border-radius: 8px;
      background: var(--gh-surface);
    }
    .thumb img {
      width: 100%;
      height: 100%;
      object-fit: cover;
      display: block;
    }
    .cover-badge {
      position: absolute;
      left: 8px;
      bottom: 8px;
      border-radius: 999px;
      padding: 3px 8px;
      background: var(--gh-accent);
      color: #071007;
      font-size: 11px;
      font-weight: 800;
    }
    .hint {
      color: var(--gh-text-muted);
      font-size: 12px;
    }
    .photo-status {
      display: block;
      margin-top: 4px;
      font-size: 12px;
      font-weight: bold;
    }
    .photo-actions {
      display: grid;
      grid-template-columns: 36px 36px 1fr 1fr;
      gap: 4px;
      margin-top: 6px;
      align-items: center;
    }
    .photo-actions button {
      min-width: 0;
      padding: 0 6px;
    }
    .photo-status.Draft {
      color: #ff9800;
    }
    .photo-status.Pending {
      color: #2196f3;
    }
    .photo-status.Rejected {
      color: #f44336;
    }
    .photo-status.Approved {
      color: #4caf50;
    }
    .documents {
      margin-top: 18px;
      padding-top: 14px;
      border-top: 1px solid var(--gh-border-soft);
    }
    .document-list {
      display: grid;
      gap: 8px;
      margin: 8px 0 14px;
    }
    .document-row {
      display: grid;
      grid-template-columns: minmax(0, 1fr) auto auto auto;
      gap: 8px;
      align-items: center;
      border: 1px solid var(--gh-border);
      border-radius: 8px;
      padding: 10px;
    }
    .document-row div {
      display: grid;
      gap: 3px;
    }
    .document-row span {
      color: var(--gh-text-muted);
      font-size: 12px;
    }
    .document-status {
      border-radius: 999px;
      padding: 4px 9px;
      background: var(--gh-neutral-bg);
      font-weight: 800;
    }
    .document-status.Approved {
      background: var(--gh-ok-bg);
      color: var(--gh-ok-text);
    }
    .document-status.Pending,
    .document-status.Draft {
      background: var(--gh-warn-bg);
      color: var(--gh-warn-text);
    }
    .document-status.Rejected {
      background: var(--gh-bad-bg);
      color: var(--gh-bad-text);
    }
    .document-upload {
      display: grid;
      grid-template-columns: 1fr 1fr 1fr;
      gap: 12px;
      align-items: start;
    }
    @media (max-width: 720px) {
      .document-row,
      .document-upload {
        grid-template-columns: 1fr;
      }
    }
  `,
})
export class WarehouseForm implements OnInit {
  private fb = inject(FormBuilder);
  private service = inject(OwnerWarehouseService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);

  id: number | null = null;
  types: WarehouseType[] = ['Dry', 'Cold', 'Mixed'];
  documentTypes: { value: WarehouseDocumentType; label: string }[] = [
    { value: 'OwnershipProof', label: 'Ownership proof' },
    { value: 'FireSafetyCertificate', label: 'Fire safety certificate' },
    { value: 'Insurance', label: 'Insurance' },
    { value: 'BusinessRegistration', label: 'Business registration' },
    { value: 'OtherCompliance', label: 'Other compliance' },
  ];

  loading = signal(false);
  error = signal<string | null>(null);
  images = signal<WarehouseImage[]>([]);
  documents = signal<WarehouseDocument[]>([]);
  uploading = signal(false);
  imageSaving = signal(false);
  imageError = signal<string | null>(null);
  documentSaving = signal(false);
  documentError = signal<string | null>(null);

  form = this.fb.nonNullable.group({
    title: ['', [Validators.required, Validators.minLength(5), Validators.maxLength(200)]],
    description: ['', [Validators.required, Validators.minLength(20), Validators.maxLength(4000)]],
    city: ['', [Validators.required, Validators.maxLength(100)]],
    address: ['', [Validators.required, Validators.maxLength(500)]],
    latitude: [null as number | null, [Validators.min(-90), Validators.max(90)]],
    longitude: [null as number | null, [Validators.min(-180), Validators.max(180)]],
    sizeSqFt: [null as number | null, [Validators.required, Validators.min(1)]],
    pricePerMonth: [null as number | null, [Validators.required, Validators.min(1)]],
    type: ['Dry' as WarehouseType, [Validators.required]],
    amenities: [''],
    documentType: ['OwnershipProof' as WarehouseDocumentType],
    documentTitle: [''],
    documentExpiresOn: [''],
  });

  get isEdit(): boolean {
    return this.id !== null;
  }

  ngOnInit(): void {
    const idParam = this.route.snapshot.paramMap.get('id');
    if (!idParam) return;

    this.id = Number(idParam);
    this.loading.set(true);
    this.service.getOne(this.id).subscribe({
      next: (w) => {
        this.form.patchValue({
          title: w.title,
          description: w.description,
          city: w.city,
          address: w.address,
          latitude: w.latitude,
          longitude: w.longitude,
          sizeSqFt: w.sizeSqFt,
          pricePerMonth: w.pricePerMonth,
          type: w.type,
          amenities: w.amenities ?? '',
        });
        this.loading.set(false);
        this.setImages(w.images);
        this.setDocuments(w.documents);
      },
      error: (e) => {
        this.error.set(extractError(e));
        this.loading.set(false);
      },
    });
  }

  submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.loading.set(true);
    this.error.set(null);

    const v = this.form.getRawValue();
    const body: WarehouseRequest = {
      title: v.title.trim(),
      description: v.description.trim(),
      city: v.city.trim(),
      address: v.address.trim(),
      latitude: v.latitude,
      longitude: v.longitude,
      sizeSqFt: v.sizeSqFt!,
      pricePerMonth: v.pricePerMonth!,
      type: v.type,
      amenities: v.amenities.trim() || null,
    };

    const request$ =
      this.id === null ? this.service.create(body) : this.service.update(this.id, body);

    request$.subscribe({
      next: (w) => this.router.navigate(this.id === null ? ['/owner', w.id, 'edit'] : ['/owner']),
      error: (e) => {
        this.error.set(extractError(e));
        this.loading.set(false);
      },
    });
  }

  async onFilesSelected(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const files = Array.from(input.files ?? []);
    input.value = ''; // lets the same file be chosen again later
    if (this.id === null || files.length === 0) return;

    this.imageError.set(null);
    this.uploading.set(true);

    for (const file of files) {
      if (file.size > 5 * 1024 * 1024) {
        this.imageError.set(`${file.name} is larger than 5 MB.`);
        break;
      }
      try {
        const img = await firstValueFrom(this.service.uploadImage(this.id, file));
        this.setImages([...this.images(), img]);
      } catch (e) {
        this.imageError.set(`${file.name}: ${extractError(e)}`);
        break;
      }
    }

    this.uploading.set(false);
  }

  removeImage(img: WarehouseImage): void {
    if (this.id === null || !confirm('Remove this photo?')) return;
    this.imageError.set(null);
    this.service.deleteImage(this.id, img.id).subscribe({
      next: (images) => this.setImages(images),
      error: (e) => this.imageError.set(extractError(e)),
    });
  }

  async onDocumentSelected(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0] ?? null;
    input.value = '';
    if (this.id === null || file === null) return;

    if (file.size > 10 * 1024 * 1024) {
      this.documentError.set(`${file.name} is larger than 10 MB.`);
      return;
    }

    const value = this.form.getRawValue();
    this.documentError.set(null);
    this.documentSaving.set(true);

    try {
      const doc = await firstValueFrom(
        this.service.uploadDocument(
          this.id,
          file,
          value.documentType,
          value.documentTitle.trim() || null,
          value.documentExpiresOn || null,
        ),
      );
      this.setDocuments([...this.documents(), doc]);
      this.form.patchValue({ documentTitle: '', documentExpiresOn: '' });
    } catch (e) {
      this.documentError.set(extractError(e));
    } finally {
      this.documentSaving.set(false);
    }
  }

  removeDocument(doc: WarehouseDocument): void {
    if (this.id === null || !confirm('Remove this document?')) return;
    this.documentError.set(null);
    this.documentSaving.set(true);
    this.service.deleteDocument(this.id, doc.id).subscribe({
      next: (documents) => {
        this.setDocuments(documents);
        this.documentSaving.set(false);
      },
      error: (e) => {
        this.documentError.set(extractError(e));
        this.documentSaving.set(false);
      },
    });
  }

  moveImage(index: number, direction: -1 | 1): void {
    if (this.id === null || this.imageSaving()) return;

    const next = [...this.images()];
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= next.length) return;

    [next[index], next[targetIndex]] = [next[targetIndex], next[index]];
    const payload = next.map((img, i) => ({ id: img.id, displayOrder: i + 1 }));
    const previous = this.images();

    this.imageError.set(null);
    this.imageSaving.set(true);
    this.setImages(next.map((img, i) => ({ ...img, displayOrder: i + 1 })));

    this.service.reorderImages(this.id, payload).subscribe({
      next: (images) => {
        this.setImages(images);
        this.imageSaving.set(false);
      },
      error: (e) => {
        this.setImages(previous);
        this.imageError.set(extractError(e));
        this.imageSaving.set(false);
      },
    });
  }

  setCover(img: WarehouseImage): void {
    if (this.id === null || this.imageSaving() || img.isCover) return;

    const previous = this.images();
    this.imageError.set(null);
    this.imageSaving.set(true);
    this.setImages(previous.map((item) => ({ ...item, isCover: item.id === img.id })));

    this.service.setCoverImage(this.id, img.id).subscribe({
      next: (images) => {
        this.setImages(images);
        this.imageSaving.set(false);
      },
      error: (e) => {
        this.setImages(previous);
        this.imageError.set(extractError(e));
        this.imageSaving.set(false);
      },
    });
  }

  private setImages(images: WarehouseImage[]): void {
    this.images.set(
      [...images].sort(
        (a, b) =>
          a.displayOrder - b.displayOrder ||
          a.id - b.id,
      ),
    );
  }

  private setDocuments(documents: WarehouseDocument[]): void {
    this.documents.set(
      [...documents].sort((a, b) => a.type.localeCompare(b.type) || b.uploadedAt.localeCompare(a.uploadedAt)),
    );
  }

  documentStatusLabel(doc: WarehouseDocument): string {
    if (doc.isExpired) return 'Expired';
    switch (doc.status) {
      case 'Draft':
        return 'Not submitted. Click Save';
      case 'Pending':
        return 'Waiting for admin';
      case 'Rejected':
        return 'Rejected';
      default:
        return 'Verified';
    }
  }

  statusLabel(status: string): string {
    switch (status) {
      case 'Draft':
        return 'Not submitted. Click Save to send for review';
      case 'Pending':
        return 'Waiting for admin approval';
      case 'Rejected':
        return 'Rejected by admin';
      default:
        return 'Approved and public';
    }
  }
}
