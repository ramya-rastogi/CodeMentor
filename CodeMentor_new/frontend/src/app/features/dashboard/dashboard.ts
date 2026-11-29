import { DatePipe, DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { forkJoin, map } from 'rxjs';
import { DashboardAnalytics, PagedResult, SubmissionSummary } from '../../core/models/api.models';
import { AnalyticsService } from '../../core/services/analytics.service';
import { AuthService } from '../../core/services/auth.service';
import { RulesService } from '../../core/services/rules.service';
import { SubmissionsService } from '../../core/services/submissions.service';
import { Loadable } from '../../core/utils/loadable';
import { BarItem, toAttemptedTopicBars, toWeakestSkillBars } from '../../core/utils/analytics-bars';
import { bandClass, bandFor, bandLabel, trendBadge, trendLabel } from '../../core/utils/score';
import { buildSkillViews, strongestSkill, suggestNextTopic, topicMeta, weakestSkill } from '../../core/utils/skills';
import { ActivityChart, BarList, TrendChart } from '../../shared/charts';
import { Icon } from '../../shared/icon';
import { CountUp, GlassSpotDirective, StaggerDirective } from '../../shared/motion/motion';
import { ScoreRing } from '../../shared/score-ring';
import { EmptyState, ErrorState, Loading, StaticNotice } from '../../shared/states';
import { ThreeScene } from '../../shared/three/three-scene.component';

interface DashboardVm { analytics: DashboardAnalytics; recent: PagedResult<SubmissionSummary>; topics: string[] }

@Component({
  selector: 'cm-dashboard',
  imports: [
    DatePipe,
    DecimalPipe,
    RouterLink,
    Icon,
    ScoreRing,
    BarList,
    TrendChart,
    ActivityChart,
    Loading,
    ErrorState,
    EmptyState,
    StaticNotice,
    ThreeScene,
    CountUp,
    GlassSpotDirective,
    StaggerDirective,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './dashboard.html',
})
export class Dashboard {
  private readonly analytics = inject(AnalyticsService);
  private readonly subs = inject(SubmissionsService);
  private readonly rules = inject(RulesService);
  protected readonly auth = inject(AuthService);

  protected readonly vm = new Loadable<DashboardVm>();
  protected readonly bandClass = bandClass;
  protected readonly bandOf = bandFor;
  protected readonly bandLabel = bandLabel;
  protected readonly trendLabel = trendLabel;
  protected readonly trendBadge = trendBadge;
  protected readonly topicMeta = topicMeta;

  protected readonly firstName = computed(() => this.auth.student()?.displayName.trim().split(/\s+/)[0] ?? '');

  protected readonly derived = computed(() => {
    const v = this.vm.data();
    if (!v) return null;
    const a = v.analytics;
    const skillViews = buildSkillViews(v.topics, a).map((sv) => ({
      ...sv,
      meta: topicMeta(sv.topic),
    }));
    const trackedCount = skillViews.filter((s) => (s.attempts ?? 0) > 0).length;
    const bars: BarItem[] = toWeakestSkillBars(a);
    const maxAttempts = Math.max(1, ...a.mostAttemptedTopics.map((t) => t.attempts));
    const attemptedBars: BarItem[] = toAttemptedTopicBars(a);
    const next = suggestNextTopic(v.topics, a);
    const nextSkill = next ? skillViews.find((s) => s.topic === next.topic) ?? null : null;
    return {
      weakest: weakestSkill(a),
      strongest: strongestSkill(a, v.topics),
      next,
      nextScore: nextSkill?.average ?? null,
      nextMeta: next ? topicMeta(next.topic) : null,
      skillViews,
      trackedCount,
      latestSubmission: v.recent.items[0] ?? null,
      bars,
      attemptedBars,
      maxAttempts,
    };
  });

  constructor() {
    this.load();
  }

  protected load(): void {
    this.vm.load(
      forkJoin({
        analytics: this.analytics.dashboard(),
        recent: this.subs.list(1, 5),
        catalog: this.rules.catalog(),
      }).pipe(map(({ analytics, recent, catalog }) => ({ analytics, recent, topics: catalog.rules.map((r) => r.topic) }))),
    );
  }
}
