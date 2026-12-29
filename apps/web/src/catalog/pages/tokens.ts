import { ChangeDetectionStrategy, Component } from '@angular/core';
import { COLOR_PAIRS } from './color-pairs';

interface TypeRole {
  readonly role: string;
  readonly classes: string;
  /** The size the role resolves to, in CSS pixels at the default root size. */
  readonly pixels: number;
}

interface SpacingStep {
  readonly step: number;
  readonly classes: string;
}

/** The type scale roles of styles.css. Each is checked against its resolved size. */
const TYPE_ROLES: readonly TypeRole[] = [
  { role: 'caption', classes: 'text-caption', pixels: 12 },
  { role: 'body-sm', classes: 'text-body-sm', pixels: 14 },
  { role: 'body', classes: 'text-body', pixels: 16 },
  { role: 'heading-3', classes: 'text-heading-3', pixels: 20 },
  { role: 'heading-2', classes: 'text-heading-2', pixels: 24 },
  { role: 'heading-1', classes: 'text-heading-1', pixels: 30 },
  { role: 'display', classes: 'text-display', pixels: 36 },
];

/** The spacing scale: one 0.25rem step, used as multiples. */
const SPACING_STEPS: readonly SpacingStep[] = [
  { step: 1, classes: 'w-1' },
  { step: 2, classes: 'w-2' },
  { step: 3, classes: 'w-3' },
  { step: 4, classes: 'w-4' },
  { step: 6, classes: 'w-6' },
  { step: 8, classes: 'w-8' },
  { step: 12, classes: 'w-12' },
  { step: 16, classes: 'w-16' },
];

/** Design tokens: color pairs with their contrast limits, the type scale and the spacing scale. */
@Component({
  selector: 'app-catalog-tokens',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h1 class="text-heading-1 font-semibold">Design tokens</h1>
    <p class="text-body-sm text-fg-muted mt-1 max-w-prose">
      Every pair below is measured in the browser, in both color modes and both brands. Text pairs
      need 4.5 to 1. Borders and focus indicators need 3 to 1.
    </p>

    <section aria-labelledby="color-heading" class="mt-6">
      <h2 id="color-heading" class="text-heading-2 font-semibold">Color pairs</h2>
      <ul class="m-0 mt-2 grid list-none gap-3 p-0 sm:grid-cols-2">
        @for (pair of pairs; track pair.id) {
          <li>
            <p class="text-body-sm mb-1">{{ pair.label }}</p>
            <div
              class="rounded-md p-3"
              [class]="pair.classes"
              [attr.data-pair]="pair.id"
              [attr.data-kind]="pair.kind"
              [attr.data-min-ratio]="pair.minRatio"
            >
              Sample text 0123
            </div>
          </li>
        }
      </ul>
      <p class="mt-4">
        <button
          type="button"
          data-focus-sample
          class="border-field-border bg-content text-fg min-h-11 rounded-md border px-3"
        >
          Focus sample
        </button>
      </p>
    </section>

    <section aria-labelledby="type-heading" class="mt-6">
      <h2 id="type-heading" class="text-heading-2 font-semibold">Type scale</h2>
      <ul class="m-0 mt-2 list-none p-0">
        @for (role of roles; track role.role) {
          <li>
            <span
              [class]="role.classes"
              [attr.data-type-role]="role.role"
              [attr.data-pixels]="role.pixels"
            >
              {{ role.role }}: The mix is ready for review
            </span>
          </li>
        }
      </ul>
    </section>

    <section aria-labelledby="spacing-heading" class="mt-6">
      <h2 id="spacing-heading" class="text-heading-2 font-semibold">Spacing scale</h2>
      <ul class="m-0 mt-2 list-none p-0">
        @for (step of steps; track step.step) {
          <li class="mb-2 flex items-center gap-3">
            <span class="text-body-sm w-16">step {{ step.step }}</span>
            <span
              class="bg-primary h-4 rounded-sm"
              [class]="step.classes"
              [attr.data-spacing-step]="step.step"
            ></span>
          </li>
        }
      </ul>
    </section>
  `,
})
export class Tokens {
  protected readonly pairs = COLOR_PAIRS;
  protected readonly roles = TYPE_ROLES;
  protected readonly steps = SPACING_STEPS;
}
