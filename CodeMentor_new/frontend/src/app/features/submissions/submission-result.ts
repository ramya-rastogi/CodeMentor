import { DatePipe, DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { CheckResult, SubmissionDetail } from '../../core/models/api.models';
import { SubmissionsService } from '../../core/services/submissions.service';
import { ToastService } from '../../core/services/toast.service';
import { isApiProblem } from '../../core/utils/api-problem';
import { Loadable } from '../../core/utils/loadable';
import { bandClass, bandFor, bandLabel } from '../../core/utils/score';
import { topicMeta } from '../../core/utils/skills';
import { toLines } from '../../core/utils/text';
import { Icon } from '../../shared/icon';
import { CountUp, GlassSpotDirective, StaggerDirective } from '../../shared/motion/motion';
import { ConfirmDialog } from '../../shared/overlays';
import { ScoreRing } from '../../shared/score-ring';
import { ErrorState, Loading, PageHeader, StaticNotice } from '../../shared/states';

export type CheckStatus = 'passed' | 'needs-improvement' | 'not-demonstrated';
export type CheckFilter = 'all' | CheckStatus;

export function checkStatus(c: CheckResult): CheckStatus {
  if (c.passed) return 'passed';
  return c.feedback.startsWith('Not demonstrated:') ? 'not-demonstrated' : 'needs-improvement';
}

@Component({
  selector: 'cm-submission-result',
  imports: [
    DatePipe,
    DecimalPipe,
    RouterLink,
    Icon,
    ScoreRing,
    ConfirmDialog,
    Loading,
    ErrorState,
    PageHeader,
    StaticNotice,
    CountUp,
    GlassSpotDirective,
    StaggerDirective,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './submission-result.html',
})
export class SubmissionResult {
  private readonly subs = inject(SubmissionsService);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);

  readonly id = input.required<string>();            // route param :id
  protected readonly detail = new Loadable<SubmissionDetail>();
  protected readonly confirmingDelete = signal(false);
  protected readonly deleting = signal(false);
  protected readonly codeExpanded = signal(true);
  protected readonly filter = signal<CheckFilter>('all');
  protected readonly expandedChecks = signal<Set<string>>(new Set());
  protected readonly collapsedTopics = signal<Set<string>>(new Set());

  protected readonly bandClass = bandClass;
  protected readonly bandLabel = (s: number) => bandLabel(bandFor(s));
  protected readonly bandOf = bandFor;
  protected readonly statusOf = checkStatus;
  protected readonly topicMeta = topicMeta;

  /** Everything below is derived strictly from the API response. */
  protected readonly view = computed(() => {
    const d = this.detail.data();
    if (!d) return null;
    const checks = d.ruleResults.flatMap((r) => r.checks.map((c) => ({ topic: r.topic, ...c })));
    const passedChecks = checks.filter((c) => c.passed).length;
    const notDemonstratedCount = checks.filter((c) => checkStatus(c) === 'not-demonstrated').length;
    const improvements = checks.filter((c) => checkStatus(c) === 'needs-improvement');
    return {
      totalChecks: checks.length,
      passedChecks,
      notDemonstratedCount,
      improvements,
      lines: toLines(d.sourceCode),
    };
  });

  constructor() {
    effect(() => {
      const id = this.id();
      untracked(() => {
        this.expandedChecks.set(new Set());
        this.collapsedTopics.set(new Set());
        this.filter.set('all');
        this.detail.load(this.subs.get(id));
      });
    });
  }

  protected reload(): void {
    this.detail.load(this.subs.get(this.id()));
  }

  protected toggleCheck(key: string): void {
    this.expandedChecks.update((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  protected isCheckExpanded(key: string): boolean {
    return this.expandedChecks().has(key);
  }

  protected toggleTopic(ruleId: string): void {
    this.collapsedTopics.update((prev) => {
      const next = new Set(prev);
      if (next.has(ruleId)) next.delete(ruleId);
      else next.add(ruleId);
      return next;
    });
  }

  protected isTopicCollapsed(ruleId: string): boolean {
    return this.collapsedTopics().has(ruleId);
  }

  protected countStatus(checks: CheckResult[], status: CheckStatus): number {
    return checks.filter((c) => checkStatus(c) === status).length;
  }

  protected visibleChecks(checks: CheckResult[]): CheckResult[] {
    const f = this.filter();
    return f === 'all' ? checks : checks.filter((c) => checkStatus(c) === f);
  }

  protected statusMeaning(status: CheckStatus): string {
    switch (status) {
      case 'passed':
        return 'This static pattern or construct was detected in your source code and awarded points.';
      case 'needs-improvement':
        return 'The analyzer detected a construct that can be strengthened or an anti-pattern to address.';
      case 'not-demonstrated':
        return 'This optional capability was not observed in your snippet. It is not treated as an error or bug.';
    }
  }

  protected async copyCode(source: string): Promise<void> {
    try {
      await navigator.clipboard.writeText(source);
      this.toast.success('Source code copied to clipboard.');
    } catch {
      this.toast.error('Could not access clipboard.');
    }
  }

  protected remove(): void {
    this.deleting.set(true);
    this.subs.delete(this.id()).subscribe({
      next: () => {
        this.toast.success('Submission deleted.');
        void this.router.navigate(['/submissions']);
      },
      error: (e: unknown) => {
        this.deleting.set(false);
        this.confirmingDelete.set(false);
        this.toast.error(isApiProblem(e) ? e.message : 'Could not delete the submission.');
      },
    });
  }
}
