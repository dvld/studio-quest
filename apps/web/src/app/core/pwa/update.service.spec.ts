import { TestBed } from '@angular/core/testing';
import type { VersionEvent } from '@angular/service-worker';

import { NotificationService } from '../notifications/notification.service';
import { createTestPorts, type TestPorts } from '../testing/provide-test-ports';
import { UpdateService } from './update.service';

function create(isEnabled = true): { readonly ports: TestPorts; readonly service: UpdateService } {
  TestBed.resetTestingModule();
  const ports = createTestPorts();
  ports.swUpdate.isEnabled = isEnabled;
  TestBed.configureTestingModule({ providers: ports.providers });
  return { ports, service: TestBed.inject(UpdateService) };
}

const versionReady: VersionEvent = {
  type: 'VERSION_READY',
  currentVersion: { hash: 'a' },
  latestVersion: { hash: 'b' },
};

describe('ENG-A11Y-020: update service', () => {
  it('starts with no update available and does nothing when the service worker is off', () => {
    const { ports, service } = create(false);
    ports.swUpdate.versionUpdates.next(versionReady);
    expect(service.updateAvailable()).toBe(false);
    expect(TestBed.inject(NotificationService).all()).toEqual([]);
  });

  it('announces a ready version politely and exposes it as a signal', () => {
    const { ports, service } = create();
    expect(service.updateAvailable()).toBe(false);
    ports.swUpdate.versionUpdates.next(versionReady);
    expect(service.updateAvailable()).toBe(true);
    const [notice] = TestBed.inject(NotificationService).polite();
    expect(notice?.text).toContain('new version');
    expect(notice?.text).toContain('Reload to update');
  });

  it('ignores events that are not a ready version', () => {
    const { ports, service } = create();
    ports.swUpdate.versionUpdates.next({ type: 'NO_NEW_VERSION_DETECTED', version: { hash: 'a' } });
    ports.swUpdate.versionUpdates.next({
      type: 'VERSION_DETECTED',
      version: { hash: 'b' },
    });
    expect(service.updateAvailable()).toBe(false);
  });

  it('never reloads by itself', () => {
    const { ports } = create();
    ports.swUpdate.versionUpdates.next(versionReady);
    expect(ports.reloads.count).toBe(0);
    expect(ports.swUpdate.activations).toBe(0);
  });

  it('activates the new version and reloads only when asked', async () => {
    const { ports, service } = create();
    ports.swUpdate.versionUpdates.next(versionReady);
    await service.applyUpdate();
    expect(ports.swUpdate.activations).toBe(1);
    expect(ports.reloads.count).toBe(1);
  });

  it('asks for a reload, as an error, when the worker reports an unrecoverable state', () => {
    const { ports, service } = create();
    ports.swUpdate.unrecoverable.next({ type: 'UNRECOVERABLE_STATE', reason: 'hash mismatch' });
    expect(service.updateAvailable()).toBe(true);
    expect(TestBed.inject(NotificationService).assertive()).toHaveLength(1);
  });
});
