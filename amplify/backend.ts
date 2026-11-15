import { defineBackend } from '@aws-amplify/backend';

import { auth } from './auth/resource';
import { data } from './data/resource';

/**
 * The StudioQuest backend (AWS Amplify Gen 2). Region us-east-2 is set by the deploying
 * environment, not here.
 *
 * Local code only. No `ampx` command is run and nothing is synthesized or deployed in roadmap
 * phase 04. The function template in functions/_template is not imported until the Node 24
 * Lambda deployment is verified (gate G3, risk R-03).
 */
const backend = defineBackend({ auth, data });

// Password policy (ADR-0019, provisional): 12 characters minimum, no composition rules.
// defineAuth has no password policy option, so it is set on the generated user pool.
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
