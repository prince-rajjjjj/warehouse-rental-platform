# GodownHub

**Find it. Book it. Store it.**

GodownHub is a full-stack warehouse rental marketplace. Warehouse owners can list storage space, renters can search and reserve warehouses, and admins review listings, photos, compliance documents, chat reports and promoted listings before they affect the public marketplace. The app uses server-side booking rules to prevent overlapping reservations, verifies Razorpay payments before confirming a booking, and includes real-time booking chat between renters and owners.

> Live demo: coming soon  
> Payments are currently configured for Razorpay test mode.

## Features

### Renters

- Search approved warehouses by city, warehouse type, size, price, availability date, amenities and optional latitude/longitude radius, with URL query filters, sorting and paging.
- Switch between list view and an OpenStreetMap tile-based map view with warehouse pins.
- View warehouse details, exact address/locality details, approved photos, amenities, verified document badges, availability calendar, owner display name, ratings, reviews and owner replies.
- Save warehouses to a renter wishlist and return to them from the Saved page.
- Reserve a date range. Dates are held for 15 minutes while payment is pending.
- Apply admin-created platform-funded coupon codes before reserving. Discounts reduce renter payment while owner payout stays protected.
- Pay through Razorpay checkout from the My bookings page.
- Cancel unpaid bookings.
- Write a star rating and optional comment after a confirmed rental has started.
- Chat with the warehouse owner from the booking page, with unread counts, typing indicators, read/delivered status, date separators and Enter-to-send behavior.
- Report unsafe chat messages for admin review.

### Owners

- Create, edit and delete warehouse listings with structured location details: PIN code, city, state, locality, landmark, exact address and optional map coordinates.
- Auto-fill city/state/locality from Indian PIN code lookup, or use the browser's current location to fill coordinates and suggest the nearest address.
- Upload up to 8 photos per warehouse, reorder photos, and choose a cover photo.
- Photo uploads accept JPG, PNG and WebP files up to 5 MB each.
- Upload warehouse documents such as ownership proof, fire safety certificate, insurance and business registration/compliance files.
- Block unavailable date ranges for a warehouse.
- View bookings for owned warehouses.
- See owner earnings based on protected owner payout, not renter-side discounted totals.
- See renter contact details only after payment confirms the booking.
- Chat with renters for each booking.
- Reply publicly to renter reviews.
- See featured/promoted status when admins promote an approved listing.

### Admins

- Review pending listings, pending photos and pending compliance documents.
- Approve or reject listings, documents and individual photos, or approve/reject all pending photos for a listing.
- Promote approved warehouses as featured listings and remove promotions.
- Create, edit, pause and track coupons funded from platform margin.
- Review reported booking chat messages, hide messages, mark reports reviewed, and freeze/unfreeze unsafe chats.
- View platform stats and dashboard charts.
- View users, filter/search users in the frontend, and block or unblock non-admin accounts.

## Tech Stack

| Layer | Technology |
| --- | --- |
| Backend | ASP.NET Core Web API, .NET 10 |
| Database | PostgreSQL with Entity Framework Core and Npgsql |
| Auth | JWT bearer tokens, rotating refresh tokens, server-side session revocation, demo email verification/reset links, BCrypt password hashing, role-based authorization |
| Frontend | Angular 21, standalone components, signals, lazy-loaded routes |
| UI | Angular Material, custom responsive layouts and utility components |
| Realtime | ASP.NET Core SignalR with `@microsoft/signalr` |
| Maps | OpenStreetMap raster tiles in search, plus browser geolocation and OpenStreetMap Nominatim reverse geocoding for owner address entry |
| Payments | Razorpay order creation and server-side signature verification |
| Storage | Local filesystem uploads under API `wwwroot/uploads` for demo images/documents |
| API docs | OpenAPI with Scalar in development |
| Tests | xUnit, Vitest |

## How It Works

### Data Model

