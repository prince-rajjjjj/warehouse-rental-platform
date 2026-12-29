import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { extractError } from '@core/http/http-error';
import { WarehouseCard } from '@shared/components/warehouse-card/warehouse-card';
import { PublicWarehouse } from '@shared/models';
import { WarehouseService } from '../warehouse.service';

@Component({
  selector: 'app-saved-warehouses',
  imports: [RouterLink, MatButtonModule, WarehouseCard],
  template: `
    <div class="wrap">
      <div class="head">
        <div>
          <h1>Saved warehouses</h1>
          <p class="muted">Warehouses you saved while searching.</p>
        </div>
        <a mat-stroked-button routerLink="/warehouses">Browse</a>
      </div>

      @if (error()) {
        <p class="error">{{ error() }}</p>
      }

      @if (loading()) {
        <p class="muted">Loading...</p>
      } @else if (items().length === 0) {
        <p class="muted">No saved warehouses yet.</p>
      } @else {
        <div class="grid">
          @for (w of items(); track w.id) {
            <app-warehouse-card [warehouse]="w" />
          }
        </div>
      }
    </div>
  `,
  styles: `
    .wrap {
      max-width: 1180px;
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
    h1 {
      margin: 0;
      font-size: clamp(2rem, 4vw, 3rem);
      font-weight: 800;
    }
    .muted {
      color: var(--gh-text-muted);
    }
    .error {
      color: var(--gh-error);
    }
    .grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
      gap: 20px;
    }
    @media (max-width: 640px) {
      .head {
        align-items: flex-start;
        flex-direction: column;
      }
    }
  `,
})
export class SavedWarehouses {
  private service = inject(WarehouseService);

  items = signal<PublicWarehouse[]>([]);
  loading = signal(true);
  error = signal<string | null>(null);

  constructor() {
    this.service.getSaved().subscribe({
      next: (items) => {
        this.items.set(items);
        this.loading.set(false);
      },
      error: (e) => {
        this.error.set(extractError(e));
        this.loading.set(false);
      },
    });
  }
}
