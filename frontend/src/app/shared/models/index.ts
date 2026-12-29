export type UserRole = 'Renter' | 'Owner' | 'Admin';

export interface User {
  id: number;
  name: string;
  email: string;
  phone?: string | null;
  phoneVerified: boolean;
  role: UserRole;
  emailVerified: boolean;
  createdAt: string;
}

export interface AuthResponse {
  token: string;
  expiresAt: string;
  refreshToken: string;
  refreshTokenExpiresAt: string;
  user: User;
}

export interface RegisterRequest {
  name: string;
  email: string;
  password: string;
  phone?: string | null;
  role: UserRole;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface UpdateContactRequest {
  email: string;
  phone?: string | null;
}

export interface UpdateContactResponse {
  user: User;
  emailVerificationLink?: string | null;
  phoneVerificationLink?: string | null;
}

export type WarehouseType = 'Dry' | 'Cold' | 'Mixed';
export type ListingStatus = 'Pending' | 'Approved' | 'Rejected';

export interface WarehouseRequest {
  title: string;
  description: string;
  city: string;
  address: string;
  latitude: number | null;
  longitude: number | null;
  sizeSqFt: number;
  pricePerMonth: number;
  type: WarehouseType;
  amenities: string | null;
}

export interface OwnerWarehouse extends WarehouseRequest {
  id: number;
  status: ListingStatus;
  createdAt: string;
  imageUrls: string[];
  images: WarehouseImage[];
}

export interface PublicWarehouse {
  id: number;
  title: string;
  description: string;
  city: string;
  address: string;
  latitude: number | null;
  longitude: number | null;
  sizeSqFt: number;
  pricePerMonth: number;
  type: WarehouseType;
  amenities: string | null;
  ownerName: string;
  averageRating: number | null;
  reviewCount: number;
  isSaved: boolean;
  imageUrls: string[];
}

export interface PagedResult<T> {
  items: T[];
  page: number;
  pageSize: number;
  totalCount: number;
  totalPages: number;
}

export interface WarehouseSearchQuery {
  city?: string;
  type?: WarehouseType | '';
  minPrice?: number | null;
  maxPrice?: number | null;
  maxSize?: number | null;
  availableOn?: string | null;
  amenities?: string;
  latitude?: number | null;
  longitude?: number | null;
  radiusKm?: number | null;
  sort?: string;
  page: number;
  pageSize: number;
  minSize?: number | null;
}

export interface AdminWarehouse extends OwnerWarehouse {
  ownerName: string;
  ownerEmail: string;
  listingNeedsReview: boolean;
  pendingImages: WarehouseImage[];
}

export interface UnavailableRange {
  start: string; // "2026-12-10"
  end: string; // exclusive: the checkout day
}

export interface CreateBookingRequest {
  warehouseId: number;
  startDate: string;
  endDate: string;
}

export interface Booking {
  id: number;
  receiptNumber: string;
  warehouseId: number;
  warehouseTitle: string;
  warehouseCity: string;
  startDate: string;
  endDate: string;
  days: number;
  totalAmount: number;
  status: string;
  holdExpiresAt: string | null;
  createdAt: string;
  renterId: number;
  renterName?: string | null;
  renterEmail?: string | null;
  renterPhone?: string | null;
  ownerId: number;
  ownerName?: string | null;
  canReview?: boolean;
  reviewRating?: number | null;
}

export interface OrderInfo {
  bookingId: number;
  orderId: string;
  amountInPaise: number;
  currency: string;
  keyId: string;
  description: string;
}

export interface VerifyPaymentRequest {
  bookingId: number;
  razorpayOrderId: string;
  razorpayPaymentId: string;
  razorpaySignature: string;
}

// What Razorpay's popup gives back after a successful payment.
export interface RazorpaySuccess {
  razorpay_payment_id: string;
  razorpay_order_id: string;
  razorpay_signature: string;
}

export interface WarehouseImage {
  id: number;
  url: string;
  status: 'Draft' | 'Pending' | 'Approved' | 'Rejected';
}

export interface Review {
  id: number;
  rating: number;
  comment: string | null;
  reviewerName: string;
  createdAt: string;
}

export interface ReviewRequest {
  rating: number;
  comment: string | null;
}

export interface AdminUser {
  id: number;
  name: string;
  email: string;
  role: UserRole;
  isBlocked: boolean;
  createdAt: string;
}

export interface AdminStats {
  totalUsers: number;
  owners: number;
  renters: number;
  pendingListings: number;
  approvedListings: number;
  rejectedListings: number;
  totalBookings: number;
  confirmedBookings: number;
  confirmedAmount: number;
}

export interface BlockedDate {
  id: number;
  startDate: string;
  endDate: string;
}
