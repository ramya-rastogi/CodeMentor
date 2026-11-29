import { computed, inject, Injectable, signal } from '@angular/core';
import { Router } from '@angular/router';
import { map, Observable, tap } from 'rxjs';
import { AuthResponse, LoginRequest, RegisterRequest, Student } from '../models/api.models';
import { ApiClient } from './api-client';

interface StoredSession { token: string; expiresAtUtc: string; student: Student }

const STORAGE_KEY = 'codementor.session';
const MAX_TIMER_MS = 2_147_483_647;

/**
 * Authentication state.
 *
 * Token storage strategy: sessionStorage. The API issues a short-lived (60 min) bearer token and has no refresh
 * token or cookie flow. sessionStorage keeps students signed in across a page refresh but ends the session when the
 * tab closes, which suits shared college lab machines. (localStorage would persist across browser restarts;
 * in-memory only would log students out on every refresh.) No storage option protects against XSS, so the app
 * renders no untrusted HTML and the token is only sent to the API origin.
 */
@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly api = inject(ApiClient);
  private readonly router = inject(Router);

  private readonly session = signal<StoredSession | null>(this.restore());
  private expiryTimer?: ReturnType<typeof setTimeout>;

  readonly student = computed(() => this.session()?.student ?? null);
  readonly expiresAtUtc = computed(() => this.session()?.expiresAtUtc ?? null);
  readonly isAuthenticated = computed(() => this.session() !== null);

  constructor() {
    const s = this.session();
    if (s) this.scheduleExpiry(s.expiresAtUtc);
  }

  token(): string | null {
    return this.isSessionValid() ? this.session()!.token : null;
  }

  /** Re-checks expiry (the server still validates every request; this only avoids pointless calls). */
  isSessionValid(): boolean {
    const s = this.session();
    if (!s) return false;
    if (Date.parse(s.expiresAtUtc) <= Date.now()) {
      this.clear();
      return false;
    }
    return true;
  }

  login(request: LoginRequest): Observable<Student> {
    return this.api.post<AuthResponse>('/api/auth/login', request).pipe(
      tap((r) => this.start(r)),
      map((r) => r.student),
    );
  }

  /** The API returns a token on registration, so the student is signed in immediately. */
  register(request: RegisterRequest): Observable<Student> {
    return this.api.post<AuthResponse>('/api/auth/register', request).pipe(
      tap((r) => this.start(r)),
      map((r) => r.student),
    );
  }

  logout(reason: 'user' | 'expired' = 'user', returnUrl?: string): void {
    this.clear();
    void this.router.navigate(['/login'], {
      queryParams: { ...(reason === 'expired' ? { reason } : {}), ...(returnUrl ? { returnUrl } : {}) },
    });
  }

  private start(r: AuthResponse): void {
    const s: StoredSession = { token: r.token, expiresAtUtc: r.expiresAtUtc, student: r.student };
    this.session.set(s);
    try { sessionStorage.setItem(STORAGE_KEY, JSON.stringify(s)); } catch { /* storage unavailable: stay in memory */ }
    this.scheduleExpiry(s.expiresAtUtc);
  }

  private clear(): void {
    clearTimeout(this.expiryTimer);
    this.session.set(null);
    try { sessionStorage.removeItem(STORAGE_KEY); } catch { /* ignore */ }
  }

  private scheduleExpiry(expiresAtUtc: string): void {
    clearTimeout(this.expiryTimer);
    const ms = Date.parse(expiresAtUtc) - Date.now();
    if (ms <= 0) return;
    this.expiryTimer = setTimeout(() => this.logout('expired'), Math.min(ms, MAX_TIMER_MS));
  }

  private restore(): StoredSession | null {
    try {
      const raw = sessionStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      const s = JSON.parse(raw) as StoredSession;
      const valid = !!s?.token && !!s.student?.id && Date.parse(s.expiresAtUtc) > Date.now();
      if (!valid) sessionStorage.removeItem(STORAGE_KEY);
      return valid ? s : null;
    } catch {
      return null;
    }
  }
}
