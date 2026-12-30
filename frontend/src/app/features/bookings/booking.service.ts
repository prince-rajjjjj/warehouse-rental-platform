import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { environment } from '@env/environment';
import {
  Booking,
  CouponPreview,
  CouponPreviewRequest,
  CreateBookingRequest,
  OwnerReviewReplyRequest,
  ReviewRequest,
} from '@shared/models';

@Injectable({ providedIn: 'root' })
export class BookingService {
  private http = inject(HttpClient);
  private baseUrl = `${environment.apiUrl}/bookings`;

  create(body: CreateBookingRequest) {
    return this.http.post<Booking>(this.baseUrl, body);
  }

  previewCoupon(body: CouponPreviewRequest) {
    return this.http.post<CouponPreview>(`${this.baseUrl}/coupon-preview`, body);
  }

  getMine() {
    return this.http.get<Booking[]>(`${this.baseUrl}/my`);
  }

  getOne(id: number) {
    return this.http.get<Booking>(`${this.baseUrl}/${id}`);
  }

  cancel(id: number) {
    return this.http.post<void>(`${this.baseUrl}/${id}/cancel`, {});
  }

  getForOwner() {
    return this.http.get<Booking[]>(`${environment.apiUrl}/owner/bookings`);
  }

  addReview(bookingId: number, body: ReviewRequest) {
    return this.http.post<void>(`${this.baseUrl}/${bookingId}/review`, body);
  }

  replyToReview(bookingId: number, body: OwnerReviewReplyRequest) {
    return this.http.put<void>(`${this.baseUrl}/${bookingId}/review/reply`, body);
  }
}
