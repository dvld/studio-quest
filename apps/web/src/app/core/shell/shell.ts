import {
  ChangeDetectionStrategy,
  Component,
  type ElementRef,
  DestroyRef,
  inject,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs';

import { OnlineStatusService } from '../pwa/online-status.service';
import { UpdateService } from '../pwa/update.service';
import { ThemeService } from '../theme/theme.service';
import { NAVIGATION_ITEMS } from './navigation';
import { NotificationRegion } from './notification-region';
import { Wordmark } from './wordmark';

/**
 * The application shell: skip link, header with the wordmark and theme switch, main navigation,
 * the main content area and the notification region. After a navigation, focus moves to the main
 * area so keyboard and screen reader users start at the new page (WCAG 2.4.3).
 */
@Component({
  selector: 'app-shell',
  imports: [NotificationRegion, RouterLink, RouterLinkActive, RouterOutlet, Wordmark],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './shell.html',
})
export class Shell {
  private readonly theme = inject(ThemeService);
  private readonly updates = inject(UpdateService);
  private readonly onlineStatus = inject(OnlineStatusService);
  private readonly main = viewChild.required<ElementRef<HTMLElement>>('main');

  protected readonly items = NAVIGATION_ITEMS;
  protected readonly isDark = this.theme.isDark;
  protected readonly isOnline = this.onlineStatus.isOnline;
  protected readonly updateAvailable = this.updates.updateAvailable;

  public constructor() {
    const router = inject(Router);
    let hasNavigatedOnce = false;
    router.events
      .pipe(
        filter((event) => event instanceof NavigationEnd),
        takeUntilDestroyed(inject(DestroyRef)),
      )
      .subscribe(() => {
        // The first navigation is the page load. The browser already starts at the top.
        if (hasNavigatedOnce) this.main().nativeElement.focus();
        hasNavigatedOnce = true;
      });
  }

  protected applyUpdate(): void {
    // The page reloads when this finishes, so there is nothing to wait for or to handle here.
    void this.updates.applyUpdate();
  }

  protected toggleTheme(): void {
    this.theme.toggle();
  }

  protected skipToMain(event: Event): void {
    // A plain #fragment link would be resolved against <base href> and trigger a route change.
    event.preventDefault();
    this.main().nativeElement.focus();
  }
}
