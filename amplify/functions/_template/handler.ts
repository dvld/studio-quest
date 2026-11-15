/**
 * Template handler. Handlers are thin: parse and validate the input, call a library in libs/*,
 * and map the result to a response with a typed error code (ENG-ARC-010). Business rules never
 * live here. A real handler takes the event as `unknown` and validates it before use.
 *
 * Logs carry identifiers and counts only, never personal data, tokens or note content
 * (ENG-SEC-040).
 */
export const handler = (): Promise<{ readonly ok: boolean }> => Promise.resolve({ ok: true });
