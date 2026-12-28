# schemas

JSON Schema **2020-12** contracts shared by every runtime: app manifests, nodes,
elements, design tokens, identity and ACL records.

- One schema per `.json` file; group by domain in subdirectories.
- Every file declares `"$schema": "https://json-schema.org/draft/2020-12/schema"`.
- Cross-file references use `$ref`; CI compiles all schemas together, so a
  dangling `$ref` fails.

CI (`schemas` job) validates each file against the 2020-12 metaschema in Ajv
strict mode. Run it locally with `npm run validate:schemas`.

## Record schemas

A schema that describes a stored record carries two extras that CI also checks:

- **`x-flexweb-table`**: the table it maps to. Engines derive their DDL from it.

  | Key | Meaning |
  | --- | --- |
  | `name` | Table name (`snake_case`). |
  | `primaryKey` | Primary key columns. |
  | `unique` | Unique constraints, each a list of columns. A column absent here is **not** unique. |
  | `indexes` | Non-unique indexes. |
  | `foreignKeys` | `{ columns, references: { table, columns }, onDelete: cascade \| restrict \| set_null }`. |
  | `exposure` | `site`: may appear in site API schemas. `platform`: platform API only. `internal`: never in any API schema (secrets). |
  | `platformOnly` | Columns that never appear in site API schemas, even when the table is `site`. |

  Every column named in it must be a property of the schema.
- **`examples`**: valid instances (for docs and UI mocks). Each one must validate
  against the schema.
