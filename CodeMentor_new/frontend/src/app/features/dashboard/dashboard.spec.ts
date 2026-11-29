import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { API, CATALOG, dashboard, emptyDashboard, ok } from '../../testing/fixtures';
import { configureFeatureTest, hostEl } from '../../testing/test-helpers';
import { Dashboard } from './dashboard';

describe('Dashboard', () => {
  afterEach(() => TestBed.inject(HttpTestingController).verify());

  async function open(analytics: unknown, items: unknown[] = [], catalog = CATALOG) {
    const http = configureFeatureTest();
    const f = TestBed.createComponent(Dashboard);
    http.expectOne(`${API}/api/analytics/dashboard`).flush(ok(analytics));
    http.expectOne((r) => r.url === `${API}/api/submissions`).flush(ok({ items, page: 1, pageSize: 5, totalCount: items.length }));
    http.expectOne(`${API}/api/rules`).flush(ok(catalog));
    await f.whenStable();
    return f;
  }

  it('shows an honest empty state with no fabricated numbers when there are no submissions', async () => {
    const f = await open(emptyDashboard());
    expect(hostEl(f).textContent).toContain('Your dashboard is waiting for data');
    expect(hostEl(f).querySelector('.cm-stat')).toBeNull();
  });

  it('shows backend totals, labels derived values, and never invents a strongest topic it cannot know (a 4th attempted topic has no average)', async () => {
    const f = await open(dashboard({
      totalSubmissions: 4, averageScore: 61.5,
      mostAttemptedTopics: [{ topic: 'OOP', attempts: 3 }, { topic: 'LINQ', attempts: 1 }, { topic: 'Collections', attempts: 1 }, { topic: 'Async Programming', attempts: 1 }],
      weakestSkills: [
        { topic: 'LINQ', averageScore: 20, evaluations: 1 },
        { topic: 'Collections', averageScore: 40, evaluations: 1 },
        { topic: 'OOP', averageScore: 60, evaluations: 2 },
      ],
    }), [], { ...CATALOG, rules: [...CATALOG.rules, { id: 'async', topic: 'Async Programming', description: '', weight: 1, kind: 'StaticAnalysis' }] });
    const text = hostEl(f).textContent!;
    expect(text).toContain('61.5');
    expect(text).toContain('LINQ');
    expect(text).toContain('Shown once at least two topics');
    expect(text).toContain('frontend-derived');
  });

  it('shows the strongest topic when the API data proves it (every attempted topic has an average)', async () => {
    const f = await open(dashboard({
      mostAttemptedTopics: [{ topic: 'OOP', attempts: 3 }, { topic: 'LINQ', attempts: 1 }],
      weakestSkills: [{ topic: 'LINQ', averageScore: 20, evaluations: 1 }, { topic: 'OOP', averageScore: 90, evaluations: 3 }],
    }));
    const strongest = Array.from(hostEl(f).querySelectorAll('.cm-stat')).find((c) => c.textContent?.includes('Strongest topic'))!;
    expect(strongest.textContent).toContain('OOP');
    expect(strongest.textContent).toContain('90/100 average');
  });
});
