import { ErrorHandler } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { NotificationService } from '../notifications/notification.service';
import { createTestPorts, type TestPorts } from '../testing/provide-test-ports';
import { AppErrorHandler, describeError } from './app-error-handler';

function create(): { readonly ports: TestPorts; readonly handler: ErrorHandler } {
  TestBed.resetTestingModule();
  const ports = createTestPorts();
  TestBed.configureTestingModule({
    providers: [...ports.providers, { provide: ErrorHandler, useClass: AppErrorHandler }],
  });
  return { ports, handler: TestBed.inject(ErrorHandler) };
}

describe('ENG-SEC-040: global error handler', () => {
  it('is the application ErrorHandler', () => {
    expect(create().handler).toBeInstanceOf(AppErrorHandler);
  });

  it('logs the error class and a reference, and never the message or stack', () => {
    const { ports, handler } = create();
    handler.handleError(new TypeError('Client Alice Smith, alice@example.com owes 500 EUR'));
    expect(ports.logger.entries).toEqual([
      {
        level: 'error',
        message: 'unhandled_error',
        context: { name: 'TypeError', reference: 'test-1' },
      },
    ]);
    const logged = JSON.stringify(ports.logger.entries);
    for (const secret of ['Alice', 'alice@example.com', '500', 'owes']) {
      expect(logged).not.toContain(secret);
    }
  });

  it('shows an error notification with the same reference, without the message', () => {
    const { handler } = create();
    handler.handleError(new Error('Private client note'));
    const [shown] = TestBed.inject(NotificationService).assertive();
    expect(shown?.severity).toBe('error');
    expect(shown?.text).toContain('Reference: test-1');
    expect(shown?.text).not.toContain('Private client note');
  });

  it('logs a typed error code when it has a safe shape', () => {
    const { ports, handler } = create();
    handler.handleError(Object.assign(new Error('x'), { code: 'NETWORK_FAILURE' }));
    expect(ports.logger.entries[0]?.context).toMatchObject({ code: 'NETWORK_FAILURE' });
  });

  it('handles values that are not errors without logging their content', () => {
    const { ports, handler } = create();
    handler.handleError('a secret note typed by the engineer');
    handler.handleError(null);
    handler.handleError({ message: 'client name' });
    expect(ports.logger.entries).toHaveLength(3);
    expect(JSON.stringify(ports.logger.entries)).not.toMatch(/secret|client name/);
  });

  it('keeps every error visible: each one logs and notifies', () => {
    const { ports, handler } = create();
    handler.handleError(new Error('a'));
    handler.handleError(new Error('b'));
    expect(ports.logger.entries).toHaveLength(2);
    expect(TestBed.inject(NotificationService).assertive()).toHaveLength(2);
  });
});

describe('ENG-SEC-040: describeError', () => {
  it('falls back to Error for unsafe names and ignores unsafe codes', () => {
    expect(describeError(Object.assign(new Error('m'), { name: 'Alice Smith' }))).toEqual({
      name: 'Error',
    });
    expect(describeError(Object.assign(new Error('m'), { code: 'alice@example.com' }))).toEqual({
      name: 'Error',
    });
    expect(describeError(Object.assign(new Error('m'), { code: 42 }))).toEqual({ name: 'Error' });
  });

  it('keeps the class name of an error subclass', () => {
    class SyncFailure extends Error {
      public constructor() {
        super('details');
        this.name = 'SyncFailure';
      }
    }
    expect(describeError(new SyncFailure())).toEqual({ name: 'SyncFailure' });
  });
});
