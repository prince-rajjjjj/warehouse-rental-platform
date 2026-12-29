import { Injectable, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { map, Observable, tap, throwError } from 'rxjs';
import { environment } from '@env/environment';
import {
  AuthResponse,
  LoginRequest,
  RegisterRequest,
  UpdateContactRequest,
  UpdateContactResponse,
  User,
  UserRole,
} from '@shared/models';

const TOKEN_KEY = 'wh_token';
const EXPIRES_KEY = 'wh_expires';
const REFRESH_TOKEN_KEY = 'wh_refresh_token';
const REFRESH_EXPIRES_KEY = 'wh_refresh_expires';
const USER_KEY = 'wh_user';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private http = inject(HttpClient);
  private router = inject(Router);
  private baseUrl = `${environment.apiUrl}/auth`;

  private tokenSignal = signal<string | null>(localStorage.getItem(TOKEN_KEY));
  private userSignal = signal<User | null>(this.loadUser());

  readonly token = this.tokenSignal.asReadonly();
  readonly user = this.userSignal.asReadonly();

  register(req: RegisterRequest): Observable<AuthResponse> {
    return this.http
      .post<AuthResponse>(`${this.baseUrl}/register`, req)
      .pipe(tap((r) => this.saveSession(r)));
  }

  login(req: LoginRequest): Observable<AuthResponse> {
    this.clearStoredSession();
    this.tokenSignal.set(null);
    this.userSignal.set(null);
    return this.http
      .post<AuthResponse>(`${this.baseUrl}/login`, req)
      .pipe(tap((r) => this.saveSession(r)));
  }

  forgotPassword(email: string): Observable<{ message: string }> {
    return this.http.post<{ message: string }>(`${this.baseUrl}/forgot-password`, { email });
  }

  resetPassword(token: string, newPassword: string): Observable<{ message: string }> {
    return this.http.post<{ message: string }>(`${this.baseUrl}/reset-password`, {
      token,
      newPassword,
    });
  }

  verifyEmail(token: string): Observable<{ message: string }> {
    return this.http.post<{ message: string }>(`${this.baseUrl}/verify-email`, { token });
  }

  verifyPhone(token: string): Observable<{ message: string }> {
    return this.http.post<{ message: string }>(`${this.baseUrl}/verify-phone`, { token });
  }

  resendVerification(email: string): Observable<{ message: string }> {
    return this.http.post<{ message: string }>(`${this.baseUrl}/resend-verification`, { email });
  }

  me(): Observable<User> {
    return this.http.get<User>(`${this.baseUrl}/me`).pipe(tap((u) => this.saveUser(u)));
  }

  updateContact(req: UpdateContactRequest): Observable<UpdateContactResponse> {
    return this.http
      .put<UpdateContactResponse | User>(`${this.baseUrl}/me/contact`, req)
      .pipe(map((r) => ('user' in r ? r : { user: r, emailVerificationLink: null, phoneVerificationLink: null })))
      .pipe(tap((r) => this.saveUser(r.user)));
  }

  logout(): void {
    const refreshToken = localStorage.getItem(REFRESH_TOKEN_KEY);
    if (this.tokenSignal()) {
      this.http.post<void>(`${this.baseUrl}/logout`, { refreshToken }).subscribe({ error: () => {} });
    }

    this.clearSession();
    this.router.navigateByUrl('/login');
  }

  refreshSession(): Observable<AuthResponse> {
    const refreshToken = localStorage.getItem(REFRESH_TOKEN_KEY);
    if (!refreshToken) {
      return throwError(() => new Error('No refresh token is available.'));
    }

    return this.http
      .post<AuthResponse>(`${this.baseUrl}/refresh`, { refreshToken })
      .pipe(tap((r) => this.saveSession(r)));
  }

  clearSession(): void {
    this.clearStoredSession();
    this.tokenSignal.set(null);
    this.userSignal.set(null);
  }

  isSignedIn(): boolean {
    return this.hasValidSession() && !!this.userSignal();
  }

  private clearStoredSession(): void {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(EXPIRES_KEY);
    localStorage.removeItem(REFRESH_TOKEN_KEY);
    localStorage.removeItem(REFRESH_EXPIRES_KEY);
    localStorage.removeItem(USER_KEY);
  }

  hasValidSession(): boolean {
    const token = localStorage.getItem(TOKEN_KEY);
    const expires = localStorage.getItem(EXPIRES_KEY);
    const refreshExpires = localStorage.getItem(REFRESH_EXPIRES_KEY);
    return (
      (!!token && !!expires && new Date(expires).getTime() > Date.now()) ||
      (!!refreshExpires && new Date(refreshExpires).getTime() > Date.now())
    );
  }

  hasRole(...roles: UserRole[]): boolean {
    const u = this.userSignal();
    return !!u && roles.includes(u.role);
  }

  private saveSession(r: AuthResponse): void {
    localStorage.setItem(TOKEN_KEY, r.token);
    localStorage.setItem(EXPIRES_KEY, r.expiresAt);
    localStorage.setItem(REFRESH_TOKEN_KEY, r.refreshToken);
    localStorage.setItem(REFRESH_EXPIRES_KEY, r.refreshTokenExpiresAt);
    localStorage.setItem(USER_KEY, JSON.stringify(r.user));
    this.tokenSignal.set(r.token);
    this.saveUser(r.user);
  }

  private saveUser(user: User): void {
    localStorage.setItem(USER_KEY, JSON.stringify(user));
    this.userSignal.set(user);
  }

  private loadUser(): User | null {
    try {
      const raw = localStorage.getItem(USER_KEY);
      return raw ? (JSON.parse(raw) as User) : null;
    } catch {
      return null;
    }
  }
}
