import { ChangeDetectionStrategy, Component, ElementRef, inject, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs';
import { Icon } from '../shared/icon';
import { animateRouteEnter } from '../shared/motion/motion';
import { ThreeScene } from '../shared/three/three-scene.component';

@Component({
  selector: 'cm-auth-layout',
  imports: [RouterOutlet, Icon, ThreeScene],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="cm-auth">
      <aside class="cm-auth-brand">
        <cm-three-scene variant="auth" class="cm-auth-3d-stage" />

        <div class="cm-logo">
          <span class="mark"><cm-icon name="terminal" [size]="18" /></span>
          <span>CodeMentor</span>
        </div>

        <div class="cm-auth-copy">
          <div class="cm-auth-eyebrow">
            <cm-icon name="sparkles" [size]="14" /> C# Static Analysis &amp; Skill Intelligence
          </div>
          <h2>
            Write C#.
            <span class="cm-gradient-text d-block">See the structure.</span>
            Master every pillar.
          </h2>
          <p>
            Submit focused C# solutions for rule-based static analysis across five core competencies, then track your progression in real time.
          </p>
          <div class="cm-auth-pills">
            <span class="cm-auth-pill" style="background:var(--cm-lavender);color:var(--cm-lavender-ink)">OOP</span>
            <span class="cm-auth-pill" style="background:var(--cm-blue);color:var(--cm-blue-ink)">Collections</span>
            <span class="cm-auth-pill" style="background:var(--cm-mint);color:var(--cm-mint-ink)">LINQ</span>
            <span class="cm-auth-pill" style="background:var(--cm-peach);color:var(--cm-peach-ink)">Exception Handling</span>
            <span class="cm-auth-pill" style="background:var(--cm-butter);color:var(--cm-butter-ink)">Async Programming</span>
          </div>
        </div>

        <small class="text-muted-cm d-flex align-items-center gap-2">
          <cm-icon name="shield" [size]="14" style="color:var(--cm-cyan-solid)" />
          <span>Feedback is generated via static source inspection. Submitted code is never compiled or executed.</span>
        </small>
      </aside>

      <main class="cm-auth-panel">
        <div #authCard class="cm-auth-card cm-animate-in">
          <router-outlet />
        </div>
      </main>
    </div>
  `,
})
export class AuthLayout {
  private readonly router = inject(Router);
  private readonly authCard = viewChild<ElementRef<HTMLElement>>('authCard');

  constructor() {
    this.router.events.pipe(filter((e) => e instanceof NavigationEnd), takeUntilDestroyed()).subscribe(() => {
      animateRouteEnter(this.authCard()?.nativeElement);
    });
  }
}
