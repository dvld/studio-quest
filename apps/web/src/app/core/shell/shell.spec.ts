import { DOCUMENT } from '@angular/common';
import { type ComponentFixture, TestBed } from '@angular/core/testing';
import { Title } from '@angular/platform-browser';
import { Router, TitleStrategy, provideRouter, withComponentInputBinding } from '@angular/router';

import { App } from '../../app';
import { routes } from '../../app.routes';
import { NotificationService } from '../notifications/notification.service';
import { createTestPorts, type TestPorts } from '../testing/provide-test-ports';
import { DARK_MODE_CLASS } from '../theme/theme-preset';
import { NAVIGATION_ITEMS } from './navigation';
import { PageTitleStrategy } from './page-title-strategy';

interface Setup {
  readonly fixture: ComponentFixture<App>;
  readonly router: Router;
  readonly ports: TestPorts;
  readonly root: HTMLElement;
}

async function setup(initialUrl = '/'): Promise<Setup> {
  TestBed.resetTestingModule();
  document.documentElement.classList.remove(DARK_MODE_CLASS);
  const ports = createTestPorts();
  TestBed.configureTestingModule({
    providers: [
      provideRouter(routes, withComponentInputBinding()),
      { provide: TitleStrategy, useClass: PageTitleStrategy },
      ...ports.providers,
    ],
  });
  const fixture = TestBed.createComponent(App);
  const router = TestBed.inject(Router);
  await router.navigateByUrl(initialUrl);
  await fixture.whenStable();
  return { fixture, router, ports, root: fixture.nativeElement as HTMLElement };
}

async function go({ fixture, router }: Setup, url: string): Promise<void> {
  await router.navigateByUrl(url);
  await fixture.whenStable();
}

const heading = (root: HTMLElement): string | undefined =>
  root.querySelector('main h1')?.textContent.trim();

describe('ENG-A11Y-001: shell landmarks', () => {
  it('has a banner, a labelled main navigation and a main area, with a skip link first', async () => {
    const { root } = await setup();
    expect(root.querySelector('header')).not.toBeNull();
    expect(root.querySelector('nav[aria-label="Main"]')).not.toBeNull();
    const main = root.querySelector('main#main-content');
    expect(main).not.toBeNull();
    expect(main?.getAttribute('tabindex')).toBe('-1');
    const firstLink = root.querySelector('a');
    expect(firstLink?.getAttribute('href')).toBe('#main-content');
    expect(firstLink?.textContent.trim()).toBe('Skip to main content');
  });

  it('shows exactly one level-one heading per page', async () => {
    const setupResult = await setup();
    expect(setupResult.root.querySelectorAll('h1')).toHaveLength(1);
    await go(setupResult, '/timer');
    expect(setupResult.root.querySelectorAll('h1')).toHaveLength(1);
  });
});

describe('navigation', () => {
  it('lists the six sections in order as links', async () => {
    const { root } = await setup();
    const links = Array.from(root.querySelectorAll('nav a'));
    expect(links.map((link) => link.textContent.trim())).toEqual([
      'Dashboard',
      'Projects',
      'Workflows',
      'Timer',
      'Analytics',
      'Settings',
    ]);
    expect(links.map((link) => link.getAttribute('href'))).toEqual(
      NAVIGATION_ITEMS.map((item) => item.link),
    );
  });

  it('marks only the current page with aria-current', async () => {
    const setupResult = await setup('/projects');
    const current = Array.from(setupResult.root.querySelectorAll('nav a[aria-current="page"]'));
    expect(current.map((link) => link.textContent.trim())).toEqual(['Projects']);
    await go(setupResult, '/');
    const dashboard = Array.from(setupResult.root.querySelectorAll('nav a[aria-current="page"]'));
    expect(dashboard.map((link) => link.textContent.trim())).toEqual(['Dashboard']);
  });

  it('shows the dashboard at the root and the shared page for every other section', async () => {
    const setupResult = await setup();
    expect(heading(setupResult.root)).toBe('Dashboard');
    for (const item of NAVIGATION_ITEMS.slice(1)) {
      await go(setupResult, item.link);
      expect(heading(setupResult.root)).toBe(item.label);
      expect(setupResult.root.querySelector('main p')?.textContent.trim()).toBe(
        'This area is not available yet.',
      );
    }
  });

  it('shows a not-found page with a way back for an unknown address', async () => {
    const setupResult = await setup('/no/such/page');
    expect(heading(setupResult.root)).toBe('Page not found');
    expect(setupResult.root.querySelector('main a')?.getAttribute('href')).toBe('/');
  });

  it('sets a distinct document title for each page (WCAG 2.4.2)', async () => {
    const setupResult = await setup();
    const title = TestBed.inject(Title);
    expect(title.getTitle()).toBe('Dashboard · StudioQuest');
    await go(setupResult, '/workflows');
    expect(title.getTitle()).toBe('Workflows · StudioQuest');
    await go(setupResult, '/missing');
    expect(title.getTitle()).toBe('Page not found · StudioQuest');
  });
});

