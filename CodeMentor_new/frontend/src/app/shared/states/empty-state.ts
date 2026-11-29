import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { Icon, IconName } from '../icon';

@Component({
  selector: 'cm-empty-state',
  imports: [Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="cm-card cm-card-body text-center py-5 cm-animate-in cm-grid-surface">
      <div class="mx-auto mb-3 d-inline-flex align-items-center justify-content-center rounded-circle border"
           style="width:62px;height:62px;background:var(--cm-lavender);border-color:rgba(169,155,255,0.32)!important;color:var(--cm-lavender-ink)">
        <cm-icon [name]="icon()" [size]="26" />
      </div>
      <h2 class="h5 mb-1">{{ title() }}</h2>
      <p class="text-muted-cm mx-auto mb-0" style="max-width:480px">{{ message() }}</p>
      <div class="mt-3"><ng-content /></div>
    </div>
  `,
})
export class EmptyState {
  readonly icon = input<IconName>('inbox');
  readonly title = input.required<string>();
  readonly message = input('');
}
