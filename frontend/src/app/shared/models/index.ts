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
export type WarehouseDocumentType =
  | 'OwnershipProof'
  | 'FireSafetyCertificate'
  | 'Insurance'
  | 'BusinessRegistration'
  | 'OtherCompliance';

export interface WarehouseRequest {
  title: string;
  description: string;
  city: string;
  state: string | null;
  postalCode: string | null;
  locality: string | null;
  landmark: string | null;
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
  isFeatured: boolean;
  featuredUntil: string | null;
  createdAt: string;
  imageUrls: string[];
  images: WarehouseImage[];
  documents: WarehouseDocument[];
}

export interface PublicWarehouse {
  id: number;
  title: string;
  description: string;
  city: string;
  state: string | null;
  postalCode: string | null;
  locality: string | null;
  landmark: string | null;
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
  isFeatured: boolean;
  featuredUntil: string | null;
  isSaved: boolean;
  imageUrls: string[];
  verifiedDocumentTypes: WarehouseDocumentType[];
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
  pendingDocuments: WarehouseDocument[];
}

export interface UnavailableRange {
  start: string; // "2026-12-10"
  end: string; // exclusive: the checkout day
}

export interface CreateBookingRequest {
  warehouseId: number;
  startDate: string;
  endDate: string;
  couponCode?: string | null;
}

export interface CouponPreviewRequest {
  warehouseId: number;
  startDate: string;
  endDate: string;
  couponCode: string;
}

export interface CouponPreview {
  couponCode: string;
  discountType: 'Percentage' | 'FixedAmount' | string;
  value: number;
  grossAmount: number;
  platformFeeAmount: number;
  discountAmount: number;
  totalAmount: number;
  ownerPayoutAmount: number;
  platformNetAmount: number;
  message: string;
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
  grossAmount: number;
  platformFeeAmount: number;
  discountAmount: number;
  ownerPayoutAmount: number;
  platformNetAmount: number;
  couponCode?: string | null;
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
  reviewComment?: string | null;
  reviewCreatedAt?: string | null;
  reviewOwnerReply?: string | null;
  reviewOwnerReplyAt?: string | null;
  unreadMessageCount: number;
  chatFrozen: boolean;
  chatFreezeReason?: string | null;
}

export interface BookingChatMessage {
  id: number;
  bookingId: number;
  senderId: number;
  senderName: string;
  senderRole: UserRole;
  message: string;
  createdAt: string;
  deliveredAt?: string | null;
  readAt?: string | null;
  isHidden: boolean;
  isReported: boolean;
}

export interface AdminChatReport {
  messageId: number;
  bookingId: number;
  warehouseTitle: string;
  warehouseCity: string;
  senderId: number;
  senderName: string;
  senderRole: UserRole;
  reportedById?: number | null;
  reportedByName?: string | null;
  reportReason?: string | null;
  reportedAt?: string | null;
  message: string;
  createdAt: string;
  isHidden: boolean;
  hiddenAt?: string | null;
  reviewedAt?: string | null;
  moderationNote?: string | null;
  isAutoFlagged: boolean;
  chatFrozen: boolean;
  chatFreezeReason?: string | null;
}

export interface BookingMessagesRead {
  bookingId: number;
  messageIds: number[];
  readAt: string;
}

export interface BookingTyping {
  bookingId: number;
  userId: number;
  userName: string;
  isTyping: boolean;
}

export interface BookingMessageModerated {
  id: number;
  bookingId: number;
  message: string;
  isHidden: boolean;
  isReported: boolean;
}

export interface BookingChatFrozen {
  bookingId: number;
  isFrozen: boolean;
  reason?: string | null;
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
  displayOrder: number;
  isCover: boolean;
}

export interface WarehouseDocument {
  id: number;
  type: WarehouseDocumentType;
  typeLabel: string;
  title: string;
  originalFileName: string;
  url: string;
  status: 'Draft' | 'Pending' | 'Approved' | 'Rejected';
  expiresOn: string | null;
  uploadedAt: string;
  isExpired: boolean;
}

export interface Review {
  id: number;
  rating: number;
  comment: string | null;
  reviewerName: string;
  createdAt: string;
  ownerReply?: string | null;
  ownerReplyAt?: string | null;
}

export interface ReviewRequest {
  rating: number;
  comment: string | null;
}

export interface OwnerReviewReplyRequest {
  reply: string | null;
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

export type CouponDiscountType = 'Percentage' | 'FixedAmount';

export interface AdminCoupon {
  id: number;
  code: string;
  description?: string | null;
  discountType: CouponDiscountType;
  value: number;
  minBookingAmount?: number | null;
  maxUses?: number | null;
  maxUsesPerUser?: number | null;
  validFrom?: string | null;
  validUntil?: string | null;
  isActive: boolean;
  usedCount: number;
  discountGiven: number;
  createdAt: string;
}

export interface AdminCouponRequest {
  code: string;
  description?: string | null;
  discountType: CouponDiscountType;
  value: number;
  minBookingAmount?: number | null;
  maxUses?: number | null;
  maxUsesPerUser?: number | null;
  validFrom?: string | null;
  validUntil?: string | null;
  isActive: boolean;
}

export interface BlockedDate {
  id: number;
  startDate: string;
  endDate: string;
}