```mermaid
erDiagram
    USER ||--o{ WAREHOUSE_LISTING : owns
    USER ||--o{ BOOKING : rents
    COUPON ||--o{ BOOKING : discounts
    USER ||--o{ SAVED_WAREHOUSE : saves
    WAREHOUSE_LISTING ||--o{ WAREHOUSE_IMAGE : has
    WAREHOUSE_LISTING ||--o{ WAREHOUSE_DOCUMENT : verifies
    WAREHOUSE_LISTING ||--o{ BLOCKED_DATE : blocks
    WAREHOUSE_LISTING ||--o{ BOOKING : receives
    WAREHOUSE_LISTING ||--o{ REVIEW : has
    WAREHOUSE_LISTING ||--o{ SAVED_WAREHOUSE : saved_as
    BOOKING ||--o{ PAYMENT : paid_by
    BOOKING ||--o{ BOOKING_MESSAGE : chats_in
    BOOKING ||--o| REVIEW : reviewed_in
```

### Booking Rules

- A booking uses an inclusive `StartDate` and exclusive `EndDate`, so back-to-back bookings are allowed.
- Minimum booking length is 7 days.
- Maximum booking length is 365 days.
- Booking price is calculated on the server as `monthly price * days / 30`, rounded to 2 decimals.
- Coupons are platform-funded. The server calculates gross booking amount, platform fee, discount, owner payout and platform net.
- Coupon discounts are capped by platform fee, so owner payout is not reduced by admin promotions.
- Booking creation runs inside a serializable PostgreSQL transaction.
- Confirmed bookings and active payment holds block overlapping dates.
- Expired payment holds are ignored by availability checks and are automatically cancelled by the booking lifecycle job.
- Confirmed bookings are automatically marked `Completed` after their exclusive `EndDate`.
- Owner blocked dates are also checked before a booking is created.

### Booking Lifecycle

The API runs a background booking lifecycle job every 5 minutes by default. It can also run before booking read endpoints return data, so the UI does not depend only on the background timer.

```text
PendingPayment -> Cancelled   when the 15-minute payment hold expires
PendingPayment -> Confirmed   when Razorpay verification or webhook confirmation succeeds
Confirmed      -> Completed   when EndDate is today or earlier
```

Created Razorpay payment records are marked `Failed` when their unpaid booking hold expires. Completed bookings still expose renter contact details to owners and can still be reviewed by renters.

### Booking Chat and Moderation

- Paid and pending bookings expose a renter-owner chat thread.
- Chat uses SignalR for live message delivery, typing indicators, read status and moderation updates.
- Messages are grouped by day with Today/Yesterday/date separators.
- Users can report messages from the chat UI.
- Admins can review reported messages, hide unsafe content, add moderation notes and freeze a booking chat. Frozen chats hide the message composer for renters and owners.
- Hidden messages remain auditable for admins while showing a removed-message placeholder to chat participants.

### Booking and Payment Flow

```mermaid
sequenceDiagram
    participant R as Renter
    participant W as Angular Web App
    participant A as ASP.NET Core API
    participant P as Razorpay
    participant D as PostgreSQL

    R->>W: Choose dates on warehouse details page
    R->>W: Optionally apply coupon
    W->>A: POST /bookings
    A->>D: Check approved listing, blocked dates and overlapping bookings
    D-->>A: Dates available
    A->>D: Create PendingPayment booking with 15-minute hold
    A-->>W: Booking created
    W-->>R: Redirect to My bookings
    R->>W: Click Pay now
    W->>A: POST /payments/create-order
    A->>D: Load booking and reusable unpaid payment order
    A->>P: Create Razorpay order if needed
    P-->>A: order_id
    A->>D: Save payment order
    A-->>W: order_id, amount, currency and key id
    W->>P: Open Razorpay checkout
    P-->>W: payment_id, order_id and signature
    W->>A: POST /payments/verify
    A->>A: Recompute and compare HMAC-SHA256 signature
    A->>D: Mark payment Paid and booking Confirmed
    A-->>W: Confirmed
    W-->>R: Show successful booking
    P-->>A: POST /payments/webhook
    A->>A: Verify webhook signature against raw body
    A->>D: Idempotently confirm booking if browser verification was missed
    A->>D: Lifecycle job cancels expired holds and completes ended bookings
```

