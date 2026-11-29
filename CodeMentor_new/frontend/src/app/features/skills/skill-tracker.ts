import { DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { forkJoin, map } from 'rxjs';
import { DashboardAnalytics, RuleInfo } from '../../core/models/api.models';
import { AnalyticsService } from '../../core/services/analytics.service';
import { RulesService } from '../../core/services/rules.service';
import { Loadable } from '../../core/utils/loadable';
import { bandFor, bandLabel, trendBadge, trendLabel } from '../../core/utils/score';
import { buildSkillViews, hasAllSkillAverages, topicMeta } from '../../core/utils/skills';
import { TrendChart } from '../../shared/charts';
import { Icon } from '../../shared/icon';
import { GlassSpotDirective, StaggerDirective } from '../../shared/motion/motion';
import { ScoreRing } from '../../shared/score-ring';
import { EmptyState, ErrorState, Loading, PageHeader, StaticNotice } from '../../shared/states';
import { ThreeScene } from '../../shared/three/three-scene.component';
import { SkillNodeInput } from '../../shared/three/webgl-utils';

interface SkillVm { analytics: DashboardAnalytics; rules: RuleInfo[] }

@Component({
  selector: 'cm-skill-tracker',
  imports: [
    DecimalPipe,
    RouterLink,
    Icon,
    TrendChart,
    ScoreRing,
    Loading,
    ErrorState,
    EmptyState,
    PageHeader,
    StaticNotice,
    ThreeScene,
    GlassSpotDirective,
    StaggerDirective,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './skill-tracker.html',
})
export class SkillTracker {
  private readonly analytics = inject(AnalyticsService);
  private readonly rules = inject(RulesService);

  protected readonly vm = new Loadable<SkillVm>();
  protected readonly selectedTopic = signal<string | null>(null);
  protected readonly bandOf = bandFor;
  protected readonly bandLabel = bandLabel;
  protected readonly trendLabel = trendLabel;
  protected readonly trendBadge = trendBadge;
  protected readonly topicMeta = topicMeta;

  protected readonly skills = computed(() => {
    const v = this.vm.data();
    if (!v) return [];
    const views = buildSkillViews(v.rules.map((r) => r.topic), v.analytics);
    return views.map((view, i) => ({
      ...view,
      description: v.rules[i].description,
      meta: topicMeta(view.topic),
    }));
  });

  protected readonly constellationNodes = computed<SkillNodeInput[]>(() =>
    this.skills().map((s) => ({
      topic: s.topic,
      shortLabel: s.meta.shortLabel,
      attempts: s.attempts,
      average: s.average,
      isWeakest: s.isWeakest,
      accentHex: s.meta.accentHex,
    })),
  );

  protected readonly activeSkill = computed(() => {
    const list = this.skills();
    if (!list.length) return null;
    const chosen = this.selectedTopic();
    if (chosen) {
      const match = list.find((s) => s.topic === chosen);
      if (match) return match;
    }
    return list.find((s) => s.isWeakest) ?? list[0];
  });

  protected readonly activeTopic = computed(() => this.activeSkill()?.topic ?? null);

  /** True when some attempted topic has no average because the API lists only the three lowest. */
  protected readonly partial = computed(() => {
    const v = this.vm.data();
    return !!v && !hasAllSkillAverages(v.analytics, v.rules.map((r) => r.topic)) && this.skills().some((s) => (s.attempts ?? 1) > 0 && s.average === null);
  });

  constructor() {
    this.load();
  }

  protected load(): void {
    this.vm.load(
      forkJoin({ analytics: this.analytics.dashboard(), catalog: this.rules.catalog() }).pipe(
        map(({ analytics, catalog }) => ({ analytics, rules: catalog.rules })),
      ),
    );
  }

  protected selectTopic(topic: string): void {
    this.selectedTopic.set(topic);
  }
}
