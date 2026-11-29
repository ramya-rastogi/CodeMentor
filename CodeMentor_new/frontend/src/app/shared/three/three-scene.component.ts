import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  effect,
  ElementRef,
  input,
  OnDestroy,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { prefersReducedMotion } from '../motion/motion';
import {
  canUseWebGL,
  isLowPowerDevice,
  SkillNodeInput,
  ThreeSceneHandle,
} from './webgl-utils';

export type ThreeSceneVariant = 'auth' | 'hero' | 'constellation';

/**
 * Lazy-loaded, visibility-aware Three.js viewport component.
 * - Dynamically imports Three.js and the specific scene builder only when visible.
 * - Pauses rendering when scrolled out of view or when the tab is hidden.
 * - Renders a single static frame under `prefers-reduced-motion: reduce`.
 * - Falls back to an architectural SVG/CSS visual if WebGL is unavailable.
 */
@Component({
  selector: 'cm-three-scene',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div #container class="cm-3d-wrap" [class.interactive]="interactive()"
         (pointermove)="onPointerMove($event)"
         (pointerleave)="onPointerLeave()"
         (click)="onClick($event)">
      @if (useFallback()) {
        <div class="cm-3d-fallback" aria-hidden="true">
          <svg viewBox="0 0 320 320" class="cm-3d-fallback-svg">
            <defs>
              <linearGradient id="cmFallbackGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stop-color="#A99BFF" stop-opacity="0.7" />
                <stop offset="50%" stop-color="#78B7FF" stop-opacity="0.55" />
                <stop offset="100%" stop-color="#7BE3E0" stop-opacity="0.7" />
              </linearGradient>
              <radialGradient id="cmFallbackOrb" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stop-color="#A99BFF" stop-opacity="0.35" />
                <stop offset="65%" stop-color="#78B7FF" stop-opacity="0.1" />
                <stop offset="100%" stop-color="#090B18" stop-opacity="0" />
              </radialGradient>
            </defs>
            <circle cx="160" cy="160" r="130" fill="url(#cmFallbackOrb)" />
            <ellipse cx="160" cy="160" rx="112" ry="44" transform="rotate(-24 160 160)" fill="none" stroke="url(#cmFallbackGrad)" stroke-width="1.2" opacity="0.65" />
            <ellipse cx="160" cy="160" rx="124" ry="52" transform="rotate(32 160 160)" fill="none" stroke="#78B7FF" stroke-width="1" stroke-dasharray="4 6" opacity="0.45" />
            <polygon points="160,64 236,112 236,208 160,256 84,208 84,112" fill="rgba(25,31,56,0.52)" stroke="url(#cmFallbackGrad)" stroke-width="1.6" />
            <text x="160" y="172" text-anchor="middle" font-family="var(--cm-mono)" font-size="44" font-weight="700" fill="url(#cmFallbackGrad)">C#</text>
          </svg>
        </div>
      } @else {
        <canvas #canvas class="cm-3d-canvas" [class.ready]="ready()" aria-hidden="true"></canvas>
      }
    </div>
  `,
  styles: [`
    :host { display: block; width: 100%; height: 100%; }
    .cm-3d-wrap {
      position: relative;
      width: 100%;
      height: 100%;
      min-height: 160px;
      overflow: hidden;
    }
    .cm-3d-wrap.interactive { pointer-events: auto; }
    .cm-3d-canvas {
      display: block;
      width: 100%;
      height: 100%;
      opacity: 0;
      transition: opacity 420ms cubic-bezier(0.22, 1, 0.36, 1);
    }
    .cm-3d-canvas.ready { opacity: 1; }
    .cm-3d-fallback {
      position: absolute;
      inset: 0;
      display: flex;
      align-items: center;
      justify-content: center;
      pointer-events: none;
    }
    .cm-3d-fallback-svg {
      width: min(82%, 320px);
      height: min(82%, 320px);
      opacity: 0.85;
    }
  `],
})
export class ThreeScene implements OnDestroy {
  readonly variant = input.required<ThreeSceneVariant>();
  readonly skills = input<SkillNodeInput[]>([]);
  readonly selectedTopic = input<string | null>(null);
  readonly accentScore = input<number | null>(null);
  readonly interactive = input(false);

  readonly topicSelected = output<string>();

  private readonly containerRef = viewChild<ElementRef<HTMLDivElement>>('container');
  private readonly canvasRef = viewChild<ElementRef<HTMLCanvasElement>>('canvas');

  protected readonly useFallback = signal(false);
  protected readonly ready = signal(false);

  private handle?: ThreeSceneHandle;
  private io?: IntersectionObserver;
  private ro?: ResizeObserver;
  private rafId = 0;
  private visible = false;
  private destroyed = false;
  private initializing = false;
  private startTime = 0;
  private lastTime = 0;
  private reduced = false;
  private boundCanvas?: HTMLCanvasElement;

  private readonly onContextLost = (e: Event): void => {
    e.preventDefault();
    this.stopLoop();
    this.handle?.dispose();
    this.handle = undefined;
    this.useFallback.set(true);
  };

  private readonly onVisibility = (): void => {
    if (typeof document === 'undefined') return;
    if (document.hidden) {
      this.stopLoop();
    } else if (this.visible && !this.reduced && this.handle) {
      this.startLoop();
    }
  };

  constructor() {
    afterNextRender(() => {
      this.reduced = prefersReducedMotion();
      if (!canUseWebGL()) {
        this.useFallback.set(true);
        return;
      }

      const container = this.containerRef()?.nativeElement;
      if (!container) return;

      if (typeof document !== 'undefined') {
        document.addEventListener('visibilitychange', this.onVisibility);
      }

      if (typeof IntersectionObserver !== 'undefined') {
        this.io = new IntersectionObserver(
          (entries) => {
            const isVis = entries.some((e) => e.isIntersecting);
            this.visible = isVis;
            if (isVis && !this.handle && !this.initializing) {
              void this.initScene();
            } else if (isVis && this.handle && !this.reduced) {
              this.startLoop();
            } else if (!isVis) {
              this.stopLoop();
            }
          },
          { threshold: 0.05 },
        );
        this.io.observe(container);
      } else {
        this.visible = true;
        void this.initScene();
      }
    });

    effect(() => {
      const skills = this.skills();
      const selectedTopic = this.selectedTopic();
      const accentScore = this.accentScore();
      if (this.handle?.updateState) {
        this.handle.updateState({ skills, selectedTopic, accentScore });
        if (this.reduced) {
          this.handle.renderFrame(0, 0);
        }
      }
    });
  }

  private async initScene(): Promise<void> {
    if (this.initializing || this.destroyed) return;
    this.initializing = true;

    const container = this.containerRef()?.nativeElement;
    const canvas = this.canvasRef()?.nativeElement;
    if (!container || !canvas) {
      this.useFallback.set(true);
      return;
    }

    try {
      const THREE = await import('three');
      if (this.destroyed) return;

      const ctx = {
        THREE,
        canvas,
        container,
        lowPower: isLowPowerDevice(),
        reducedMotion: this.reduced,
      };

      const v = this.variant();
      let handle: ThreeSceneHandle;
      if (v === 'auth') {
        const { createAuthScene } = await import('./scenes/auth-scene');
        handle = createAuthScene(ctx);
      } else if (v === 'hero') {
        const { createHeroScene } = await import('./scenes/hero-scene');
        handle = createHeroScene(ctx);
      } else {
        const { createConstellationScene } = await import('./scenes/constellation-scene');
        handle = createConstellationScene(ctx);
      }

      if (this.destroyed) {
        handle.dispose();
        return;
      }

      this.handle = handle;
      this.boundCanvas = canvas;
      canvas.addEventListener('webglcontextlost', this.onContextLost);
      handle.updateState?.({
        skills: this.skills(),
        selectedTopic: this.selectedTopic(),
        accentScore: this.accentScore(),
      });

      if (typeof ResizeObserver !== 'undefined') {
        this.ro = new ResizeObserver((entries) => {
          const entry = entries[0];
          if (entry && this.handle) {
            this.handle.resize(entry.contentRect.width, entry.contentRect.height);
            if (this.reduced) {
              this.handle.renderFrame(0, 0);
            }
          }
        });
        this.ro.observe(container);
      }

      // Render first frame immediately so reduced-motion still gets full crisp 3D depth
      handle.renderFrame(0.2, 0.016);
      this.ready.set(true);

      if (!this.reduced && this.visible && !document.hidden) {
        this.startLoop();
      }
    } catch {
      this.useFallback.set(true);
    } finally {
      this.initializing = false;
    }
  }

  private startLoop(): void {
    if (this.rafId || this.destroyed || !this.handle || this.reduced) return;
    this.startTime = performance.now();
    this.lastTime = this.startTime;

    const tick = (now: number): void => {
      if (this.destroyed || !this.visible || document.hidden || !this.handle) {
        this.rafId = 0;
        return;
      }
      const elapsed = (now - this.startTime) * 0.001;
      const delta = (now - this.lastTime) * 0.001;
      this.lastTime = now;
      this.handle.renderFrame(elapsed, delta);
      this.rafId = requestAnimationFrame(tick);
    };

    this.rafId = requestAnimationFrame(tick);
  }

  private stopLoop(): void {
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = 0;
    }
  }

  protected onPointerMove(e: PointerEvent): void {
    if (!this.handle || this.reduced) return;
    const rect = this.containerRef()?.nativeElement.getBoundingClientRect();
    if (!rect || rect.width === 0 || rect.height === 0) return;
    const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    const ny = -(((e.clientY - rect.top) / rect.height) * 2 - 1);
    this.handle.setPointer(nx, ny);
  }

  protected onPointerLeave(): void {
    this.handle?.setPointer(0, 0);
  }

  protected onClick(e: MouseEvent): void {
    if (!this.interactive() || !this.handle?.pickAt) return;
    const rect = this.containerRef()?.nativeElement.getBoundingClientRect();
    if (!rect || rect.width === 0 || rect.height === 0) return;
    const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    const ny = -(((e.clientY - rect.top) / rect.height) * 2 - 1);
    const topic = this.handle.pickAt(nx, ny);
    if (topic) {
      this.topicSelected.emit(topic);
    }
  }

  ngOnDestroy(): void {
    this.destroyed = true;
    this.stopLoop();
    this.io?.disconnect();
    this.ro?.disconnect();
    if (typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', this.onVisibility);
    }
    this.boundCanvas?.removeEventListener('webglcontextlost', this.onContextLost);
    this.handle?.dispose();
  }
}