1. The renter creates a booking from the warehouse details page.
2. The booking is created as `PendingPayment` with a 15-minute hold.
3. The renter goes to My bookings and clicks Pay now.
4. The frontend asks the API to create a Razorpay order.
5. Razorpay checkout opens in the browser.
6. After successful payment, the frontend sends the Razorpay order id, payment id and signature to the API.
7. The API recomputes the HMAC-SHA256 signature with the Razorpay secret.
8. If verification succeeds, the booking becomes `Confirmed` and the hold is cleared.
9. Razorpay can also call `/payments/webhook`; the API verifies the webhook signature and confirms the booking if the browser did not complete step 6.
10. The booking lifecycle job later marks unpaid expired holds as `Cancelled` and ended confirmed bookings as `Completed`.

### Listing and Photo Review

- New listings start as `Pending`.
- Public search only returns `Approved` listings.
- Listings store structured address data so renters can see a clearer warehouse location and map marker: exact address, locality, city, state, PIN code, landmark and optional latitude/longitude.
- Owners can enter a PIN code to auto-fill city, state and locality options, then choose a more precise area and exact warehouse address.
- Owners can use their current browser location while standing at the warehouse to fill latitude/longitude and suggest an address. The suggested address should still be reviewed before saving.
- Uploaded photos start as `Draft`.
- Saving a listing submits draft photos as `Pending`.
- Only `Approved` photos appear publicly.
- Admins can approve or reject the listing and pending photos.
- Owners can reorder images and mark one approved image as the cover photo.
- Uploaded warehouse documents start as `Pending`; approved non-expired documents show public verified badges.
- Admins can feature approved warehouses for a chosen number of days. Active featured warehouses are boosted in search, map results and public cards.

### Coupons and Protected Owner Payouts

Admins can create percentage or fixed-amount coupons from the admin Coupons page. Coupons may have date windows, minimum booking amount, total use limits, per-user use limits and active/paused state.

Discounts are funded from GodownHub's platform margin:

```text
GrossAmount        = owner listed booking amount
PlatformFeeAmount  = GrossAmount * 10%
DiscountAmount     = coupon discount capped by PlatformFeeAmount
TotalAmount        = GrossAmount - DiscountAmount
OwnerPayoutAmount  = GrossAmount - PlatformFeeAmount
PlatformNetAmount  = PlatformFeeAmount - DiscountAmount
```

This means renters can pay less with a coupon while the owner payout remains based on the original booking value.

## Project Structure

```text
backend/
  Warehouse.Api/
    Controllers/    HTTP endpoints
    Hubs/           SignalR hubs
    Services/       booking, chat, payment, token, image and document-storage logic
    Dtos/           request and response shapes
    Models/         entities and enums
    Data/           EF Core DbContext
    Migrations/     EF Core migrations
  Warehouse.Tests/  xUnit tests

frontend/
  src/app/
    core/           auth service, interceptor, guards and error helper
    shared/         models, pipes, date helpers and reusable components
    features/       home, warehouses, auth, owner, bookings, chat and admin screens
```

## Getting Started

### Prerequisites

