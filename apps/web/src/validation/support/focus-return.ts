import { DOCUMENT } from '@angular/common';
import { Injectable, inject } from '@angular/core';

/**
 * Returns focus to the control that opened an overlay (ENG-A11Y-004, WCAG 2.4.3).
 *
 * PrimeNG 22 does not do this for its dialog, drawer or confirm dialog: after they close, focus
 * falls to the document body (finding in ADR-0036). The planned `shared/ui` wrappers will include
 * this behavior. This helper proves that the fallback works with the PrimeNG events.
 */
@Injectable({ providedIn: 'root' })
export class FocusReturn {
  private readonly document = inject(DOCUMENT);
  private target: HTMLElement | null = null;

  /**
   * Call when the overlay is requested. Pass the event that requested it. Safari does not give a
   * button focus when it is clicked, so `document.activeElement` cannot be trusted. The control
   * that received the event can.
   */
  public remember(event?: Event): void {
    const origin =
      event?.target instanceof Element ? event.target.closest('button, a, [tabindex]') : null;
    const active = this.document.activeElement;
    const fallback = active instanceof HTMLElement && active !== this.document.body ? active : null;
    this.target = origin instanceof HTMLElement ? origin : fallback;
  }

  /** Call when the overlay has closed. Does nothing if the opening control is gone. */
  public restore(): void {
    const target = this.target;
    this.target = null;
    if (target?.isConnected === true) target.focus();
  }
}
