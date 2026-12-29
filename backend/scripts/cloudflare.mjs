import { readFileSync, lstatSync, writeFileSync, unlinkSync } from 'node:fs';
import { createHash, randomUUID } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { homedir } from 'node:os';
import { parseEnv } from 'node:util';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const root = fileURLToPath(new URL('..', import.meta.url));
const zeroId = '00000000000000000000000000000000';
const blockedAccountHashes = new Set(['b199920144a98fbd05b1c978641edb6b5e55f7683de05ee10b9bb70f708cda84']);
const sha256Hex = value => createHash('sha256').update(String(value)).digest('hex');
const isBlockedAccount = (accountId, policy) => {
  if (!accountId || accountId === zeroId) return true;
  const digest = sha256Hex(accountId);
  return blockedAccountHashes.has(digest) ||
    Boolean(policy?.blockedAccountHashes?.includes(digest)) ||
    Boolean(policy?.blockedAccountIds?.includes(accountId));
};
const oldServiceHashes = new Set(['8fb3a0c0a73d87171df4e380ca4b3456d4be011cff412733419f6dada7665b42', '748af9c5ea84cbcbb8b1a809a62eb13c22a8a84d02337752a6eaf663a75eb2b8']);
const targets = ['account-gateway', 'lookup-gateway', 'account-entry', 'lookup-entry'];

export function readToken(file) {
  const resolvedFile = typeof file === 'string' && file.startsWith('~/')
    ? resolve(homedir(), file.slice(2))
    : file;
  let stat;
  try { stat = lstatSync(resolvedFile); } catch { throw new Error('Configure the explicit Cloudflare credential file first (mode 0600); global credentials are never used.'); }
  if (!stat.isFile() || (stat.mode & 0o077) || stat.uid !== process.getuid()) {
    throw new Error('The token file must be a regular file owned by you with mode 0600.');
  }
  const values = parseEnv(readFileSync(resolvedFile, 'utf8'));
  if (Object.keys(values).some(key => key !== 'CLOUDFLARE_API_TOKEN')) throw new Error('Only CLOUDFLARE_API_TOKEN belongs in the token file.');
  const token = values.CLOUDFLARE_API_TOKEN;
  if (!token || /\s/.test(token)) throw new Error('Configure a nonempty Cloudflare API token in the private token file.');
  return token;
}

export function isolatedEnvironment(env, token, accountId) {
  const clean = Object.fromEntries(Object.entries(env).filter(([key]) => !/^(CF_|CLOUDFLARE_|WRANGLER_)/.test(key)));
  return { ...clean, CLOUDFLARE_API_TOKEN: token, CLOUDFLARE_ACCOUNT_ID: accountId,
    CLOUDFLARE_LOAD_DEV_VARS_FROM_DOT_ENV: 'false', WRANGLER_SEND_METRICS: 'false', CI: 'true' };
}

