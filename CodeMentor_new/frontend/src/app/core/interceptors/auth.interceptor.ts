import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { API_BASE_URL } from '../services/api-client';
import { AuthService } from '../services/auth.service';

/** Adds `Authorization: Bearer <jwt>` - only to requests going to the CodeMentor API origin. */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const base = inject(API_BASE_URL);
  const token = inject(AuthService).token();
  if (token && req.url.startsWith(base)) {
    req = req.clone({ setHeaders: { Authorization: `Bearer ${token}` } });
  }
  return next(req);
};
