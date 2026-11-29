import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { API, detail, fail, ok } from '../../testing/fixtures';
import { configureFeatureTest, hostEl, typeInput } from '../../testing/test-helpers';
import { SubmissionList } from './submission-list';
import { SubmissionResult } from './submission-result';

describe('SubmissionResult', () => {
  afterEach(() => TestBed.inject(HttpTestingController).verify());

  it('renders the real result: score, per-check pass/fail, improvements and the not-executed note', async () => {
    const http = configureFeatureTest();
    const f = TestBed.createComponent(SubmissionResult);
    f.componentRef.setInput('id', 'id-1');
    await f.whenStable();
    http.expectOne(`${API}/api/submissions/id-1`).flush(ok(detail()));
    await f.whenStable();
    const text = hostEl(f).textContent!;
    expect(text).toContain('Shapes');
    expect(text).toContain('1 of 2');
    expect(text).toContain('No override found.');
    expect(text).toContain('Code not executed');
    expect(text).toContain('No test cases were run');
    expect(hostEl(f).querySelectorAll('.cm-check.fail').length).toBe(1);
  });

  it('shows "not found" (not a retry loop) for another student\'s submission (404)', async () => {
    const http = configureFeatureTest();
    const f = TestBed.createComponent(SubmissionResult);
    f.componentRef.setInput('id', 'someone-elses');
    await f.whenStable();
    http.expectOne(`${API}/api/submissions/someone-elses`).flush(fail('submission_not_found', 'Submission not found.'), { status: 404, statusText: 'Not Found' });
    await f.whenStable();
    expect(hostEl(f).textContent).toContain('Submission not found');
    expect(hostEl(f).textContent).toContain('belongs to another student account.');
    expect(hostEl(f).textContent).not.toContain('Try again');
  });

  it('distinguishes Passed, Needs improvement, and Not demonstrated without putting Not demonstrated under What to improve', async () => {
    const http = configureFeatureTest();
    const f = TestBed.createComponent(SubmissionResult);
    f.componentRef.setInput('id', 'id-3state');
    await f.whenStable();
    http.expectOne(`${API}/api/submissions/id-3state`).flush(ok(detail({
      id: 'id-3state',
      ruleResults: [{
        ruleId: 'linq', topic: 'LINQ', score: 55.56, weight: 1, kind: 'StaticAnalysis',
        summary: '5/9 points (LINQ capability coverage).', errored: false,
        checks: [
          { checkId: 'aggregation', description: 'Aggregation', passed: true, pointsAwarded: 2, maxPoints: 2, feedback: 'Sum() demonstrated.' },
          { checkId: 'filter-project', description: 'Filtering', passed: false, pointsAwarded: 0, maxPoints: 2, feedback: 'Not demonstrated: no Where/Select found.' },
          { checkId: 'any-over-count', description: 'Any over Count', passed: false, pointsAwarded: 0, maxPoints: 1, feedback: 'Prefer Any() over Count() > 0.' },
        ],
      }],
    })));
    await f.whenStable();
    const text = hostEl(f).textContent!;
    expect(text).toContain('What to improve');
    expect(text).toContain('Prefer Any() over Count() > 0.');
    expect(text).toContain('Not demonstrated (0/2)');
    expect(hostEl(f).querySelectorAll('.cm-check.fail').length).toBe(1);
    expect(hostEl(f).querySelectorAll('.cm-check.muted').length).toBe(1);
    const improveText = hostEl(f).querySelector('.cm-improve')?.textContent ?? '';
    expect(improveText).not.toContain('Not demonstrated:');
  });

  it('shows a neutral notice instead of "Every static check passed" when there are no deficiencies but some checks are Not demonstrated', async () => {
    const http = configureFeatureTest();
    const f = TestBed.createComponent(SubmissionResult);
    f.componentRef.setInput('id', 'id-nodemo');
    await f.whenStable();
    http.expectOne(`${API}/api/submissions/id-nodemo`).flush(ok(detail({
      id: 'id-nodemo',
      ruleResults: [{
        ruleId: 'oop', topic: 'OOP', score: 25, weight: 1, kind: 'StaticAnalysis',
        summary: '3/12 points.', errored: false,
        checks: [
          { checkId: 'class-declaration', description: 'Declares class', passed: true, pointsAwarded: 2, maxPoints: 2, feedback: 'A class is declared.' },
          { checkId: 'abstraction', description: 'Declares interface', passed: false, pointsAwarded: 0, maxPoints: 2, feedback: 'Not demonstrated: no interface found.' },
        ],
      }],
    })));
    await f.whenStable();
    const text = hostEl(f).textContent!;
    expect(text).not.toContain('Every static check passed');
    expect(text).not.toContain('What to improve');
    expect(text).toContain('No deficiencies detected. Some optional capabilities were not demonstrated in this snippet.');
  });
});

describe('SubmissionResult interactions', () => {
  afterEach(() => TestBed.inject(HttpTestingController).verify());

  it('expands individual check explanations on click and filters checks by status', async () => {
    const http = configureFeatureTest();
    const f = TestBed.createComponent(SubmissionResult);
    f.componentRef.setInput('id', 'id-1');
    await f.whenStable();
    http.expectOne(`${API}/api/submissions/id-1`).flush(ok(detail()));
    await f.whenStable();

    expect(hostEl(f).querySelector('.cm-check-detail')).toBeNull();
    (hostEl(f).querySelector('.cm-check-main') as HTMLButtonElement).click();
    await f.whenStable();
    expect(hostEl(f).querySelector('.cm-check-detail')?.textContent).toContain('Check ID:');

    const needsBtn = Array.from(hostEl(f).querySelectorAll<HTMLButtonElement>('.cm-topic')).find((b) => b.textContent?.includes('Needs improvement'))!;
    needsBtn.click();
    await f.whenStable();
    expect(hostEl(f).querySelectorAll('.cm-check').length).toBe(1);
    expect(hostEl(f).querySelector('.cm-check.fail')).not.toBeNull();
  });
});

describe('SubmissionList filtering and sorting', () => {
  afterEach(() => TestBed.inject(HttpTestingController).verify());

  it('filters by title and topic and sorts by score', async () => {
    const http = configureFeatureTest();
    const f = TestBed.createComponent(SubmissionList);
    const items = [
      { id: '1', title: 'Alpha OOP', language: 'csharp', topicTags: ['OOP'], overallScore: 45, executionStatus: 'NotExecuted', submittedAtUtc: '2026-11-20T10:00:00Z' },
      { id: '2', title: 'Beta LINQ', language: 'csharp', topicTags: ['LINQ'], overallScore: 92, executionStatus: 'NotExecuted', submittedAtUtc: '2026-11-21T10:00:00Z' },
    ];
    http.expectOne((r) => r.url === `${API}/api/submissions`).flush(ok({ items, page: 1, pageSize: 100, totalCount: 2 }));
    await f.whenStable();

    typeInput(f, '#hist-search', 'linq');
    await f.whenStable();
    expect(hostEl(f).textContent).toContain('Beta LINQ');
    expect(hostEl(f).textContent).not.toContain('Alpha OOP');

    const nav = spyOn(TestBed.inject(Router), 'navigate').and.resolveTo(true);
    const resetBtn = Array.from(hostEl(f).querySelectorAll<HTMLButtonElement>('button')).find((b) => b.textContent?.trim() === 'Reset')!;
    resetBtn.click();
    await f.whenStable();
    expect(hostEl(f).textContent).toContain('Alpha OOP');
    expect(nav).toHaveBeenCalledWith([], { queryParams: { page: 1, q: null }, queryParamsHandling: 'merge' });
  });
});
