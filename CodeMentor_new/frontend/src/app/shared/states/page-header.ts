import { ChangeDetectionStrategy, Component, input } from '@angular/core';

@Component({
  selector: 'cm-page-header',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header class="cm-page-head">
      <div>
        <h1>{{ title() }}</h1>
        @if (subtitle()) { <p>{{ subtitle() }}</p> }
      </div>
      <div class="cm-page-actions"><ng-content /></div>
    </header>
  `,
})
export class PageHeader {
  readonly title = input.required<string>();
  readonly subtitle = input('');
}