- [.NET 10 SDK](https://dotnet.microsoft.com/download)
- [Node.js](https://nodejs.org) 22 LTS
- PostgreSQL
- Razorpay test-mode API keys
- EF Core CLI:

```bash
dotnet tool install --global dotnet-ef
```

### 1. Create the Database

Create a PostgreSQL database first, for example:

```sql
CREATE DATABASE warehouse_db;
```

### 2. Configure the Backend

From the API project directory:

```bash
cd backend/Warehouse.Api

dotnet user-secrets init
dotnet user-secrets set "ConnectionStrings:Default" "Host=localhost;Port=5432;Database=warehouse_db;Username=postgres;Password=YOUR_PASSWORD"
dotnet user-secrets set "Jwt:Key" "A_LONG_RANDOM_STRING_OF_AT_LEAST_32_CHARACTERS"
dotnet user-secrets set "Razorpay:KeyId" "rzp_test_xxxxxxxx"
dotnet user-secrets set "Razorpay:KeySecret" "your_test_key_secret"
dotnet user-secrets set "Razorpay:WebhookSecret" "your_test_webhook_secret"
```

Apply migrations and run the API:

```bash
dotnet ef database update
dotnet dev-certs https --trust
dotnet run --launch-profile https
```

The API runs at `https://localhost:7235` when using the included HTTPS launch profile. In development, Scalar API docs are available at `https://localhost:7235/scalar/v1`.

### Demo File Storage

For the free live demo, uploaded warehouse photos and documents are intentionally kept under `backend/Warehouse.Api/wwwroot/uploads` and committed to the repository when they are sample/demo assets. This lets the deployed demo show the same files without needing S3, Azure Blob or another paid storage service.

Before deploying the demo, create any extra sample warehouses, upload their photos/documents locally, verify the files appear in `backend/Warehouse.Api/wwwroot/uploads`, and commit those files with the database/demo seed state you plan to use. New uploads made after deployment may be lost on free hosting if the server restarts or redeploys.

### Demo Email Links

Email verification and forgot-password use real single-use tokens stored in the database, but the demo does not send paid email. The backend prints verification and reset links to its console logs as `DEMO EMAIL` messages.

For local development the links point to `http://localhost:4200`. For a hosted frontend, set:

```bash
dotnet user-secrets set "App:FrontendUrl" "https://YOUR_FRONTEND_HOST"
```

On free hosting, set the same `App__FrontendUrl` environment variable so generated links open the deployed Angular app.

### 3. Configure the Frontend

The frontend API URL is configured in `frontend/src/environments/environment.ts`:

```ts
export const environment = {
  apiUrl: 'https://localhost:7235'
};
```

Install dependencies and start Angular:

```bash
cd frontend
npm install
npm start
```

Open `http://localhost:4200`.

Location auto-fill uses browser geolocation, which works on `localhost` during development and on HTTPS in production. PIN code lookup and reverse geocoding call public external services from the browser, so production deployments should review the providers' usage policies before high-traffic use.

### 4. Create an Admin Account

Admin accounts cannot be created through registration. Register as a normal user first, then promote that account in PostgreSQL:

```sql
UPDATE "Users" SET "Role" = 'Admin' WHERE "Email" = 'you@example.com';
```

Log out and log in again after promotion because the role is stored in the JWT.

## Test Payments

Use Razorpay test mode. Example domestic test cards:

| Card | Number |
| --- | --- |
| Mastercard | `5267 3181 8797 5449` |
| Visa | `4386 2894 0766 0153` |

Use any future expiry date and any 3-digit CVV, then choose success on the mock bank page. UPI test payments can use `success@razorpay`.

For reliable payment confirmation, configure a Razorpay webhook in the Razorpay dashboard that points to:

```text
https://YOUR_API_HOST/payments/webhook
```

Subscribe to captured payment/order-paid events, and use the same webhook secret that is stored in `Razorpay:WebhookSecret`.

## Running Tests

Backend tests:

```bash
dotnet test backend/Warehouse.Tests/Warehouse.Tests.csproj
```

Frontend tests:

```bash
cd frontend
npm test
```

Backend tests cover booking rules, booking creation, payment webhook handling, image storage, and token creation. Frontend tests cover app bootstrapping and shared date utilities.

## API Overview

| Area | Endpoints |
| --- | --- |
| Auth | `POST /auth/register`, `POST /auth/login`, `POST /auth/refresh`, `POST /auth/logout`, `POST /auth/forgot-password`, `POST /auth/reset-password`, `POST /auth/verify-email`, `POST /auth/resend-verification`, `GET /auth/me` |
| Public | `GET /warehouses`, `GET /warehouses/{id}`, `GET /warehouses/{id}/availability`, `GET /warehouses/{id}/reviews` |
| Saved warehouses | `GET /saved-warehouses`, `POST /saved-warehouses/{warehouseId}`, `DELETE /saved-warehouses/{warehouseId}` |
| Renter bookings | `POST /bookings`, `GET /bookings/my`, `GET /bookings/{id}`, `POST /bookings/{id}/cancel`, `POST /bookings/{id}/review` |
| Coupons | `POST /bookings/coupon-preview`, `GET /admin/coupons`, `POST /admin/coupons`, `PUT /admin/coupons/{id}`, `PUT /admin/coupons/{id}/active` |
| Booking chat | `GET /bookings/{bookingId}/messages`, `POST /bookings/{bookingId}/messages`, `POST /bookings/{bookingId}/messages/read`, `POST /bookings/{bookingId}/messages/{messageId}/report`, SignalR hub `/hubs/booking-chat` |
| Payments | `POST /payments/create-order`, `POST /payments/verify`, `POST /payments/webhook` |
| Owner warehouses | `GET /owner/warehouses`, `POST /owner/warehouses`, `GET /owner/warehouses/{id}`, `PUT /owner/warehouses/{id}`, `DELETE /owner/warehouses/{id}` |
| Owner images | `POST /owner/warehouses/{warehouseId}/images`, `PUT /owner/warehouses/{warehouseId}/images/reorder`, `PUT /owner/warehouses/{warehouseId}/images/cover`, `DELETE /owner/warehouses/{warehouseId}/images/{imageId}` |
| Owner documents | `POST /owner/warehouses/{warehouseId}/documents`, `DELETE /owner/warehouses/{warehouseId}/documents/{documentId}` |
| Owner availability | `GET /owner/warehouses/{warehouseId}/blocked-dates`, `POST /owner/warehouses/{warehouseId}/blocked-dates`, `DELETE /owner/warehouses/{warehouseId}/blocked-dates/{id}` |
| Owner bookings | `GET /owner/bookings`, `PUT /bookings/{id}/review/reply` |
| Admin listings | `GET /admin/warehouses/pending`, `GET /admin/warehouses/approved`, `POST /admin/warehouses/{id}/approve`, `POST /admin/warehouses/{id}/reject`, `POST /admin/warehouses/{id}/feature`, `POST /admin/warehouses/{id}/unfeature` |
| Admin media/docs | `POST /admin/images/{imageId}/reject`, `POST /admin/documents/{documentId}/approve`, `POST /admin/documents/{documentId}/reject` |
| Admin chat moderation | `GET /admin/chat/reports`, `POST /admin/chat/messages/{messageId}/moderate`, `POST /admin/bookings/{bookingId}/chat-freeze`, `POST /admin/bookings/{bookingId}/chat-unfreeze` |
| Admin users/stats | `GET /admin/users`, `PUT /admin/users/{id}/block`, `GET /admin/stats` |

## Known Limitations and Future Work

- Refunds are manual. If payment arrives after the hold expired and another booking took the dates, the booking is cancelled and support must refund the renter. Add Razorpay refund API support.
- Demo photos are committed under `backend/Warehouse.Api/wwwroot/uploads` so the free live demo keeps its images. Runtime uploads on free hosting may still be temporary; move uploads to object storage for production.
- Email delivery is demo-mode console logging. Use SMTP, SendGrid, Resend or another provider for production email delivery.
- JWTs and refresh tokens are stored in `localStorage`. HttpOnly secure cookies would reduce exposure from XSS bugs.
- Login endpoints do not have rate limiting.
- Reviews can receive owner replies, but review editing/deletion and review moderation are not yet implemented.
- Admin user data is loaded as one list and filtered in the frontend. Add backend paging for larger datasets.
- Map search uses public OpenStreetMap tiles directly from the browser, and owner location auto-fill uses public geocoding services. Production deployments should review provider usage policies and consider a paid map/geocoding service if traffic grows.
- Payments are test-mode only. Live payments need Razorpay account activation, live keys and production webhook handling.

## Author

Prince Raj  
GitHub: [prince-rajjjjj](https://github.com/prince-rajjjjj)
