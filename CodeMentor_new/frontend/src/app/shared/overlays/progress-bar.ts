import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { LoadingService } from '../../core/services/loading.service';

@Component({
  selector: 'cm-progress-bar',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `@if (loading.isLoading()) { <div class="cm-progress" role="progressbar" aria-label="Loading"><span></span></div> }`,
})
export class ProgressBar {
  protected readonly loading = inject(LoadingService);
}
