import { InjectionToken } from '@angular/core';
import type { IdGenerator, Logger } from '@studioquest/shared-kernel';

/** Ports from shared-kernel, bound to browser adapters in app.config.ts (ENG-ARC-009). */
export const LOGGER = new InjectionToken<Logger>('LOGGER');
export const ID_GENERATOR = new InjectionToken<IdGenerator>('ID_GENERATOR');

/** Reloads the page. A port so that applying an update is testable without a browser. */
export const RELOAD_PAGE = new InjectionToken<() => void>('RELOAD_PAGE');
