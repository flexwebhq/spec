// Checks the identity schemas (schemas/identity) beyond metaschema validity: table constraints and
// instances they must reject.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import Ajv2020 from 'ajv/dist/2020.js';
import addFormats from 'ajv-formats';

const dir = (path) => fileURLToPath(new URL(`../${path}/`, import.meta.url));
const read = (file) => JSON.parse(readFileSync(file, 'utf8'));

const schemas = Object.fromEntries(
  readdirSync(dir('schemas/identity'))
    .filter((f) => f.endsWith('.json'))
    .map((f) => [f.replace('.json', ''), read(dir('schemas/identity') + f)]),
);
const ajv = new Ajv2020({ strict: true, strictTypes: false, allErrors: true });
addFormats(ajv);
ajv.addKeyword({ keyword: 'x-flexweb-table', schemaType: 'object' });
Object.values(schemas).forEach((s) => ajv.addSchema(s));
readdirSync(dir('schemas/common'))
  .filter((f) => f.endsWith('.json'))
  .forEach((f) => ajv.addSchema(read(dir('schemas/common') + f)));
const valid = (name, instance) => ajv.getSchema(schemas[name].$id)(instance);
const table = (name) => schemas[name]['x-flexweb-table'];
const example = (name, i, change) => {
  const copy = structuredClone(schemas[name].examples[i]);
  change(copy);
  return copy;
};

test('site_users: email and username unique per site, phone never unique', () => {
  const t = table('site-user');
  assert.deepEqual(t.unique, [['site_id', 'email'], ['site_id', 'username']]);
  assert.ok(t.indexes.some((cols) => cols.join() === 'site_id,phone'));
  assert.deepEqual(t.platformOnly, ['person_key']);
});

test('phone_channels: a number is never unique across users', () => {
  const t = table('phone-channel');
  assert.ok(t.unique.every((cols) => cols.includes('site_user_id')));
  const [a, b] = schemas['phone-channel'].examples;
  assert.equal(a.phone, b.phone);
  assert.notEqual(a.site_user_id, b.site_user_id);
});

test('person_key and platform records are platform only, credentials internal', () => {
  assert.equal(table('platform-account').exposure, 'platform');
  assert.equal(table('membership').exposure, 'platform');
  assert.equal(table('user-credential').exposure, 'internal');
});

test('ICYP examples cover a salesperson, a manager and an external client', () => {
  const names = schemas['site-user'].examples.map((u) => u.display_name ?? '');
  assert.ok(names.some((n) => /Vendedora/.test(n)));
  assert.ok(names.some((n) => /Gerente comercial/.test(n)));
  assert.ok(schemas['site-user'].examples.some((u) => u.external && u.status === 'active'));
});

const rejected = [
  ['site-user', 3, (u) => (u.person_key = schemas['site-user'].examples[0].person_key), 'a person_key before email verification'],
  ['site-user', 3, (u) => (u.status = 'active'), 'an active user without a verified email'],
  ['site-user', 0, (u) => (u.email = 'Ana.Perez@ICYP.com'), 'a non-normalized email'],
  ['phone-channel', 1, (c) => (c.use_login_code = true), 'login codes to an unverified number'],
  ['user-credential', 0, (c) => (c.provider = 'google'), 'a password credential with provider fields'],
  ['user-credential', 0, (c) => delete c.password_hash, 'a password credential without a hash'],
  ['platform-account', 0, (a) => (a.email_verified_at = null), 'an active platform account without a verified email'],
  ['membership', 0, (m) => (m.role_ids = []), 'roles stored on the membership'],
];
for (const [name, i, change, what] of rejected) {
  test(`${name} rejects ${what}`, () => assert.equal(valid(name, example(name, i, change)), false));
}
