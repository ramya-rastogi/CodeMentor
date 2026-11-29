import { HttpTestingController } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { API, CATALOG, detail, fail, ok } from '../../testing/fixtures';
import { configureFeatureTest, hostEl, typeInput } from '../../testing/test-helpers';
import { Submit } from './submit';

describe('Submit', () => {
  afterEach(() => TestBed.inject(HttpTestingController).verify());

  async function open() {
    const http = configureFeatureTest();
    const f = TestBed.createComponent(Submit);
    http.expectOne(`${API}/api/rules`).flush(ok(CATALOG));
    await f.whenStable();
    return { http, f };
  }

  const submitForm = (f: ComponentFixture<unknown>) => (hostEl(f).querySelector('form') as HTMLFormElement).dispatchEvent(new Event('submit'));
  const chip = (f: ComponentFixture<unknown>, text: string) =>
    Array.from(hostEl(f).querySelectorAll<HTMLButtonElement>('.cm-topic')).find((b) => b.textContent?.includes(text))!;

  it('builds the topic picker and limits from the live catalog, with the static-analysis notice', async () => {
    const { f } = await open();
    expect(Array.from(hostEl(f).querySelectorAll('.cm-topic')).map((b) => b.textContent?.trim())).toEqual(['OOP', 'Collections', 'LINQ']);
    expect(hostEl(f).textContent).toContain('0 / 100 bytes');
    expect(hostEl(f).textContent).toContain('not compiled or run');
  });

  it('rejects an empty submission without calling the API', async () => {
    const { http, f } = await open();
    submitForm(f);
    await f.whenStable();
    expect(hostEl(f).textContent).toContain('Choose at least one topic.');
    expect(hostEl(f).textContent).toContain('Paste some code to review.');
    http.expectNone(`${API}/api/submissions`);
  });

  it('enforces the backend byte limit client-side', async () => {
    const { http, f } = await open();
    typeInput(f, '#title', 'T');
    chip(f, 'OOP').click();
    typeInput(f, '#code', 'x'.repeat(101));
    await f.whenStable();
    submitForm(f);
    await f.whenStable();
    expect(hostEl(f).textContent).toContain('limit is 100 bytes');
    http.expectNone(`${API}/api/submissions`);
  });

  it('caps the number of selected topics at the catalog maximum', async () => {
    const { f } = await open();
    chip(f, 'OOP').click(); chip(f, 'LINQ').click(); chip(f, 'Collections').click();
    await f.whenStable();
    const pressed = Array.from(hostEl(f).querySelectorAll('.cm-topic[aria-pressed=true]')).map((b) => b.textContent?.trim());
    expect(pressed).toEqual(['OOP', 'LINQ']);
  });

  it('posts the exact SubmitCodeRequest and navigates to the review', async () => {
    const { http, f } = await open();
    const nav = spyOn(TestBed.inject(Router), 'navigate').and.resolveTo(true);
    typeInput(f, '#title', '  Shapes  ');
    chip(f, 'OOP').click();
    typeInput(f, '#code', 'class A {}');
    await f.whenStable();
    submitForm(f);
    const req = http.expectOne(`${API}/api/submissions`);
    expect(req.request.body).toEqual({ title: 'Shapes', language: 'csharp', sourceCode: 'class A {}', topicTags: ['OOP'] });
    req.flush(ok(detail({ id: 'new-1' })), { status: 201, statusText: 'Created' });
    await f.whenStable();
    expect(nav).toHaveBeenCalledWith(['/submissions', 'new-1']);
  });

  it('shows the API rejection (e.g. no matching rules) and keeps the form usable', async () => {
    const { http, f } = await open();
    typeInput(f, '#title', 'T'); chip(f, 'OOP').click(); typeInput(f, '#code', 'class A {}');
    await f.whenStable();
    submitForm(f);
    http.expectOne(`${API}/api/submissions`).flush(
      fail('no_matching_rules', 'None of the topic tags match an evaluation rule.', { topicTags: ['Supported topics: OOP.'] }),
      { status: 400, statusText: 'Bad Request' });
    await f.whenStable();
    expect(hostEl(f).textContent).toContain('None of the topic tags match an evaluation rule.');
    expect((hostEl(f).querySelector('button[type=submit]') as HTMLButtonElement).disabled).toBeFalse();
  });

  it('shows an error state with retry when the catalog cannot load', async () => {
    const http = configureFeatureTest();
    const f = TestBed.createComponent(Submit);
    http.expectOne(`${API}/api/rules`).flush(null, { status: 0, statusText: 'Unknown' } as never);
    await f.whenStable();
    expect(hostEl(f).querySelector('[role=alert]')).not.toBeNull();
    expect(hostEl(f).textContent).toContain('Try again');
  });
});
