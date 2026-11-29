import { TestBed } from '@angular/core/testing';
import { configureFeatureTest, hostEl } from '../testing/test-helpers';
import { ShellLayout } from './shell-layout';

describe('ShellLayout', () => {
  it('toggles sidebar collapse state and renders all navigation destinations', async () => {
    localStorage.removeItem('codementor.sidebarCollapsed');
    configureFeatureTest();
    const f = TestBed.createComponent(ShellLayout);
    await f.whenStable();
    const text = hostEl(f).textContent!;
    expect(text).toContain('Overview');
    expect(text).toContain('Submit Code');
    expect(text).toContain('Submission History');
    expect(text).toContain('Skill Tracker');
    expect(text).toContain('Analytics');
    expect(text).toContain('Profile');

    const toggle = hostEl(f).querySelector('.cm-collapse-btn') as HTMLButtonElement;
    toggle.click();
    await f.whenStable();
    expect(hostEl(f).querySelector('.cm-shell.sidebar-collapsed')).not.toBeNull();
  });
});
