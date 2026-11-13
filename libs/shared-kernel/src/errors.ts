/** Typed error codes returned by the backend for expected failures (ENG-BE-010, ENG-BE-011). */
export const ERROR_CODES = [
  'ENTITLEMENT_EXCEEDED',
  'CAPABILITY_NOT_ALLOWED',
  'STALE_VERSION',
  'DUPLICATE_OPERATION',
  'ACTIVE_TIMER_EXISTS',
  'VALIDATION_FAILED',
  'NOT_FOUND',
  'FORBIDDEN',
] as const;

export type ErrorCode = (typeof ERROR_CODES)[number];

export function isErrorCode(value: unknown): value is ErrorCode {
  return ERROR_CODES.some((code) => code === value);
}
