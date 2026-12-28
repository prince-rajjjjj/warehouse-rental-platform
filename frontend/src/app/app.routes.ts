import { Routes } from '@angular/router';
import { authGuard, guestGuard, roleGuard } from '@core/auth/guards';

export const routes: Routes = [
  {
    path: '',
    loadComponent: () => import('@features/home/home').then((m) => m.Home),
  },
  {
    path: 'warehouses',
    loadComponent: () => import('@features/warehouses/search/search').then((m) => m.Search),
  },
  {
    path: 'warehouse/:id',
    loadComponent: () =>
      import('@features/warehouses/warehouse-details/warehouse-details').then((m) => m.WarehouseDetails),
  },
  {
    path: 'login',
    loadComponent: () => import('@features/auth/login/login').then((m) => m.Login),
    canActivate: [guestGuard],
  },
  {
    path: 'register',
    loadComponent: () => import('@features/auth/register/register').then((m) => m.Register),
    canActivate: [guestGuard],
  },
  {
    path: 'owner',
    loadComponent: () =>
      import('@features/owner/owner-dashboard/owner-dashboard').then((m) => m.OwnerDashboard),
    canActivate: [authGuard, roleGuard('Owner')],
  },
  {
    path: 'owner/bookings',
    loadComponent: () =>
      import('@features/owner/owner-bookings/owner-bookings').then((m) => m.OwnerBookings),
    canActivate: [authGuard, roleGuard('Owner')],
  },
  {
    path: 'owner/new',
    loadComponent: () =>
      import('@features/owner/warehouse-form/warehouse-form').then((m) => m.WarehouseForm),
    canActivate: [authGuard, roleGuard('Owner')],
  },
  {
    path: 'owner/:id/edit',
    loadComponent: () =>
      import('@features/owner/warehouse-form/warehouse-form').then((m) => m.WarehouseForm),
    canActivate: [authGuard, roleGuard('Owner')],
  },
  {
    path: 'owner/:id/availability',
    loadComponent: () =>
      import('@features/owner/owner-availability/owner-availability').then((m) => m.OwnerAvailability),
    canActivate: [authGuard, roleGuard('Owner')],
  },
  {
    path: 'bookings',
    loadComponent: () =>
      import('@features/bookings/my-bookings/my-bookings').then((m) => m.MyBookings),
    canActivate: [authGuard, roleGuard('Renter')],
  },
  {
    path: 'admin',
    loadComponent: () =>
      import('@features/admin/admin-warehouses/admin-warehouses').then((m) => m.AdminWarehouses),
    canActivate: [authGuard, roleGuard('Admin')],
  },
  {
    path: 'admin/users',
    loadComponent: () => import('@features/admin/admin-users/admin-users').then((m) => m.AdminUsers),
    canActivate: [authGuard, roleGuard('Admin')],
  },
  { path: '**', redirectTo: '' },
];
