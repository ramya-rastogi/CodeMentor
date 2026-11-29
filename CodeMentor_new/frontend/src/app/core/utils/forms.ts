import { AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms';

/** Only same-app relative paths are accepted as a post-login redirect (prevents open redirects). */
export function safeReturnUrl(url: string | null | undefined): string | null {
  return url && url.startsWith('/') && !url.startsWith('//') && !url.includes('\\') ? url : null;
}

/** Password must have at least `min` characters after trimming (the API trims and rejects short passwords). */
export const passwordLength = (min: number): ValidatorFn => (c: AbstractControl): ValidationErrors | null =>
  typeof c.value === 'string' && c.value.trim().length < min && c.value.length > 0 ? { minlength: { requiredLength: min } } : null;

export const matchesField = (other: string): ValidatorFn => (c: AbstractControl): ValidationErrors | null => {
  const sibling = c.parent?.get(other);
  return sibling && c.value !== sibling.value ? { mismatch: true } : null;
};

/** Maximum UTF-8 byte size (mirrors the backend's Submissions:MaxSourceBytes limit). */
export const maxUtf8Bytes = (max: number): ValidatorFn => (c: AbstractControl): ValidationErrors | null => {
  const bytes = new TextEncoder().encode(String(c.value ?? '')).length;
  return bytes > max ? { maxbytes: { max, actual: bytes } } : null;
};

export const notBlank: ValidatorFn = (c: AbstractControl): ValidationErrors | null =>
  String(c.value ?? '').trim().length === 0 ? { required: true } : null;

export const minItems = (min: number): ValidatorFn => (c: AbstractControl): ValidationErrors | null =>
  Array.isArray(c.value) && c.value.length >= min ? null : { minitems: { min } };
