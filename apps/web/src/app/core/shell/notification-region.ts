import { ChangeDetectionStrategy, Component, inject } from '@angular/core';

import { NotificationService } from '../notifications/notification.service';

/**
 * Shows notifications in two persistent live regions: errors are announced assertively, other
 * messages politely. The regions exist before any message, so announcements are reliable
 * (ENG-A11Y-005, WCAG 4.1.3). Severity is stated in text as well as styled (ENG-A11Y-008).
 */
@Component({
  selector: 'app-notification-region',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './notification-region.html',
})
export class NotificationRegion {
  private readonly notifications = inject(NotificationService);

  protected readonly polite = this.notifications.polite;
  protected readonly assertive = this.notifications.assertive;

  protected dismiss(id: string): void {
    this.notifications.dismiss(id);
  }
}
