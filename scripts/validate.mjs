#!/usr/bin/env node
// Validates the spec repository contents.
//
//   node scripts/validate.mjs schemas <path...>      JSON Schema 2020-12 files (+ x-flexweb-table and root `examples`)
//   node scripts/validate.mjs openapi <dir>          OpenAPI 3.1 documents (+ Redocly lint)
//   node scripts/validate.mjs conformance <dir>      golden case files against conformance/case.schema.json
//
// Exits 1 when any file fails, 2 on usage errors. Directories without files pass.
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join, relative, sep, dirname, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import Ajv2020 from 'ajv/dist/2020.js';
import addFormats from 'ajv-formats';
import { parse as parseYaml } from 'yaml';

const DRAFT_2020_12 = 'https://json-schema.org/draft/2020-12/schema';
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const CASE_SCHEMA = join(ROOT, 'conformance', 'case.schema.json');

function listFiles(path, extensions) {
  if (!existsSync(path)) return [];
  if (statSync(path).isFile()) return [path];
  return readdirSync(path, { recursive: true })
    .map((entry) => join(path, entry))
    .filter((file) => statSync(file).isFile() && extensions.some((ext) => file.endsWith(ext)))
    .sort();
}

function readDocument(file) {
  const text = readFileSync(file, 'utf8');
  return file.endsWith('.json') ? JSON.parse(text) : parseYaml(text);
}

// Storage annotation of a record schema: the table it maps to and its keys. Engines derive DDL from it.
const TABLE_KEYWORD = 'x-flexweb-table';
const COLUMNS = { type: 'array', minItems: 1, uniqueItems: true, items: { type: 'string', pattern: '^[a-z][a-z0-9_]*$' } };
const TABLE_SCHEMA = {
  type: 'object',
  required: ['name', 'primaryKey'],
  additionalProperties: false,
  properties: {
    name: { type: 'string', pattern: '^[a-z][a-z0-9_]*$' },
    primaryKey: COLUMNS,
    unique: { type: 'array', items: COLUMNS },
    indexes: { type: 'array', items: COLUMNS },
    foreignKeys: {
      type: 'array',
      items: {
        type: 'object',
        required: ['columns', 'references'],
        additionalProperties: false,
        properties: {
          columns: COLUMNS,
          references: {
            type: 'object',
            required: ['table', 'columns'],
            additionalProperties: false,
            properties: { table: { type: 'string', pattern: '^[a-z][a-z0-9_]*$' }, columns: COLUMNS },
          },
          onDelete: { enum: ['cascade', 'restrict', 'set_null'] },
        },
      },
    },
    exposure: { enum: ['site', 'platform', 'internal'] },
    platformOnly: COLUMNS,
  },
};

function newAjv() {
  const ajv = new Ajv2020({ allErrors: true, strict: true, strictTypes: false });
  addFormats(ajv);
  ajv.addKeyword({ keyword: TABLE_KEYWORD, schemaType: 'object' });
  return ajv;
}

const validateTable = new Ajv2020({ allErrors: true, strict: true }).compile(TABLE_SCHEMA);

function tableProblems(schema) {
  const table = schema[TABLE_KEYWORD];
  if (table === undefined) return [];
  if (!validateTable(table)) return [`invalid ${TABLE_KEYWORD}: ${formatErrors(validateTable.errors)}`];
  const known = new Set(Object.keys(schema.properties ?? {}));
  const named = [
    ['primaryKey', [table.primaryKey]],
    ['unique', table.unique ?? []],
    ['indexes', table.indexes ?? []],
    ['foreignKeys', (table.foreignKeys ?? []).map((fk) => fk.columns)],
    ['platformOnly', table.platformOnly ? [table.platformOnly] : []],
  ];
  return named.flatMap(([key, lists]) =>
    [...new Set(lists.flat())].filter((c) => !known.has(c)).map((c) => `${TABLE_KEYWORD}.${key} names unknown column "${c}"`),
  );
}

function formatErrors(errors) {
  return errors.map((e) => `${e.instancePath || '/'} ${e.message}`).join('; ');
}


