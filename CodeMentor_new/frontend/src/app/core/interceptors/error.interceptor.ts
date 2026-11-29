import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';
import { API_BASE_URL } from '../services/api-client';
import { AuthService } from '../services/auth.service';
import { toApiProblem } from '../utils/api-problem';

/**
 * Converts every HttpErrorResponse from the API into an ApiProblem (components never parse raw HTTP errors).
 * A 401 on a protected call means the token is expired/invalid: clear the session and go to /login.
 * 401 from /api/auth/* is just "wrong credentials" and is left for the form to show.
 */
export const errorInterceptor: HttpInterceptorFn = (req, next) => {
  const base = inject(API_BASE_URL);
  const auth = inject(AuthService);
  const router = inject(Router);

  return next(req).pipe(
    catchError((err: unknown) => {
      if (!(err instanceof HttpErrorResponse) || !req.url.startsWith(base)) return throwError(() => err);
      const problem = toApiProblem(err);
      const isAuthCall = req.url.startsWith(`${base}/api/auth/`);
      if (problem.status === 401 && !isAuthCall && auth.isAuthenticated()) {
        auth.logout('expired', router.url);
      }
      return throwError(() => problem);
    }),
  );
};
