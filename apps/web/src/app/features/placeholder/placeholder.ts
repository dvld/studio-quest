import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/**
 * The shared page for areas that are not built yet. The section name comes from route data
 * (bound to the input by the router), so one component serves every unfinished area.
 */
@Component({
  selector: 'app-placeholder',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h1 class="mb-4 text-2xl font-semibold">{{ section() }}</h1>
    <p class="text-surface-600 dark:text-surface-400 max-w-prose">
      This area is not available yet.
    </p>
  `,
})
export class Placeholder {
  public readonly section = input('This area');
}
