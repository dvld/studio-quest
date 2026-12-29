import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { THEME_BRANDS } from '../app/core/theme/theme-brand';
import { THEME_MODES } from '../app/core/theme/theme-mode';
import { ThemeService } from '../app/core/theme/theme.service';
import { CATALOG_PAGES } from './catalog.routes';

/** Frame for the catalog pages: a page list, the theme controls and the page. */
@Component({
  selector: 'app-catalog',
  imports: [RouterLink, RouterLinkActive, RouterOutlet],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="bg-page text-fg min-h-screen">
      <header class="border-field-border border-b p-4">
        <p class="text-heading-3 font-semibold">StudioQuest design system catalog</p>
        <nav aria-label="Catalog pages">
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
        <div class="mt-2 flex flex-wrap gap-4">
          <div role="group" aria-label="Color mode" class="flex gap-2">
            @for (mode of modes(); track mode.value) {
              <button
                type="button"
                [attr.aria-pressed]="mode.pressed"
                (click)="theme.setMode(mode.value)"
                class="border-field-border aria-pressed:bg-primary aria-pressed:text-primary-contrast min-h-11 rounded-md border px-3"
              >
                {{ mode.value }}
              </button>
            }
          </div>
          <div role="group" aria-label="Brand" class="flex gap-2">
            @for (brand of brands(); track brand.value) {
              <button
                type="button"
                [attr.aria-pressed]="brand.pressed"
                (click)="theme.setBrand(brand.value)"
                class="border-field-border aria-pressed:bg-primary aria-pressed:text-primary-contrast min-h-11 rounded-md border px-3"
              >
                {{ brand.value }}
              </button>
            }
          </div>
        </div>
      </header>
      <main class="p-4"><router-outlet /></main>
    </div>
  `,
})
export class CatalogApp {
  protected readonly theme = inject(ThemeService);
  protected readonly pages = CATALOG_PAGES;
  /** The choices with their pressed state, so the template reads plain values. */
  protected readonly modes = computed(() =>
    THEME_MODES.map((value) => ({ value, pressed: this.theme.mode() === value })),
  );
  protected readonly brands = computed(() =>
    THEME_BRANDS.map((value) => ({ value, pressed: this.theme.brand() === value })),
  );
}
