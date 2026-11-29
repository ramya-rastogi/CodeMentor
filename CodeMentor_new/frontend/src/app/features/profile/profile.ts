import { DatePipe, DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { DashboardAnalytics } from '../../core/models/api.models';
import { AnalyticsService } from '../../core/services/analytics.service';
import { AuthService } from '../../core/services/auth.service';
import { Loadable } from '../../core/utils/loadable';
import { bandClass, trendBadge, trendLabel } from '../../core/utils/score';
import { topicMeta } from '../../core/utils/skills';
import { studentInitials } from '../../core/utils/text';
import { Icon } from '../../shared/icon';
import { CountUp, GlassSpotDirective, StaggerDirective } from '../../shared/motion/motion';
import { ErrorState, Loading, PageHeader, StaticNotice } from '../../shared/states';

@Component({
  selector: 'cm-profile',
  imports: [DatePipe, DecimalPipe, RouterLink, Icon, Loading, ErrorState, PageHeader, StaticNotice, CountUp, GlassSpotDirective, StaggerDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './profile.html',
})
export class Profile {
  protected readonly auth = inject(AuthService);
  private readonly analytics = inject(AnalyticsService);

  protected readonly stats = new Loadable<DashboardAnalytics>();
  protected readonly bandClass = bandClass;
  protected readonly trendLabel = trendLabel;
  protected readonly trendBadge = trendBadge;
  protected readonly topicMeta = topicMeta;

  protected readonly initials = computed(() => studentInitials(this.auth.student()?.displayName));

  constructor() {
    this.load();
  }

  protected load(): void {
    this.stats.load(this.analytics.dashboard());
  }
}
