import { TestBed } from '@angular/core/testing';

import { createTestPorts } from '../testing/provide-test-ports';
import { MAX_NOTIFICATIONS, NotificationService } from './notification.service';

function create(): NotificationService {
  TestBed.resetTestingModule();
  TestBed.configureTestingModule({ providers: createTestPorts().providers });
  return TestBed.inject(NotificationService);
}

describe('ENG-A11Y-005: notification service', () => {
  it('announces errors assertively and everything else politely', () => {
    const service = create();
    service.show('info', 'Saved a note');
    service.show('success', 'Exported');
    service.show('error', 'Failed');
    expect(service.polite().map((item) => item.text)).toEqual(['Saved a note', 'Exported']);
    expect(service.assertive().map((item) => item.text)).toEqual(['Failed']);
  });

  it('uses the ID generator port, so identifiers are deterministic in tests', () => {
    const service = create();
    expect(service.show('info', 'a')).toBe('test-1');
    expect(service.show('info', 'b')).toBe('test-2');
  });

  it('dismisses one notification and keeps the others', () => {
    const service = create();
    const first = service.show('info', 'a');
    service.show('info', 'b');
    service.dismiss(first);
    expect(service.all().map((item) => item.text)).toEqual(['b']);
    service.dismiss('missing');
    expect(service.all()).toHaveLength(1);
  });

  it('keeps only the newest notifications, and never times out', () => {
    const service = create();
    for (let index = 1; index <= MAX_NOTIFICATIONS + 2; index += 1) {
      service.show('info', `message ${String(index)}`);
    }
    expect(service.all()).toHaveLength(MAX_NOTIFICATIONS);
    expect(service.all()[0]?.text).toBe('message 3');
  });
});
