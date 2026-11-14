import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ButtonDirective } from 'primeng/button';
import { InputText } from 'primeng/inputtext';
import { Select } from 'primeng/select';
import { Tab, TabList, TabPanel, TabPanels, Tabs } from 'primeng/tabs';
import { Tooltip } from 'primeng/tooltip';

import { ThemeService } from '../../app/core/theme/theme.service';

interface FruitOption {
  readonly label: string;
  readonly value: string;
}

/** R-04: button, input and select updating signals, tabs, tooltip and the theme switch. */
@Component({
  selector: 'app-validation-controls',
  imports: [
    ButtonDirective,
    FormsModule,
    InputText,
    Select,
    Tab,
    TabList,
    TabPanel,
    TabPanels,
    Tabs,
    Tooltip,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h1 class="mb-4 text-2xl font-semibold">Controls</h1>

    <section aria-labelledby="button-heading" class="mb-6">
      <h2 id="button-heading" class="mb-2 text-xl font-semibold">Button</h2>
      <button type="button" pButton (click)="increment()">Increment</button>
      <p class="mt-2">
        Count: <span data-testid="count">{{ count() }}</span>
      </p>
    </section>

    <section aria-labelledby="input-heading" class="mb-6">
      <h2 id="input-heading" class="mb-2 text-xl font-semibold">Input</h2>
      <label for="text-input" class="mb-1 block">Type here</label>
      <input pInputText id="text-input" [(ngModel)]="text" />
      <p class="mt-2">
        You typed: <span data-testid="echo">{{ text() }}</span>
      </p>
    </section>

    <section aria-labelledby="select-heading" class="mb-6">
      <h2 id="select-heading" class="mb-2 text-xl font-semibold">Select</h2>
      <!-- A label cannot name PrimeNG's select (its focus target is a span), so ariaLabelledBy points at it. -->
      <span id="fruit-label" class="mb-1 block">Fruit</span>
      <p-select
        inputId="fruit-select"
        ariaLabelledBy="fruit-label"
        [options]="fruits"
        optionLabel="label"
        optionValue="value"
        placeholder="Choose a fruit"
        [(ngModel)]="fruit"
      />
      <p class="mt-2">
        Selected: <span data-testid="fruit">{{ fruit() ?? 'none' }}</span>
      </p>
    </section>

    <section aria-labelledby="tabs-heading" class="mb-6">
      <h2 id="tabs-heading" class="mb-2 text-xl font-semibold">Tabs</h2>
      <p-tabs [(value)]="tab">
        <p-tablist>
          <p-tab value="overview">Overview</p-tab>
          <p-tab value="details">Details</p-tab>
        </p-tablist>
        <p-tabpanels>
          <p-tabpanel value="overview"><p>Overview panel</p></p-tabpanel>
          <p-tabpanel value="details"><p>Details panel</p></p-tabpanel>
        </p-tabpanels>
      </p-tabs>
    </section>

    <section aria-labelledby="tooltip-heading" class="mb-6">
      <h2 id="tooltip-heading" class="mb-2 text-xl font-semibold">Tooltip</h2>
      <button
        type="button"
        pTooltip="Tooltip text"
        tooltipEvent="both"
        class="border-surface-300 dark:border-surface-600 min-h-11 rounded-md border px-3"
      >
        Hover or focus me
      </button>
    </section>

    <section aria-labelledby="theme-heading" class="mb-6">
      <h2 id="theme-heading" class="mb-2 text-xl font-semibold">Theme</h2>
      <button
        type="button"
        role="switch"
        class="border-surface-300 dark:border-surface-600 min-h-11 rounded-md border px-3"
        [attr.aria-checked]="isDark()"
        (click)="toggleTheme()"
      >
        Dark mode
      </button>
    </section>
  `,
})
export class Controls {
  private readonly theme = inject(ThemeService);

  protected readonly count = signal(0);
  protected readonly text = signal('');
  protected readonly fruit = signal<string | null>(null);
  protected readonly tab = signal<string | number | undefined>('overview');
  protected readonly isDark = this.theme.isDark;
  // PrimeNG types the options input as a mutable array, so a readonly array is refused (TS4104).
  protected readonly fruits: FruitOption[] = [
    { label: 'Apple', value: 'apple' },
    { label: 'Banana', value: 'banana' },
    { label: 'Cherry', value: 'cherry' },
  ];

  protected increment(): void {
    this.count.update((value) => value + 1);
  }

  protected toggleTheme(): void {
    this.theme.toggle();
  }
}
