import { defineBackend } from '@aws-amplify/backend';
import { Stack, Tags } from 'aws-cdk-lib';
import { PolicyStatement } from 'aws-cdk-lib/aws-iam';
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
const control = backend.data.resources.tables['Control'];
if (!control) throw new Error('Spike 2: the Control table is missing');
const controlDs = backend.data.addDynamoDbDataSource('ControlDS', control);
// The resolvers derive table names from the API ID (<Model>-<apiId>-NONE in a sandbox). The grant
// uses the same names as ARNs, so it does not reference the nested table stacks: passing table
// tokens into the API caused a circular dependency on the first deployment.
const dataStack = Stack.of(backend.data.resources.graphqlApi);
const apiId = backend.data.resources.graphqlApi.apiId;
controlDs.grantPrincipal.addToPrincipalPolicy(
  new PolicyStatement({
    actions: ['dynamodb:GetItem', 'dynamodb:PutItem', 'dynamodb:UpdateItem', 'dynamodb:ConditionCheckItem'],
    resources: ['Note', 'Project', 'TimerEvent', 'Control'].map(
      (model) => `arn:aws:dynamodb:${dataStack.region}:${dataStack.account}:table/${model}-${apiId}-NONE`,
    ),
  }),
);

// Configuration as data: the Free project limit and the idempotency retention.
backend.data.resources.cfnResources.cfnGraphqlApi.environmentVariables = {
  FREE_PROJECT_LIMIT: '3',
  IDEMPOTENCY_RETENTION_SECONDS: String(90 * 24 * 60 * 60),
};

// Idempotency markers expire through DynamoDB time to live.
const controlTable = backend.data.resources.cfnResources.amplifyDynamoDbTables['Control'];
if (controlTable) controlTable.timeToLiveAttribute = { attributeName: 'expiresAt', enabled: true };
