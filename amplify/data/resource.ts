import { type ClientSchema, a, defineData } from '@aws-amplify/backend';
import { runtimeCheck } from '../functions/runtime-check/resource';

/**
 * Spike 2 schema (branch spike/phase-05-s2-appsync only, never merged).
 *
 * Models are readable by their owner only. No generated create, update or delete is allowed, so
 * every write goes through a custom mutation whose resolver runs one DynamoDB transaction with
 * conditions: idempotency by client IDs, version checks, a per-user counter and the single active
 * timer. The resolvers use the extra data source `ControlDS`, which is granted access to all four
 * tables in backend.ts.
 */
const write = (entry: string) => a.handler.custom({ dataSource: 'ControlDS', entry });

const schema = a.schema({
  Note: a
    .model({
      body: a.string().required(),
      version: a.integer().required(),
      lastOpId: a.string(),
      owner: a.string(),
      updatedAt: a.datetime(),
    })
    .secondaryIndexes((index) => [index('owner').sortKeys(['updatedAt']).queryField('notesByOwnerUpdated')])
    .authorization((allow) => [allow.owner().to(['read'])]),
  Project: a
    .model({
      name: a.string().required(),
      owner: a.string(),
    })
    .authorization((allow) => [allow.owner().to(['read'])]),
  TimerEvent: a
    .model({
      sessionId: a.string().required(),
      type: a.string().required(),
      wall: a.float().required(),
      mono: a.float().required(),
      deviceId: a.string().required(),
      seq: a.integer().required(),
      receivedAt: a.datetime(),
      owner: a.string(),
    })
    .authorization((allow) => [allow.owner().to(['read'])]),
  /** Counters, the active timer lock and idempotency markers. */
  Control: a
    .model({
      kind: a.string().required(),
      count: a.integer(),
      activeSessionId: a.string(),
      expiresAt: a.integer(),
      owner: a.string(),
    })
    .authorization((allow) => [allow.owner().to(['read'])]),

  WriteResult: a.customType({
    status: a.string().required(),
    version: a.integer(),
    detail: a.string(),
  }),

  syncCreateNote: a
    .mutation()
    .arguments({ id: a.id().required(), body: a.string().required(), opId: a.string().required() })
    .returns(a.ref('WriteResult'))
    .authorization((allow) => [allow.authenticated()])
    .handler(write('./create-note.js')),
  syncUpdateNote: a
    .mutation()
    .arguments({
      id: a.id().required(),
      body: a.string().required(),
      expectedVersion: a.integer().required(),
      opId: a.string().required(),
    })
    .returns(a.ref('WriteResult'))
    .authorization((allow) => [allow.authenticated()])
    .handler(write('./update-note.js')),
  syncCreateProject: a
    .mutation()
    .arguments({ id: a.id().required(), name: a.string().required() })
    .returns(a.ref('WriteResult'))
    .authorization((allow) => [allow.authenticated()])
    .handler(write('./create-project.js')),
  syncTimerEvent: a
    .mutation()
    .arguments({
      id: a.id().required(),
      sessionId: a.string().required(),
      type: a.string().required(),
      wall: a.float().required(),
      mono: a.float().required(),
      deviceId: a.string().required(),
      seq: a.integer().required(),
    })
    .returns(a.ref('WriteResult'))
    .authorization((allow) => [allow.authenticated()])
    .handler(write('./timer-event.js')),

  runtimeCheck: a
    .query()
    .returns(a.json())
    .authorization((allow) => [allow.authenticated()])
    .handler(a.handler.function(runtimeCheck)),
});

export type Schema = ClientSchema<typeof schema>;

export const data = defineData({
  schema,
  authorizationModes: {
    defaultAuthorizationMode: 'userPool',
  },
});
