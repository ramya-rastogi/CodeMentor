import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { PageTitleService } from './core/services/page-title.service';
import { ProgressBar, Toasts } from './shared/overlays';

@Component({
  selector: 'cm-root',
  imports: [RouterOutlet, ProgressBar, Toasts],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<cm-progress-bar /><router-outlet /><cm-toasts />`,
})
export class App {
  constructor() {
    inject(PageTitleService); // start listening to route titles
  }
}
