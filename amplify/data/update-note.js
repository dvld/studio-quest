import { util } from '@aws-appsync/utils';

// Amplify names model tables <Model>-<apiId>-<environment>, and its pipeline puts both values in the stash.
const table = (ctx, model) => `${model}-${ctx.stash.awsAppsyncApiId}-${ctx.stash.amplifyApiEnvironmentName}`;

// Spike 2. A version-conditional update and its idempotency marker in one transaction. The owner
// is part of the condition, so another user's note is never changed.
export function request(ctx) {
  const { id, body, expectedVersion, opId } = ctx.args;
  if (id.length > 64 || opId.length > 64 || body.length > 10000) util.error('Input too long', 'VALIDATION_FAILED');
  const owner = `${ctx.identity.sub}::${ctx.identity.username}`;
  const now = util.time.nowISO8601();
  const expiresAt = util.time.nowEpochSeconds() + Number(ctx.env.IDEMPOTENCY_RETENTION_SECONDS);
  return {
    operation: 'TransactWriteItems',
    transactItems: [
      {
        table: table(ctx, 'Note'),
        operation: 'UpdateItem',
        key: util.dynamodb.toMapValues({ id }),
        update: {
          expression: 'SET #body = :body, #version = #version + :one, lastOpId = :opId, updatedAt = :now',
          expressionNames: { '#body': 'body', '#version': 'version' },
          expressionValues: util.dynamodb.toMapValues({ ':body': body, ':one': 1, ':opId': opId, ':now': now }),
        },
        condition: {
          expression: '#version = :expected AND #owner = :owner',
          expressionNames: { '#version': 'version', '#owner': 'owner' },
          expressionValues: util.dynamodb.toMapValues({ ':expected': expectedVersion, ':owner': owner }),
        },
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
    if (types[0] === 'ConditionalCheckFailed') return { status: 'STALE_VERSION', detail: 'version or owner did not match' };
    util.error(ctx.error.message, ctx.error.type);
  }
  return { status: 'APPLIED', version: ctx.args.expectedVersion + 1 };
}
