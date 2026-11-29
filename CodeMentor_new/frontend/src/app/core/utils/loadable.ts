import { DestroyRef, inject, signal } from '@angular/core';
import { Observable, Subscription } from 'rxjs';
import { ApiProblem, isApiProblem } from './api-problem';

export type LoadStatus = 'idle' | 'loading' | 'success' | 'error';

/** Tiny signal-based holder for one async resource (loading / success / error). Create in an injection context. */
export class Loadable<T> {
  readonly status = signal<LoadStatus>('idle');
  readonly data = signal<T | null>(null);
  readonly error = signal<ApiProblem | null>(null);

  private sub?: Subscription;
  private readonly destroyRef = inject(DestroyRef);

  constructor() {
    this.destroyRef.onDestroy(() => this.sub?.unsubscribe());
  }

  load(source: Observable<T>): void {
    this.sub?.unsubscribe();
    this.status.set('loading');
    this.error.set(null);
    this.sub = source.subscribe({
      next: (value) => {
        this.data.set(value);
        this.status.set('success');
      },
      error: (e: unknown) => {
        this.error.set(isApiProblem(e) ? e : new ApiProblem(0, 'unexpected_error', 'Something went wrong. Please try again.'));
        this.status.set('error');
      },
    });
  }
}
