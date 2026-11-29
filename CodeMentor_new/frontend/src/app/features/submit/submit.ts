import { ChangeDetectionStrategy, Component, computed, effect, ElementRef, inject, input, signal, untracked, viewChild } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { RulesCatalog } from '../../core/models/api.models';
import { RulesService } from '../../core/services/rules.service';
import { SubmissionsService } from '../../core/services/submissions.service';
import { ToastService } from '../../core/services/toast.service';
import { ApiProblem, isApiProblem } from '../../core/utils/api-problem';
import { maxUtf8Bytes, minItems, notBlank } from '../../core/utils/forms';
import { Loadable } from '../../core/utils/loadable';
import { formatBytes, utf8ByteLength } from '../../core/utils/text';
import { norm, topicMeta } from '../../core/utils/skills';
import { Icon } from '../../shared/icon';
import { GlassSpotDirective, StaggerDirective } from '../../shared/motion/motion';
import { ErrorState, Loading, PageHeader, StaticNotice } from '../../shared/states';

@Component({
  selector: 'cm-submit',
  imports: [ReactiveFormsModule, Icon, Loading, ErrorState, PageHeader, StaticNotice, GlassSpotDirective, StaggerDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './submit.html',
})
export class Submit {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly rules = inject(RulesService);
  private readonly submissions = inject(SubmissionsService);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);

  private readonly gutterRef = viewChild<ElementRef<HTMLDivElement>>('gutter');

  /** `?topic=LINQ` (from the Skill Tracker or Dashboard) pre-selects a topic. */
  readonly topic = input<string>();

  protected readonly catalog = new Loadable<RulesCatalog>();
  protected readonly submitting = signal(false);
  protected readonly editorFocused = signal(false);
  protected readonly serverError = signal<ApiProblem | null>(null);
  protected readonly formatBytes = formatBytes;
  protected readonly topicMeta = topicMeta;

  // Request shape = SubmitCodeRequest { title, language, sourceCode, topicTags }.
  protected readonly form = this.fb.group({
    title: ['', [Validators.required, notBlank, Validators.maxLength(200)]],
    sourceCode: ['', [notBlank]],
    topicTags: this.fb.control<string[]>([], [minItems(1)]),
  });

  private readonly code = toSignal(this.form.controls.sourceCode.valueChanges, { initialValue: '' });
  protected readonly selected = toSignal(this.form.controls.topicTags.valueChanges, { initialValue: [] as string[] });

  protected readonly limit = computed(() => this.catalog.data()?.maxSourceBytes ?? 0);
  protected readonly maxTags = computed(() => this.catalog.data()?.maxTopicTags ?? 0);
  protected readonly bytes = computed(() => utf8ByteLength(this.code()));
  protected readonly lines = computed(() => (this.code() ? this.code().split('\n').length : 0));
  protected readonly lineNumbers = computed(() => Array.from({ length: Math.max(16, this.lines()) }, (_, i) => i + 1));
  protected readonly overLimit = computed(() => this.limit() > 0 && this.bytes() > this.limit());
  protected readonly usedPercent = computed(() => (this.limit() ? Math.min(100, (this.bytes() / this.limit()) * 100) : 0));

  private preselected = false;

  constructor() {
    this.loadCatalog();
    effect(() => {
      const c = this.catalog.data();
      const wanted = this.topic();
      if (!c) return;
      untracked(() => {
        const ctl = this.form.controls.sourceCode;
        ctl.setValidators([notBlank, maxUtf8Bytes(c.maxSourceBytes)]);
        ctl.updateValueAndValidity({ emitEvent: false });
        if (wanted && !this.preselected) {
          const match = c.rules.find((r) => norm(r.topic) === norm(wanted));
          if (match) this.form.controls.topicTags.setValue([match.topic]);
          this.preselected = true;
        }
      });
    });
  }

  protected loadCatalog(): void {
    this.catalog.load(this.rules.catalog());
  }

  protected isSelected(topic: string): boolean {
    return this.selected().includes(topic);
  }

  protected toggle(topic: string): void {
    const ctl = this.form.controls.topicTags;
    const current = ctl.value;
    if (current.includes(topic)) ctl.setValue(current.filter((t) => t !== topic));
    else if (current.length < this.maxTags()) ctl.setValue([...current, topic]);
    ctl.markAsTouched();
  }

  protected invalid(name: 'title' | 'sourceCode' | 'topicTags'): boolean {
    const c = this.form.controls[name];
    return (c.invalid && (c.touched || c.dirty)) || !!this.serverError()?.fieldMessages(name).length;
  }

  protected serverMessage(name: string): string | null {
    return this.serverError()?.fieldMessages(name)[0] ?? null;
  }

  protected syncScroll(event: Event): void {
    const ta = event.target as HTMLTextAreaElement;
    const gutter = this.gutterRef()?.nativeElement;
    if (gutter) gutter.scrollTop = ta.scrollTop;
  }

  protected onEditorKeydown(event: KeyboardEvent): void {
    if ((event.ctrlKey || event.metaKey) && event.key === 'Enter' && !this.submitting()) {
      event.preventDefault();
      this.submit();
      return;
    }
    if (event.key === 'Tab') {
      const ta = event.target as HTMLTextAreaElement;
      if (ta && typeof ta.selectionStart === 'number') {
        event.preventDefault();
        const start = ta.selectionStart;
        const end = ta.selectionEnd;
        const val = ta.value;
        const next = val.slice(0, start) + '    ' + val.slice(end);
        this.form.controls.sourceCode.setValue(next);
        queueMicrotask(() => {
          ta.selectionStart = ta.selectionEnd = start + 4;
        });
      }
    }
  }

  protected clear(): void {
    this.form.reset({ title: '', sourceCode: '', topicTags: [] });
    this.serverError.set(null);
  }

  protected submit(): void {
    this.serverError.set(null);
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const c = this.catalog.data();
    const v = this.form.getRawValue();
    this.submitting.set(true);
    this.submissions
      .create({
        title: v.title.trim(),
        language: c?.supportedLanguages[0] ?? 'csharp',
        sourceCode: v.sourceCode,
        topicTags: v.topicTags,
      })
      .subscribe({
        next: (result) => {
          this.toast.success('Review ready. Here is your feedback.');
          void this.router.navigate(['/submissions', result.id]);
        },
        error: (e: unknown) => {
          this.submitting.set(false);
          this.serverError.set(isApiProblem(e) ? e : null);
        },
      });
  }
}
