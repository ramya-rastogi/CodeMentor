import { map, OperatorFunction } from 'rxjs';
import { ApiEnvelope } from '../models/api.models';
import { ApiProblem } from './api-problem';

/** Unwraps `{ success, data }` and throws an ApiProblem if the response is not a valid success envelope. */
export function unwrap<T>(): OperatorFunction<ApiEnvelope<T>, T> {
  return map((res) => {
    if (!res || res.success !== true || res.data === null || res.data === undefined) {
      throw new ApiProblem(200, 'invalid_response', 'The server returned an unexpected response.');
    }
    return res.data;
  });
}

/** For endpoints that succeed with `data: null` (DELETE). */
export function unwrapVoid(): OperatorFunction<ApiEnvelope<unknown>, void> {
  return map((res) => {
    if (!res || res.success !== true) {
      throw new ApiProblem(200, 'invalid_response', 'The server returned an unexpected response.');
    }
  });
}
