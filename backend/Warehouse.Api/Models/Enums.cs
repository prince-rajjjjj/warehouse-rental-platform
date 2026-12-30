namespace Warehouse.Api.Models;

public enum UserRole { Renter = 0, Owner = 1, Admin = 2 }

public enum WarehouseType { Dry = 0, Cold = 1, Mixed = 2 }

public enum ListingStatus { Pending = 0, Approved = 1, Rejected = 2 }

public enum BookingStatus
{
    PendingPayment = 0,
    Pending = 1,
    Confirmed = 2,
    Rejected = 3,
    Cancelled = 4,
    Completed = 5
}

public enum PaymentStatus { Created = 0, Paid = 1, Failed = 2 }

public enum CouponDiscountType { Percentage = 0, FixedAmount = 1 }

public enum ImageStatus { Draft = 0, Pending = 1, Approved = 2, Rejected = 3 }

public enum WarehouseDocumentStatus { Draft = 0, Pending = 1, Approved = 2, Rejected = 3 }

public enum WarehouseDocumentType
{
    OwnershipProof = 0,
    FireSafetyCertificate = 1,
    Insurance = 2,
    BusinessRegistration = 3,
    OtherCompliance = 4
}

public enum AuthEmailTokenPurpose { EmailVerification = 0, PasswordReset = 1, PhoneVerification = 2 }
