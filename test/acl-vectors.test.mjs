import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import Ajv2020 from 'ajv/dist/2020.js';
import addFormats from 'ajv-formats';
import { canonical } from './lib/canonical.mjs';

const schemas = fileURLToPath(new URL('../schemas', import.meta.url));
const vectors = fileURLToPath(new URL('../conformance/acl', import.meta.url));
const ajv = new Ajv2020({ allErrors: true, strict: true, strictTypes: false });
addFormats(ajv);
for (const f of readdirSync(schemas, { recursive: true }).filter((f) => f.endsWith('.json'))) {
  ajv.addSchema(JSON.parse(readFileSync(join(schemas, f), 'utf8')));
}
const validateVector = ajv.getSchema('https://schemas.flexweb.co/acl/evaluation-vector.json');
const files = existsSync(vectors) ? readdirSync(vectors).filter((f) => f.endsWith('.json')).sort() : [];
const cases = files.map((f) => ({ file: f, doc: JSON.parse(readFileSync(join(vectors, f), 'utf8')) }));

test('every ACL vector matches the evaluation vector schema', () => {
  assert.ok(cases.length > 0, 'conformance/acl has vectors');
  for (const { file, doc } of cases) {
    assert.ok(validateVector(doc), `${file}: ${JSON.stringify(validateVector.errors)}`);
    assert.equal(doc.id, `acl.${file.replace(/\.json$/, '')}`, `${file}: id matches the file name`);
  }
});

test('the vectors required by issue #3 exist', () => {
  const ids = cases.map(({ doc }) => doc.id);
  for (const id of [
    'acl.union-of-two-roles',
    'acl.deny-wins',
    'acl.scoped-deny-subtracts',
    'acl.zero-rows-without-scope',
    'acl.record-group-resolution',
    'acl.acl-version-invalidation',
  ]) assert.ok(ids.includes(id), `missing ${id}`);
});

test('a denied evaluation always yields zero rows', () => {
  for (const { file, doc } of cases) {
    if (!doc.expected.allowed) assert.equal(doc.expected.where, false, `${file}: deny must return where=false`);
  }
});

test('every expected WHERE tree is already in canonical form', () => {
  for (const { file, doc } of cases) assert.deepEqual(doc.expected.where, canonical(doc.expected.where), file);
});