export async function apiGet(path, token, request = fetch) {
  let response, body;
  try {
    response = await request(`https://api.cloudflare.com/client/v4/${path}`, {
      headers: { Authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(20000), redirect: 'error',
    });
    body = await response.json();
  } catch { throw new Error(`Cloudflare GET ${path.split('/')[0]} failed; no write was attempted.`); }
  // Do not echo remote error bodies or credentials into terminal logs.
  if (!response.ok || body.success !== true) throw new Error(`Cloudflare GET ${path.split('/')[0]}: HTTP ${response.status}. Check token permissions.`);
  return body;
}

export async function verifyIdentity(policy, token, get = apiGet) {
  const { accountId, expectedEmail } = policy;
  if (!/^[a-f0-9]{32}$/.test(accountId ?? '') || isBlockedAccount(accountId, policy)) {
    throw new Error('Missing or forbidden target account ID.');
  }
  if (!expectedEmail || policy.identityHash !== sha256Hex(`${expectedEmail}:${accountId}`)) {
    throw new Error('Unexpected personal Cloudflare identity policy.');
  }
  const user = (await get('user', token)).result;
  if (user?.email?.toLowerCase() !== policy.expectedEmail) throw new Error('Cloudflare user email does not match the pinned personal identity.');
  for (let page = 1; page <= 100; page++) {
    const memberships = await get(`memberships?per_page=50&page=${page}`, token);
    if (memberships.result?.some(m => m.status === 'accepted' && m.account?.id === accountId)) {
      return { email: policy.expectedEmail, accountId };
    }
    if (page >= (memberships.result_info?.total_pages ?? 1)) break;
  }
  throw new Error('No active membership in the explicitly selected Cloudflare account.');
}

export function deploymentArgs(target, config, accountId) {
  if (!targets.includes(target)) throw new Error('Unknown Cloudflare deployment target.');
  if (!accountId || config.account_id !== accountId || isBlockedAccount(accountId)) {
    throw new Error('Deployment config must pin the verified personal account ID.');
  }
  if (config.env && Object.keys(config.env).length) throw new Error('Named environments are not supported by this gateway deployment entry.');
  const expectedName = target.startsWith('lookup') ? 'rememberme-lookup' : target.endsWith('gateway') ? 'rememberme-account' : 'rememberme';
  if (config.name !== expectedName) throw new Error('Unexpected deployment resource name.');
  if (target.endsWith('gateway')) {
    if (config.vpc_services?.length !== 1 || config.vpc_services.some(s =>
      !/^[a-f0-9-]{36}$/.test(s.service_id ?? '') || /^0+-0+-0+-0+-0+$/.test(s.service_id) || oldServiceHashes.has(sha256Hex(s.service_id)))) {
      throw new Error('Replace the old/placeholder VPC service with the verified personal service before deployment.');
    }
    return ['deploy', '--config', `${target}/wrangler.jsonc`];
  }
  return ['pages', 'deploy', `${target}/public`, '--project-name', config.name, '--branch', 'main', '--config', `${target}/wrangler.jsonc`];
}

export function readPolicy(file = resolve(homedir(), '.config/naijoug/rememberme-cloudflare.json')) {
  const pins = JSON.parse(readFileSync(resolve(root, 'deploy/cloudflare-account.json'), 'utf8'));
  let local;
  try {
    const stat = lstatSync(file);
    if (!stat.isFile() || stat.uid !== process.getuid() || (stat.mode & 0o077)) throw new Error();
    local = JSON.parse(readFileSync(file, 'utf8'));
  } catch {
    throw new Error('Configure the private Remember Me Cloudflare account file (mode 0600).');
  }
  const { expectedEmail, accountId, lookupServiceId } = local;
  return { ...pins, expectedEmail, accountId, lookupServiceId };
}

export function bindTemplate(target, template, policy) {
  if (!targets.includes(target) || template.account_id !== zeroId) {
    throw new Error('Only an unbound project template may be deployed.');
  }
  const config = { ...template, account_id: policy.accountId };
  if (target === 'lookup-gateway') {
    const service = template.vpc_services?.[0];
    if (template.vpc_services?.length !== 1 || service?.binding !== 'LOOKUP_SERVICE' ||
        service.service_id !== '00000000-0000-0000-0000-000000000000' ||
        !policy.lookupServiceId || sha256Hex(policy.lookupServiceId) !== policy.lookupServiceHash) {
      throw new Error('Missing or incorrect pinned lookup service.');
    }
    config.vpc_services = [{ ...service, service_id: policy.lookupServiceId }];
  } else if (target === 'account-gateway' || template.vpc_services) {
    throw new Error('No approved private binding for this target.');
  }
  return config;
}

// Keep relative asset and entrypoint resolution identical to the checked-in template.
export function withPrivateConfig(directory, config, run) {
  const path = resolve(directory, `.rememberme-${randomUUID()}.jsonc`);
  writeFileSync(path, JSON.stringify(config), { mode: 0o600, flag: 'wx' });
  try { return run(path); } finally { unlinkSync(path); }
}

export async function main(args = process.argv.slice(2)) {
  const [command, target, ...extra] = args;
  if (!['check', 'deploy'].includes(command) || extra.length || (command === 'check' && target) || (command === 'deploy' && !targets.includes(target))) {
    throw new Error('Usage: node scripts/cloudflare.mjs check | deploy <account-gateway|lookup-gateway|account-entry|lookup-entry>');
  }
  const policy = readPolicy();
  const token = readToken('~/Workspace/naijoug/.cloudflare/credentials.env');
  const identity = await verifyIdentity(policy, token);
  console.log('Verified the pinned personal Cloudflare account and active membership.');
  if (command === 'check') return;
  const template = JSON.parse(readFileSync(resolve(root, target, 'wrangler.jsonc'), 'utf8'));
  const config = bindTemplate(target, template, policy);
  const wranglerArgs = deploymentArgs(target, config, identity.accountId);
  for (const service of config.vpc_services ?? []) {
    await apiGet(`accounts/${identity.accountId}/connectivity/directory/services/${service.service_id}`, token);
  }
  withPrivateConfig(resolve(root, target), config, path => {
    wranglerArgs[wranglerArgs.indexOf('--config') + 1] = path;
    const child = spawnSync(process.execPath, [resolve(root, 'node_modules/wrangler/bin/wrangler.js'), ...wranglerArgs], {
      cwd: root, env: isolatedEnvironment(process.env, token, identity.accountId), stdio: 'pipe',
    });
    if (child.error || child.status !== 0) throw new Error('Cloudflare deployment failed.');
    console.log(`Deployed ${target}.`);
  });
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch(error => { console.error(error.message); process.exitCode = 1; });
}
