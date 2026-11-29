import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router, UrlTree } from '@angular/router';
import { API, CATALOG, dashboard, detail, fail, ok } from '../../testing/fixtures';
import { authGuard, guestGuard } from '../guards/auth.guards';
import { authInterceptor } from '../interceptors/auth.interceptor';
import { errorInterceptor } from '../interceptors/error.interceptor';
import { loadingInterceptor } from '../interceptors/loading.interceptor';
import { ApiProblem } from '../utils/api-problem';
import { AnalyticsService } from './analytics.service';
import { API_BASE_URL } from './api-client';
import { AuthService } from './auth.service';
import { RulesService } from './rules.service';
import { SubmissionsService } from './submissions.service';
import { LoadingService } from './loading.service';

const AUTH_RESPONSE = (expiresAtUtc = new Date(Date.now() + 3_600_000).toISOString()) =>
  ok({ token: 'jwt-123', expiresAtUtc, student: { id: 's1', email: 'a@b.co', displayName: 'Asha Rao' } });

function setup() {
  sessionStorage.clear();
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      provideHttpClient(withInterceptors([loadingInterceptor, authInterceptor, errorInterceptor])),
      provideHttpClientTesting(),
      { provide: API_BASE_URL, useValue: API },
    ],
  });
  return { http: TestBed.inject(HttpTestingController), auth: TestBed.inject(AuthService) };
}

describe('AuthService', () => {
  afterEach(() => TestBed.inject(HttpTestingController).verify());
  it('login posts credentials, stores the session and exposes the student', () => {
    const { http, auth } = setup();
    let student: unknown;
    auth.login({ email: 'a@b.co', password: 'secret-pass-1' }).subscribe((s) => (student = s));
    const req = http.expectOne(`${API}/api/auth/login`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ email: 'a@b.co', password: 'secret-pass-1' });
    req.flush(AUTH_RESPONSE());
    expect(student).toEqual({ id: 's1', email: 'a@b.co', displayName: 'Asha Rao' });
    expect(auth.isAuthenticated()).toBeTrue();
    expect(auth.token()).toBe('jwt-123');
    expect(sessionStorage.getItem('codementor.session')).toContain('jwt-123');
    expect(sessionStorage.getItem('codementor.session')).not.toContain('secret-pass-1');   // password never stored
  });

  it('register sends exactly {email, password, displayName} (no confirmation field) and signs in', () => {
    const { http, auth } = setup();
    auth.register({ displayName: 'Asha Rao', email: 'a@b.co', password: 'secret-pass-1' }).subscribe();
    const req = http.expectOne(`${API}/api/auth/register`);
    expect(Object.keys(req.request.body).sort()).toEqual(['displayName', 'email', 'password']);
    req.flush(AUTH_RESPONSE(), { status: 201, statusText: 'Created' });
    expect(auth.isAuthenticated()).toBeTrue();
  });

  it('logout clears memory and storage', () => {
    const { http, auth } = setup();
    auth.login({ email: 'a@b.co', password: 'x' }).subscribe();
    http.expectOne(`${API}/api/auth/login`).flush(AUTH_RESPONSE());
    auth.logout();
    expect(auth.isAuthenticated()).toBeFalse();
    expect(auth.token()).toBeNull();
    expect(sessionStorage.getItem('codementor.session')).toBeNull();
  });

  it('does not treat an expired token as a valid session', () => {
    const { http, auth } = setup();
    auth.login({ email: 'a@b.co', password: 'x' }).subscribe();
    http.expectOne(`${API}/api/auth/login`).flush(AUTH_RESPONSE(new Date(Date.now() - 1000).toISOString()));
    expect(auth.isSessionValid()).toBeFalse();
    expect(auth.token()).toBeNull();
  });

  it('wrong credentials surface as ApiProblem invalid_credentials without logging anyone out', () => {
    const { http, auth } = setup();
    let err: ApiProblem | undefined;
    auth.login({ email: 'a@b.co', password: 'bad' }).subscribe({ error: (e) => (err = e) });
    http.expectOne(`${API}/api/auth/login`).flush(fail('invalid_credentials', 'Invalid email or password.'), { status: 401, statusText: 'Unauthorized' });
    expect(err?.code).toBe('invalid_credentials');
    expect(err?.status).toBe(401);
  });
});

