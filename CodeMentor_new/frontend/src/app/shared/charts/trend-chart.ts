import { DatePipe, DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';
import { TrendPoint } from '../../core/models/api.models';
import { bandFor, bandLabel } from '../../core/utils/score';

/**
 * Interactive dark-cinematic gradient SVG line & area chart of overall score (0-100) per submission.
 * Plots only the points provided by the analytics API; never interpolates or fabricates data.
 */
@Component({
  selector: 'cm-trend-chart',
  imports: [DatePipe, DecimalPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="cm-chart-box" (mouseleave)="activeIdx.set(null)">
      @if (activePoint(); as ap) {
        <div class="cm-chart-tooltip" [style.left.%]="ap.pctX">
          <div class="fw-650 tnum" style="color:var(--cm-white)">Submission #{{ ap.index + 1 }} · {{ ap.score | number: '1.0-1' }}/100</div>
          <div class="text-muted-cm">{{ ap.date | date: 'd MMM y, h:mm a' }} · {{ ap.band }}</div>
        </div>
      }
      <svg viewBox="0 0 640 256" class="w-100 d-block" role="img" [attr.aria-label]="'Score trend across ' + points().length + ' submissions'">
        <defs>
          <linearGradient id="cmTrendLine" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stop-color="#A99BFF" />
            <stop offset="55%" stop-color="#78B7FF" />
            <stop offset="100%" stop-color="#7BE3E0" />
          </linearGradient>
          <linearGradient id="cmTrendArea" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#78B7FF" stop-opacity="0.32" />
            <stop offset="55%" stop-color="#A99BFF" stop-opacity="0.12" />
            <stop offset="100%" stop-color="#090B18" stop-opacity="0" />
          </linearGradient>
        </defs>
        @for (g of grid; track g) {
          <line [attr.x1]="left" [attr.x2]="640 - right" [attr.y1]="y(g)" [attr.y2]="y(g)" stroke="rgba(169,155,255,0.1)" stroke-dasharray="3 5" />
          <text [attr.x]="left - 10" [attr.y]="y(g) + 4" text-anchor="end" font-size="11" fill="#6D7699" style="font-variant-numeric:tabular-nums">{{ g }}</text>
        }
        @if (areaPath()) { <path [attr.d]="areaPath()" fill="url(#cmTrendArea)" /> }
        @if (path()) {
          <path [attr.d]="path()" fill="none" stroke="url(#cmTrendLine)" stroke-width="5" opacity="0.22" stroke-linejoin="round" stroke-linecap="round" />
          <path class="cm-trend-stroke" [attr.d]="path()" fill="none" stroke="url(#cmTrendLine)" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round" />
        }
        @if (activePoint(); as ap) {
          <line [attr.x1]="ap.x" [attr.x2]="ap.x" y1="16" [attr.y2]="bottom" stroke="rgba(123,227,224,0.45)" stroke-dasharray="3 3" />
        }
        @for (p of plotted(); track $index) {
          <g class="cm-chart-pt" tabindex="0" role="button"
             [attr.aria-label]="'Submission ' + ($index + 1) + ': ' + (p.score | number: '1.0-1') + ' out of 100'"
             (mouseenter)="activeIdx.set($index)" (focus)="activeIdx.set($index)" (blur)="activeIdx.set(null)">
            <circle [attr.cx]="p.x" [attr.cy]="p.y" r="13" fill="transparent" />
            @if (activeIdx() === $index) {
              <circle [attr.cx]="p.x" [attr.cy]="p.y" r="10" [attr.fill]="p.color" opacity="0.24" />
            }
            <circle [attr.cx]="p.x" [attr.cy]="p.y"
                    [attr.r]="activeIdx() === $index ? 6.5 : (points().length > 40 ? 3.2 : 4.8)"
                    fill="#090B18" [attr.stroke]="p.color" [attr.stroke-width]="activeIdx() === $index ? 3 : 2.4">
              <title>{{ p.date | date: 'd MMM y, h:mm a' }} — {{ p.score | number: '1.0-1' }}/100</title>
            </circle>
          </g>
        }
        @if (plotted().length) {
          <text [attr.x]="plotted()[0].x" y="246" font-size="11" fill="#929BB8" [attr.text-anchor]="plotted().length > 1 ? 'start' : 'middle'">{{ plotted()[0].date | date: 'd MMM' }}</text>
          @if (plotted().length > 1) {
            <text [attr.x]="plotted()[plotted().length - 1].x" y="246" font-size="11" fill="#929BB8" text-anchor="end">{{ plotted()[plotted().length - 1].date | date: 'd MMM' }}</text>
          }
        }
      </svg>
      <div class="cm-chart-legend">
        <span><i style="background:#7BE3E0"></i>Strong (80+)</span>
        <span><i style="background:#F7C266"></i>Developing (50–79)</span>
        <span><i style="background:#FF8A9E"></i>Needs work (&lt;50)</span>
      </div>
    </div>
  `,
  styles: [`
    .cm-chart-box { position: relative; }
    .cm-chart-pt { cursor: pointer; outline: none; }
    .cm-chart-tooltip {
      position: absolute; top: 4px; transform: translateX(-50%);
      background: rgba(17, 22, 43, 0.92);
      backdrop-filter: blur(14px);
      border: 1px solid rgba(120, 183, 255, 0.35);
      border-radius: 12px; padding: 0.42rem 0.78rem; font-size: 0.75rem;
      box-shadow: var(--cm-shadow-float); pointer-events: none; white-space: nowrap; z-index: 5;
    }
    .cm-chart-legend {
      display: flex; flex-wrap: wrap; gap: 0.95rem; justify-content: flex-end;
      font-size: 0.73rem; color: var(--cm-muted); margin-top: 0.4rem;
    }
    .cm-chart-legend span { display: inline-flex; align-items: center; gap: 0.38rem; }
    .cm-chart-legend i { width: 8px; height: 8px; border-radius: 50%; display: inline-block; }
  `],
})
export class TrendChart {
  readonly points = input.required<TrendPoint[]>();
  protected readonly activeIdx = signal<number | null>(null);
  protected readonly left = 38;
  protected readonly right = 18;
  protected readonly bottom = 216;
  protected readonly grid = [0, 25, 50, 75, 100];
  protected y = (v: number): number => 16 + (1 - v / 100) * (this.bottom - 16);

  protected readonly plotted = computed(() => {
    const pts = this.points();
    const w = 640 - this.left - this.right;
    return pts.map((p, i) => {
      const x = pts.length === 1 ? this.left + w / 2 : this.left + (i / (pts.length - 1)) * w;
      const clamped = Math.min(100, Math.max(0, p.score));
      const b = bandFor(p.score);
      return {
        index: i,
        x,
        pctX: Math.min(80, Math.max(20, (x / 640) * 100)),
        y: this.y(clamped),
        score: p.score,
        date: p.submittedAtUtc,
        band: bandLabel(b),
        color: ({ good: '#7BE3E0', fair: '#F7C266', weak: '#FF8A9E' })[b],
      };
    });
  });

  protected readonly activePoint = computed(() => {
    const i = this.activeIdx();
    const pts = this.plotted();
    return i !== null && pts[i] ? pts[i] : null;
  });

  protected readonly path = computed(() => {
    const p = this.plotted();
    return p.length < 2 ? '' : p.map((q, i) => `${i === 0 ? 'M' : 'L'}${q.x.toFixed(1)},${q.y.toFixed(1)}`).join(' ');
  });

  protected readonly areaPath = computed(() => {
    const p = this.plotted();
    if (p.length < 2) return '';
    const line = p.map((q, i) => `${i === 0 ? 'M' : 'L'}${q.x.toFixed(1)},${q.y.toFixed(1)}`).join(' ');
    return `${line} L${p[p.length - 1].x.toFixed(1)},${this.bottom} L${p[0].x.toFixed(1)},${this.bottom} Z`;
  });
}
