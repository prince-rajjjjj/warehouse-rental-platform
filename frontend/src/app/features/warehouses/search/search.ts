import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatSelectModule } from '@angular/material/select';
import { extractError } from '@core/http/http-error';
import { WarehouseCard } from '@shared/components/warehouse-card/warehouse-card';
import { PublicWarehouse, WarehouseType } from '@shared/models';
import { WarehouseService } from '../warehouse.service';

@Component({
  selector: 'app-search',
  imports: [
    ReactiveFormsModule,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    MatPaginatorModule,
    MatSelectModule,
    WarehouseCard,
  ],
  template: `
    <div class="wrap">
      <h1>Find a warehouse</h1>

      <form class="filters" [formGroup]="form" (ngSubmit)="onSearch()">
        <mat-form-field appearance="outline" subscriptSizing="dynamic">
          <mat-label>City</mat-label>
          <input matInput formControlName="city" autocomplete="off" />
        </mat-form-field>

        <mat-form-field appearance="outline" subscriptSizing="dynamic">
          <mat-label>Type</mat-label>
          <mat-select formControlName="type">
            <mat-option value="">Any</mat-option>
            <mat-option value="Dry">Dry</mat-option>
            <mat-option value="Cold">Cold</mat-option>
            <mat-option value="Mixed">Mixed</mat-option>
          </mat-select>
        </mat-form-field>

        <mat-form-field appearance="outline" subscriptSizing="dynamic">
          <mat-label>Min size</mat-label>
          <input matInput type="number" min="0" formControlName="minSize" />
        </mat-form-field>

        <mat-form-field appearance="outline" subscriptSizing="dynamic">
          <mat-label>Max price</mat-label>
          <input matInput type="number" min="0" formControlName="maxPrice" />
        </mat-form-field>

        <mat-form-field appearance="outline" subscriptSizing="dynamic">
          <mat-label>Sort by</mat-label>
          <mat-select formControlName="sort">
            <mat-option value="newest">Newest</mat-option>
            <mat-option value="priceAsc">Price: low to high</mat-option>
            <mat-option value="priceDesc">Price: high to low</mat-option>
            <mat-option value="sizeDesc">Size: largest first</mat-option>
          </mat-select>
        </mat-form-field>

        <div class="buttons">
          <button mat-flat-button type="submit">Search</button>
          <button mat-button type="button" (click)="onReset()">Reset</button>
        </div>
      </form>

      @if (error()) {
        <p class="error">{{ error() }}</p>
      }

      @if (loading()) {
        <p class="muted">Loading...</p>
      } @else if (items().length === 0) {
        <p class="muted">No warehouses found. Try changing the filters.</p>
      } @else {
        <p class="count">{{ total() }} warehouse{{ total() === 1 ? '' : 's' }} found</p>

        <div class="grid">
          @for (w of items(); track w.id) {
            <app-warehouse-card [warehouse]="w" />
          }
        </div>

        <mat-paginator
          [length]="total()"
          [pageSize]="pageSize()"
          [pageIndex]="page() - 1"
          [pageSizeOptions]="[6, 12, 24]"
          (page)="onPage($event)"
        />
      }
    </div>
  `,
  styles: `
    .wrap { max-width: 1180px; margin: 0 auto; padding: 40px 24px 72px; }
    h1 { margin: 0 0 24px; font-size: clamp(2rem, 4vw, 3rem); font-weight: 800; letter-spacing: -0.03em; }
    .filters {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(170px, 1fr));
      gap: 12px;
      align-items: center;
      padding: 16px;
      background: var(--gh-surface);
      border: 1px solid var(--gh-border);
      border-radius: 16px;
    }
    .buttons { display: flex; gap: 8px; align-items: center; }
    .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(260px, 1fr)); gap: 20px; margin: 16px 0 24px; }
    .count { margin: 24px 0 0; color: var(--gh-text-muted); }
    .muted { color: var(--gh-text-muted); }
    .error { color: var(--gh-error); }
    mat-paginator { background: transparent; }
  `,
})
export class Search {
  private fb = inject(FormBuilder);
  private route = inject(ActivatedRoute);
  private service = inject(WarehouseService);

  items = signal<PublicWarehouse[]>([]);
  total = signal(0);
  page = signal(1);
  pageSize = signal(12);
  loading = signal(true);
  error = signal<string | null>(null);

  form = this.fb.nonNullable.group({
    city: [''],
    type: ['' as WarehouseType | ''],
    minSize: [null as number | null],
    maxPrice: [null as number | null],
    sort: ['newest'],
  });

  constructor() {
    // The home page and the city buttons open this page with filters in the address bar.
    const q = this.route.snapshot.queryParamMap;
    const number = (key: string): number | null => {
      const text = q.get(key);
      return text !== null && text.trim() !== '' && !isNaN(Number(text)) ? Number(text) : null;
    };
    const type = q.get('type');

    this.form.patchValue({
      city: q.get('city') ?? '',
      type: type === 'Dry' || type === 'Cold' || type === 'Mixed' ? type : '',
      minSize: number('minSize'),
      maxPrice: number('maxPrice'),
    });

    this.load();
  }

  onSearch(): void {
    this.page.set(1);
    this.load();
  }

  onReset(): void {
    this.form.reset();
    this.page.set(1);
    this.load();
  }

  onPage(e: PageEvent): void {
    this.page.set(e.pageIndex + 1);
    this.pageSize.set(e.pageSize);
    this.load();
  }

  private load(): void {
    this.loading.set(true);
    this.error.set(null);

    const v = this.form.getRawValue();
    this.service
      .search({
        city: v.city,
        type: v.type,
        minSize: v.minSize,
        maxPrice: v.maxPrice,
        sort: v.sort,
        page: this.page(),
        pageSize: this.pageSize(),
      })
      .subscribe({
        next: (r) => {
          this.items.set(r.items);
          this.total.set(r.totalCount);
          this.loading.set(false);
        },
        error: (e) => {
          this.error.set(extractError(e));
          this.loading.set(false);
        },
      });
  }
}
