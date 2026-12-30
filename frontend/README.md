# GodownHub Frontend

Angular web app for the GodownHub warehouse rental marketplace.

## What It Uses

- Angular 21 standalone components
- Angular signals and computed state
- Angular Router lazy-loaded feature routes
- Angular Material buttons, cards, dialogs, forms and selects
- `@microsoft/signalr` for booking chat
- Razorpay Checkout loaded in the browser for test payments
- OpenStreetMap raster tiles for the warehouse map view
- Vitest for frontend tests

## Main Screens

- Home and featured warehouses
- Warehouse search with list/map view
- Warehouse details with gallery, verified document badges, availability calendar, reviews and owner replies
- Renter bookings, coupon preview/apply, saved warehouses, payment and receipts
- Booking chat with typing indicators, unread counts, delivered/read state, reporting and admin freeze support
- Owner dashboard, warehouse form, image reorder/cover selection, document upload, bookings and availability
- Admin listing review, document review, featured listings, coupon management, users, stats/charts and chat moderation

## Local Development

Install dependencies:

```bash
npm install
```

Start the dev server:

```bash
npm start
```

Open `http://localhost:4200`.

The backend API URL is configured in:

```text
src/environments/environment.ts
```

By default it points to `https://localhost:7235`.

## Build

```bash
npm run build
```

Build output is written to `dist/warehouse-web`.

## Tests

```bash
npm test
```
