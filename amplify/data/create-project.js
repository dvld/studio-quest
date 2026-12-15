import { util } from '@aws-appsync/utils';

// Amplify names model tables <Model>-<apiId>-<environment>, and its pipeline puts both values in the stash.
const table = (ctx, model) => `${model}-${ctx.stash.awsAppsyncApiId}-${ctx.stash.amplifyApiEnvironmentName}`;

// Spike 2. A project creation and a per-user counter with a limit in one transaction (EP-CNT).
// The limit is configuration (an API environment variable), never a client argument.
export function request(ctx) {
  const { id, name } = ctx.args;
  if (id.length > 64 || name.length > 200) util.error('Input too long', 'VALIDATION_FAILED');
  const owner = `${ctx.identity.sub}::${ctx.identity.username}`;
  const now = util.time.nowISO8601();
  const limit = Number(ctx.env.FREE_PROJECT_LIMIT);
  return {
    operation: 'TransactWriteItems',
    transactItems: [
      {
        table: table(ctx, 'Control'),
        operation: 'UpdateItem',
        key: util.dynamodb.toMapValues({ id: `counter#projects#${ctx.identity.sub}` }),
        update: {
          expression:
            'SET #count = if_not_exists(#count, :zero) + :one, #kind = :kind, #owner = :owner, #typename = :typename, updatedAt = :now, createdAt = if_not_exists(createdAt, :now)',
          expressionNames: { '#count': 'count', '#kind': 'kind', '#owner': 'owner', '#typename': '__typename' },
          expressionValues: util.dynamodb.toMapValues({
            ':zero': 0,
            ':one': 1,
            ':kind': 'counter',
            ':owner': owner,
            ':typename': 'Control',
            ':now': now,
          }),
        },
        condition: {
          expression: 'attribute_not_exists(#count) OR #count < :limit',
          expressionNames: { '#count': 'count' },
          expressionValues: util.dynamodb.toMapValues({ ':limit': limit }),
        },
      },
      {
        table: table(ctx, 'Project'),
        operation: 'PutItem',
        key: util.dynamodb.toMapValues({ id }),
        attributeValues: util.dynamodb.toMapValues({ __typename: 'Project', name, owner, createdAt: now, updatedAt: now }),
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
    // The project ID is the idempotency key: a retry finds the project already there.
    if (types[1] === 'ConditionalCheckFailed') return { status: 'DUPLICATE_OPERATION', detail: types.join(',') };
    if (types[0] === 'ConditionalCheckFailed') return { status: 'ENTITLEMENT_EXCEEDED', detail: 'project limit reached' };
    util.error(ctx.error.message, ctx.error.type);
  }
  return { status: 'APPLIED' };
}
