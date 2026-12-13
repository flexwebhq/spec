# openapi

The single Flexweb HTTP API, described in **OpenAPI 3.1** (YAML or JSON).
Request and response bodies reference the JSON Schemas in [`../schemas`](../schemas)
instead of redefining them.

CI (`openapi` job) rejects any document whose `openapi` field is not `3.1.x` and
lints every document with Redocly (`recommended` ruleset, see
[`../redocly.yaml`](../redocly.yaml)). Run it locally with `npm run validate:openapi`.
