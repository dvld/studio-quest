import type { LogContext, LogLevel, Logger } from '@studioquest/shared-kernel';

const WRITERS: Readonly<Record<LogLevel, 'debug' | 'info' | 'warn' | 'error'>> = {
  debug: 'debug',
  info: 'info',
  warn: 'warn',
  error: 'error',
};

/**
 * Writes log entries to the browser console. Messages are fixed event names and the context holds
 * identifiers and counts only (ENG-SEC-040). Nothing is sent over the network.
 */
export class ConsoleLogger implements Logger {
  public log(level: LogLevel, message: string, context?: LogContext): void {
    const line = `[studioquest] ${message}`;
    if (context === undefined) {
      console[WRITERS[level]](line);
    } else {
      console[WRITERS[level]](line, context);
    }
  }
}
