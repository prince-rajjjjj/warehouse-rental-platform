import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { extractError } from '@core/http/http-error';
import { StarRating } from '@shared/components/star-rating/star-rating';
import { BookingService } from '../booking.service';

interface ReviewDialogData {
  bookingId: number;
  title: string;
}

@Component({
  selector: 'app-review-dialog',
  imports: [
    FormsModule,
    MatButtonModule,
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule,
    StarRating,
  ],
  template: `
    <h2 mat-dialog-title>Review: {{ data.title }}</h2>
    <mat-dialog-content>
      <p>How was your experience?</p>
      <app-star-rating [(value)]="rating" [editable]="true" />

      <mat-form-field appearance="outline" class="full">
        <mat-label>Comment (optional)</mat-label>
        <textarea
          matInput
          rows="4"
          maxlength="1000"
          [ngModel]="comment()"
          (ngModelChange)="comment.set($event)"
        ></textarea>
      </mat-form-field>

      @if (error()) {
        <p class="error">{{ error() }}</p>
      }
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button type="button" mat-dialog-close>Cancel</button>
      <button
        mat-flat-button
        type="button"
        [disabled]="rating() === 0 || saving()"
        (click)="submit()"
      >
        {{ saving() ? 'Posting...' : 'Post review' }}
      </button>
    </mat-dialog-actions>
  `,
  styles: `
    .full {
      width: 100%;
      margin-top: 12px;
    }
    .error {
      color: var(--gh-error);
    }
  `,
})
export class ReviewDialog {
  readonly data = inject<ReviewDialogData>(MAT_DIALOG_DATA);
  private ref = inject(MatDialogRef<ReviewDialog>);
  private bookings = inject(BookingService);

  rating = signal(0);
  comment = signal('');
  saving = signal(false);
  error = signal<string | null>(null);

  submit(): void {
    if (this.rating() === 0) return;
    this.saving.set(true);
    this.error.set(null);

    this.bookings
      .addReview(this.data.bookingId, {
        rating: this.rating(),
        comment: this.comment().trim() || null,
      })
      .subscribe({
        next: () => this.ref.close(true),
        error: (e) => {
          this.error.set(extractError(e));
          this.saving.set(false);
        },
      });
  }
}
