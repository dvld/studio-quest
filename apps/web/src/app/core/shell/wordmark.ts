import { ChangeDetectionStrategy, Component } from '@angular/core';

/**
 * The StudioQuest wordmark: a level-meter mark and the name as text. The mark is decorative, so
 * the accessible name is the visible text. It uses `currentColor`, so it follows the theme.
 */
@Component({
  selector: 'app-wordmark',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <span class="inline-flex items-center gap-2">
      <svg
        class="text-primary size-7"
        viewBox="0 0 28 28"
        fill="none"
        aria-hidden="true"
        focusable="false"
      >
        <rect x="1" y="1" width="26" height="26" rx="7" stroke="currentColor" stroke-width="2" />
        <rect x="7" y="13" width="3" height="8" rx="1.5" fill="currentColor" />
        <rect x="12.5" y="7" width="3" height="14" rx="1.5" fill="currentColor" />
        <rect x="18" y="10" width="3" height="11" rx="1.5" fill="currentColor" />
      </svg>
      <span class="text-lg font-semibold tracking-tight">StudioQuest</span>
    </span>
  `,
})
export class Wordmark {}