describe('ENG-A11Y-002: focus management', () => {
  it('does not steal focus on the first page load', async () => {
    const { root } = await setup();
    expect(TestBed.inject(DOCUMENT).activeElement).not.toBe(root.querySelector('main'));
  });

  it('moves focus to the main area after a navigation', async () => {
    const setupResult = await setup();
    await go(setupResult, '/projects');
    expect(TestBed.inject(DOCUMENT).activeElement).toBe(setupResult.root.querySelector('main'));
  });

  it('the skip link focuses the main area without changing the route', async () => {
    const { root, router } = await setup('/settings');
    const skip = root.querySelector<HTMLAnchorElement>('a[href="#main-content"]');
    skip?.click();
    expect(TestBed.inject(DOCUMENT).activeElement).toBe(root.querySelector('main'));
    expect(router.url).toBe('/settings');
  });
});

describe('D-09: theme switch', () => {
  it('is a labelled switch that starts On in dark mode', async () => {
    const { root } = await setup();
    const toggle = root.querySelector('button[role="switch"]');
    expect(toggle?.textContent).toContain('Dark mode');
    expect(toggle?.textContent).toContain('On');
    expect(toggle?.getAttribute('aria-checked')).toBe('true');
  });

  it('switches to light, updates the switch state and remembers the choice', async () => {
    const { root, fixture, ports } = await setup();
    root.querySelector<HTMLButtonElement>('button[role="switch"]')?.click();
    await fixture.whenStable();
    const toggle = root.querySelector('button[role="switch"]');
    expect(toggle?.getAttribute('aria-checked')).toBe('false');
    expect(toggle?.textContent).toContain('Off');
    expect(document.documentElement.classList.contains(DARK_MODE_CLASS)).toBe(false);
    expect(ports.themeStore.stored).toBe('light');
  });
});

describe('ENG-A11Y-005: notifications in the shell', () => {
  it('announces an error in the alert region, and removes it when dismissed', async () => {
    const { root, fixture } = await setup();
    const notifications = TestBed.inject(NotificationService);
    notifications.show('error', 'Something failed. Reference: abc.');
    await fixture.whenStable();
    const alert = root.querySelector('[role="alert"]');
    expect(alert?.textContent).toContain('Error.');
    expect(alert?.textContent).toContain('Something failed. Reference: abc.');
    alert?.querySelector<HTMLButtonElement>('button')?.click();
    await fixture.whenStable();
    expect(root.querySelector('[role="alert"]')?.textContent.trim()).toBe('');
  });

  it('announces other messages politely in the status region', async () => {
    const { root, fixture } = await setup();
    TestBed.inject(NotificationService).show('success', 'Export finished.');
    await fixture.whenStable();
    const status = root.querySelector('[role="status"]');
    expect(status?.getAttribute('aria-live')).toBe('polite');
    expect(status?.textContent).toContain('Done.');
    expect(status?.textContent).toContain('Export finished.');
  });

  it('keeps both live regions in the page before any message', async () => {
    const { root } = await setup();
    expect(root.querySelector('[role="status"]')).not.toBeNull();
    expect(root.querySelector('[role="alert"]')).not.toBeNull();
  });
});

describe('ENG-A11Y-020: offline and update states in the shell', () => {
  it('shows an Offline badge in text while offline, and announces the change', async () => {
    const { root, fixture } = await setup();
    expect(root.querySelector('[data-testid="offline-badge"]')).toBeNull();
    window.dispatchEvent(new Event('offline'));
    await fixture.whenStable();
    expect(root.querySelector('[data-testid="offline-badge"]')?.textContent.trim()).toBe('Offline');
    expect(root.querySelector('[role="status"]')?.textContent).toContain('You are offline');
    window.dispatchEvent(new Event('online'));
    await fixture.whenStable();
    expect(root.querySelector('[data-testid="offline-badge"]')).toBeNull();
    expect(root.querySelector('[role="status"]')?.textContent).toContain('You are back online');
  });

  it('offers a keyboard-operable button when an update is ready, and reloads only when used', async () => {
    const { root, fixture, ports } = await setup();
    const buttonLabels = (): string[] =>
      Array.from(root.querySelectorAll('header button')).map((button) => button.textContent.trim());
    expect(buttonLabels().some((label) => label.includes('Reload to update'))).toBe(false);

    ports.swUpdate.versionUpdates.next({
      type: 'VERSION_READY',
      currentVersion: { hash: 'a' },
      latestVersion: { hash: 'b' },
    });
    await fixture.whenStable();
    expect(ports.reloads.count).toBe(0);

    const update = Array.from(root.querySelectorAll<HTMLButtonElement>('header button')).find(
      (button) => button.textContent.includes('Reload to update'),
    );
    expect(update).toBeDefined();
    expect(update?.tagName).toBe('BUTTON');
    update?.click();
    await fixture.whenStable();
    expect(ports.swUpdate.activations).toBe(1);
    expect(ports.reloads.count).toBe(1);
  });
});
