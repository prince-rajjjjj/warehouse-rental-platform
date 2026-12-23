import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { environment } from '@env/environment';
import { AdminUser, AdminStats, AdminWarehouse } from '@shared/models';

@Injectable({ providedIn: 'root' })
export class AdminService {
  private http = inject(HttpClient);
  private baseUrl = `${environment.apiUrl}/admin`;

  getPending() {
    return this.http.get<AdminWarehouse[]>(`${this.baseUrl}/warehouses/pending`);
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

  rejectImage(imageId: number) {
    return this.http.post<void>(`${this.baseUrl}/images/${imageId}/reject`, {});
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
}
