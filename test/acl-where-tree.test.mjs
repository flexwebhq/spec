import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import Ajv2020 from 'ajv/dist/2020.js';
import addFormats from 'ajv-formats';
import { canonical } from './lib/canonical.mjs';

const root = fileURLToPath(new URL('../schemas', import.meta.url));
const ajv = new Ajv2020({ allErrors: true, strict: true, strictTypes: false });
addFormats(ajv);
for (const f of readdirSync(root, { recursive: true }).filter((f) => f.endsWith('.json'))) {
  ajv.addSchema(JSON.parse(readFileSync(join(root, f), 'utf8')));
}
const tree = ajv.getSchema('https://schemas.flexweb.co/acl/where-tree.json');
const site = { field: 'site_id', op: 'eq', value: 's-1' };

test('the WHERE tree accepts the closed operator list only', () => {
  assert.ok(tree, 'where-tree.json is registered');
  for (const ok of [true, false, site, { field: 'deleted_at', op: 'is_null' }, { field: 'team.zone', op: 'in', value: ['n', 's'] },
    { all: [site, { not: { field: 'id', op: 'not_in', value: ['c-1'] } }] }, { field: 'team_id', op: 'in', value: '$user.group_ids' }]) {
    assert.equal(tree(ok), true, JSON.stringify(ok));
  }
  for (const bad of [{ field: 'name', op: 'like', value: '%a%' }, { sql: '1=1' }, { field: 'a.b.c', op: 'eq', value: 1 },
    { field: 'id', op: 'eq', value: ['x'] }, { field: 'id', op: 'in', value: 'x' }, { all: [site] }, { field: 'x', op: 'is_null', value: 1 }]) {
    assert.equal(tree(bad), false, JSON.stringify(bad));
  }
});

test('the vector schema is registered', () => {
  assert.ok(ajv.getSchema('https://schemas.flexweb.co/acl/evaluation-vector.json'));
});

test('canonical form simplifies, flattens, deduplicates and sorts', () => {
  assert.deepEqual(canonical({ any: [false, { all: [true, { field: 'a', op: 'in', value: ['b', 'a', 'a'] }] }] }), { field: 'a', op: 'in', value: ['a', 'b'] });
  assert.equal(canonical({ all: [site, { not: true }] }), false);
  assert.equal(canonical({ all: [site, { field: 'id', op: 'in', value: [] }] }), false);
  assert.deepEqual(canonical({ all: [site, { not: false }] }), site);
  assert.deepEqual(canonical({ not: { not: site } }), site);
  assert.deepEqual(canonical({ any: [site, { any: [true, site] }] }), true);
  const owner = { field: 'owner_id', op: 'eq', value: 'u' };
  assert.deepEqual(canonical({ all: [{ all: [site, owner] }, site] }), { all: [owner, site] });
});
