import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import Ajv2020 from 'ajv/dist/2020.js';
import addFormats from 'ajv-formats';

const root = fileURLToPath(new URL('../schemas', import.meta.url));
const ajv = new Ajv2020({ allErrors: true, strict: true, strictTypes: false });
addFormats(ajv);
for (const entry of readdirSync(root, { recursive: true }).filter((f) => f.endsWith('.json'))) {
  ajv.addSchema(JSON.parse(readFileSync(join(root, entry), 'utf8')));
}
const BASE = 'https://schemas.flexweb.co/';
const SITE = '6f1d2c3b-0a4e-4b5f-8c6d-7e8f9a0b1c2d';
const ROLE = '1a2b3c4d-5e6f-4a7b-8c9d-0e1f2a3b4c5d';
const USER = '9c8b7a6f-5e4d-4c3b-8a29-1f0e9d8c7b6a';
const GROUP = '3e4f5a6b-7c8d-4e9f-8a0b-1c2d3e4f5a6b';
const RG = '5b6c7d8e-9f0a-4b1c-8d2e-3f4a5b6c7d8e';
const ts = '2026-12-28T10:00:00Z';

function check(schema, instance) {
  const validate = ajv.getSchema(BASE + schema);
  assert.ok(validate, `${schema} is registered`);
  return validate(instance);
}

const grant = { id: GROUP, site_id: SITE, role_id: ROLE, permission: 'quotiva.cliente.ver', effect: 'allow', scope: 'propios', created_at: ts };

test('role grants accept named scopes, record groups and site-wide grants', () => {
  assert.equal(check('acl/role-grant.json', grant), true);
  assert.equal(check('acl/role-grant.json', { ...grant, scope: { record_group: RG } }), true);
  assert.equal(check('acl/role-grant.json', { ...grant, permission: 'usuarios.invitar', scope: null }), true);
  assert.equal(check('acl/role-grant.json', { ...grant, effect: 'deny' }), true);
});

test('role grants reject bad permissions, effects and free-form conditions', () => {
  assert.equal(check('acl/role-grant.json', { ...grant, permission: 'Quotiva.cliente' }), false);
  assert.equal(check('acl/role-grant.json', { ...grant, permission: 'quotiva' }), false);
  assert.equal(check('acl/role-grant.json', { ...grant, effect: 'maybe' }), false);
  assert.equal(check('acl/role-grant.json', { ...grant, scope: { field: 'owner_id', op: 'eq', value: '$user.id' } }), false);
  assert.equal(check('acl/role-grant.json', { ...grant, scope: { record_group: 'north' } }), false);
});

test('roles are flat: no parent, a copy keeps only provenance', () => {
  const role = { id: ROLE, site_id: SITE, name: 'Vendedor', origin: 'site', system: false, created_at: ts, updated_at: ts };
  assert.equal(check('acl/role.json', role), true);
  assert.equal(check('acl/role.json', { ...role, copied_from: GROUP }), true);
  assert.equal(check('acl/role.json', { ...role, parent_id: GROUP }), false);
  assert.equal(check('acl/role.json', { ...role, origin: 'app' }), false, 'an app role names its app');
  assert.equal(check('acl/role.json', { ...role, origin: 'app', app: 'quotiva' }), true);
});

test('a role assignment targets exactly one user or one group', () => {
  const a = { id: GROUP, site_id: SITE, role_id: ROLE, site_user_id: USER, expires_at: null, created_at: ts };
  assert.equal(check('acl/role-assignment.json', a), true);
  const { site_user_id, ...toGroup } = a;
  assert.equal(check('acl/role-assignment.json', { ...toGroup, group_id: GROUP, expires_at: ts }), true);
  assert.equal(check('acl/role-assignment.json', { ...a, group_id: GROUP }), false);
  assert.equal(check('acl/role-assignment.json', toGroup), false);
  assert.equal(check('acl/role-assignment.json', { ...toGroup, platform_account_id: USER }), false, 'never a platform account');
  assert.equal(check('acl/role-assignment.json', { ...toGroup, user_id: USER }), false);
});

test('field grants, groups and record groups have their required shape', () => {
  assert.equal(check('acl/role-field-grant.json', { site_id: SITE, role_id: ROLE, resource: 'quotiva.cliente', sensitive_group: 'costo_margen', created_at: ts }), true);
  assert.equal(check('acl/role-field-grant.json', { site_id: SITE, role_id: ROLE, resource: 'quotiva.cliente', field: 'margen', created_at: ts }), false);
  assert.equal(check('acl/group-member.json', { site_id: SITE, group_id: GROUP, site_user_id: USER, created_at: ts }), true);
  const rg = { id: RG, site_id: SITE, app: 'quotiva', resource: 'cliente', name: 'Zona norte', created_at: ts, updated_at: ts };
  assert.equal(check('acl/record-group.json', rg), true);
  assert.equal(check('acl/record-group.json', { ...rg, conditions: [] }), false, 'membership is manual in v1');
  assert.equal(check('acl/record-group-member.json', { site_id: SITE, record_group_id: RG, record_id: USER, created_at: ts }), true);
});

test('sites carry a non-negative integer acl_version', () => {
  const site = { id: SITE, name: 'ICYP', acl_version: 0, created_at: ts, updated_at: ts };
  assert.equal(check('core/site.json', site), true);
  assert.equal(check('core/site.json', { ...site, acl_version: -1 }), false);
  assert.equal(check('core/site.json', { ...site, acl_version: 1.5 }), false);
  const { acl_version, ...noVersion } = site;
  assert.equal(check('core/site.json', noVersion), false);
});
