import { Routes } from '@angular/router';
import { authGuard, guestGuard } from './core/guards/auth.guards';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
  {
    // Signed-out screens (clean layout). guestGuard bounces signed-in students to the dashboard.
    path: '',
    canActivate: [guestGuard],
    loadComponent: () => import('./layouts/auth-layout').then((m) => m.AuthLayout),
    children: [
      { path: 'login', data: { title: 'Sign in' }, loadComponent: () => import('./features/auth/login').then((m) => m.Login) },
      { path: 'register', data: { title: 'Create account' }, loadComponent: () => import('./features/auth/register').then((m) => m.Register) },
    ],
  },
  {
    // Signed-in app shell. authGuard is a UX guard; the API enforces real authorisation.
    path: '',
    canActivate: [authGuard],
    loadComponent: () => import('./layouts/shell-layout').then((m) => m.ShellLayout),
    children: [
      { path: 'dashboard', data: { title: 'Overview', section: 'Workspace' }, loadComponent: () => import('./features/dashboard/dashboard').then((m) => m.Dashboard) },
      { path: 'submit', data: { title: 'Submit Code', section: 'Workspace' }, loadComponent: () => import('./features/submit/submit').then((m) => m.Submit) },
      { path: 'submissions', data: { title: 'Submission History', section: 'Reviews' }, loadComponent: () => import('./features/submissions/submission-list').then((m) => m.SubmissionList) },
      { path: 'submissions/:id', data: { title: 'Code Review', section: 'Reviews' }, loadComponent: () => import('./features/submissions/submission-result').then((m) => m.SubmissionResult) },
      { path: 'skills', data: { title: 'Skill Tracker', section: 'Insights' }, loadComponent: () => import('./features/skills/skill-tracker').then((m) => m.SkillTracker) },
      { path: 'analytics', data: { title: 'Analytics', section: 'Insights' }, loadComponent: () => import('./features/analytics/analytics').then((m) => m.Analytics) },
      { path: 'profile', data: { title: 'Profile', section: 'Account' }, loadComponent: () => import('./features/profile/profile').then((m) => m.Profile) },
    ],
  },
  { path: '**', redirectTo: 'dashboard' },
];
