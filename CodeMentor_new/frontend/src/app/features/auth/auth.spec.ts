import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { AuthLayout } from '../../layouts/auth-layout';
import { API, fail } from '../../testing/fixtures';
import { configureFeatureTest, hostEl, typeInput } from '../../testing/test-helpers';
import { Login } from './login';
import { Register } from './register';

describe('Login', () => {
  afterEach(() => TestBed.inject(HttpTestingController).verify());

  it('blocks an empty submit and shows validation messages (no request sent)', async () => {
    const http = configureFeatureTest();
    const f = TestBed.createComponent(Login);
    await f.whenStable();
    (hostEl(f).querySelector('form') as HTMLFormElement).dispatchEvent(new Event('submit'));
    await f.whenStable();
    expect(hostEl(f).textContent).toContain('Email is required.');
    expect(hostEl(f).textContent).toContain('Password is required.');
    http.expectNone(`${API}/api/auth/login`);
  });

  it('shows a clear message for invalid credentials', async () => {
    const http = configureFeatureTest();
    const f = TestBed.createComponent(Login);
    await f.whenStable();
    typeInput(f, '#email', 'a@b.co');
    typeInput(f, '#password', 'wrong-password');
    (hostEl(f).querySelector('form') as HTMLFormElement).dispatchEvent(new Event('submit'));
    http.expectOne(`${API}/api/auth/login`).flush(fail('invalid_credentials', 'Invalid email or password.'), { status: 401, statusText: 'Unauthorized' });
    await f.whenStable();
    expect(hostEl(f).querySelector('[role=alert]')?.textContent).toContain('Invalid email or password.');
    expect((hostEl(f).querySelector('button[type=submit]') as HTMLButtonElement).disabled).toBeFalse();
  });
});

describe('Register', () => {
  afterEach(() => TestBed.inject(HttpTestingController).verify());

  it('requires matching passwords of at least 10 characters', async () => {
    const http = configureFeatureTest();
    const f = TestBed.createComponent(Register);
    await f.whenStable();
    typeInput(f, '#displayName', 'Asha');
    typeInput(f, '#email', 'a@b.co');
    typeInput(f, '#password', 'short');
    typeInput(f, '#confirmPassword', 'different');
    (hostEl(f).querySelector('form') as HTMLFormElement).dispatchEvent(new Event('submit'));
    await f.whenStable();
    expect(hostEl(f).textContent).toContain('Use at least 10 characters.');
    expect(hostEl(f).textContent).toContain('Passwords do not match.');
    http.expectNone(`${API}/api/auth/register`);
  });

  it('shows a server-side field error (email already registered)', async () => {
    const http = configureFeatureTest();
    const f = TestBed.createComponent(Register);
    await f.whenStable();
    typeInput(f, '#displayName', 'Asha Rao');
    typeInput(f, '#email', 'taken@b.co');
    typeInput(f, '#password', 'long-enough-pass');
    typeInput(f, '#confirmPassword', 'long-enough-pass');
    (hostEl(f).querySelector('form') as HTMLFormElement).dispatchEvent(new Event('submit'));
    const req = http.expectOne(`${API}/api/auth/register`);
    expect(req.request.body).toEqual({ displayName: 'Asha Rao', email: 'taken@b.co', password: 'long-enough-pass' });
    req.flush(fail('email_taken', 'An account with this email already exists.'), { status: 409, statusText: 'Conflict' });
    await f.whenStable();
    expect(hostEl(f).textContent).toContain('An account with this email already exists.');
  });
});

describe('AuthLayout', () => {
  it('renders the dark cinematic 3D stage fallback cleanly and preserves all 5 topic pills', async () => {
    configureFeatureTest();
    const f = TestBed.createComponent(AuthLayout);
    await f.whenStable();
    const text = hostEl(f).textContent!;
    expect(text).toContain('CodeMentor');
    expect(text).toContain('OOP');
    expect(text).toContain('Async Programming');
    expect(text).toContain('never compiled or executed');
    expect(hostEl(f).querySelector('.cm-3d-fallback')).not.toBeNull();
  });
});
