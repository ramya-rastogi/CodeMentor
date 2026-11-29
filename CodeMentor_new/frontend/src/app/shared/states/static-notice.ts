import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { Icon } from '../icon';

/** Honest-limitations banner: shown wherever a score is displayed. */
@Component({
  selector: 'cm-static-notice',
  imports: [Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="cm-notice info" role="note">
      <cm-icon name="shield" />
      <div>
        <strong style="color:var(--cm-cyan-solid)">Static analysis, not execution.</strong>
        {{ detail() || 'CodeMentor reads your source and checks for language constructs. Your code is not compiled or run, and no test cases are executed, so a high score does not prove that your program is correct.' }}
      </div>
    </div>
  `,
})
export class StaticNotice {
  readonly detail = input('');
}
