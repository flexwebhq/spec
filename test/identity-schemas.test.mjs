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
];
for (const [name, i, change, what] of rejected) {
  test(`${name} rejects ${what}`, () => assert.equal(valid(name, example(name, i, change)), false));
}
