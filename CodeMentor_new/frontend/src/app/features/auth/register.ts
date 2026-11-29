import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { ToastService } from '../../core/services/toast.service';
import { ApiProblem, isApiProblem } from '../../core/utils/api-problem';
import { matchesField, passwordLength } from '../../core/utils/forms';
import { Icon } from '../../shared/icon';
import { StaggerDirective } from '../../shared/motion/motion';

type Field = 'displayName' | 'email' | 'password' | 'confirmPassword';

@Component({
  selector: 'cm-register',
  imports: [ReactiveFormsModule, RouterLink, Icon, StaggerDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './register.html',
})
export class Register {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);

  // displayName/email/password match the API (RegisterRequest). confirmPassword is client-side only and never sent.
  protected readonly form = this.fb.group({
    displayName: ['', [Validators.required, Validators.maxLength(100)]],
    email: ['', [Validators.required, Validators.email, Validators.maxLength(256)]],
    password: ['', [Validators.required, passwordLength(10), Validators.maxLength(128)]],
    confirmPassword: ['', [Validators.required, matchesField('password')]],
  });
  protected readonly submitting = signal(false);
  protected readonly error = signal<ApiProblem | null>(null);
  protected readonly serverErrors = signal<Partial<Record<Field, string>>>({});
  protected readonly showPassword = signal(false);
  private readonly passwordValue = toSignal(this.form.controls.password.valueChanges, { initialValue: '' });
  protected readonly passwordProgress = computed(() => Math.min(100, (this.passwordValue().trim().length / 10) * 100));

  constructor() {
    // Re-validate the confirmation whenever the password changes.
    this.form.controls.password.valueChanges.subscribe(() => this.form.controls.confirmPassword.updateValueAndValidity());
  }

  protected invalid(name: Field): boolean {
    const c = this.form.controls[name];
    return (c.invalid && (c.touched || c.dirty)) || !!this.serverErrors()[name];
  }

  protected clearServerError(name: Field): void {
    if (this.serverErrors()[name]) this.serverErrors.update((s) => ({ ...s, [name]: undefined }));
  }

  protected submit(): void {
    this.error.set(null);
    this.serverErrors.set({});
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.submitting.set(true);
    const { displayName, email, password } = this.form.getRawValue();
    this.auth.register({ displayName: displayName.trim(), email: email.trim(), password }).subscribe({
      next: (student) => {
        this.toast.success(`Welcome to CodeMentor, ${student.displayName.split(' ')[0]}!`);
        void this.router.navigateByUrl('/dashboard');
      },
      error: (e: unknown) => {
        if (isApiProblem(e)) {
          const mapped: Partial<Record<Field, string>> = {};
          for (const f of ['displayName', 'email', 'password'] as const) mapped[f] = e.fieldMessages(f)[0];
          if (e.code === 'email_taken') mapped.email = e.message;
          this.serverErrors.set(mapped);
          // Show the banner when the message is not already attached to a field.
          if (!Object.values(mapped).some(Boolean)) this.error.set(e);
        }
        this.submitting.set(false);
      },
    });
  }
}
