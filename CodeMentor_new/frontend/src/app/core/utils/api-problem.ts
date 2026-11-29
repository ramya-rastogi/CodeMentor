import { HttpErrorResponse } from '@angular/common/http';
import { ApiEnvelope } from '../models/api.models';

/** A normalised failure from the API (or from reaching it). Components only ever see this type. */
export class ApiProblem extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
    public readonly details: Record<string, string[]> | null = null,
  ) {
    super(message);
    this.name = 'ApiProblem';
  }

  /** Field messages for a form control. Matching is case-insensitive and ignores a leading "$." (ASP.NET uses PascalCase / JSON-path keys). */
  fieldMessages(field: string): string[] {
    if (!this.details) return [];
    const want = field.toLowerCase();
    return Object.entries(this.details)
      .filter(([key]) => key.replace(/^\$\./, '').toLowerCase() === want)
      .flatMap(([, msgs]) => msgs);
  }
}

export const isApiProblem = (e: unknown): e is ApiProblem => e instanceof ApiProblem;

const FALLBACK: Record<number, [string, string]> = {
  400: ['bad_request', 'The request was not accepted. Please check your input.'],
  401: ['unauthorized', 'Your session has expired. Please sign in again.'],
  403: ['forbidden', 'You do not have access to this resource.'],
  404: ['not_found', 'We could not find what you were looking for.'],
  413: ['payload_too_large', 'The submission is too large.'],
  429: ['rate_limited', 'Too many requests. Please wait a moment and try again.'],
};

export function toApiProblem(err: HttpErrorResponse): ApiProblem {
  if (err.status === 0) {
    return new ApiProblem(0, 'network_error',
      'Cannot reach the CodeMentor API. Check that the backend is running and that CORS allows this origin.');
  }
  const body = err.error as Partial<ApiEnvelope<unknown>> | null;
  if (body && typeof body === 'object' && body.error?.code) {
    return new ApiProblem(err.status, body.error.code, body.error.message, body.error.details ?? null);
  }
  const [code, message] = FALLBACK[err.status] ??
    (err.status >= 500
      ? ['server_error', 'The server hit an unexpected error. Please try again.']
      : ['unexpected_error', 'Something went wrong. Please try again.']);
  return new ApiProblem(err.status, code, message);
}
