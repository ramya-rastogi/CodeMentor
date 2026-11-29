import { ChangeDetectionStrategy, Component, inject, input, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { ApiProblem, isApiProblem } from '../../core/utils/api-problem';
import { safeReturnUrl } from '../../core/utils/forms';
import { Icon } from '../../shared/icon';
import { StaggerDirective } from '../../shared/motion/motion';

@Component({
  selector: 'cm-login',
  imports: [ReactiveFormsModule, RouterLink, Icon, StaggerDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './login.html',
})
export class Login {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  // Bound from the query string by withComponentInputBinding()
  readonly returnUrl = input<string>();
  readonly reason = input<string>();

  protected readonly form = this.fb.group({
    email: ['', [Validators.required, Validators.email, Validators.maxLength(256)]],
    password: ['', [Validators.required, Validators.maxLength(128)]],
  });
  protected readonly submitting = signal(false);
  protected readonly error = signal<ApiProblem | null>(null);
  protected readonly showPassword = signal(false);

  protected invalid(name: 'email' | 'password'): boolean {
    const c = this.form.controls[name];
    return c.invalid && (c.touched || c.dirty);
  }

  protected submit(): void {
    this.error.set(null);
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.submitting.set(true);
    const { email, password } = this.form.getRawValue();
    this.auth.login({ email: email.trim(), password }).subscribe({
      next: () => void this.router.navigateByUrl(safeReturnUrl(this.returnUrl()) ?? '/dashboard'),
      error: (e: unknown) => {
        this.error.set(isApiProblem(e) ? e : null);
        this.submitting.set(false);
      },
    });
  }
}
