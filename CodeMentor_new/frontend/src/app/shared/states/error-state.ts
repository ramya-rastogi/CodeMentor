import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { ApiProblem } from '../../core/utils/api-problem';
import { Icon } from '../icon';

@Component({
  selector: 'cm-error-state',
  imports: [Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="cm-card cm-card-body text-center py-5 cm-animate-in" role="alert">
      <div class="mx-auto mb-3 d-inline-flex align-items-center justify-content-center rounded-circle border"
           style="width:58px;height:58px;background:var(--cm-bad-soft);border-color:rgba(255,122,138,0.3)!important;color:var(--cm-bad)">
        <cm-icon name="alert" [size]="24" />
      </div>
      <h2 class="h5 mb-1">{{ title() }}</h2>
      <p class="text-muted-cm mb-3 mx-auto" style="max-width:440px">{{ message() || problem()?.message || 'Something went wrong.' }}</p>
      @if (retryable()) {
        <button type="button" class="btn btn-outline-primary btn-sm" (click)="retry.emit()"><cm-icon name="refresh" [size]="15" /> Try again</button>
      }
    </div>
  `,
})
export class ErrorState {
  readonly problem = input<ApiProblem | null>(null);
  readonly title = input("We couldn't load this");
  readonly message = input('');
  readonly retryable = input(true);
  readonly retry = output<void>();
}
