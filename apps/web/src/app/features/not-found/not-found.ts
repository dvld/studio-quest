import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-not-found',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h1 class="mb-4 text-2xl font-semibold">Page not found</h1>
    <p class="text-surface-600 dark:text-surface-400 mb-4 max-w-prose">
      There is no page at this address.
    </p>
    <a routerLink="/" class="text-primary-700 dark:text-primary-300 underline">
      Go to the dashboard
    </a>
  `,
})
export class NotFound {}
