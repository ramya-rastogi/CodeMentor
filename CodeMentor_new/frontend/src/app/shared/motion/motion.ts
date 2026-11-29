import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  Directive,
  effect,
  ElementRef,
  inject,
  input,
  OnDestroy,
  viewChild,
} from '@angular/core';
import gsap from 'gsap';

export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined') return true;
  if ('__karma__' in window) return true;
  return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
}

export function animateRouteEnter(el: HTMLElement | null | undefined): void {
  if (!el || prefersReducedMotion()) return;
  gsap.killTweensOf(el);
  gsap.fromTo(
    el,
    { opacity: 0, y: 10 },
    { opacity: 1, y: 0, duration: 0.34, ease: 'power3.out', clearProps: 'transform,opacity' },
  );
}

/**
 * Animated numerical counter with deterministic screen-reader text.
 * Visually interpolates from 0 (or previous value) via GSAP while keeping exact value accessible synchronously.
 */
@Component({
  selector: 'cm-count-up',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <span class="visually-hidden">{{ formatted() }}</span>
    <span #vis class="tnum" aria-hidden="true">{{ formatted() }}</span>
  `,
  styles: [':host { display: inline; }'],
})
export class CountUp implements OnDestroy {
  readonly value = input.required<number>();
  readonly decimals = input(0);

  private readonly vis = viewChild<ElementRef<HTMLSpanElement>>('vis');
  private current = 0;
  private tween?: gsap.core.Tween;

  protected readonly formatted = computed(() => this.formatNum(this.value(), this.decimals()));

  constructor() {
    effect(() => {
      const target = Number.isFinite(this.value()) ? this.value() : 0;
      const dec = this.decimals();
      const el = this.vis()?.nativeElement;
      if (!el) return;

      if (prefersReducedMotion()) {
        this.current = target;
        el.textContent = this.formatNum(target, dec);
        return;
      }

      this.tween?.kill();
      const proxy = { val: this.current };
      el.textContent = this.formatNum(proxy.val, dec);
      this.tween = gsap.to(proxy, {
        val: target,
        duration: 0.78,
        ease: 'power3.out',
        onUpdate: () => {
          this.current = proxy.val;
          el.textContent = this.formatNum(proxy.val, dec);
        },
        onComplete: () => {
          this.current = target;
          el.textContent = this.formatNum(target, dec);
        },
      });
    });
  }

  ngOnDestroy(): void {
    this.tween?.kill();
  }

  private formatNum(n: number, dec: number): string {
    return n.toLocaleString('en-US', {
      minimumFractionDigits: dec > 0 ? 0 : 0,
      maximumFractionDigits: dec,
    });
  }
}

/**
 * Mouse-following liquid-glass specular spotlight on hover.
 * Sets `--mx` and `--my` CSS custom properties throttled via requestAnimationFrame.
 */
@Directive({
  selector: '[cmGlassSpot]',
  host: {
    class: 'cm-glass-spot',
  },
})
export class GlassSpotDirective implements OnDestroy {
  private readonly host = inject(ElementRef<HTMLElement>);
  private rafId = 0;
  private nextX = 0;
  private nextY = 0;
  private pending = false;

  private readonly onMove = (e: PointerEvent) => {
    if (e.pointerType !== 'mouse' || prefersReducedMotion()) return;
    const rect = this.host.nativeElement.getBoundingClientRect();
    this.nextX = e.clientX - rect.left;
    this.nextY = e.clientY - rect.top;
    if (!this.pending) {
      this.pending = true;
      this.rafId = requestAnimationFrame(() => {
        this.pending = false;
        this.host.nativeElement.style.setProperty('--mx', `${this.nextX.toFixed(1)}px`);
        this.host.nativeElement.style.setProperty('--my', `${this.nextY.toFixed(1)}px`);
      });
    }
  };

  constructor() {
    afterNextRender(() => {
      if (prefersReducedMotion()) return;
      this.host.nativeElement.addEventListener('pointermove', this.onMove, { passive: true });
    });
  }

  ngOnDestroy(): void {
    cancelAnimationFrame(this.rafId);
    this.host.nativeElement.removeEventListener('pointermove', this.onMove);
  }
}

/**
 * GSAP staggered entrance animation for `[data-stagger]` children inside a container.
 */
@Directive({
  selector: '[cmStagger]',
})
export class StaggerDirective {
  readonly cmStagger = input<unknown>(true);
  private readonly host = inject(ElementRef<HTMLElement>);
  private readonly destroyRef = inject(DestroyRef);
  private ctx?: gsap.Context;

  constructor() {
    let initialized = false;
    afterNextRender(() => {
      initialized = true;
      this.play();
    });

    effect(() => {
      this.cmStagger();
      if (initialized) {
        queueMicrotask(() => this.play());
      }
    });

    this.destroyRef.onDestroy(() => this.ctx?.revert());
  }

  private play(): void {
    if (prefersReducedMotion()) return;
    const items = this.host.nativeElement.querySelectorAll('[data-stagger]');
    if (!items.length) return;
    this.ctx?.revert();
    this.ctx = gsap.context(() => {
      gsap.fromTo(
        items,
        { opacity: 0, y: 16, scale: 0.985 },
        {
          opacity: 1,
          y: 0,
          scale: 1,
          duration: 0.52,
          stagger: 0.055,
          ease: 'power3.out',
          clearProps: 'transform,opacity',
        },
      );
    }, this.host.nativeElement);
  }
}
