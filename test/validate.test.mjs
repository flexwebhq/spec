import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const script = fileURLToPath(new URL('../scripts/validate.mjs', import.meta.url));
const fixture = (name) => fileURLToPath(new URL(`fixtures/${name}`, import.meta.url));

function run(...args) {
  const { status, stdout, stderr } = spawnSync(process.execPath, [script, ...args], { encoding: 'utf8' });
  return { status, stdout, stderr };
}

test('valid 2020-12 schemas with cross-file $ref pass', () => {
  const r = run('schemas', fixture('schemas-valid'));
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /schemas: 2 file\(s\) checked, 0 problem\(s\)/);
});

test('a schema that breaks the 2020-12 metaschema fails', () => {
  const r = run('schemas', fixture('schemas-invalid-type'));
  assert.equal(r.status, 1);
  assert.match(r.stderr, /bad\.json: not a valid 2020-12 schema/);
});

test('a schema declaring another draft fails', () => {
  const r = run('schemas', fixture('schemas-wrong-draft'));
  assert.equal(r.status, 1);
  assert.match(r.stderr, /draft7\.json: "\$schema" must be/);
});

test('an unresolved $ref fails', () => {
  const r = run('schemas', fixture('schemas-bad-ref'));
  assert.equal(r.status, 1);
  assert.match(r.stderr, /ref\.json: .*missing\.json/);
});

test('a schema with a well-formed x-flexweb-table and valid examples passes', () => {
  const r = run('schemas', fixture('schemas-table-valid'));
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /schemas: 1 file\(s\) checked, 0 problem\(s\)/);
});

test('a malformed x-flexweb-table fails', () => {
  const r = run('schemas', fixture('schemas-table-malformed'));
  assert.equal(r.status, 1);
  assert.match(r.stderr, /note\.json: invalid x-flexweb-table: \/unique must be array/);
});

test('an x-flexweb-table naming a column missing from properties fails', () => {
  const r = run('schemas', fixture('schemas-table-unknown-column'));
  assert.equal(r.status, 1);
  assert.match(r.stderr, /note\.json: x-flexweb-table\.unique names unknown column "slug"/);
});

test('an example that does not match its schema fails', () => {
  const r = run('schemas', fixture('schemas-bad-example'));
  assert.equal(r.status, 1);
  assert.match(r.stderr, /note\.json: examples\[1\] does not match the schema: \/id must be string/);
  assert.doesNotMatch(r.stderr, /examples\[0\]/);
});

test('an empty or missing directory passes', () => {
  const r = run('schemas', fixture('does-not-exist'));
  assert.equal(r.status, 0);
  assert.match(r.stdout, /0 file\(s\) checked/);
});

test('OpenAPI 3.1 document passes version check and lint', () => {
  const r = run('openapi', fixture('openapi-valid'));
  assert.equal(r.status, 0, r.stdout + r.stderr);
});

test('OpenAPI 3.0 document fails', () => {
  const r = run('openapi', fixture('openapi-3.0'));
  assert.equal(r.status, 1);
  assert.match(r.stderr, /"openapi" must be 3\.1\.x, got "3\.0\.3"/);
});

test('valid conformance case passes', () => {
  const r = run('conformance', fixture('conformance-valid'));
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /conformance: 1 file\(s\) checked, 0 problem\(s\)/);
});

test('conformance case missing a required field fails', () => {
  const r = run('conformance', fixture('conformance-invalid'));
  assert.equal(r.status, 1);
  assert.match(r.stderr, /missing-expected\.json: \/ must have required property 'expected'/);
});

test('conformance case outside a category directory fails', () => {
  const r = run('conformance', fixture('conformance-flat'));
  assert.equal(r.status, 1);
  assert.match(r.stderr, /ok\.json: case files live in a category directory/);
});

test('unknown command is a usage error', () => {
  const r = run('nope', 'x');
  assert.equal(r.status, 2);
  assert.match(r.stderr, /usage:/);
});

test('OpenAPI 3.1 document with lint errors fails', () => {
  const r = run('openapi', fixture('openapi-lint-error'));
  assert.equal(r.status, 1);
  assert.match(r.stderr, /redocly lint failed/);
});
