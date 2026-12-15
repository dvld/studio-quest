import { util } from '@aws-appsync/utils';

// Amplify names model tables <Model>-<apiId>-<environment>, and its pipeline puts both values in the stash.
const table = (ctx, model) => `${model}-${ctx.stash.awsAppsyncApiId}-${ctx.stash.amplifyApiEnvironmentName}`;

// Spike 2. Create a note and its idempotency marker in one transaction.
export function request(ctx) {
  const { id, body, opId } = ctx.args;
  if (id.length > 64 || opId.length > 64 || body.length > 10000) util.error('Input too long', 'VALIDATION_FAILED');
  const owner = `${ctx.identity.sub}::${ctx.identity.username}`;
  const now = util.time.nowISO8601();
  const expiresAt = util.time.nowEpochSeconds() + Number(ctx.env.IDEMPOTENCY_RETENTION_SECONDS);
  return {
    operation: 'TransactWriteItems',
    transactItems: [
      {
        table: table(ctx, 'Note'),
        operation: 'PutItem',
        key: util.dynamodb.toMapValues({ id }),
        attributeValues: util.dynamodb.toMapValues({
          __typename: 'Note',
          body,
          version: 1,
          lastOpId: opId,
          owner,
          createdAt: now,
          updatedAt: now,
        }),
        condition: { expression: 'attribute_not_exists(id)' },
      },
      {
        table: table(ctx, 'Control'),
        operation: 'PutItem',
        key: util.dynamodb.toMapValues({ id: `op#${opId}` }),
        attributeValues: util.dynamodb.toMapValues({ __typename: 'Control', kind: 'op', owner, expiresAt, createdAt: now, updatedAt: now }),
        condition: { expression: 'attribute_not_exists(id)' },
      },
    ],
  };
}

export function response(ctx) {
  if (ctx.error) {
    const reasons = (ctx.result && ctx.result.cancellationReasons) || [];
    const types = reasons.map((r) => r.type);
    if (types.includes('TransactionConflict') || types.includes('ThrottlingError')) return { status: 'RETRY', detail: types.join(',') };
    if (types[1] === 'ConditionalCheckFailed') return { status: 'DUPLICATE_OPERATION', detail: types.join(',') };
    if (types[0] === 'ConditionalCheckFailed') return { status: 'VALIDATION_FAILED', detail: 'id already used by another operation' };
    util.error(ctx.error.message, ctx.error.type);
  }
  return { status: 'APPLIED', version: 1 };
}
