import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { ConfirmDialog } from 'primeng/confirmdialog';
import { Toast } from 'primeng/toast';

import { FocusReturn } from './support/focus-return';

/** Frame for the validation pages: a page list, the page, and the app-wide toast and confirm dialog. */
@Component({
  selector: 'app-validation',
  imports: [ConfirmDialog, RouterLink, RouterLinkActive, RouterOutlet, Toast],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="bg-surface-0 text-surface-900 dark:bg-surface-950 dark:text-surface-0 min-h-screen">
      <header class="border-surface-200 dark:border-surface-700 border-b p-4">
        <p class="font-semibold">StudioQuest compatibility validation</p>
        <nav aria-label="Validation pages">
          <ul class="m-0 mt-2 flex list-none flex-wrap gap-2 p-0">
            @for (page of pages; track page) {
              <li>
                <a
                  [routerLink]="'/' + page"
                  routerLinkActive="font-semibold underline"
                  ariaCurrentWhenActive="page"
                  class="inline-flex min-h-11 items-center rounded-md px-3"
                >
                  {{ page }}
                </a>
              </li>
            }
          </ul>
        </nav>
      </header>
      <main class="p-4"><router-outlet /></main>
      <p-toast />
      <p-confirmdialog closeAriaLabel="Close" (onHide)="focusReturn.restore()" />
    </div>
  `,
})
export class ValidationApp {
  protected readonly focusReturn = inject(FocusReturn);
  protected readonly pages = ['controls', 'forms', 'overlays', 'data', 'async'];
}
