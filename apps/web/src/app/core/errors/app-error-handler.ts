import { Injectable, inject, type ErrorHandler } from '@angular/core';

import { NotificationService } from '../notifications/notification.service';
import { ID_GENERATOR, LOGGER } from '../ports/app-ports';

const SAFE_NAME = /^[A-Za-z][A-Za-z0-9_$]{0,63}$/;
const SAFE_CODE = /^[A-Z][A-Z0-9_]{0,63}$/;

/** What may be logged about an error: its class name and a typed code. Never its message. */
export function describeError(error: unknown): { readonly name: string; readonly code?: string } {
  const name = error instanceof Error && SAFE_NAME.test(error.name) ? error.name : 'Error';
  if (typeof error === 'object' && error !== null && 'code' in error) {
    const code = error.code;
    if (typeof code === 'string' && SAFE_CODE.test(code)) return { name, code };
  }
  return { name };
}

/**
 * The application-wide error handler. It logs a redacted entry and shows a notification with a
 * reference the engineer can quote. Error messages and stacks can contain names, notes or other
 * content, so neither is logged (ENG-SEC-040). Errors are never swallowed (ENG-NG-060).
 */
@Injectable()
export class AppErrorHandler implements ErrorHandler {
  private readonly logger = inject(LOGGER);
  private readonly ids = inject(ID_GENERATOR);
  private readonly notifications = inject(NotificationService);

  public handleError(error: unknown): void {
    const reference = this.ids.next().slice(0, 8);
    this.logger.log('error', 'unhandled_error', { ...describeError(error), reference });
    this.notifications.show(
      'error',
      `Something went wrong. Reload the page if the problem continues. Reference: ${reference}.`,
    );
  }
}
