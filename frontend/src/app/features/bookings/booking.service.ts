import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { environment } from '@env/environment';
import { Booking, CreateBookingRequest, ReviewRequest } from '@shared/models';

@Injectable({ providedIn: 'root' })
export class BookingService {
  private http = inject(HttpClient);
  private baseUrl = `${environment.apiUrl}/bookings`;

  create(body: CreateBookingRequest) {
    return this.http.post<Booking>(this.baseUrl, body);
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
}
