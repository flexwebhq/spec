# schemas

JSON Schema **2020-12** contracts shared by every runtime: app manifests, nodes,
elements, design tokens, identity and ACL records.

- One schema per `.json` file; group by domain in subdirectories.
- Every file declares `"$schema": "https://json-schema.org/draft/2020-12/schema"`.
- Cross-file references use `$ref`; CI compiles all schemas together, so a
  dangling `$ref` fails.

CI (`schemas` job) validates each file against the 2020-12 metaschema in Ajv
strict mode and checks every root `examples` entry
against its schema. Run it locally with `npm run validate:schemas`.

## Identifiers and layout

- Every schema has a stable `$id` under `https://schemas.flexweb.co/`, mirroring
  its path (`schemas/acl/role.json` → `https://schemas.flexweb.co/acl/role.json`).
  Other repos (for example `ui` MSW fixtures) reference these URIs.
- Shared ids (`id`, `site_id`, `user_id`, `timestamp`, `app_id`) live in
  [`common/ids.json`](common/ids.json); reference them, never redefine them.
- `core/`: core records (`site.json`). `acl/`: roles, grants, groups and record
  groups; the normative evaluation algorithm is
  [`acl/evaluation.md`](acl/evaluation.md).

## Examples

A schema may list valid instances in its root `examples` array. CI validates
each example against its own schema, so examples double as fixtures for other
repos.
