import { HttpClient } from '@angular/common/http';
import { inject, Injectable, InjectionToken } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { ApiEnvelope } from '../models/api.models';
import { unwrap, unwrapVoid } from '../utils/unwrap';

/** API origin, from the build-time environment. Override in tests with { provide: API_BASE_URL, useValue: ... }. */
export const API_BASE_URL = new InjectionToken<string>('API_BASE_URL', {
  factory: () => environment.apiBaseUrl.replace(/\/+$/, ''),
});

/** Thin typed wrapper over HttpClient: prefixes the base URL and unwraps the `{success,data,error}` envelope. */
@Injectable({ providedIn: 'root' })
export class ApiClient {
  private readonly http = inject(HttpClient);
  private readonly base = inject(API_BASE_URL);

  get<T>(path: string, params?: Record<string, string | number>): Observable<T> {
    return this.http.get<ApiEnvelope<T>>(this.base + path, { params }).pipe(unwrap<T>());
  }
  post<T>(path: string, body: unknown): Observable<T> {
    return this.http.post<ApiEnvelope<T>>(this.base + path, body).pipe(unwrap<T>());
  }
  delete(path: string): Observable<void> {
    return this.http.delete<ApiEnvelope<unknown>>(this.base + path).pipe(unwrapVoid());
  }
}
