import { Injectable, computed, inject, signal } from '@angular/core';

import { ID_GENERATOR } from '../ports/app-ports';

export type NotificationSeverity = 'info' | 'success' | 'error';

export interface AppNotification {
  readonly id: string;
  readonly severity: NotificationSeverity;
  readonly text: string;
}

/** At most this many notifications are kept. The oldest is dropped first. */
export const MAX_NOTIFICATIONS = 5;

/**
 * Messages shown to the engineer. Errors are announced assertively, everything else politely
 * (ENG-A11Y-005). Nothing times out, so a message is never lost before it is read (WCAG 2.2.1).
 * Text must be a fixed message. Never put personal data or note content in it (ENG-SEC-040).
 */
@Injectable({ providedIn: 'root' })
export class NotificationService {
  private readonly ids = inject(ID_GENERATOR);
  private readonly items = signal<readonly AppNotification[]>([]);

  public readonly all = this.items.asReadonly();
  public readonly polite = computed(() => this.items().filter((item) => item.severity !== 'error'));
  public readonly assertive = computed(() =>
    this.items().filter((item) => item.severity === 'error'),
  );

  public show(severity: NotificationSeverity, text: string): string {
    const id = this.ids.next();
    this.items.update((current) => [...current, { id, severity, text }].slice(-MAX_NOTIFICATIONS));
    return id;
  }

  public dismiss(id: string): void {
    this.items.update((current) => current.filter((item) => item.id !== id));
  }
}
