import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { errorInterceptor } from '../../core/interceptors/error.interceptor';
import { API_BASE_URL } from '../../core/services/api-client';
import { API, dashboard, ok } from '../../testing/fixtures';
import { hostEl } from '../../testing/test-helpers';
import { Profile } from './profile';

describe('Profile', () => {
  afterEach(() => TestBed.inject(HttpTestingController).verify());

  it('renders authenticated student info and live analytics stats', async () => {
    sessionStorage.setItem('codementor.session', JSON.stringify({
      token: 'jwt-1',
      expiresAtUtc: new Date(Date.now() + 3_600_000).toISOString(),
      student: { id: 'stu-1', email: 'asha@college.edu', displayName: 'Asha Rao' },
    }));
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(withInterceptors([errorInterceptor])),
        provideHttpClientTesting(),
        { provide: API_BASE_URL, useValue: API },
      ],
    });
    const http = TestBed.inject(HttpTestingController);
    const f = TestBed.createComponent(Profile);
    http.expectOne(`${API}/api/analytics/dashboard`).flush(ok(dashboard({ totalSubmissions: 7, averageScore: 84.2 })));
    await f.whenStable();

    const text = hostEl(f).textContent!;
    expect(text).toContain('Asha Rao');
    expect(text).toContain('asha@college.edu');
    expect(text).toContain('stu-1');
    expect(text).toContain('84.2');
  });
});
