import { DatePipe } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { DateAdapter, MAT_DATE_FORMATS, MAT_DATE_LOCALE } from '@angular/material/core';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { extractError } from '@core/http/http-error';
import { APP_DATE_FORMATS, AppDateAdapter } from '@shared/date/date-adapter';
import { DateMaskDirective } from '@shared/date/date-mask.directive';
import { BlockedDate } from '@shared/models';
import { toIsoDate } from '@shared/utils/date-utils';
import { OwnerWarehouseService } from '../owner-warehouse.service';

@Component({
  selector: 'app-owner-availability',
  imports: [
    DatePipe,
    ReactiveFormsModule,
    RouterLink,
    MatButtonModule,
    MatCardModule,
    MatDatepickerModule,
    MatFormFieldModule,
    MatInputModule,
    DateMaskDirective,
  ],
  providers: [
    { provide: DateAdapter, useClass: AppDateAdapter },
    { provide: MAT_DATE_FORMATS, useValue: APP_DATE_FORMATS },
    { provide: MAT_DATE_LOCALE, useValue: 'en-GB' },
  ],
  template: `
    <div class="page">
      <a mat-button routerLink="/owner">&larr; Back to my warehouses</a>
      <h1>Availability</h1>
      @if (title()) {
        <p class="muted">{{ title() }}</p>
      }

      @if (error()) {
        <p class="error">{{ error() }}</p>
      }

      <mat-card class="card">
        <mat-card-content>
          <h3>Block days</h3>
          <p class="muted">
            Renters can't book blocked days. The first and the last day you choose are both blocked.
          </p>

          <div [formGroup]="range" class="row">
            <mat-form-field appearance="outline" subscriptSizing="dynamic">
              <mat-label>First blocked day</mat-label>
              <input
                matInput
                [matDatepicker]="startPicker"
                formControlName="start"
                placeholder="DD/MM/YYYY"
                [min]="today"
                appDateMask
                maxlength="10"
                inputmode="numeric"
              />
              <mat-hint>DD/MM/YYYY</mat-hint>
              <mat-datepicker-toggle matIconSuffix [for]="startPicker" />
              <mat-datepicker #startPicker />
              <mat-error>{{ fieldError('start') }}</mat-error>
            </mat-form-field>

            <mat-form-field appearance="outline" subscriptSizing="dynamic">
              <mat-label>Last blocked day</mat-label>
              <input
                matInput
                [matDatepicker]="endPicker"
                formControlName="end"
                placeholder="DD/MM/YYYY"
                [min]="range.value.start ?? today"
                appDateMask
                maxlength="10"
                inputmode="numeric"
              />
              <mat-hint>DD/MM/YYYY</mat-hint>
              <mat-datepicker-toggle matIconSuffix [for]="endPicker" />
              <mat-datepicker #endPicker [startAt]="range.value.start ?? today" />
              <mat-error>{{ fieldError('end') }}</mat-error>
            </mat-form-field>
          </div>

          <button mat-flat-button [disabled]="range.invalid || saving()" (click)="add()">
            {{ saving() ? 'Blocking...' : 'Block these days' }}
          </button>
        </mat-card-content>
      </mat-card>

      <h3>Blocked days</h3>
      @if (loading()) {
        <p>Loading...</p>
      } @else if (blocks().length === 0) {
        <p class="muted">No blocked days.</p>
      } @else {
        <div class="list">
          @for (b of blocks(); track b.id) {
            <mat-card class="card">
              <mat-card-content class="item">
                <div>
                  <strong>{{ b.startDate | date: 'dd MMM yyyy' }}</strong> to
                  <strong>{{ b.endDate | date: 'dd MMM yyyy' }}</strong>
                  <span class="muted">({{ count(b) }} {{ count(b) === 1 ? 'day' : 'days' }})</span>
                </div>
                <button mat-button [disabled]="busyId() === b.id" (click)="remove(b)">
                  Remove
                </button>
              </mat-card-content>
            </mat-card>
          }
        </div>
      }
    </div>
  `,
  styles: `
    .page {
      padding: 24px 16px;
      max-width: 760px;
      margin: 0 auto;
    }
    .card {
      margin-bottom: 12px;
      padding: 8px;
    }
    .row {
      display: flex;
      flex-wrap: wrap;
      gap: 16px;
      margin: 16px 0;
    }
    .list {
      display: flex;
      flex-direction: column;
    }
    .item {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 12px;
    }
    .muted {
      color: var(--gh-text-muted);
    }
    .error {
      color: var(--gh-error);
    }
  `,
})
export class OwnerAvailability implements OnInit {
  private route = inject(ActivatedRoute);
  private service = inject(OwnerWarehouseService);

  id = 0;
  today = new Date();

  title = signal('');
  blocks = signal<BlockedDate[]>([]);
  loading = signal(true);
  saving = signal(false);
  busyId = signal<number | null>(null);
  error = signal<string | null>(null);

  range = new FormGroup({
    start: new FormControl<Date | null>(null, Validators.required),
    end: new FormControl<Date | null>(null, Validators.required),
  });

  ngOnInit(): void {
    this.id = Number(this.route.snapshot.paramMap.get('id'));

    this.service.getOne(this.id).subscribe({
      next: (w) => this.title.set(w.title),
      error: (e) => this.error.set(e?.status === 404 ? 'Warehouse not found.' : extractError(e)),
    });

    this.load();
  }

  fieldError(name: 'start' | 'end'): string {
    const c = this.range.controls[name];
    if (c.hasError('matDatepickerParse')) return 'Enter a valid date as DD/MM/YYYY';
    if (c.hasError('matDatepickerMin')) {
      return name === 'start'
        ? "The first day can't be in the past"
        : "The last day can't be before the first day";
    }
    if (c.hasError('required')) return 'This date is required';
    return '';
  }

  // Number of blocked days, counting both the first and the last day.
  count(b: BlockedDate): number {
    const [y1, m1, d1] = b.startDate.split('-').map(Number);
    const [y2, m2, d2] = b.endDate.split('-').map(Number);
    return Math.round((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / 86_400_000) + 1;
  }

  add(): void {
    const { start, end } = this.range.value;
    if (!start || !end || this.range.invalid) return;

    this.saving.set(true);
    this.error.set(null);

    this.service
      .addBlockedDate(this.id, { startDate: toIsoDate(start), endDate: toIsoDate(end) })
      .subscribe({
        next: () => {
          this.range.reset();
          this.saving.set(false);
          this.load();
        },
        error: (e) => {
          this.error.set(extractError(e));
          this.saving.set(false);
        },
      });
  }

  remove(b: BlockedDate): void {
    if (!confirm('Make these days available for booking again?')) return;

    this.busyId.set(b.id);
    this.error.set(null);
    this.service.removeBlockedDate(this.id, b.id).subscribe({
      next: () => {
        this.blocks.update((list) => list.filter((x) => x.id !== b.id));
        this.busyId.set(null);
      },
      error: (e) => {
        this.error.set(extractError(e));
        this.busyId.set(null);
      },
    });
  }

  private load(): void {
    this.service.getBlockedDates(this.id).subscribe({
      next: (list) => {
        this.blocks.set(list);
        this.loading.set(false);
      },
      error: (e) => {
        this.error.set(extractError(e));
        this.loading.set(false);
      },
    });
  }
}
