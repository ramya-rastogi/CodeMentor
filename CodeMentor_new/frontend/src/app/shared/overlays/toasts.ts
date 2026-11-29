import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { ToastService } from '../../core/services/toast.service';
import { Icon } from '../icon';

@Component({
  selector: 'cm-toasts',
  imports: [Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="cm-toasts" aria-live="polite">
      @for (t of toast.toasts(); track t.id) {
        <div class="cm-toast cm-animate-in" [class]="'cm-toast cm-animate-in ' + t.kind" role="status">
          <cm-icon [name]="t.kind === 'success' ? 'check' : t.kind === 'error' ? 'alert' : 'info'"
                   [style.color]="t.kind === 'success' ? 'var(--cm-good)' : t.kind === 'error' ? 'var(--cm-bad)' : 'var(--cm-accent)'" />
          <span class="flex-grow-1">{{ t.message }}</span>
          <button type="button" class="btn-close btn-close-white btn-sm ms-2" aria-label="Dismiss" (click)="toast.dismiss(t.id)"></button>
        </div>
      }
    </div>
  `,
})
export class Toasts {
  protected readonly toast = inject(ToastService);
}
