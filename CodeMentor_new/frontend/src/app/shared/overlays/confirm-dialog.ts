import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { Icon } from '../icon';

@Component({
  selector: 'cm-confirm-dialog',
  imports: [Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (open()) {
      <div class="cm-modal-backdrop" (click)="onBackdrop($event)">
        <div class="cm-modal cm-animate-in" role="alertdialog" aria-modal="true" [attr.aria-labelledby]="'confirm-title'">
          <div class="d-flex align-items-start gap-3 mb-3">
            <div class="d-inline-flex align-items-center justify-content-center rounded-circle flex-none border"
                 style="width:44px;height:44px;background:var(--cm-bad-soft);border-color:rgba(255,122,138,0.3)!important;color:var(--cm-bad)">
              <cm-icon name="alert" [size]="20" />
            </div>
            <div>
              <h2 id="confirm-title" class="h5 mb-1">{{ title() }}</h2>
              <p class="text-muted-cm small mb-0">{{ message() }}</p>
            </div>
          </div>
          <div class="d-flex justify-content-end gap-2 mt-4">
            <button type="button" class="btn btn-outline-secondary btn-sm" [disabled]="busy()" (click)="cancelled.emit()">Cancel</button>
            <button type="button" class="btn btn-danger btn-sm" [disabled]="busy()" (click)="confirmed.emit()">
              @if (busy()) { <span class="spinner-border spinner-border-sm" aria-hidden="true"></span> }
              {{ confirmLabel() }}
            </button>
          </div>
        </div>
      </div>
    }
  `,
})
export class ConfirmDialog {
  readonly open = input.required<boolean>();
  readonly title = input('Confirm action');
  readonly message = input('Are you sure you want to proceed?');
  readonly confirmLabel = input('Confirm');
  readonly busy = input(false);
  readonly confirmed = output<void>();
  readonly cancelled = output<void>();

  protected onBackdrop(e: MouseEvent): void {
    if (!this.busy() && e.target === e.currentTarget) this.cancelled.emit();
  }
}
