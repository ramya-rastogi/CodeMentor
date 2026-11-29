import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { PagedResult, SubmissionDetail, SubmissionSummary, SubmitCodeRequest } from '../models/api.models';
import { ApiClient } from './api-client';

@Injectable({ providedIn: 'root' })
export class SubmissionsService {
  private readonly api = inject(ApiClient);

  create(request: SubmitCodeRequest): Observable<SubmissionDetail> {
    return this.api.post<SubmissionDetail>('/api/submissions', request);
  }
  list(page = 1, pageSize = 20): Observable<PagedResult<SubmissionSummary>> {
    return this.api.get<PagedResult<SubmissionSummary>>('/api/submissions', { page, pageSize });
  }
  get(id: string): Observable<SubmissionDetail> {
    return this.api.get<SubmissionDetail>(`/api/submissions/${encodeURIComponent(id)}`);
  }
  delete(id: string): Observable<void> {
    return this.api.delete(`/api/submissions/${encodeURIComponent(id)}`);
  }
}
