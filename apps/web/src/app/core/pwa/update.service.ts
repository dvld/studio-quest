import { Injectable, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { SwUpdate, type VersionReadyEvent } from '@angular/service-worker';
import { filter } from 'rxjs';

import { NotificationService } from '../notifications/notification.service';
import { RELOAD_PAGE } from '../ports/app-ports';

/**
 * Tells the engineer that a new version is ready, and applies it only when asked (ADR-0026).
 * It never reloads by itself, because a reload could interrupt work. A later change adds a check
 * for an active timer session before the reload is offered (ENG-A11Y-020).
 */
@Injectable({ providedIn: 'root' })
export class UpdateService {
  private readonly swUpdate = inject(SwUpdate);
  private readonly notifications = inject(NotificationService);
  private readonly reload = inject(RELOAD_PAGE);
  private readonly ready = signal(false);

  /** True when a new version has been downloaded and is waiting to be applied. */
  public readonly updateAvailable = this.ready.asReadonly();

  public constructor() {
    if (!this.swUpdate.isEnabled) return;

    this.swUpdate.versionUpdates
      .pipe(
        filter((event): event is VersionReadyEvent => event.type === 'VERSION_READY'),
        takeUntilDestroyed(),
      )
      .subscribe(() => {
        this.ready.set(true);
        this.notifications.show(
          'info',
          'A new version of StudioQuest is available. Choose "Reload to update" when you are ready.',
        );
      });

    this.swUpdate.unrecoverable.pipe(takeUntilDestroyed()).subscribe(() => {
      this.ready.set(true);
      this.notifications.show(
        'error',
        'The app files are out of date and must be reloaded. Choose "Reload to update".',
      );
    });
  }

  /** Activates the waiting version and reloads. Called only from an explicit user action. */
  public async applyUpdate(): Promise<void> {
    if (this.swUpdate.isEnabled) {
      await this.swUpdate.activateUpdate();
    }
    this.reload();
  }
}
