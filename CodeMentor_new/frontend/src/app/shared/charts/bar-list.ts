import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import type { BarItem } from '../../core/utils/analytics-bars';

export type { BarItem };

/** Horizontal luminous progress bars. `max` is the value that fills the track. */
@Component({
  selector: 'cm-bar-list',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ul class="list-unstyled mb-0">
      @for (item of items(); track item.label) {
        <li class="mb-3 cm-bar-row">
          <div class="d-flex justify-content-between align-items-baseline gap-2 mb-1">
            <span class="fw-650" style="color:var(--cm-white)">{{ item.label }}</span>
            <span class="text-muted-cm small tnum">{{ item.display }}</span>
          </div>
          <div class="bar-track" role="progressbar" [attr.aria-valuenow]="item.value" aria-valuemin="0" [attr.aria-valuemax]="max()"
               [attr.aria-label]="item.label">
            <div class="bar-fill" [class]="'bar-fill ' + (item.tone ?? 'accent')" [style.width.%]="percent(item.value)"></div>
          </div>
          @if (item.hint) { <div class="small text-muted-cm mt-1">{{ item.hint }}</div> }
        </li>
      }
    </ul>
  `,
  styles: [`.cm-bar-row:last-child { margin-bottom: 0 !important; }`],
})
export class BarList {
  readonly items = input.required<BarItem[]>();
  readonly max = input(100);
  protected percent(v: number): number {
    const m = this.max();
    return m <= 0 ? 0 : Math.min(100, Math.max(0, (v / m) * 100));
  }
}
