import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { DashboardAnalytics } from '../models/api.models';
import { ApiClient } from './api-client';

@Injectable({ providedIn: 'root' })
export class AnalyticsService {
  private readonly api = inject(ApiClient);

  /** Computed by the backend (LINQ) from the signed-in student's stored submissions only. */
  dashboard(): Observable<DashboardAnalytics> {
    return this.api.get<DashboardAnalytics>('/api/analytics/dashboard');
  }
}
