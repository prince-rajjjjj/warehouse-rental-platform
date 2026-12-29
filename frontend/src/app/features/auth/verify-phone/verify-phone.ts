import { Component, OnInit, inject, signal } from '@angular/core';
import { RouterLink, ActivatedRoute } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { AuthService } from '@core/auth/auth.service';
import { extractError } from '@core/http/http-error';

@Component({
  selector: 'app-verify-phone',
  imports: [RouterLink, MatCardModule, MatButtonModule],
  template: `
    <div class="page">
      <mat-card class="card">
        <mat-card-header>
          <mat-card-title>Phone verification</mat-card-title>
        </mat-card-header>
        <mat-card-content>
          @if (loading()) {
            <p>Verifying...</p>
          } @else if (message()) {
            <p class="success">{{ message() }}</p>
          } @else if (error()) {
            <p class="error">{{ error() }}</p>
          }

          <a mat-flat-button routerLink="/login">Go to login</a>
        </mat-card-content>
      </mat-card>
    </div>
  `,
  styles: `
    .page {
      display: flex;
      justify-content: center;
      padding: 48px 16px;
    }
    .card {
      width: 100%;
      max-width: 420px;
      padding: 16px;
    }
    mat-card-content {
      display: flex;
      flex-direction: column;
      gap: 12px;
      margin-top: 16px;
    }
    .success {
      color: var(--gh-success);
      margin: 0;
    }
    .error {
      color: var(--gh-error);
      margin: 0;
    }
  `,
})
export class VerifyPhone implements OnInit {
  private route = inject(ActivatedRoute);
  private auth = inject(AuthService);

  loading = signal(false);
  message = signal<string | null>(null);
  error = signal<string | null>(null);

  ngOnInit(): void {
    const token = this.route.snapshot.queryParamMap.get('token');
    if (!token) {
      this.error.set('Verification token is missing.');
      return;
    }

    this.loading.set(true);
    this.auth.verifyPhone(token).subscribe({
      next: (r) => {
        this.message.set(r.message);
        this.loading.set(false);
      },
      error: (e) => {
        this.error.set(extractError(e));
        this.loading.set(false);
      },
    });
  }
}
