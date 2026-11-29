import { DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';
import { DashboardAnalytics, RulesCatalog } from '../../core/models/api.models';
import { AnalyticsService } from '../../core/services/analytics.service';
import { RulesService } from '../../core/services/rules.service';
import { Loadable } from '../../core/utils/loadable';
import { BarItem, toAttemptedTopicBars, toWeakestSkillBars } from '../../core/utils/analytics-bars';
import { bandClass, trendBadge, trendLabel } from '../../core/utils/score';
import { ActivityChart, BarList, TrendChart } from '../../shared/charts';
import { Icon } from '../../shared/icon';
import { CountUp, GlassSpotDirective, StaggerDirective } from '../../shared/motion/motion';
import { EmptyState, ErrorState, Loading, PageHeader, StaticNotice } from '../../shared/states';

interface AnalyticsVm { analytics: DashboardAnalytics; catalog: RulesCatalog }
type RangeOption = 'all' | '30d' | '7d';

@Component({
  selector: 'cm-analytics',
  imports: [
    DecimalPipe,
    RouterLink,
    Icon,
    BarList,
    TrendChart,
    ActivityChart,
    Loading,
    ErrorState,
    EmptyState,
    PageHeader,
    StaticNotice,
    CountUp,
    GlassSpotDirective,
    StaggerDirective,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './analytics.html',
})
export class Analytics {
  private readonly analytics = inject(AnalyticsService);
  private readonly rules = inject(RulesService);

  protected readonly vm = new Loadable<AnalyticsVm>();
  protected readonly range = signal<RangeOption>('all');
  protected readonly bandClass = bandClass;
  protected readonly trendLabel = trendLabel;
  protected readonly trendBadge = trendBadge;

  protected readonly filteredPoints = computed(() => {
    const pts = this.vm.data()?.analytics.trend.points ?? [];
    const r = this.range();
    if (r === 'all') return pts;
    const days = r === '7d' ? 7 : 30;
    const cutoff = Date.now() - days * 24 * 60 * 60 * 1000;
    return pts.filter((p) => Date.parse(p.submittedAtUtc) >= cutoff);
  });

  protected readonly bars = computed(() => {
    const a = this.vm.data()?.analytics;
    if (!a) return null;
    const max = Math.max(1, ...a.mostAttemptedTopics.map((t) => t.attempts));
    const attempted: BarItem[] = toAttemptedTopicBars(a);
    const weakest: BarItem[] = toWeakestSkillBars(a);
    return { attempted, weakest, max };
  });

  constructor() {
    this.load();
  }

  protected load(): void {
    this.vm.load(forkJoin({ analytics: this.analytics.dashboard(), catalog: this.rules.catalog() }));
  }
}
