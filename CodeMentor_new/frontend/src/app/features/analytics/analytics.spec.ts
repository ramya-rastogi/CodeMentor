import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { API, CATALOG, dashboard, ok } from '../../testing/fixtures';
import { configureFeatureTest, hostEl } from '../../testing/test-helpers';
import { Analytics } from './analytics';

describe('Analytics', () => {
  afterEach(() => TestBed.inject(HttpTestingController).verify());

  it('renders KPIs, trend chart, and filters points by time window', async () => {
    const http = configureFeatureTest();
    const f = TestBed.createComponent(Analytics);
    const now = new Date().toISOString();
    const old = '2024-01-01T10:00:00Z';
    http.expectOne(`${API}/api/analytics/dashboard`).flush(ok(dashboard({
      totalSubmissions: 2,
      averageScore: 75,
      mostAttemptedTopics: [{ topic: 'OOP', attempts: 2 }],
      weakestSkills: [{ topic: 'OOP', averageScore: 75, evaluations: 2 }],
      trend: {
        direction: 'InsufficientData',
        slopePerSubmission: 0,
        firstAverage: null,
        recentAverage: null,
        points: [
          { submittedAtUtc: old, score: 50 },
          { submittedAtUtc: now, score: 100 },
        ],
      },
    })));
    http.expectOne(`${API}/api/rules`).flush(ok(CATALOG));
    await f.whenStable();

    expect(hostEl(f).textContent).toContain('75');
    expect(hostEl(f).querySelectorAll('.cm-chart-pt').length).toBe(2);

    const btn7d = Array.from(hostEl(f).querySelectorAll<HTMLButtonElement>('.cm-topic')).find((b) => b.textContent?.includes('7 days'))!;
    btn7d.click();
    await f.whenStable();
    expect(hostEl(f).querySelectorAll('.cm-chart-pt').length).toBe(1);
  });
});