describe('interceptors', () => {
  afterEach(() => TestBed.inject(HttpTestingController).verify());
  function signedIn() {
    const ctx = setup();
    ctx.auth.login({ email: 'a@b.co', password: 'x' }).subscribe();
    ctx.http.expectOne(`${API}/api/auth/login`).flush(AUTH_RESPONSE());
    return ctx;
  }

  it('attaches the bearer token to API requests only', () => {
    const { http } = signedIn();
    const client = TestBed.inject(HttpClient);
    client.get(`${API}/api/submissions`).subscribe();
    client.get('https://other.example.com/data').subscribe();
    expect(http.expectOne(`${API}/api/submissions`).request.headers.get('Authorization')).toBe('Bearer jwt-123');
    expect(http.expectOne('https://other.example.com/data').request.headers.has('Authorization')).toBeFalse();
  });

  it('sends no Authorization header when signed out', () => {
    const { http } = setup();
    TestBed.inject(HttpClient).get(`${API}/api/rules`).subscribe();
    expect(http.expectOne(`${API}/api/rules`).request.headers.has('Authorization')).toBeFalse();
  });

  it('a 401 on a protected call clears the session and redirects to /login with the return URL', () => {
    const { http, auth } = signedIn();
    const router = TestBed.inject(Router);
    const nav = spyOn(router, 'navigate').and.resolveTo(true);
    TestBed.inject(SubmissionsService).list().subscribe({ error: () => undefined });
    http.expectOne((r) => r.url === `${API}/api/submissions`).flush(fail('unauthorized', 'x'), { status: 401, statusText: 'Unauthorized' });
    expect(auth.isAuthenticated()).toBeFalse();
    expect(nav).toHaveBeenCalled();
    expect((nav.calls.mostRecent().args[1] as { queryParams: Record<string, string> }).queryParams['reason']).toBe('expired');
  });

  it('tracks in-flight requests for the progress bar', () => {
    const { http } = setup();
    const loading = TestBed.inject(LoadingService);
    TestBed.inject(HttpClient).get(`${API}/api/rules`).subscribe();
    expect(loading.isLoading()).toBeTrue();
    http.expectOne(`${API}/api/rules`).flush(ok(CATALOG));
    expect(loading.isLoading()).toBeFalse();
  });
});

describe('guards', () => {
  afterEach(() => TestBed.inject(HttpTestingController).verify());
  const run = (guard: typeof authGuard, url = '/submit') =>
    TestBed.runInInjectionContext(() => guard({} as never, { url } as never));

  it('authGuard redirects signed-out users to /login?returnUrl=...', () => {
    setup();
    const r = run(authGuard) as UrlTree;
    expect(TestBed.inject(Router).serializeUrl(r)).toBe('/login?returnUrl=%2Fsubmit');
  });
  it('authGuard allows a signed-in user, guestGuard then bounces them to the dashboard', () => {
    const { http, auth } = setup();
    auth.login({ email: 'a@b.co', password: 'x' }).subscribe();
    http.expectOne(`${API}/api/auth/login`).flush(AUTH_RESPONSE());
    expect(run(authGuard)).toBeTrue();
    expect(TestBed.inject(Router).serializeUrl(run(guestGuard) as UrlTree)).toBe('/dashboard');
  });
});

describe('API services use the real endpoints and request shapes', () => {
  afterEach(() => TestBed.inject(HttpTestingController).verify());
  it('SubmissionsService.create posts SubmitCodeRequest to /api/submissions', () => {
    const { http } = setup();
    const body = { title: 'T', language: 'csharp', sourceCode: 'class A {}', topicTags: ['OOP'] };
    let result: unknown;
    TestBed.inject(SubmissionsService).create(body).subscribe((r) => (result = r));
    const req = http.expectOne(`${API}/api/submissions`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual(body);
    req.flush(ok(detail()), { status: 201, statusText: 'Created' });
    expect((result as { id: string }).id).toBe('id-1');
  });
  it('list sends page and pageSize query params', () => {
    const { http } = setup();
    TestBed.inject(SubmissionsService).list(3, 10).subscribe();
    const req = http.expectOne((r) => r.url === `${API}/api/submissions`);
    expect(req.request.params.get('page')).toBe('3');
    expect(req.request.params.get('pageSize')).toBe('10');
    req.flush(ok({ items: [], page: 3, pageSize: 10, totalCount: 0 }));
  });
  it('get and delete target /api/submissions/{id}; delete accepts data:null', () => {
    const { http } = setup();
    const s = TestBed.inject(SubmissionsService);
    s.get('abc').subscribe();
    http.expectOne(`${API}/api/submissions/abc`).flush(ok(detail()));
    let done = false;
    s.delete('abc').subscribe({ complete: () => (done = true) });
    const del = http.expectOne(`${API}/api/submissions/abc`);
    expect(del.request.method).toBe('DELETE');
    del.flush({ success: true, data: null, error: null });
    expect(done).toBeTrue();
  });
  it('analytics hits /api/analytics/dashboard', () => {
    const { http } = setup();
    TestBed.inject(AnalyticsService).dashboard().subscribe();
    http.expectOne(`${API}/api/analytics/dashboard`).flush(ok(dashboard()));
  });
  it('rules catalog is shown in the curriculum order (OOP, Collections, LINQ, Exception Handling, Async), unknown topics last', () => {
    const { http } = setup();
    let topics: string[] = [];
    const mk = (topic: string) => ({ id: topic, topic, description: '', weight: 1, kind: 'StaticAnalysis' });
    TestBed.inject(RulesService).catalog().subscribe((c) => (topics = c.rules.map((r) => r.topic)));
    http.expectOne(`${API}/api/rules`).flush(ok({ ...CATALOG, rules: ['Async Programming', 'Naming', 'Collections', 'Exception Handling', 'LINQ', 'OOP'].map(mk) }));
    expect(topics).toEqual(['OOP', 'Collections', 'LINQ', 'Exception Handling', 'Async Programming', 'Naming']);
  });
  it('rules catalog is fetched once and cached', () => {
    const { http } = setup();
    const rules = TestBed.inject(RulesService);
    rules.catalog().subscribe();
    rules.catalog().subscribe();
    http.expectOne(`${API}/api/rules`).flush(ok(CATALOG));
    rules.catalog().subscribe();
    http.expectNone(`${API}/api/rules`);
  });
});
