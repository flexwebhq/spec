# schemas

JSON Schema **2020-12** contracts shared by every runtime: app manifests, nodes,
elements, design tokens, identity and ACL records.

- One schema per `.json` file; group by domain in subdirectories.
- Every file declares `"$schema": "https://json-schema.org/draft/2020-12/schema"`.
- Cross-file references use `$ref`; CI compiles all schemas together, so a
  dangling `$ref` fails.

CI (`schemas` job) validates each file against the 2020-12 metaschema in Ajv
strict mode. Run it locally with `npm run validate:schemas`.

Every schema's `$id` is `https://schemas.flexweb.co/<path under schemas/>`; shared ids (`uuid`, `id`, `site_id`, `site_user_id`, `platform_account_id`, `timestamp`, `app_id`) live in [`common/ids.json`](common/ids.json) and are referenced, never redefined.
