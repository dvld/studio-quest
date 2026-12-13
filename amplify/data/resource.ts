import { type ClientSchema, a, defineData } from '@aws-amplify/backend';

/**
 * Placeholder data schema. It exists so the backend type-checks end to end. It is never deployed
 * and is replaced by the real schema in the data modeling roadmap phase (Phase 06).
 *
 * Authorization is default-deny: the only rule is owner access, through Cognito user pools
 * (EP-AUTH). There is no API key and no public or guest access.
 */
const schema = a.schema({
  Placeholder: a
    .model({
      label: a.string().required(),
    })
    .authorization((allow) => [allow.owner()]),
});

export type Schema = ClientSchema<typeof schema>;

export const data = defineData({
  schema,
  authorizationModes: {
    defaultAuthorizationMode: 'userPool',
  },
});
