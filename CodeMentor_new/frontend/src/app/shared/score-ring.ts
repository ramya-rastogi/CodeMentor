import { DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { bandFor } from '../core/utils/score';

/**
 * Futuristic gradient circular 0-100 score ring with perimeter ticks and restrained glow.
 * Colour band is a UI presentation choice (>=80 strong, >=50 developing, else needs work).
 */
@Component({
  selector: 'cm-score-ring',
  imports: [DecimalPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="cm-ring-wrap" [style.width.px]="size()" [style.height.px]="size()">
      <svg [attr.width]="size()" [attr.height]="size()" viewBox="0 0 120 120" role="img"
           [attr.aria-label]="'Score ' + (score() | number: '1.0-0') + ' out of 100'">
        <defs>
          <linearGradient [attr.id]="gradId()" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" [attr.stop-color]="gradStart()" />
            <stop offset="100%" [attr.stop-color]="gradEnd()" />
          </linearGradient>
        </defs>

        <!-- Outer calibration ticks -->
        <circle cx="60" cy="60" r="56" fill="none" stroke="rgba(169, 155, 255, 0.14)" stroke-width="1" stroke-dasharray="2 6" />

        <!-- Track -->
        <circle cx="60" cy="60" r="47" fill="none" [attr.stroke]="trackColor()" stroke-width="9" />

        <!-- Soft under-glow arc -->
        <circle class="cm-ring-arc cm-ring-glow" cx="60" cy="60" r="47" fill="none" stroke-width="11" stroke-linecap="round"
                [attr.stroke]="'url(#' + gradId() + ')'" [attr.stroke-dasharray]="circumference"
                [attr.stroke-dashoffset]="offset()" transform="rotate(-90 60 60)" />

        <!-- Crisp primary arc -->
        <circle class="cm-ring-arc" cx="60" cy="60" r="47" fill="none" stroke-width="8.5" stroke-linecap="round"
                [attr.stroke]="'url(#' + gradId() + ')'" [attr.stroke-dasharray]="circumference"
                [attr.stroke-dashoffset]="offset()" transform="rotate(-90 60 60)" />

        <text x="60" y="57" text-anchor="middle" dominant-baseline="middle" font-size="28" font-weight="700"
              font-family="var(--cm-display)" style="font-variant-numeric:tabular-nums"
              fill="#F4F4FF">{{ score() | number: '1.0-0' }}</text>
        <text x="60" y="79" text-anchor="middle" font-size="9.5" font-weight="600" letter-spacing="0.04em"
              fill="#929BB8">{{ subtitle() }}</text>
      </svg>
    </div>
  `,
  styles: [`
    .cm-ring-wrap { position: relative; display: inline-flex; align-items: center; justify-content: center; }
    .cm-ring-arc { transition: stroke-dashoffset 0.8s cubic-bezier(0.22, 1, 0.36, 1); }
    .cm-ring-glow { opacity: 0.28; filter: blur(3.5px); }
    @media (prefers-reduced-motion: reduce) { .cm-ring-arc { transition: none; } }
  `],
})
export class ScoreRing {
  private static nextUid = 0;
  private readonly uid = ScoreRing.nextUid++;

  readonly score = input.required<number>();
  readonly size = input(148);
  readonly subtitle = input('out of 100');
  readonly circumference = 2 * Math.PI * 47;

  readonly offset = computed(() => this.circumference * (1 - Math.min(100, Math.max(0, this.score())) / 100));
  readonly band = computed(() => bandFor(this.score()));
  readonly gradId = computed(() => `cmRingGrad_${this.uid}_${this.band()}`);
  readonly gradStart = computed(() => ({ good: '#78B7FF', fair: '#F7B955', weak: '#FF6B84' })[this.band()]);
  readonly gradEnd = computed(() => ({ good: '#7BE3E0', fair: '#FFE099', weak: '#FFA6B6' })[this.band()]);
  readonly trackColor = computed(() =>
    ({ good: 'rgba(123, 227, 224, 0.12)', fair: 'rgba(247, 185, 85, 0.12)', weak: 'rgba(255, 107, 132, 0.14)' })[this.band()],
  );
}
