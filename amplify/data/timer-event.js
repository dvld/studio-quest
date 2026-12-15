import { util } from '@aws-appsync/utils';

// Amplify names model tables <Model>-<apiId>-<environment>, and its pipeline puts both values in the stash.
const table = (ctx, model) => `${model}-${ctx.stash.awsAppsyncApiId}-${ctx.stash.amplifyApiEnvironmentName}`;

// Spike 2. Timer events with one active timer per user (EP-TMR). The event ID is the idempotency
// key. A start takes the user's lock, a stop releases it, pause and resume check it.
const TYPES = ['start', 'pause', 'resume', 'stop'];

export function request(ctx) {
  const { id, sessionId, type, wall, mono, deviceId, seq } = ctx.args;
  if (!TYPES.includes(type)) util.error('Unknown event type', 'VALIDATION_FAILED');
  if (id.length > 64 || sessionId.length > 64 || deviceId.length > 64) util.error('Input too long', 'VALIDATION_FAILED');
  const owner = `${ctx.identity.sub}::${ctx.identity.username}`;
  const now = util.time.nowISO8601();
  const lockKey = util.dynamodb.toMapValues({ id: `active-timer#${ctx.identity.sub}` });
  let lock;
  if (type === 'start') {
    lock = {
      table: table(ctx, 'Control'),
      operation: 'UpdateItem',
      key: lockKey,
      update: {
        expression: 'SET activeSessionId = :s, #kind = :kind, #owner = :owner, #typename = :typename, updatedAt = :now, createdAt = if_not_exists(createdAt, :now)',
        expressionNames: { '#kind': 'kind', '#owner': 'owner', '#typename': '__typename' },
        expressionValues: util.dynamodb.toMapValues({ ':s': sessionId, ':kind': 'active-timer', ':owner': owner, ':typename': 'Control', ':now': now }),
      },
      condition: {
        expression: 'attribute_not_exists(activeSessionId) OR activeSessionId = :s',
        expressionValues: util.dynamodb.toMapValues({ ':s': sessionId }),
      },
    };
  } else if (type === 'stop') {
    lock = {
      table: table(ctx, 'Control'),
      operation: 'UpdateItem',
      key: lockKey,
      update: { expression: 'REMOVE activeSessionId SET updatedAt = :now', expressionValues: util.dynamodb.toMapValues({ ':now': now }) },
      condition: { expression: 'activeSessionId = :s', expressionValues: util.dynamodb.toMapValues({ ':s': sessionId }) },
    };
  } else {
    lock = {
      table: table(ctx, 'Control'),
      operation: 'ConditionCheck',
      key: lockKey,
      condition: { expression: 'activeSessionId = :s', expressionValues: util.dynamodb.toMapValues({ ':s': sessionId }) },
    };
  }
  return {
    operation: 'TransactWriteItems',
    transactItems: [
      lock,
      {
        table: table(ctx, 'TimerEvent'),
        operation: 'PutItem',
        key: util.dynamodb.toMapValues({ id }),
        attributeValues: util.dynamodb.toMapValues({
          __typename: 'TimerEvent',
          sessionId,
          type,
          wall,
          mono,
          deviceId,
          seq,
          receivedAt: now,
          owner,
          createdAt: now,
          updatedAt: now,
        }),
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
    if (types[0] === 'ConditionalCheckFailed') {
      return ctx.args.type === 'start'
        ? { status: 'ACTIVE_TIMER_EXISTS', detail: 'another session is running' }
        : { status: 'VALIDATION_FAILED', detail: 'session is not the active one' };
    }
    util.error(ctx.error.message, ctx.error.type);
  }
  return { status: 'APPLIED' };
}
