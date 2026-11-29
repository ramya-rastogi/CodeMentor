import { DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';
import { TrendPoint } from '../../core/models/api.models';

export interface ActivityDay {
  dayKey: string;
  label: string;
  count: number;
  avgScore: number;
}

/** Interactive bar visualization of submissions per active day, computed strictly from real TrendPoint timestamps. */
@Component({
  selector: 'cm-activity-chart',
  imports: [DecimalPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (days().length) {
      <div class="cm-activity-wrap" (mouseleave)="hovered.set(null)">
        @if (hovered(); as h) {
          <div class="small mb-2 px-3 py-1 rounded-3 border tnum"
               style="background:rgba(169,155,255,0.12);border-color:rgba(169,155,255,0.28);color:var(--cm-white)">
            <strong>{{ h.label }}:</strong> {{ h.count }} {{ h.count === 1 ? 'submission' : 'submissions' }} · avg {{ h.avgScore | number: '1.0-1' }}/100
          </div>
        } @else {
          <div class="small text-muted-cm mb-2">Hover or focus a bar to inspect daily submission count and average score.</div>
        }
        <div class="cm-activity-bars" role="list" aria-label="Submission activity by day">
          @for (d of days(); track d.dayKey) {
            <button type="button" class="cm-act-col" role="listitem"
                    (mouseenter)="hovered.set(d)" (focus)="hovered.set(d)" (blur)="hovered.set(null)"
                    [attr.aria-label]="d.label + ': ' + d.count + ' submissions, average ' + (d.avgScore | number: '1.0-0') + ' out of 100'">
              <span class="cm-act-count tnum">{{ d.count }}</span>
              <span class="cm-act-track">
                <span class="cm-act-fill" [style.height.%]="(d.count / maxCount()) * 100"></span>
              </span>
              <span class="cm-act-lbl">{{ d.label }}</span>
            </button>
          }
        </div>
      </div>
    }
  `,
  styles: [`
    .cm-activity-bars {
      display: grid; grid-auto-flow: column; grid-auto-columns: minmax(38px, 1fr);
      gap: 0.55rem; align-items: end; overflow-x: auto; padding-bottom: 0.25rem;
    }
    .cm-act-col {
      display: flex; flex-direction: column; align-items: center; gap: 0.35rem;
      border: 1px solid transparent; background: transparent; padding: 0.25rem; border-radius: 10px; cursor: pointer;
      transition: background-color 150ms, border-color 150ms;
    }
    .cm-act-col:hover, .cm-act-col:focus-visible {
      background: rgba(169, 155, 255, 0.12);
      border-color: rgba(169, 155, 255, 0.26);
    }
    .cm-act-count { font-size: 0.72rem; font-weight: 700; color: var(--cm-white); }
    .cm-act-track {
      width: 100%; max-width: 28px; height: 96px; border-radius: 999px;
      background: rgba(9, 11, 24, 0.75); display: flex; align-items: flex-end; overflow: hidden;
      border: 1px solid rgba(169, 155, 255, 0.14);
    }
    .cm-act-fill {
      width: 100%; min-height: 12%; border-radius: 999px;
      background: linear-gradient(180deg, #7BE3E0 0%, #78B7FF 52%, #A99BFF 100%);
      transition: height 0.55s cubic-bezier(0.22, 1, 0.36, 1);
    }
    .cm-act-lbl { font-size: 0.68rem; color: var(--cm-muted); white-space: nowrap; }
    @media (prefers-reduced-motion: reduce) { .cm-act-fill { transition: none; } }
  `],
})
export class ActivityChart {
  readonly points = input.required<TrendPoint[]>();
  protected readonly hovered = signal<ActivityDay | null>(null);

  protected readonly days = computed<ActivityDay[]>(() => {
    const map = new Map<string, { label: string; scores: number[] }>();
    const fmt = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' });
    for (const p of this.points()) {
      const dt = new Date(p.submittedAtUtc);
      if (Number.isNaN(dt.getTime())) continue;
      const key = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
      const existing = map.get(key);
      if (existing) existing.scores.push(p.score);
      else map.set(key, { label: fmt.format(dt), scores: [p.score] });
    }
    return Array.from(map.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .slice(-14)
      .map(([dayKey, v]) => ({
        dayKey,
        label: v.label,
        count: v.scores.length,
        avgScore: v.scores.reduce((s, n) => s + n, 0) / v.scores.length,
      }));
  });

  protected readonly maxCount = computed(() => Math.max(1, ...this.days().map((d) => d.count)));
}
