import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { API, CATALOG, dashboard, ok } from '../../testing/fixtures';
import { configureFeatureTest, hostEl } from '../../testing/test-helpers';
import { SkillTracker } from './skill-tracker';

describe('SkillTracker', () => {
  afterEach(() => TestBed.inject(HttpTestingController).verify());

  it('renders the interactive skill constellation and updates inspector selection', async () => {
    const http = configureFeatureTest();
    const f = TestBed.createComponent(SkillTracker);
    http.expectOne(`${API}/api/analytics/dashboard`).flush(ok(dashboard({
      totalSubmissions: 4,
      mostAttemptedTopics: [{ topic: 'OOP', attempts: 3 }, { topic: 'LINQ', attempts: 1 }],
      weakestSkills: [{ topic: 'LINQ', averageScore: 35, evaluations: 1 }, { topic: 'OOP', averageScore: 88, evaluations: 3 }],
    })));
    http.expectOne(`${API}/api/rules`).flush(ok(CATALOG));
    await f.whenStable();

    const text = hostEl(f).textContent!;
    expect(text).toContain('3D Skill Constellation');
    expect(text).toContain('OOP');
    expect(text).toContain('LINQ');

    const oopTab = Array.from(hostEl(f).querySelectorAll<HTMLButtonElement>('[role=tab]')).find((b) => b.textContent?.includes('OOP'))!;
    oopTab.click();
    await f.whenStable();
    expect(oopTab.getAttribute('aria-selected')).toBe('true');
  });
});
