import { HttpErrorResponse } from '@angular/common/http';
import { of, throwError } from 'rxjs';
import { dashboard } from '../../testing/fixtures';
import { ApiEnvelope } from '../models/api.models';
import { ApiProblem, toApiProblem } from './api-problem';
import { matchesField, maxUtf8Bytes, minItems, passwordLength, safeReturnUrl } from './forms';
import { bandFor, trendBadge, trendLabel } from './score';
import { buildSkillViews, hasAllSkillAverages, strongestSkill, suggestNextTopic, weakestSkill } from './skills';
import { utf8ByteLength } from './text';
import { unwrap, unwrapVoid } from './unwrap';
import { FormControl, FormGroup } from '@angular/forms';

describe('toApiProblem', () => {
  it('maps a network failure (status 0) to a helpful message', () => {
    const p = toApiProblem(new HttpErrorResponse({ status: 0 }));
    expect(p.code).toBe('network_error');
    expect(p.message).toContain('Cannot reach');
  });
  it('reads the API error envelope', () => {
    const p = toApiProblem(new HttpErrorResponse({
      status: 400, error: { success: false, data: null, error: { code: 'validation_failed', message: 'bad', details: { Email: ['Invalid'] } } },
    }));
    expect(p.status).toBe(400);
    expect(p.code).toBe('validation_failed');
    expect(p.fieldMessages('email')).toEqual(['Invalid']);       // PascalCase key matched case-insensitively
  });
  it('falls back by status when the body is not an envelope', () => {
    expect(toApiProblem(new HttpErrorResponse({ status: 429, error: '<html>' })).code).toBe('rate_limited');
    expect(toApiProblem(new HttpErrorResponse({ status: 503 })).code).toBe('server_error');
  });
  it('matches JSON-path style keys like "$.title"', () => {
    expect(new ApiProblem(400, 'x', 'm', { '$.title': ['required'] }).fieldMessages('title')).toEqual(['required']);
  });
});

describe('unwrap', () => {
  it('returns data from a success envelope', (done) => {
    of({ success: true, data: { a: 1 }, error: null }).pipe(unwrap<{ a: number }>()).subscribe((v) => { expect(v.a).toBe(1); done(); });
  });
  it('throws ApiProblem for a non-envelope response', (done) => {
    of({} as unknown as ApiEnvelope<unknown>).pipe(unwrap<unknown>()).subscribe({ error: (e: ApiProblem) => { expect(e.code).toBe('invalid_response'); done(); } });
  });
  it('unwrapVoid accepts success with null data', (done) => {
    of({ success: true, data: null, error: null }).pipe(unwrapVoid()).subscribe({ complete: () => done() });
  });
  it('propagates upstream errors untouched', (done) => {
    throwError(() => new Error('boom')).pipe(unwrap<unknown>()).subscribe({ error: (e: Error) => { expect(e.message).toBe('boom'); done(); } });
  });
});

describe('text + score helpers', () => {
  it('counts UTF-8 bytes, not characters', () => {
    expect(utf8ByteLength('abc')).toBe(3);
    expect(utf8ByteLength('é')).toBe(2);
    expect(utf8ByteLength('€')).toBe(3);
  });
  it('bands scores at 50 and 80', () => {
    expect([bandFor(49.9), bandFor(50), bandFor(79.9), bandFor(80)]).toEqual(['weak', 'fair', 'fair', 'good']);
  });
});

describe('trend labels', () => {
  it('maps every documented direction and degrades safely for anything else', () => {
    expect(trendLabel('Improving')).toBe('Improving');
    expect(trendBadge('Declining')).toBe('bad');
    expect(trendLabel(2 as unknown as string)).toBe('Trend unavailable');    // e.g. an enum serialised as a number
    expect(trendBadge('???')).toBe('neutral');
  });
});

describe('form helpers', () => {
  it('accepts only same-app return URLs', () => {
    expect(safeReturnUrl('/submissions?page=2')).toBe('/submissions?page=2');
    expect(safeReturnUrl('//evil.com')).toBeNull();
    expect(safeReturnUrl('https://evil.com')).toBeNull();
    expect(safeReturnUrl('/\\evil.com')).toBeNull();
    expect(safeReturnUrl(null)).toBeNull();
  });
  it('maxUtf8Bytes enforces the byte limit', () => {
    const v = maxUtf8Bytes(3);
    expect(v(new FormControl('abc'))).toBeNull();
    expect(v(new FormControl('abcd'))).toEqual({ maxbytes: { max: 3, actual: 4 } });
    expect(v(new FormControl('éé'))).not.toBeNull();            // 4 bytes
  });
  it('passwordLength trims before counting', () => {
    expect(passwordLength(10)(new FormControl('          a'))).not.toBeNull();
    expect(passwordLength(10)(new FormControl('abcdefghij'))).toBeNull();
  });
  it('matchesField and minItems', () => {
    const g = new FormGroup({ a: new FormControl('x'), b: new FormControl('y', [matchesField('a')]) });
    g.controls.b.updateValueAndValidity();   // a control validates before it has a parent; re-run once attached
    expect(g.controls.b.errors).toEqual({ mismatch: true });
    g.controls.b.setValue('x');
    expect(g.controls.b.errors).toBeNull();
    expect(minItems(1)(new FormControl([]))).not.toBeNull();
    expect(minItems(1)(new FormControl(['OOP']))).toBeNull();
  });
});

