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

Every schema's `$id` is `https://schemas.flexweb.co/<path under schemas/>`; shared ids (`uuid`, `id`, `site_id`, `site_user_id`, `platform_account_id`, `timestamp`, `app_id`) live in [`common/ids.json`](common/ids.json) and are referenced, never redefined.

## Identifiers and layout

- Other repos (for example `ui` MSW fixtures) reference schemas by `$id`.
- `core/`: core records (`site.json`). `acl/`: roles, grants, groups and record
  groups.

## Examples

A schema may list valid instances in its root `examples` array. CI validates
each example against its own schema, so examples double as fixtures for other
repos.

## Record tables

A schema that describes a stored record may carry
**`x-flexweb-table`**, the table it maps to. Engines derive their DDL from it.

| Key | Meaning |
| --- | --- |
| `name` | Table name (`snake_case`). |
| `primaryKey` | Primary key columns. |
| `unique` | Unique constraints, each a list of columns. A column absent here is **not** unique. |
| `indexes` | Non-unique indexes. |
| `foreignKeys` | `{ columns, references: { table, columns }, onDelete: cascade \| restrict \| set_null }`. |
| `exposure` | `site`: may appear in site API schemas. `platform`: platform API only. `internal`: never in any API schema (credentials). |
| `platformOnly` | Columns that never appear in site API schemas, even when the table is `site`. |

Every column named in it must be a property of the schema.
