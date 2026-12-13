import { DOCUMENT } from '@angular/common';
import { DestroyRef, Injectable, inject, signal } from '@angular/core';

import { NotificationService } from '../notifications/notification.service';

/**
 * Tracks whether the browser reports a connection and announces changes (ENG-A11Y-020).
 * The browser's flag only says whether a network interface is up, not whether the server can be
 * reached, so it is used for the offline notice and never to decide whether data is saved.
 * Saving is always local first (BR-SYN-001).
 */
@Injectable({ providedIn: 'root' })
export class OnlineStatusService {
  private readonly view = inject(DOCUMENT).defaultView;
  private readonly notifications = inject(NotificationService);
  private readonly online = signal(this.view?.navigator.onLine ?? true);

  public readonly isOnline = this.online.asReadonly();

  public constructor() {
    const view = this.view;
    if (view === null) return;

    const onOnline = (): void => {
      this.change(true);
    };
    const onOffline = (): void => {
      this.change(false);
    };
    view.addEventListener('online', onOnline);
    view.addEventListener('offline', onOffline);
    inject(DestroyRef).onDestroy(() => {
      view.removeEventListener('online', onOnline);
      view.removeEventListener('offline', onOffline);
    });

    if (!this.online()) this.announce(false);
  }

  private change(isOnline: boolean): void {
    if (this.online() === isOnline) return;
    this.online.set(isOnline);
    this.announce(isOnline);
  }

  private announce(isOnline: boolean): void {
    if (isOnline) {
      this.notifications.show('success', 'You are back online.');
    } else {
      this.notifications.show(
        'info',
        'You are offline. Anything that needs a connection is unavailable until you are back online.',
      );
    }
  }
}
