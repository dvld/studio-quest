import { ChangeDetectionStrategy, Component } from '@angular/core';

/** Placeholder dashboard. It implements no product behavior yet. */
@Component({
  selector: 'app-dashboard',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h1 class="mb-4 text-2xl font-semibold">Dashboard</h1>
    <p class="text-surface-600 dark:text-surface-400 max-w-prose">
      This is the starting point for your studio. Projects, workflows and time tracking are added in
      later releases.
    </p>
  `,
})
export class Dashboard {}
