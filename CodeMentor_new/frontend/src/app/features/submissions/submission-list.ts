import { DatePipe, DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { forkJoin, map, of, switchMap } from 'rxjs';
import { PagedResult, SubmissionSummary } from '../../core/models/api.models';
import { SubmissionsService } from '../../core/services/submissions.service';
import { Loadable } from '../../core/utils/loadable';
import { bandFor, bandLabel } from '../../core/utils/score';
import { norm, topicMeta } from '../../core/utils/skills';
import { Icon } from '../../shared/icon';
import { GlassSpotDirective } from '../../shared/motion/motion';
import { EmptyState, ErrorState, Loading, PageHeader } from '../../shared/states';

type SortOption = 'date-desc' | 'date-asc' | 'score-desc' | 'score-asc';
type ScoreFilter = 'all' | 'good' | 'fair' | 'weak';

@Component({
  selector: 'cm-submission-list',
  imports: [DatePipe, DecimalPipe, FormsModule, RouterLink, Icon, Loading, ErrorState, EmptyState, PageHeader, GlassSpotDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './submission-list.html',
})
export class SubmissionList {
  private readonly subs = inject(SubmissionsService);
  private readonly router = inject(Router);

  readonly page = input<string>();   // ?page=2
  readonly q = input<string>();      // ?q=linq (from topbar quick search)

  protected readonly pageSize = signal(10);
  protected readonly pageSizes = [10, 20, 50];
  protected readonly result = new Loadable<PagedResult<SubmissionSummary>>();

  protected readonly search = signal('');
  protected readonly topicFilter = signal('all');
  protected readonly scoreFilter = signal<ScoreFilter>('all');
  protected readonly sortBy = signal<SortOption>('date-desc');

  protected readonly bandOf = bandFor;
  protected readonly bandLabel = bandLabel;
  protected readonly topicMeta = topicMeta;

  protected readonly availableTopics = computed(() => {
    const items = this.result.data()?.items ?? [];
    const seen = new Map<string, string>();
    for (const s of items) {
      for (const t of s.topicTags) {
        const k = norm(t);
        if (!seen.has(k)) seen.set(k, t);
      }
    }
    return Array.from(seen.values()).sort((a, b) => a.localeCompare(b));
  });

  protected readonly hasActiveFilters = computed(() =>
    this.search().trim() !== '' ||
    this.topicFilter() !== 'all' ||
    this.scoreFilter() !== 'all' ||
    this.sortBy() !== 'date-desc',
  );

  protected readonly filtered = computed(() => {
    const items = this.result.data()?.items ?? [];
    const term = this.search().trim().toLowerCase();
    const topic = this.topicFilter();
    const scoreBand = this.scoreFilter();
    const sort = this.sortBy();

    const list = items.filter((s) => {
      if (term && !s.title.toLowerCase().includes(term)) return false;
      if (topic !== 'all' && !s.topicTags.some((t) => norm(t) === norm(topic))) return false;
      if (scoreBand !== 'all' && bandFor(s.overallScore) !== scoreBand) return false;
      return true;
    });

    return [...list].sort((a, b) => {
      switch (sort) {
        case 'date-asc':
          return Date.parse(a.submittedAtUtc) - Date.parse(b.submittedAtUtc);
        case 'score-desc':
          return b.overallScore - a.overallScore;
        case 'score-asc':
          return a.overallScore - b.overallScore;
        default:
          return Date.parse(b.submittedAtUtc) - Date.parse(a.submittedAtUtc);
      }
    });
  });

  protected readonly current = computed(() => {
    const p = Math.max(1, parseInt(this.page() ?? '1', 10) || 1);
    return Math.min(p, this.totalPages());
  });

  protected readonly totalPages = computed(() => {
    const count = this.filtered().length;
    return Math.max(1, Math.ceil(count / this.pageSize()));
  });

  protected readonly pagedItems = computed(() => {
    const start = (this.current() - 1) * this.pageSize();
    return this.filtered().slice(start, start + this.pageSize());
  });

  /** Up to 5 page buttons centred on the current page. */
  protected readonly pages = computed(() => {
    const total = this.totalPages();
    const start = Math.max(1, Math.min(this.current() - 2, total - 4));
    return Array.from({ length: Math.min(5, total) }, (_, i) => start + i);
  });

  constructor() {
    this.load();
    effect(() => {
      const q = this.q();
      if (q !== undefined) {
        untracked(() => this.search.set(q));
      }
    });
  }

  protected load(): void {
    // Load up to 100 items per page (API max pageSize = 100), fetching extra pages if totalCount > 100.
    this.result.load(
      this.subs.list(1, 100).pipe(
        switchMap((first) => {
          if (first.totalCount <= first.items.length) return of(first);
          const totalPages = Math.ceil(first.totalCount / 100);
          const rest = Array.from({ length: totalPages - 1 }, (_, i) => this.subs.list(i + 2, 100));
          return forkJoin(rest).pipe(
            map((pages) => ({
              ...first,
              items: [...first.items, ...pages.flatMap((p) => p.items)],
            })),
          );
        }),
      ),
    );
  }

  protected openSubmission(id: string): void {
    void this.router.navigate(['/submissions', id]);
  }

  protected resetFilters(): void {
    this.search.set('');
    this.topicFilter.set('all');
    this.scoreFilter.set('all');
    this.sortBy.set('date-desc');
    void this.router.navigate([], { queryParams: { page: 1, q: null }, queryParamsHandling: 'merge' });
  }

  protected go(page: number): void {
    void this.router.navigate([], { queryParams: { page }, queryParamsHandling: 'merge' });
  }

  protected setPageSize(value: string): void {
    this.pageSize.set(Number(value));
    this.go(1);
  }
}
