import { Component, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { AuthService } from '@core/auth/auth.service';
import { WarehouseService } from '@features/warehouses/warehouse.service';
import { WarehouseCard } from '@shared/components/warehouse-card/warehouse-card';
import { PublicWarehouse, WarehouseType } from '@shared/models';

interface OwnerCta {
  link: string;
  query: Record<string, string>;
}

@Component({
  selector: 'app-home',
  imports: [
    ReactiveFormsModule,
    RouterLink,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    WarehouseCard,
  ],
  template: `
    <!-- 1. Hero -->
    <section class="wrap hero">
      <div class="hero-copy">
        <p class="eyebrow">GodownHub marketplace</p>
        <h1>Find verified warehouses for rent across your city</h1>
        <p class="lead">Compare storage spaces, check availability, and reserve securely in minutes.</p>

        <form class="search" [formGroup]="form" (ngSubmit)="search()">
          <div class="fields">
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
              <mat-label>Max budget</mat-label>
              <input matInput type="number" min="0" formControlName="maxBudget" />
            </mat-form-field>
          </div>

          <div class="actions">
            <button mat-flat-button type="submit">Find Warehouse</button>
            @if (ownerCta(); as cta) {
              <a mat-stroked-button [routerLink]="cta.link" [queryParams]="cta.query">List Your Warehouse</a>
            }
          </div>
        </form>

        <ul class="chips" aria-label="Why GodownHub">
          @for (t of heroTrust; track t) {
            <li>{{ t }}</li>
          }
        </ul>
      </div>

      <div class="art" aria-hidden="true">
        <div class="tower t1"></div>
        <div class="tower t2"></div>
        <div class="tower t3"></div>
        <div class="ground"></div>
        <div class="stat s1"><strong>3 types</strong><span>dry, cold, mixed</span></div>
        <div class="stat s2"><strong>15 min</strong><span>payment hold</span></div>
      </div>
    </section>

    <!-- 2. Featured warehouses -->
    <section class="wrap section">
      <div class="section-head">
        <div>
          <p class="eyebrow">Available spaces</p>
          <h2>Featured warehouses</h2>
        </div>
        <a routerLink="/warehouses">View all</a>
      </div>

      @if (loadingFeatured()) {
        <p class="muted">Loading warehouses...</p>
      } @else if (featured().length === 0) {
        <p class="muted">No warehouses are listed yet. Check back soon.</p>
      } @else {
        <div class="cards">
          @for (w of featured(); track w.id) {
            <app-warehouse-card [warehouse]="w" />
          }
        </div>
      }
    </section>

    <!-- 3. For renters and owners -->
    <section class="wrap section audience">
      <article class="panel">
        <p class="eyebrow">For renters</p>
        <h2>Find the right space without the back-and-forth</h2>
        <ul class="ticks">
          @for (p of renterPoints; track p) {
            <li>{{ p }}</li>
          }
        </ul>
        <a mat-flat-button routerLink="/warehouses">Start Searching</a>
      </article>

      <article class="panel">
        <p class="eyebrow">For warehouse owners</p>
        <h2>Turn available space into verified bookings</h2>
        <ul class="ticks">
          @for (p of ownerPoints; track p) {
            <li>{{ p }}</li>
          }
        </ul>
        @if (ownerCta(); as cta) {
          <a mat-flat-button [routerLink]="cta.link" [queryParams]="cta.query">List Your Warehouse</a>
        }
      </article>
    </section>

    <!-- 4. Warehouse types -->
    <section class="wrap section">
      <p class="eyebrow">Storage categories</p>
      <h2>Warehouse types</h2>
      <div class="types">
        @for (t of types; track t.tag) {
          <a class="mini" [routerLink]="['/warehouses']" [queryParams]="{ type: t.tag }">
            <span class="tag">{{ t.tag }}</span>
            <h3>{{ t.name }}</h3>
            <p>{{ t.text }}</p>
          </a>
        }
      </div>
    </section>

    <!-- 5. How it works -->
    <section class="wrap section">
      <div class="panel">
        <p class="eyebrow">Simple process</p>
        <h2>How it works</h2>
        <div class="two">
          <div>
            <h3>For renters</h3>
            <ol class="steps">
              @for (s of renterSteps; track s) {
                <li>{{ s }}</li>
              }
            </ol>
          </div>
          <div>
            <h3>For owners</h3>
            <ol class="steps">
              @for (s of ownerSteps; track s) {
                <li>{{ s }}</li>
              }
            </ol>
          </div>
        </div>
      </div>
    </section>

    <!-- 6. Popular cities -->
    <section class="wrap section">
      <div class="panel">
        <p class="eyebrow">Popular cities</p>
        <h2>Search where storage demand is growing</h2>
        <div class="city-list">
          @for (c of cities; track c) {
            <a class="city" [routerLink]="['/warehouses']" [queryParams]="{ city: c }">{{ c }}</a>
          }
        </div>
      </div>
    </section>

    <!-- 7. Trust and security -->
    <section class="wrap section">
      <div class="panel trust">
        <div>
          <p class="eyebrow">Trust and security</p>
          <h2>Built for verified warehouse rentals</h2>
        </div>
        <div class="tiles">
          @for (t of trust; track t) {
            <div class="tile">{{ t }}</div>
          }
        </div>
      </div>
    </section>

    <!-- 8. FAQ -->
    <section class="wrap section last">
      <div class="panel">
        <p class="eyebrow">FAQ</p>
        <h2>Questions before you start</h2>
        @for (f of faqs; track f.q) {
          <details>
            <summary>{{ f.q }}</summary>
            <p>{{ f.a }}</p>
          </details>
        }
      </div>
    </section>
  `,
  styles: `
    :host { display: block; }
    .wrap { max-width: 1180px; margin: 0 auto; padding-inline: 24px; }
    .section { margin-top: 72px; }
    .last { margin-bottom: 72px; }
    .muted { color: var(--gh-text-muted); }

    .eyebrow {
      margin: 0 0 8px;
      font-size: 12px;
      font-weight: 700;
      letter-spacing: 0.12em;
      text-transform: uppercase;
      color: var(--gh-accent);
    }
    h1 {
      margin: 0 0 20px;
      font-size: clamp(2.4rem, 5.2vw, 4.2rem);
      font-weight: 800;
      line-height: 1.04;
      letter-spacing: -0.03em;
    }
    h2 { margin: 0 0 20px; font-size: clamp(1.6rem, 3vw, 2.2rem); letter-spacing: -0.02em; }
    h3 { margin: 0 0 8px; font-size: 18px; }
    .lead { max-width: 520px; margin: 0 0 28px; font-size: 18px; color: var(--gh-text-muted); }

    /* Hero */
    .hero {
      display: grid;
      grid-template-columns: minmax(0, 1.1fr) minmax(0, 0.9fr);
      gap: 48px;
      align-items: center;
      padding-top: 56px;
    }
    .search {
      max-width: 660px;
      padding: 16px;
      background: var(--gh-surface);
      border: 1px solid var(--gh-border);
      border-radius: 16px;
    }
    .fields { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 10px; }
    .actions { display: flex; flex-wrap: wrap; gap: 12px; margin-top: 14px; }
    .chips { display: flex; flex-wrap: wrap; gap: 10px; margin: 20px 0 0; padding: 0; list-style: none; }
    .chips li {
      padding: 6px 14px;
      font-size: 13px;
      color: var(--gh-text-muted);
      background: var(--gh-surface-2);
      border: 1px solid var(--gh-border);
      border-radius: 999px;
    }

    /* Hero artwork, drawn with CSS only */
    .art {
      position: relative;
      aspect-ratio: 1 / 1.08;
      overflow: hidden;
      border: 1px solid var(--gh-border);
      border-radius: 20px;
      background: radial-gradient(120% 80% at 50% 0%, #1f2a28 0%, #14181a 55%, #0f1213 100%);
    }
    .tower {
      position: absolute;
      border: 1px solid rgba(111, 241, 127, 0.22);
      border-radius: 4px;
      background-color: rgba(12, 16, 16, 0.92);
      background-image:
        repeating-linear-gradient(90deg, rgba(60, 140, 100, 0.3) 0 26px, transparent 26px 52px),
        repeating-linear-gradient(0deg, rgba(196, 160, 80, 0.24) 0 14px, transparent 14px 28px);
      box-shadow: 0 20px 40px rgba(0, 0, 0, 0.45);
    }
    .t1 { left: 8%; top: 12%; width: 36%; height: 72%; transform: skewY(-5deg); }
    .t2 { right: 8%; top: 24%; width: 36%; height: 52%; transform: skewY(5deg); }
    .t3 { left: 36%; bottom: 6%; width: 32%; height: 22%; transform: skewY(-8deg); }
    .ground {
      position: absolute;
      left: 0;
      right: 0;
      top: 82%;
      height: 1px;
      background: linear-gradient(90deg, transparent, rgba(111, 241, 127, 0.8), transparent);
    }
    .stat {
      position: absolute;
      padding: 10px 14px;
      background: rgba(20, 22, 22, 0.92);
      border: 1px solid var(--gh-border);
      border-radius: 12px;
    }
    .stat strong { display: block; font-size: 22px; line-height: 1.1; color: var(--gh-amber); }
    .stat span { font-size: 13px; color: var(--gh-text-muted); }
    .s1 { top: 14%; right: 6%; }
    .s2 { bottom: 12%; left: 8%; }

    /* Section headers and cards */
    .section-head { display: flex; align-items: flex-end; justify-content: space-between; gap: 16px; margin-bottom: 4px; }
    .section-head a { font-weight: 600; text-decoration: none; margin-bottom: 20px; }
    .section-head a:hover { text-decoration: underline; }
    .cards { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 20px; }

    .panel {
      padding: 28px;
      background: var(--gh-surface);
      border: 1px solid var(--gh-border);
      border-radius: 18px;
    }
    .panel h2 { font-size: clamp(1.4rem, 2.6vw, 2rem); }

    .audience { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 20px; }
    .ticks { margin: 0 0 24px; padding: 0; list-style: none; display: grid; gap: 10px; }
    .ticks li { position: relative; padding-left: 22px; color: var(--gh-text-muted); }
    .ticks li::before {
      content: '';
      position: absolute;
      left: 2px;
      top: 0.55em;
      width: 8px;
      height: 8px;
      border-radius: 50%;
      background: var(--gh-accent);
    }

    .types { display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 20px; }
    .mini {
      display: block;
      padding: 22px;
      color: inherit;
      text-decoration: none;
      background: var(--gh-surface);
      border: 1px solid var(--gh-border);
      border-radius: 16px;
      transition: transform 0.2s ease, border-color 0.2s ease;
    }
    .mini:hover { transform: translateY(-4px); border-color: var(--gh-accent); }
    .mini p { margin: 0; color: var(--gh-text-muted); }
    .tag {
      display: inline-block;
      margin-bottom: 12px;
      padding: 2px 10px;
      font-size: 12px;
      font-weight: 700;
      color: var(--gh-accent);
      background: rgba(111, 241, 127, 0.12);
      border-radius: 999px;
    }

    .two { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 32px; }
    .steps { margin: 12px 0 0; padding: 0; list-style: none; counter-reset: step; display: grid; gap: 12px; }
    .steps li { counter-increment: step; display: flex; align-items: center; gap: 12px; }
    .steps li::before {
      content: counter(step);
      display: grid;
      place-items: center;
      flex: none;
      width: 28px;
      height: 28px;
      font-size: 14px;
      font-weight: 700;
      color: var(--gh-accent);
      background: rgba(111, 241, 127, 0.12);
      border-radius: 50%;
    }

    .city-list { display: flex; flex-wrap: wrap; gap: 10px; }
    .city {
      padding: 8px 18px;
      color: var(--gh-text);
      text-decoration: none;
      background: var(--gh-surface-2);
      border: 1px solid var(--gh-border);
      border-radius: 999px;
      transition: border-color 0.2s ease, color 0.2s ease;
    }
    .city:hover { color: var(--gh-accent); border-color: var(--gh-accent); }

    .trust { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 32px; align-items: center; }
    .trust h2 { margin: 0; }
    .tiles { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
    .tile { padding: 16px; font-size: 14px; background: var(--gh-surface-2); border: 1px solid var(--gh-border); border-radius: 12px; }

    details { padding: 14px 0; border-top: 1px solid var(--gh-border); }
    summary { cursor: pointer; font-weight: 600; }
    details p { margin: 10px 0 0; color: var(--gh-text-muted); }

    @media (max-width: 960px) {
      .cards { grid-template-columns: repeat(2, minmax(0, 1fr)); }
      .hero { grid-template-columns: 1fr; gap: 32px; padding-top: 32px; }
      .art { max-width: 520px; }
      .audience, .two, .trust { grid-template-columns: 1fr; }
    }
    @media (max-width: 720px) {
      .cards { grid-template-columns: 1fr; }
      .fields { grid-template-columns: repeat(2, minmax(0, 1fr)); }
      .tiles { grid-template-columns: 1fr; }
      .section { margin-top: 48px; }
      .wrap { padding-inline: 16px; }
    }
    @media (max-width: 420px) {
      .fields { grid-template-columns: 1fr; }
    }
    @media (prefers-reduced-motion: reduce) {
      .mini { transition: none; }
      .mini:hover { transform: none; }
    }
  `,
})
export class Home {
  private fb = inject(FormBuilder);
  private router = inject(Router);
  private warehouses = inject(WarehouseService);
  private auth = inject(AuthService);

  featured = signal<PublicWarehouse[]>([]);
  loadingFeatured = signal(true);

  form = this.fb.nonNullable.group({
    city: [''],
    type: ['' as WarehouseType | ''],
    minSize: [null as number | null],
    maxBudget: [null as number | null],
  });

  // Logged-out visitors register as an owner, owners go straight to the new-listing form,
  // and renters and admins don't see the button.
  ownerCta = computed((): OwnerCta | null => {
    const user = this.auth.user();
    if (!user) return { link: '/register', query: { role: 'Owner' } };
    if (user.role === 'Owner') return { link: '/owner/new', query: {} };
    return null;
  });

  heroTrust = ['Verified listings', 'Secure payments', 'Admin-approved photos'];

  renterPoints = [
    'Search by city, size, type and budget',
    'View photos, amenities and availability',
    'Reserve dates with a 15-minute payment hold',
    'Pay securely online',
  ];

  ownerPoints = [
    'List your warehouse in minutes',
    'Upload photos and details',
    'Get admin approval',
    'Receive bookings from renters',
  ];

  types = [
    {
      tag: 'Dry',
      name: 'Dry Warehouse',
      text: 'General goods, retail stock, furniture, packaging, and everyday inventory.',
    },
    {
      tag: 'Cold',
      name: 'Cold Storage',
      text: 'Food, medicine, and temperature-sensitive goods that need controlled storage.',
    },
    {
      tag: 'Mixed',
      name: 'Mixed Warehouse',
      text: 'Flexible storage for businesses that need different zones and handling needs.',
    },
  ];

  renterSteps = ['Search warehouse', 'Choose dates', 'Pay securely', 'Move in'];
  ownerSteps = ['Create listing', 'Upload photos', 'Admin approves', 'Receive bookings'];

  cities = ['Ranchi', 'Patna', 'Kolkata', 'Delhi', 'Mumbai', 'Bengaluru', 'Pune', 'Hyderabad'];

  trust = [
    'Every listing is reviewed by admin',
    'Photos are approved before public display',
    'Bookings are protected from date conflicts',
    'Payments are verified securely',
  ];

  faqs = [
    {
      q: 'How do I book a warehouse?',
      a: 'Search for a warehouse, open the details page, choose your dates, and complete payment.',
    },
    {
      q: 'Can owners list multiple warehouses?',
      a: 'Yes. Owner accounts can create and manage multiple warehouse listings.',
    },
    {
      q: 'How long does approval take?',
      a: 'Listings and photos appear publicly after admin review and approval.',
    },
    {
      q: 'What warehouse types are supported?',
      a: 'The platform supports dry, cold, and mixed warehouse listings.',
    },
    {
      q: 'Is online payment required?',
      a: 'Yes. Online payment confirms the booking and protects selected dates from conflicts.',
    },
  ];

  constructor() {
    // The three newest approved warehouses.
    this.warehouses.search({ page: 1, pageSize: 3, sort: 'newest' }).subscribe({
      next: (r) => {
        this.featured.set(r.items);
        this.loadingFeatured.set(false);
      },
      error: () => this.loadingFeatured.set(false),
    });
  }

  search(): void {
    const v = this.form.getRawValue();
    const queryParams: Record<string, string | number> = {};

    if (v.city.trim()) queryParams['city'] = v.city.trim();
    if (v.type) queryParams['type'] = v.type;
    if (v.minSize != null) queryParams['minSize'] = v.minSize;
    if (v.maxBudget != null) queryParams['maxPrice'] = v.maxBudget;

    this.router.navigate(['/warehouses'], { queryParams });
  }
}