describe('skills derivation (backend returns only the 3 weakest averages)', () => {
  const topics = ['OOP', 'Collections', 'LINQ', 'Exception Handling', 'Async Programming'];

  it('weakest skill is the first backend-sorted entry', () => {
    const d = dashboard({ weakestSkills: [{ topic: 'LINQ', averageScore: 30, evaluations: 2 }, { topic: 'OOP', averageScore: 80, evaluations: 1 }] });
    expect(weakestSkill(d)?.topic).toBe('LINQ');
  });
  it('strongest is derivable when the API returned every evaluated topic', () => {
    const two = dashboard({ weakestSkills: [{ topic: 'LINQ', averageScore: 30, evaluations: 2 }, { topic: 'OOP', averageScore: 80, evaluations: 1 }] });
    expect(hasAllSkillAverages(two)).toBeTrue();
    expect(strongestSkill(two)?.topic).toBe('OOP');
  });
  it('3 returned (== API limit): complete only if every attempted topic is among them', () => {
    const w = [{ topic: 'A', averageScore: 10, evaluations: 1 }, { topic: 'B', averageScore: 20, evaluations: 1 }, { topic: 'C', averageScore: 30, evaluations: 1 }];
    const exactly3 = dashboard({ weakestSkills: w, mostAttemptedTopics: [{ topic: 'A', attempts: 1 }, { topic: 'B', attempts: 1 }, { topic: 'C', attempts: 2 }] });
    expect(hasAllSkillAverages(exactly3)).toBeTrue();
    expect(strongestSkill(exactly3)?.topic).toBe('C');
    const hidden = dashboard({ weakestSkills: w, mostAttemptedTopics: [...exactly3.mostAttemptedTopics, { topic: 'D', attempts: 1 }] });
    expect(hasAllSkillAverages(hidden)).toBeFalse();
    expect(strongestSkill(hidden)).toBeNull();                      // D's average is unknown, so no guess
  });
  it('an unscored custom tag does not block "complete" when the catalog is known', () => {
    const w = [{ topic: 'A', averageScore: 10, evaluations: 1 }, { topic: 'B', averageScore: 20, evaluations: 1 }, { topic: 'C', averageScore: 30, evaluations: 1 }];
    const d = dashboard({ weakestSkills: w, mostAttemptedTopics: [{ topic: 'A', attempts: 1 }, { topic: 'B', attempts: 1 }, { topic: 'C', attempts: 1 }, { topic: 'Recursion', attempts: 1 }] });
    expect(hasAllSkillAverages(d)).toBeFalse();                      // cannot tell without the catalog
    expect(hasAllSkillAverages(d, ['A', 'B', 'C'])).toBeTrue();      // Recursion has no rule, so it has no average to hide
  });
  it('a possibly truncated top-5 attempts list is never trusted as complete', () => {
    const w = [{ topic: 'A', averageScore: 10, evaluations: 1 }, { topic: 'B', averageScore: 20, evaluations: 1 }, { topic: 'C', averageScore: 30, evaluations: 1 }];
    const five = ['A', 'B', 'C', 'D', 'E'].map((t) => ({ topic: t, attempts: 1 }));
    expect(hasAllSkillAverages(dashboard({ weakestSkills: w, mostAttemptedTopics: five }))).toBeFalse();
  });
  it('single scored topic has no "strongest"', () => {
    expect(strongestSkill(dashboard({ weakestSkills: [{ topic: 'OOP', averageScore: 50, evaluations: 1 }] }))).toBeNull();
  });
  it('builds skill views: unknown attempts when the top-5 list may be truncated', () => {
    const full = dashboard({ mostAttemptedTopics: topics.map((t) => ({ topic: t, attempts: 1 })) });
    expect(buildSkillViews(['Other'], full)[0].attempts).toBeNull();
    const short = dashboard({ mostAttemptedTopics: [{ topic: 'oop', attempts: 3 }] });
    const views = buildSkillViews(topics, short);
    expect(views[0].attempts).toBe(3);                              // case-insensitive match
    expect(views[1].attempts).toBe(0);                              // list not truncated => genuinely 0
  });
  it('suggests an untried topic first, then the weakest', () => {
    const d = dashboard({
      mostAttemptedTopics: [{ topic: 'OOP', attempts: 2 }],
      weakestSkills: [{ topic: 'OOP', averageScore: 40, evaluations: 2 }],
    });
    expect(suggestNextTopic(topics, d)?.topic).toBe('Collections');
    const all = dashboard({
      mostAttemptedTopics: topics.map((t) => ({ topic: t, attempts: 1 })),
      weakestSkills: [{ topic: 'LINQ', averageScore: 22, evaluations: 1 }],
    });
    expect(suggestNextTopic(topics, all)).toEqual({ topic: 'LINQ', reason: 'Lowest average so far (22/100).' });
  });
  it('no suggestion before the first submission', () => {
    expect(suggestNextTopic(topics, dashboard({ totalSubmissions: 0 }))).toBeNull();
  });
});
