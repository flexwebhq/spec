// Checks the person-key vectors (conformance/identity) against the derivation in schemas/identity/person-key.md.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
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

// Normative derivation from schemas/identity/person-key.md, written independently of the vectors.
const normalize = (email) =>
  email.replace(/^[\t\n\v\f\r ]+|[\t\n\v\f\r ]+$/g, '').normalize('NFC').replace(/[A-Z]/g, (c) => c.toLowerCase());
const personKey = ({ id, secret_hex }, email) =>
  `pk1.${id}.` +
  createHmac('sha256', Buffer.from(secret_hex, 'hex'))
    .update(Buffer.concat([Buffer.from('flexweb.person-key.v1\0'), Buffer.from(normalize(email))]))
    .digest('hex');

const vectors = readdirSync(dir('conformance/identity'))
  .filter((f) => f.startsWith('person-key-'))
  .map((f) => read(dir('conformance/identity') + f));

test('person-key vectors exist for variants, Unicode, distinct addresses, rotation and unverified emails', () => {
  const ids = vectors.map((v) => v.id).sort();
  assert.deepEqual(ids, [
    'identity.person-key-distinct-addresses',
    'identity.person-key-rotation',
    'identity.person-key-unicode',
    'identity.person-key-unverified',
    'identity.person-key-variants',
  ]);
});

for (const v of vectors) {
  test(`vector ${v.id} matches the normative derivation`, () => {
    const results = v.input.emails.map((email) => ({
      normalized_email: normalize(email),
      person_key: v.input.email_verified ? personKey(v.input.instance_key, email) : null,
    }));
    assert.deepEqual(v.expected.results, results);
    const keyFormat = ajv.getSchema(`${schemas.defs.$id}#/$defs/person_key`);
    for (const r of results) if (r.person_key) assert.ok(keyFormat(r.person_key), r.person_key);
  });
}

test('email variants of one address give one key; different addresses never collide', () => {
  const keys = (id) => vectors.find((v) => v.id === id).expected.results.map((r) => r.person_key);
  assert.equal(new Set(keys('identity.person-key-variants')).size, 1);
  const distinct = keys('identity.person-key-distinct-addresses');
  assert.equal(new Set(distinct).size, distinct.length);
});
