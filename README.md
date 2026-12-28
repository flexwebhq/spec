# spec

Flexweb specification — language-neutral contracts (OpenAPI, MCP, JSON Schemas, Liquid, UI mount) and the conformance suite.

## Spec first, three runtimes in the same cycle

Every feature starts here: the contract, its conformance cases and a benchmark
scenario. Then [`flexweb-php`](https://github.com/flexwebhq/flexweb-php),
[`flexweb-go`](https://github.com/flexwebhq/flexweb-go) and
[`flexweb-rust`](https://github.com/flexwebhq/flexweb-rust) implement it in the
same cycle. A feature is done when its conformance cases pass in all three
runtimes, or a documented exception exists ("not supported in <runtime> because
…" plus an issue). The PHP release never waits for Go or Rust.

## Layout

| Directory | Contents | Format |
| --- | --- | --- |
| [`schemas/`](schemas) | Manifests, nodes, elements, tokens, identity/ACL records | JSON Schema 2020-12 |
| [`openapi/`](openapi) | The single HTTP API | OpenAPI 3.1 |
| [`mcp/`](mcp) | MCP tool definitions | JSON (schemas 2020-12) |
| [`conformance/`](conformance) | Golden cases, one directory per category | JSON, [`case.schema.json`](conformance/case.schema.json) |
| [`scripts/`](scripts), [`test/`](test) | Validation tooling and its tests | Node.js |

## Validation

CI runs on GitHub-hosted `ubuntu-latest` runners for every pull request and
every push to `main`. Its checks are the required checks on `main`:

| Check | Verifies | Local command |
| --- | --- | --- |
| `tooling` | Tests of the validation scripts | `npm test` |
| `schemas` | Every schema against the 2020-12 metaschema, `$ref` resolution | `npm run validate:schemas` |
| `openapi` | `openapi: 3.1.x` and Redocly lint | `npm run validate:openapi` |
| `conformance` | Every case against `conformance/case.schema.json` | `npm run validate:conformance` |

Requires Node.js 22+: `npm ci`, then `npm run validate`.

## Contributing

Work is issue-first: open or pick an issue labelled `status:approved` before
branching. See [`AGENTS.md`](AGENTS.md) for the full workflow.
