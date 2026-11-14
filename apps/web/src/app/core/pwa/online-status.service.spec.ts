import { TestBed } from '@angular/core/testing';

import { NotificationService } from '../notifications/notification.service';
import { createTestPorts } from '../testing/provide-test-ports';
import { OnlineStatusService } from './online-status.service';

function setNavigatorOnline(isOnline: boolean): void {
  vi.spyOn(window.navigator, 'onLine', 'get').mockReturnValue(isOnline);
}

function create(): {
  readonly service: OnlineStatusService;
  readonly notices: NotificationService;
} {
  TestBed.resetTestingModule();
  TestBed.configureTestingModule({ providers: createTestPorts().providers });
  return {
    service: TestBed.inject(OnlineStatusService),
    notices: TestBed.inject(NotificationService),
  };
}

describe('ENG-A11Y-020: online status', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('starts online without announcing anything', () => {
    setNavigatorOnline(true);
    const { service, notices } = create();
    expect(service.isOnline()).toBe(true);
    expect(notices.all()).toEqual([]);
  });

  it('announces when the app starts offline', () => {
    setNavigatorOnline(false);
    const { service, notices } = create();
    expect(service.isOnline()).toBe(false);
    expect(notices.polite()[0]?.text).toContain('You are offline');
  });

  it('announces going offline and coming back, once for each change', () => {
    setNavigatorOnline(true);
    const { service, notices } = create();
    window.dispatchEvent(new Event('offline'));
    window.dispatchEvent(new Event('offline'));
    expect(service.isOnline()).toBe(false);
    expect(notices.all()).toHaveLength(1);
    window.dispatchEvent(new Event('online'));
    expect(service.isOnline()).toBe(true);
    expect(notices.all().map((item) => item.severity)).toEqual(['info', 'success']);
    expect(notices.all()[1]?.text).toBe('You are back online.');
  });

  it('stops listening when the application is destroyed', () => {
    setNavigatorOnline(true);
    const { service, notices } = create();
    TestBed.resetTestingModule();
    window.dispatchEvent(new Event('offline'));
    expect(service.isOnline()).toBe(true);
    expect(notices.all()).toEqual([]);
  });
});
