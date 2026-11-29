import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/** Dark glass skeleton placeholder shown while data loads. */
@Component({
  selector: 'cm-loading',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div role="status" aria-live="polite" aria-busy="true">
      <span class="visually-hidden">{{ label() }}</span>
      @switch (variant()) {
        @case ('cards') {
          <div class="cm-grid stats mb-3">
            @for (i of [1, 2, 3, 4]; track i) {
              <div class="cm-card cm-stat">
                <div class="cm-skel" style="height:12px;width:55%"></div>
                <div class="cm-skel mt-3" style="height:30px;width:42%"></div>
                <div class="cm-skel mt-2" style="height:10px;width:70%"></div>
              </div>
            }
          </div>
          <div class="cm-card cm-card-body">
            <div class="cm-skel" style="height:14px;width:28%"></div>
            <div class="cm-skel mt-3" style="height:210px"></div>
          </div>
        }
        @case ('rows') {
          <div class="cm-card cm-card-body">
            <div class="cm-skel mb-3" style="height:40px;width:100%"></div>
            @for (i of [1, 2, 3, 4, 5]; track i) { <div class="cm-skel mb-3" style="height:46px"></div> }
          </div>
        }
        @default {
          <div class="cm-card cm-card-body">
            <div class="cm-skel" style="height:14px;width:35%"></div>
            <div class="cm-skel mt-3" style="height:150px"></div>
          </div>
        }
      }
    </div>
  `,
})
export class Loading {
  readonly variant = input<'cards' | 'rows' | 'block'>('block');
  readonly label = input('Loading');
}
