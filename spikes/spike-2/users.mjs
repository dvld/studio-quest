// Spike 2 test users. Run by the project owner with the sandbox profile (gate G3, G3-4):
//   AWS_PROFILE=studioquest-sandbox node spikes/spike-2/users.mjs create
//   AWS_PROFILE=studioquest-sandbox node spikes/spike-2/users.mjs delete
// Two synthetic users with random passwords. Their details are kept in spikes/spike-2/.local/,
// which is gitignored, so the test runs can sign in. Delete removes the users and the file.
import { execFileSync } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { localDir, outputs, password, users } from './lib.mjs';

const cfg = outputs();
const file = join(localDir, 'test-users.json');
const aws = (...args) =>
  execFileSync('aws', ['cognito-idp', ...args, '--region', cfg.region, '--user-pool-id', cfg.userPoolId, '--output', 'json'], {
    encoding: 'utf8',
  });

const command = process.argv[2];
if (command === 'create') {
  if (existsSync(file)) throw new Error('Test users already exist. Run delete first.');
  const created = [];
  for (const name of ['a', 'b']) {
    const email = `sq-spike2-${name}-${Date.now().toString(36)}@example.com`;
    const pw = password();
    aws('admin-create-user', `--username=${email}`, '--message-action=SUPPRESS', '--user-attributes', `Name=email,Value=${email}`, 'Name=email_verified,Value=true');
    // Recorded before the password is set, so delete also removes a user from a failed run.
    created.push({ name, email, password: pw });
    mkdirSync(localDir, { recursive: true });
    writeFileSync(file, `${JSON.stringify(created, null, 2)}\n`);
    chmodSync(file, 0o600);
    aws('admin-set-user-password', `--username=${email}`, `--password=${pw}`, '--permanent');
  }
  console.log(`Created ${String(created.length)} test users in ${cfg.userPoolId}. Details in spikes/spike-2/.local/ (gitignored).`);
} else if (command === 'delete') {
  for (const u of users()) {
    aws('admin-delete-user', `--username=${u.email}`);
    console.log(`Deleted ${u.email}`);
  }
  rmSync(file, { force: true });
} else {
  console.error('Usage: node spikes/spike-2/users.mjs create|delete');
  process.exit(2);
}
