import { defineBackend } from '@aws-amplify/backend';
import { Tags } from 'aws-cdk-lib';
import { auth } from './auth/resource';
import { data } from './data/resource';
import { runtimeCheck } from './functions/runtime-check/resource';

/**
 * Spike 2 backend (branch spike/phase-05-s2-appsync only, never merged). Deployed only to the
 * developer sandbox approved at gate G3, in us-east-2, with the studioquest-sandbox profile.
 */
const backend = defineBackend({ auth, data, runtimeCheck });

// Every resource carries the project and environment tags (gate G3, ENG-BE-032).
Tags.of(backend.stack).add('project', 'studioquest');
Tags.of(backend.stack).add('environment', 'sandbox');

// Password policy (ADR-0019, provisional): 12 characters minimum, no composition rules.
backend.auth.resources.cfnResources.cfnUserPool.policies = {
  passwordPolicy: {
    minimumLength: 12,
    requireLowercase: false,
    requireUppercase: false,
    requireNumbers: false,
    requireSymbols: false,
    temporaryPasswordValidityDays: 3,
  },
};
// Spike only: the test scripts sign in with USER_PASSWORD_AUTH over TLS. The app uses SRP.
backend.auth.resources.cfnResources.cfnUserPoolClient.explicitAuthFlows = [
  'ALLOW_USER_SRP_AUTH',
  'ALLOW_REFRESH_TOKEN_AUTH',
  'ALLOW_USER_PASSWORD_AUTH',
];

// One extra data source for the write resolvers, allowed to run transactions across the four
// tables. Amplify's own model data sources can each reach only their own table (Q10).
const tables = backend.data.resources.tables;
const control = tables['Control'];
const note = tables['Note'];
const project = tables['Project'];
const timer = tables['TimerEvent'];
if (!control || !note || !project || !timer) throw new Error('Spike 2: expected model tables are missing');
const controlDs = backend.data.addDynamoDbDataSource('ControlDS', control);
for (const table of [note, project, timer]) table.grantReadWriteData(controlDs.grantPrincipal);

// Configuration as data: table names, the Free project limit and the idempotency retention.
backend.data.resources.cfnResources.cfnGraphqlApi.environmentVariables = {
  NOTE_TABLE: note.tableName,
  PROJECT_TABLE: project.tableName,
  TIMER_TABLE: timer.tableName,
  CONTROL_TABLE: control.tableName,
  FREE_PROJECT_LIMIT: '3',
  IDEMPOTENCY_RETENTION_SECONDS: String(90 * 24 * 60 * 60),
};

// Idempotency markers expire through DynamoDB time to live.
const controlTable = backend.data.resources.cfnResources.amplifyDynamoDbTables['Control'];
if (controlTable) controlTable.timeToLiveAttribute = { attributeName: 'expiresAt', enabled: true };
