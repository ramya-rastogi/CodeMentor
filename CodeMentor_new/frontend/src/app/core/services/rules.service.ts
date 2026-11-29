import { inject, Injectable } from '@angular/core';
import { map, Observable, shareReplay } from 'rxjs';
import { RulesCatalog } from '../models/api.models';
import { norm } from '../utils/skills';
import { ApiClient } from './api-client';

/** Display order for the five skill areas. The API lists rules alphabetically by id; unknown (future) topics follow. */
const PREFERRED = ['oop', 'collections', 'linq', 'exceptionhandling', 'asyncprogramming'];
const rank = (topic: string): number => {
  const i = PREFERRED.indexOf(norm(topic));
  return i === -1 ? PREFERRED.length : i;
};

/** GET /api/rules (public). The catalog drives topic pickers, the size limit and the scoring explanation. */
@Injectable({ providedIn: 'root' })
export class RulesService {
  private readonly api = inject(ApiClient);
  private cache?: Observable<RulesCatalog>;

  catalog(): Observable<RulesCatalog> {
    // shareReplay re-subscribes after an error, so a failed first load does not poison later attempts.
    return (this.cache ??= this.api.get<RulesCatalog>('/api/rules').pipe(
      map((c) => ({ ...c, rules: [...c.rules].sort((a, b) => rank(a.topic) - rank(b.topic)) })),
      shareReplay({ bufferSize: 1, refCount: false })));
  }
}
