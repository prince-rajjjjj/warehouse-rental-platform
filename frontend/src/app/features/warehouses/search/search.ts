import { CurrencyPipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatSelectModule } from '@angular/material/select';
import { extractError } from '@core/http/http-error';
import { WarehouseCard } from '@shared/components/warehouse-card/warehouse-card';
import { PublicWarehouse, WarehouseType } from '@shared/models';
import { debounceTime } from 'rxjs';
import { WarehouseService } from '../warehouse.service';

interface MapTile {
  key: string;
  url: string;
  left: number;
  top: number;
  width: number;
  height: number;
}

interface MapPoint {
  x: number;
  y: number;
}

const MAP_WIDTH = 900;
const MAP_HEIGHT = 520;
const TILE_SIZE = 256;

@Component({
  selector: 'app-search',
  imports: [
    ReactiveFormsModule,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    MatPaginatorModule,
    MatSelectModule,
    CurrencyPipe,
    RouterLink,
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
          <mat-label>Min price</mat-label>
          <input matInput type="number" min="0" formControlName="minPrice" />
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

        <details class="advanced">
          <summary>More filters</summary>
          <div class="advanced-grid">
            <mat-form-field appearance="outline" subscriptSizing="dynamic">
              <mat-label>Max size</mat-label>
              <input matInput type="number" min="0" formControlName="maxSize" />
            </mat-form-field>

            <mat-form-field appearance="outline" subscriptSizing="dynamic">
              <mat-label>Available on</mat-label>
              <input matInput type="date" formControlName="availableOn" />
            </mat-form-field>

            <mat-form-field appearance="outline" subscriptSizing="dynamic">
              <mat-label>Amenities</mat-label>
              <input matInput formControlName="amenities" placeholder="parking, loading dock" />
            </mat-form-field>

            <mat-form-field appearance="outline" subscriptSizing="dynamic">
              <mat-label>Latitude</mat-label>
              <input matInput type="number" step="0.000001" formControlName="latitude" />
            </mat-form-field>

            <mat-form-field appearance="outline" subscriptSizing="dynamic">
              <mat-label>Longitude</mat-label>
              <input matInput type="number" step="0.000001" formControlName="longitude" />
            </mat-form-field>

            <mat-form-field appearance="outline" subscriptSizing="dynamic">
              <mat-label>Radius km</mat-label>
              <input matInput type="number" min="1" formControlName="radiusKm" />
            </mat-form-field>
          </div>
        </details>
      </form>

      @if (error()) {
        <p class="error">{{ error() }}</p>
      }

      @if (loading()) {
        <p class="muted">Loading...</p>
      } @else if (items().length === 0) {
        <p class="muted">No warehouses found. Try changing the filters.</p>
      } @else {
        <div class="results-head">
          <p class="count">{{ total() }} warehouse{{ total() === 1 ? '' : 's' }} found</p>
          <div class="view-toggle" aria-label="Choose results view">
            <button type="button" [class.active]="viewMode() === 'list'" (click)="viewMode.set('list')">List</button>
            <button type="button" [class.active]="viewMode() === 'map'" (click)="viewMode.set('map')">Map</button>
          </div>
        </div>

        @if (viewMode() === 'map') {
          <section class="map-layout" aria-label="Warehouse map view">
            <div class="map-canvas" [class.empty]="mappable().length === 0">
              @if (mappable().length === 0) {
                <p>No mapped warehouses in these results. Add latitude and longitude to listings to show pins.</p>
              } @else {
                <div class="map-tiles" aria-hidden="true">
                  @for (tile of mapTiles(); track tile.key) {
                    <img
                      class="map-tile"
                      [src]="tile.url"
                      alt=""
                      [style.left.%]="tile.left"
                      [style.top.%]="tile.top"
                      [style.width.%]="tile.width"
                      [style.height.%]="tile.height"
                    />
                  }
                </div>

                <div class="map-controls" aria-label="Map navigation">
                  <button type="button" (click)="zoomMap(1)" aria-label="Zoom in">+</button>
                  <button type="button" (click)="zoomMap(-1)" aria-label="Zoom out">−</button>
                  <button type="button" (click)="fitMapToResults()" aria-label="Recenter map">⌖</button>
                </div>

                <div class="pan-controls" aria-label="Pan map">
                  <button type="button" class="pan-up" (click)="panMap(0, -1)" aria-label="Pan north">↑</button>
                  <button type="button" class="pan-left" (click)="panMap(-1, 0)" aria-label="Pan west">←</button>
                  <button type="button" class="pan-right" (click)="panMap(1, 0)" aria-label="Pan east">→</button>
                  <button type="button" class="pan-down" (click)="panMap(0, 1)" aria-label="Pan south">↓</button>
                </div>

                @for (w of mappable(); track w.id) {
                  <button
                    type="button"
                    class="pin"
                    [class.active]="selectedMapId() === w.id"
                    [style.left.%]="mapX(w)"
                    [style.top.%]="mapY(w)"
                    (click)="selectMapWarehouse(w)"
                    [attr.aria-label]="'Show ' + w.title + ' on map'"
                  >
                    <span class="pin-dot"></span>
                    <span class="pin-price">{{ w.pricePerMonth | currency: 'INR' : 'symbol' : '1.0-0' }}</span>
                  </button>
                }
                <a
                  class="map-attribution"
                  href="https://www.openstreetmap.org/copyright"
                  target="_blank"
                  rel="noreferrer"
                  >© OpenStreetMap</a
                >
              }
            </div>

            <aside class="map-panel">
              <p class="map-count">{{ mappable().length }} mapped on this page</p>
              @if (selectedWarehouse(); as selected) {
                <article class="selected">
                  <div class="selected-tags">
                    <span>{{ selected.type }} warehouse</span>
                    @if (selected.isFeatured) {
                      <span>Featured</span>
                    }
                  </div>
                  <h2>{{ selected.title }}</h2>
                  <p>{{ displayAddress(selected) }}</p>
                  <strong>{{ selected.pricePerMonth | currency: 'INR' : 'symbol' : '1.0-0' }} / month</strong>
                  <a [routerLink]="['/warehouse', selected.id]">View details</a>
                </article>
              }

              <div class="map-list">
                @for (w of items(); track w.id) {
                  <button
                    type="button"
                    class="map-row"
                    [class.active]="selectedMapId() === w.id"
                    [class.unmapped]="!hasCoordinates(w)"
                    (click)="selectMapWarehouse(w)"
                  >
                    <span>
                      <strong>{{ w.title }}</strong>
                      <small>{{ w.city }} · {{ w.sizeSqFt }} sq ft</small>
                      @if (w.isFeatured) {
                        <small class="featured-row-label">Featured</small>
                      }
                    </span>
                    <em>{{ hasCoordinates(w) ? 'Mapped' : 'No pin' }}</em>
                  </button>
                }
              </div>
            </aside>
          </section>
        } @else {
          <div class="grid">
            @for (w of items(); track w.id) {
              <app-warehouse-card [warehouse]="w" />
            }
          </div>
        }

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
    .advanced { grid-column: 1 / -1; color: var(--gh-text-muted); }
    .advanced summary { cursor: pointer; width: fit-content; font-weight: 600; }
    .advanced-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(170px, 1fr));
      gap: 12px;
      margin-top: 12px;
    }
    .results-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 16px;
      margin: 24px 0 16px;
    }
    .view-toggle {
      display: inline-flex;
      padding: 4px;
      border: 1px solid var(--gh-border);
      border-radius: 999px;
      background: var(--gh-surface);
    }
    .view-toggle button {
      min-width: 68px;
      border: 0;
      border-radius: 999px;
      padding: 8px 14px;
      background: transparent;
      color: var(--gh-text-muted);
      font: inherit;
      font-weight: 800;
      cursor: pointer;
    }
    .view-toggle button.active {
      background: var(--gh-accent);
      color: #061006;
    }
    .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(260px, 1fr)); gap: 20px; margin: 0 0 24px; }
    .count { margin: 0; color: var(--gh-text-muted); }
    .map-layout {
      display: grid;
      grid-template-columns: minmax(0, 1fr) minmax(300px, 0.38fr);
      gap: 16px;
      margin-bottom: 24px;
    }
    .map-canvas {
      position: relative;
      min-height: 520px;
      overflow: hidden;
      border: 1px solid var(--gh-border);
      border-radius: 16px;
      background: #101512;
    }
    .map-canvas.empty {
      display: grid;
      place-items: center;
      padding: 24px;
      text-align: center;
      color: var(--gh-text-muted);
    }
    .map-tiles {
      position: absolute;
      inset: 0;
      overflow: hidden;
      background: #111714;
    }
    .map-tiles::after {
      content: '';
      position: absolute;
      inset: 0;
      background:
        linear-gradient(180deg, rgba(5, 8, 6, 0.08), rgba(5, 8, 6, 0.22)),
        radial-gradient(circle at 20% 18%, rgba(141, 238, 133, 0.12), transparent 32%);
      pointer-events: none;
    }
    .map-tile {
      position: absolute;
      object-fit: cover;
      filter: saturate(0.8) brightness(0.72) contrast(1.08);
      transform: translateZ(0);
      user-select: none;
      pointer-events: none;
    }
    .map-controls,
    .pan-controls {
      position: absolute;
      z-index: 4;
      display: grid;
      gap: 6px;
    }
    .map-controls {
      top: 12px;
      left: 12px;
    }
    .pan-controls {
      right: 12px;
      bottom: 36px;
      grid-template-columns: repeat(3, 34px);
      grid-template-rows: repeat(3, 34px);
    }
    .map-controls button,
    .pan-controls button {
      width: 34px;
      height: 34px;
      border: 1px solid var(--gh-border);
      border-radius: 8px;
      background: rgba(18, 21, 20, 0.9);
      color: var(--gh-text);
      font: inherit;
      font-weight: 900;
      line-height: 1;
      cursor: pointer;
      box-shadow: 0 8px 20px rgba(0, 0, 0, 0.28);
    }
    .map-controls button:hover,
    .pan-controls button:hover {
      border-color: var(--gh-accent);
      color: var(--gh-accent);
    }
    .pan-up {
      grid-column: 2;
      grid-row: 1;
    }
    .pan-left {
      grid-column: 1;
      grid-row: 2;
    }
    .pan-right {
      grid-column: 3;
      grid-row: 2;
    }
    .pan-down {
      grid-column: 2;
      grid-row: 3;
    }
    .map-attribution {
      position: absolute;
      right: 10px;
      bottom: 8px;
      z-index: 4;
      padding: 3px 6px;
      border-radius: 6px;
      background: rgba(18, 21, 20, 0.78);
      color: var(--gh-text-muted);
      font-size: 11px;
      text-decoration: none;
    }
    .pin {
      position: absolute;
      z-index: 1;
      display: inline-flex;
      align-items: center;
      gap: 6px;
      max-width: 170px;
      padding: 6px 9px;
      border: 1px solid rgba(141, 238, 133, 0.42);
      border-radius: 999px;
      background: rgba(19, 31, 21, 0.92);
      color: var(--gh-text);
      font: inherit;
      font-size: 12px;
      font-weight: 800;
      box-shadow: 0 10px 28px rgba(0, 0, 0, 0.35);
      cursor: pointer;
      transform: translate(-50%, -50%);
      transition:
        border-color 160ms ease,
        transform 160ms ease,
        background 160ms ease;
    }
    .pin:hover,
    .pin.active {
      z-index: 2;
      border-color: var(--gh-accent);
      background: rgba(34, 61, 36, 0.96);
      transform: translate(-50%, -58%);
    }
    .pin-dot {
      width: 10px;
      height: 10px;
      border-radius: 999px;
      background: var(--gh-accent);
      box-shadow: 0 0 0 5px rgba(141, 238, 133, 0.14);
      flex: 0 0 auto;
    }
    .pin-price {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .map-panel {
      display: grid;
      align-content: start;
      gap: 12px;
      min-height: 520px;
      padding: 14px;
      border: 1px solid var(--gh-border);
      border-radius: 16px;
      background: var(--gh-surface);
    }
    .map-count {
      margin: 0;
      color: var(--gh-text-muted);
      font-weight: 700;
    }
    .selected {
      display: grid;
      gap: 8px;
      padding: 14px;
      border: 1px solid rgba(141, 238, 133, 0.35);
      border-radius: 12px;
      background: rgba(141, 238, 133, 0.08);
    }
    .selected-tags {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
    }
    .selected-tags span {
      color: var(--gh-accent);
      font-size: 12px;
      font-weight: 800;
      text-transform: uppercase;
      width: fit-content;
      padding: 3px 8px;
      border-radius: 999px;
      background: var(--gh-accent-soft);
    }
    .selected h2,
    .selected p {
      margin: 0;
    }
    .selected p {
      color: var(--gh-text-muted);
    }
    .selected a {
      width: fit-content;
      color: var(--gh-accent);
      font-weight: 800;
      text-decoration: none;
    }
    .map-list {
      display: grid;
      gap: 8px;
      max-height: 260px;
      overflow: auto;
      padding-right: 2px;
    }
    .map-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      width: 100%;
      padding: 10px;
      border: 1px solid var(--gh-border-soft);
      border-radius: 10px;
      background: transparent;
      color: var(--gh-text);
      font: inherit;
      text-align: left;
      cursor: pointer;
    }
    .map-row.active {
      border-color: rgba(141, 238, 133, 0.55);
      background: rgba(141, 238, 133, 0.08);
    }
    .map-row.unmapped {
      opacity: 0.6;
    }
    .map-row span {
      display: grid;
      min-width: 0;
      gap: 3px;
    }
    .map-row strong,
    .map-row small {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .map-row small,
    .map-row em {
      color: var(--gh-text-muted);
      font-style: normal;
      font-size: 12px;
    }
    .map-row .featured-row-label {
      color: var(--gh-accent);
      font-weight: 800;
    }
    .muted { color: var(--gh-text-muted); }
    .error { color: var(--gh-error); }
    mat-paginator { background: transparent; }
    @media (max-width: 860px) {
      .results-head,
      .map-layout {
        grid-template-columns: 1fr;
      }
      .results-head {
        display: grid;
      }
      .view-toggle {
        width: fit-content;
      }
      .map-canvas {
        min-height: 420px;
      }
    }
  `,
})
export class Search {
  private fb = inject(FormBuilder);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private service = inject(WarehouseService);

  items = signal<PublicWarehouse[]>([]);
  total = signal(0);
  page = signal(1);
  pageSize = signal(12);
  loading = signal(true);
  error = signal<string | null>(null);
  viewMode = signal<'list' | 'map'>('list');
  selectedMapId = signal<number | null>(null);
  mapCenter = signal({ latitude: 20.5937, longitude: 78.9629 });
  mapZoom = signal(5);

  mappable = computed(() => this.items().filter((w) => this.hasCoordinates(w)));
  selectedWarehouse = computed(() => {
    const selectedId = this.selectedMapId();
    return this.items().find((w) => w.id === selectedId) ?? this.mappable()[0] ?? null;
  });
  mapBounds = computed(() => {
    const mapped = this.mappable();
    if (mapped.length === 0) return null;
    const latitudes = mapped.map((w) => w.latitude!);
    const longitudes = mapped.map((w) => w.longitude!);

    return {
      minLat: Math.min(...latitudes),
      maxLat: Math.max(...latitudes),
      minLng: Math.min(...longitudes),
      maxLng: Math.max(...longitudes),
    };
  });
  mapTiles = computed<MapTile[]>(() => {
    const center = this.latLngToWorld(this.mapCenter().latitude, this.mapCenter().longitude, this.mapZoom());
    const halfWidth = MAP_WIDTH / 2;
    const halfHeight = MAP_HEIGHT / 2;
    const minTileX = Math.floor((center.x - halfWidth) / TILE_SIZE) - 1;
    const maxTileX = Math.floor((center.x + halfWidth) / TILE_SIZE) + 1;
    const minTileY = Math.floor((center.y - halfHeight) / TILE_SIZE) - 1;
    const maxTileY = Math.floor((center.y + halfHeight) / TILE_SIZE) + 1;
    const tiles: MapTile[] = [];
    const tileCount = 2 ** this.mapZoom();

    for (let x = minTileX; x <= maxTileX; x++) {
      for (let y = minTileY; y <= maxTileY; y++) {
        if (y < 0 || y >= tileCount) continue;

        const wrappedX = ((x % tileCount) + tileCount) % tileCount;
        tiles.push({
          key: `${this.mapZoom()}-${wrappedX}-${y}`,
          url: `https://tile.openstreetmap.org/${this.mapZoom()}/${wrappedX}/${y}.png`,
          left: 50 + ((x * TILE_SIZE - center.x) / MAP_WIDTH) * 100,
          top: 50 + ((y * TILE_SIZE - center.y) / MAP_HEIGHT) * 100,
          width: (TILE_SIZE / MAP_WIDTH) * 100,
          height: (TILE_SIZE / MAP_HEIGHT) * 100,
        });
      }
    }

    return tiles;
  });

  form = this.fb.nonNullable.group({
    city: [''],
    type: ['' as WarehouseType | ''],
    minSize: [null as number | null],
    maxSize: [null as number | null],
    minPrice: [null as number | null],
    maxPrice: [null as number | null],
    availableOn: [''],
    amenities: [''],
    latitude: [null as number | null],
    longitude: [null as number | null],
    radiusKm: [null as number | null],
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

    this.form.patchValue(
      {
        city: q.get('city') ?? '',
        type: type === 'Dry' || type === 'Cold' || type === 'Mixed' ? type : '',
        minSize: number('minSize'),
        maxSize: number('maxSize'),
        minPrice: number('minPrice'),
        maxPrice: number('maxPrice'),
        availableOn: q.get('availableOn') ?? '',
        amenities: q.get('amenities') ?? '',
        latitude: number('latitude'),
        longitude: number('longitude'),
        radiusKm: number('radiusKm'),
        sort: q.get('sort') ?? 'newest',
      },
      { emitEvent: false },
    );
    this.page.set(number('page') ?? 1);
    this.pageSize.set(number('pageSize') ?? 12);

    this.form.valueChanges
      .pipe(debounceTime(400), takeUntilDestroyed())
      .subscribe(() => {
        this.page.set(1);
        this.updateUrl();
        this.load();
      });

    this.load();
  }

  onSearch(): void {
    this.page.set(1);
    this.updateUrl();
    this.load();
  }

  onReset(): void {
    this.form.reset();
    this.page.set(1);
    this.pageSize.set(12);
    this.updateUrl();
    this.load();
  }

  onPage(e: PageEvent): void {
    this.page.set(e.pageIndex + 1);
    this.pageSize.set(e.pageSize);
    this.updateUrl();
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
        maxSize: v.maxSize,
        minPrice: v.minPrice,
        maxPrice: v.maxPrice,
        availableOn: v.availableOn,
        amenities: v.amenities,
        latitude: v.latitude,
        longitude: v.longitude,
        radiusKm: v.radiusKm,
        sort: v.sort,
        page: this.page(),
        pageSize: this.pageSize(),
      })
      .subscribe({
        next: (r) => {
          this.items.set(r.items);
          this.total.set(r.totalCount);
          if (!r.items.some((w) => w.id === this.selectedMapId())) {
            this.selectedMapId.set(r.items.find((w) => this.hasCoordinates(w))?.id ?? null);
          }
          this.fitMapToResults();
          this.loading.set(false);
        },
        error: (e) => {
          this.error.set(extractError(e));
          this.loading.set(false);
        },
      });
  }

  private updateUrl(): void {
    const v = this.form.getRawValue();
    const queryParams = this.cleanParams({
      city: v.city,
      type: v.type,
      minSize: v.minSize,
      maxSize: v.maxSize,
      minPrice: v.minPrice,
      maxPrice: v.maxPrice,
      availableOn: v.availableOn,
      amenities: v.amenities,
      latitude: v.latitude,
      longitude: v.longitude,
      radiusKm: v.radiusKm,
      sort: v.sort === 'newest' ? null : v.sort,
      page: this.page() === 1 ? null : this.page(),
      pageSize: this.pageSize() === 12 ? null : this.pageSize(),
    });

    this.router.navigate([], {
      relativeTo: this.route,
      queryParams,
      replaceUrl: true,
    });
  }

  private cleanParams(values: Record<string, string | number | null | undefined>) {
    return Object.fromEntries(
      Object.entries(values).filter(([, value]) => value !== null && value !== undefined && value !== ''),
    );
  }

  hasCoordinates(w: PublicWarehouse): boolean {
    return w.latitude !== null && w.longitude !== null;
  }

  displayAddress(w: PublicWarehouse): string {
    return [w.address, w.locality, w.city, w.state, w.postalCode]
      .filter((part): part is string => !!part?.trim())
      .filter((part, index, parts) => parts.indexOf(part) === index)
      .join(', ');
  }

  selectMapWarehouse(w: PublicWarehouse): void {
    if (this.hasCoordinates(w)) {
      this.selectedMapId.set(w.id);
      this.mapCenter.set({ latitude: w.latitude!, longitude: w.longitude! });
    }
  }

  mapX(w: PublicWarehouse): number {
    if (w.latitude === null || w.longitude === null) return 50;

    const center = this.latLngToWorld(this.mapCenter().latitude, this.mapCenter().longitude, this.mapZoom());
    const point = this.latLngToWorld(w.latitude, w.longitude, this.mapZoom());
    return 50 + ((point.x - center.x) / MAP_WIDTH) * 100;
  }

  mapY(w: PublicWarehouse): number {
    if (w.latitude === null || w.longitude === null) return 50;

    const center = this.latLngToWorld(this.mapCenter().latitude, this.mapCenter().longitude, this.mapZoom());
    const point = this.latLngToWorld(w.latitude, w.longitude, this.mapZoom());
    return 50 + ((point.y - center.y) / MAP_HEIGHT) * 100;
  }

  zoomMap(delta: number): void {
    const nextZoom = Math.min(17, Math.max(4, this.mapZoom() + delta));
    this.mapZoom.set(nextZoom);
  }

  panMap(horizontal: number, vertical: number): void {
    const center = this.latLngToWorld(this.mapCenter().latitude, this.mapCenter().longitude, this.mapZoom());
    const next = this.worldToLatLng(center.x + horizontal * 180, center.y + vertical * 140, this.mapZoom());
    this.mapCenter.set(next);
  }

  fitMapToResults(): void {
    const mapped = this.mappable();
    if (mapped.length === 0) return;

    const bounds = this.mapBounds();
    if (!bounds) return;

    const latitude = (bounds.minLat + bounds.maxLat) / 2;
    const longitude = (bounds.minLng + bounds.maxLng) / 2;
    const span = Math.max(bounds.maxLat - bounds.minLat, bounds.maxLng - bounds.minLng);
    const zoom = span > 10 ? 5 : span > 5 ? 6 : span > 2 ? 7 : span > 1 ? 8 : span > 0.4 ? 10 : 12;
    this.mapCenter.set({ latitude, longitude });
    this.mapZoom.set(zoom);
  }

  private latLngToWorld(latitude: number, longitude: number, zoom: number): MapPoint {
    const scale = TILE_SIZE * 2 ** zoom;
    const sinLatitude = Math.sin((Math.max(-85.0511, Math.min(85.0511, latitude)) * Math.PI) / 180);

    return {
      x: ((longitude + 180) / 360) * scale,
      y: (0.5 - Math.log((1 + sinLatitude) / (1 - sinLatitude)) / (4 * Math.PI)) * scale,
    };
  }

  private worldToLatLng(x: number, y: number, zoom: number): { latitude: number; longitude: number } {
    const scale = TILE_SIZE * 2 ** zoom;
    const longitude = (x / scale) * 360 - 180;
    const n = Math.PI - (2 * Math.PI * y) / scale;
    const latitude = (Math.atan(Math.sinh(n)) * 180) / Math.PI;

    return {
      latitude: Math.max(-85.0511, Math.min(85.0511, latitude)),
      longitude: ((((longitude + 180) % 360) + 360) % 360) - 180,
    };
  }
}