function validateSchemas(paths) {
  const files = paths.flatMap((path) => listFiles(path, ['.json']));
  const problems = [];
  const ajv = newAjv();
  const loaded = [];

  for (const file of files) {
    let schema;
    try {
      schema = readDocument(file);
    } catch (err) {
      problems.push(`${file}: invalid JSON: ${err.message}`);
      continue;
    }
    if (schema?.$schema !== DRAFT_2020_12) {
      problems.push(`${file}: "$schema" must be "${DRAFT_2020_12}"`);
      continue;
    }
    if (!ajv.validateSchema(schema)) {
      problems.push(`${file}: not a valid 2020-12 schema: ${formatErrors(ajv.errors)}`);
      continue;
    }
    const tableIssues = tableProblems(schema);
    if (tableIssues.length > 0) {
      problems.push(...tableIssues.map((issue) => `${file}: ${issue}`));
      continue;
    }
    try {
      ajv.addSchema(schema, schema.$id ? undefined : file);
      loaded.push({ file, key: schema.$id ?? file });
    } catch (err) {
      problems.push(`${file}: ${err.message}`);
    }
  }

  // Compile after every schema is registered so cross-file $ref resolve,
  // then check that each root-level example instance matches its own schema.
  for (const { file, key } of loaded) {
    let validate;
    try {
      validate = ajv.getSchema(key);
    } catch (err) {
      problems.push(`${file}: ${err.message}`);
      continue;
    }
    const examples = validate.schema.examples ?? [];
    examples.forEach((example, i) => {
      if (!validate(example)) {
        problems.push(`${file}: examples[${i}] does not match the schema: ${formatErrors(validate.errors)}`);
      }
    });
  }
  return { files, problems };
}

function validateOpenapi(dir) {
  const files = listFiles(dir, ['.yaml', '.yml', '.json']);
  const problems = [];
  for (const file of files) {
    let doc;
    try {
      doc = readDocument(file);
    } catch (err) {
      problems.push(`${file}: cannot parse: ${err.message}`);
      continue;
    }
    if (!/^3\.1\.\d+$/.test(String(doc?.openapi ?? ''))) {
      problems.push(`${file}: "openapi" must be 3.1.x, got ${JSON.stringify(doc?.openapi)}`);
    }
  }
  if (files.length > 0 && problems.length === 0) {
    const redocly = join(ROOT, 'node_modules', '.bin', 'redocly');
    const result = spawnSync(redocly, ['lint', '--config', join(ROOT, 'redocly.yaml'), ...files], {
      stdio: 'inherit',
      env: { ...process.env, REDOCLY_TELEMETRY: 'off', REDOCLY_SUPPRESS_UPDATE_NOTICE: 'true' },
    });
    if (result.status !== 0) problems.push(`redocly lint failed (exit ${result.status ?? result.error?.message})`);
  }
  return { files, problems };
}

function validateConformance(dir) {
  const files = listFiles(dir, ['.json']).filter((file) => resolve(file) !== CASE_SCHEMA);
  const problems = [];
  const ajv = newAjv();
  const validate = ajv.compile(readDocument(CASE_SCHEMA));
  for (const file of files) {
    if (relative(dir, file).split(sep).length < 2) {
      problems.push(`${file}: case files live in a category directory (${dir}/<category>/<case>.json)`);
      continue;
    }
    let doc;
    try {
      doc = readDocument(file);
    } catch (err) {
      problems.push(`${file}: invalid JSON: ${err.message}`);
      continue;
    }
    if (!validate(doc)) problems.push(`${file}: ${formatErrors(validate.errors)}`);
  }
  return { files, problems };
}

const [command, ...args] = process.argv.slice(2);
const commands = {
  schemas: () => validateSchemas(args),
  openapi: () => validateOpenapi(args[0]),
  conformance: () => validateConformance(args[0]),
};

if (!commands[command] || args.length === 0) {
  console.error('usage: validate.mjs <schemas|openapi|conformance> <path...>');
  process.exit(2);
}

const { files, problems } = commands[command]();
for (const problem of problems) console.error(`error: ${problem}`);
console.log(`${command}: ${files.length} file(s) checked, ${problems.length} problem(s)`);
process.exit(problems.length > 0 ? 1 : 0);
