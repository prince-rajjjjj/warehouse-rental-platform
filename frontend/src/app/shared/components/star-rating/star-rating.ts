import { Component, computed, input, model, signal } from '@angular/core';

@Component({
  selector: 'app-star-rating',
  template: `
    @if (editable()) {
      <span class="stars editable" role="radiogroup" aria-label="Rating">
        @for (n of stars; track n) {
          <button
            type="button"
            class="star"
            role="radio"
            [attr.aria-checked]="value() === n"
            [attr.aria-label]="n + (n === 1 ? ' star' : ' stars')"
            [class.on]="n <= (hover() || value())"
            (mouseenter)="hover.set(n)"
            (mouseleave)="hover.set(0)"
            (click)="value.set(n)"
          >
            ★
          </button>
        }
      </span>
    } @else {
      <span class="stars" role="img" [attr.aria-label]="value().toFixed(1) + ' out of 5 stars'">
        @for (n of stars; track n) {
          <span class="star" [class.on]="n <= rounded()">★</span>
        }
      </span>
    }
  `,
  styles: `
    .stars {
      display: inline-flex;
      vertical-align: middle;
    }
    .star {
      font-size: 20px;
      line-height: 1;
      color: var(--gh-star-off);
      border: 0;
      background: none;
      padding: 0 2px;
    }
    .star.on {
      color: var(--gh-star-on);
    }
    .editable .star {
      font-size: 32px;
      cursor: pointer;
    }
  `,
})
export class StarRating {
  value = model(0);
  editable = input(false);

  stars = [1, 2, 3, 4, 5];
  hover = signal(0);
  rounded = computed(() => Math.round(this.value()));
}
