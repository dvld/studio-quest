import * as v from 'valibot';
import { err, ok, type Result } from './result';

export interface ValidationIssue {
  readonly path: string;
  readonly message: string;
}

/**
 * Turns untrusted input into a typed value or a list of issues (ENG-TS-012, ADR-0018).
 * A schema is the single source of truth for both the type and the check.
 */
export function parseUnknown<TSchema extends v.GenericSchema>(
  schema: TSchema,
  input: unknown,
): Result<v.InferOutput<TSchema>, readonly ValidationIssue[]> {
  const parsed = v.safeParse(schema, input);
  if (parsed.success) {
    return ok(parsed.output);
  }
  return err(
    parsed.issues.map((issue) => ({
      path: (issue.path ?? []).map((item) => String(item.key)).join('.'),
      message: issue.message,
    })),
  );
}
