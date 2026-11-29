import { inject, Injectable, signal } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { ActivatedRouteSnapshot, NavigationEnd, Router } from '@angular/router';
import { filter } from 'rxjs';

/** Reads `data.title` and `data.section` from the deepest active route, sets the document title and exposes them to the top bar. */
@Injectable({ providedIn: 'root' })
export class PageTitleService {
  private readonly router = inject(Router);
  private readonly titleService = inject(Title);
  readonly title = signal('');
  readonly section = signal('Workspace');

  constructor() {
    this.router.events.pipe(filter((e) => e instanceof NavigationEnd)).subscribe(() => {
      let route: ActivatedRouteSnapshot = this.router.routerState.snapshot.root;
      while (route.firstChild) route = route.firstChild;
      const t = (route.data['title'] as string | undefined) ?? '';
      const s = (route.data['section'] as string | undefined) ?? 'Workspace';
      this.title.set(t);
      this.section.set(s);
      this.titleService.setTitle(t ? `${t} · CodeMentor` : 'CodeMentor');
    });
  }
}
