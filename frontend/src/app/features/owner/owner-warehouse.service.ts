import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { environment } from '@env/environment';
import {
  OwnerWarehouse,
  WarehouseImage,
  WarehouseRequest,
  BlockedDate,
  WarehouseDocument,
  WarehouseDocumentType,
} from '@shared/models';

@Injectable({ providedIn: 'root' })
export class OwnerWarehouseService {
  private http = inject(HttpClient);
  private baseUrl = `${environment.apiUrl}/owner/warehouses`;

  lookupPinCode(pinCode: string) {
    return this.http.get<PostalPinLookupResponse[]>(
      `https://api.postalpincode.in/pincode/${encodeURIComponent(pinCode)}`,
    );
  }

  reverseGeocode(latitude: number, longitude: number) {
    return this.http.get<ReverseGeocodeResponse>(
      `https://nominatim.openstreetmap.org/reverse?format=jsonv2&addressdetails=1&zoom=18&accept-language=en&lat=${encodeURIComponent(latitude)}&lon=${encodeURIComponent(longitude)}`,
    );
  }

  getMine() {
    return this.http.get<OwnerWarehouse[]>(this.baseUrl);
  }

  getOne(id: number) {
    return this.http.get<OwnerWarehouse>(`${this.baseUrl}/${id}`);
  }

  create(data: WarehouseRequest) {
    return this.http.post<OwnerWarehouse>(this.baseUrl, data);
  }

  update(id: number, data: WarehouseRequest) {
    return this.http.put<OwnerWarehouse>(`${this.baseUrl}/${id}`, data);
  }

  delete(id: number) {
    return this.http.delete<void>(`${this.baseUrl}/${id}`);
  }

  uploadImage(warehouseId: number, file: File) {
    const form = new FormData();
    form.append('file', file);
    return this.http.post<WarehouseImage>(`${this.baseUrl}/${warehouseId}/images`, form);
  }

  deleteImage(warehouseId: number, imageId: number) {
    return this.http.delete<WarehouseImage[]>(`${this.baseUrl}/${warehouseId}/images/${imageId}`);
  }

  reorderImages(warehouseId: number, images: { id: number; displayOrder: number }[]) {
    return this.http.put<WarehouseImage[]>(`${this.baseUrl}/${warehouseId}/images/reorder`, {
      images,
    });
  }

  setCoverImage(warehouseId: number, imageId: number) {
    return this.http.put<WarehouseImage[]>(`${this.baseUrl}/${warehouseId}/images/cover`, {
      imageId,
    });
  }

  uploadDocument(
    warehouseId: number,
    file: File,
    type: WarehouseDocumentType,
    title: string | null,
    expiresOn: string | null,
  ) {
    const form = new FormData();
    form.append('file', file);
    form.append('type', type);
    if (title) form.append('title', title);
    if (expiresOn) form.append('expiresOn', expiresOn);
    return this.http.post<WarehouseDocument>(`${this.baseUrl}/${warehouseId}/documents`, form);
  }

  deleteDocument(warehouseId: number, documentId: number) {
    return this.http.delete<WarehouseDocument[]>(
      `${this.baseUrl}/${warehouseId}/documents/${documentId}`,
    );
  }

  getBlockedDates(id: number) {
    return this.http.get<BlockedDate[]>(`${this.baseUrl}/${id}/blocked-dates`);
  }

  addBlockedDate(id: number, body: { startDate: string; endDate: string }) {
    return this.http.post<BlockedDate>(`${this.baseUrl}/${id}/blocked-dates`, body);
  }

  removeBlockedDate(id: number, blockId: number) {
    return this.http.delete<void>(`${this.baseUrl}/${id}/blocked-dates/${blockId}`);
  }
}

export interface PostalPinLookupResponse {
  Status: 'Success' | 'Error' | string;
  Message: string;
  PostOffice: PostalPostOffice[] | null;
}

export interface PostalPostOffice {
  Name: string;
  District: string;
  State: string;
  Country: string;
  Pincode: string;
}

export interface ReverseGeocodeResponse {
  display_name?: string;
  address?: {
    house_number?: string;
    road?: string;
    neighbourhood?: string;
    suburb?: string;
    village?: string;
    town?: string;
    city?: string;
    district?: string;
    county?: string;
    state?: string;
    postcode?: string;
    country?: string;
  };
}
