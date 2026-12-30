import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { environment } from '@env/environment';
import {
  AdminChatReport,
  AdminCoupon,
  AdminCouponRequest,
  AdminUser,
  AdminStats,
  AdminWarehouse,
  BookingChatFrozen,
} from '@shared/models';

@Injectable({ providedIn: 'root' })
export class AdminService {
  private http = inject(HttpClient);
  private baseUrl = `${environment.apiUrl}/admin`;

  getPending() {
    return this.http.get<AdminWarehouse[]>(`${this.baseUrl}/warehouses/pending`);
  }

  getApprovedWarehouses() {
    return this.http.get<AdminWarehouse[]>(`${this.baseUrl}/warehouses/approved`);
  }

  approve(id: number) {
    return this.http.post<{ id: number; status: string }>(
      `${this.baseUrl}/warehouses/${id}/approve`,
      {},
    );
  }

  reject(id: number) {
    return this.http.post<{ id: number; status: string }>(
      `${this.baseUrl}/warehouses/${id}/reject`,
      {},
    );
  }

  featureWarehouse(id: number, days = 30) {
    return this.http.post<void>(`${this.baseUrl}/warehouses/${id}/feature`, { days });
  }

  unfeatureWarehouse(id: number) {
    return this.http.post<void>(`${this.baseUrl}/warehouses/${id}/unfeature`, {});
  }

  rejectImage(imageId: number) {
    return this.http.post<void>(`${this.baseUrl}/images/${imageId}/reject`, {});
  }

  approveDocument(documentId: number) {
    return this.http.post<void>(`${this.baseUrl}/documents/${documentId}/approve`, {});
  }

  rejectDocument(documentId: number) {
    return this.http.post<void>(`${this.baseUrl}/documents/${documentId}/reject`, {});
  }

  getChatReports(includeReviewed = false) {
    return this.http.get<AdminChatReport[]>(`${this.baseUrl}/chat/reports`, {
      params: { includeReviewed },
    });
  }

  moderateChatMessage(messageId: number, hide: boolean, note?: string) {
    return this.http.post<AdminChatReport>(`${this.baseUrl}/chat/messages/${messageId}/moderate`, {
      hide,
      note: note?.trim() || null,
    });
  }

  freezeChat(bookingId: number, reason?: string) {
    return this.http.post<BookingChatFrozen>(`${this.baseUrl}/chat/bookings/${bookingId}/freeze`, {
      reason: reason?.trim() || null,
    });
  }

  unfreezeChat(bookingId: number) {
    return this.http.post<BookingChatFrozen>(`${this.baseUrl}/chat/bookings/${bookingId}/unfreeze`, {});
  }

  getUsers() {
    return this.http.get<AdminUser[]>(`${this.baseUrl}/users`);
  }

  setBlocked(id: number, isBlocked: boolean) {
    return this.http.put<void>(`${this.baseUrl}/users/${id}/block`, { isBlocked });
  }

  getStats() {
    return this.http.get<AdminStats>(`${this.baseUrl}/stats`);
  }

  getCoupons() {
    return this.http.get<AdminCoupon[]>(`${this.baseUrl}/coupons`);
  }

  createCoupon(body: AdminCouponRequest) {
    return this.http.post<AdminCoupon>(`${this.baseUrl}/coupons`, body);
  }

  updateCoupon(id: number, body: AdminCouponRequest) {
    return this.http.put<AdminCoupon>(`${this.baseUrl}/coupons/${id}`, body);
  }

  setCouponActive(id: number, isActive: boolean) {
    return this.http.put<void>(`${this.baseUrl}/coupons/${id}/active`, { isActive });
  }
}
