import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { errorInterceptor } from '../core/interceptors/error.interceptor';
import { API_BASE_URL } from '../core/services/api-client';
import { API } from './fixtures';

export function configureFeatureTest(): HttpTestingController {
  sessionStorage.clear();
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      provideHttpClient(withInterceptors([errorInterceptor])),
      provideHttpClientTesting(),
      { provide: API_BASE_URL, useValue: API },
    ],
  });
  return TestBed.inject(HttpTestingController);
}

export const hostEl = (f: ComponentFixture<unknown>): HTMLElement => f.nativeElement as HTMLElement;

export function typeInput(f: ComponentFixture<unknown>, selector: string, value: string): void {
  const input = hostEl(f).querySelector(selector) as HTMLInputElement | HTMLTextAreaElement;
  input.value = value;
  input.dispatchEvent(new Event('input'));
}
