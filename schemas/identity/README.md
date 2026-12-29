# Identity schemas

Who a person is in Flexweb. `$id` base: `https://schemas.flexweb.co/identity/`. Shared ids (`uuid`, `site_id`,
`site_user_id`, `platform_account_id`, `timestamp`) come from [`../common/ids.json`](../common/ids.json).

| Schema | Table | Exposure | Contents |
| --- | --- | --- | --- |
| [`defs.json`](defs.json) | — | — | `directory_id`, normalized email, E.164 phone, person key |
| [`site-user.json`](site-user.json) | `site_users` | site (`person_key` platform only) | Account of a person inside one site |
| [`user-credential.json`](user-credential.json) | `user_credentials` | internal | Password hash, passkeys, TOTP, linked identities (Google) |
| [`phone-channel.json`](phone-channel.json) | `phone_channels` | site | Phone of a site user and its allowed uses |
| [`platform-account.json`](platform-account.json) | `platform_accounts` | platform | Staff identity across sites |
| [`membership.json`](membership.json) | `memberships` | platform | A platform account in one site, acting as one site user |

Person key derivation: [`person-key.md`](person-key.md).

## Rules

- **Site users are independent per site.** The same email may register in two
  sites with different credentials; nothing reveals that an account exists in
  another site.
- **Unique per site:** `(site_id, email)` and `(site_id, username)`. Emails are
  stored normalized, so uniqueness compares bytes.
- **Phone is never unique.** `site_users.phone` and `phone_channels.phone` have
  plain indexes only; one number may serve several accounts, and after a code
  to a shared number is verified the user picks the account.
- **2FA is optional** for every role. Passkeys and authenticator apps are
  preferred; SMS/WhatsApp (`phone_channels.use_two_factor`) is the fallback.
- **Platform only:** `person_key`, `platform_accounts` and `memberships` appear
  only in platform API schemas, never in site API schemas. Credentials appear in
  no API schema.
- Roles of a membership are role assignments of its `site_user_id` (ACL schemas).
- Out of scope here: ACL roles and grants, REST endpoints, authentication flows.

## DDL notes per engine

Each table comes from the schema's `x-flexweb-table` (see [`../README.md`](../README.md)).

| Type | PostgreSQL 14+ | MySQL 8.0+ / MariaDB 10.6+ | SQLite |
| --- | --- | --- | --- |
| uuid | `uuid` | `CHAR(36) CHARACTER SET ascii` | `TEXT` |
| timestamp | `timestamptz` | `DATETIME(6)`, session time zone `+00:00` | `TEXT` (RFC 3339, `Z`) |
| boolean | `boolean` | `TINYINT(1)` | `INTEGER` 0/1 |
| email, username | `text` | `VARCHAR(254)`, collation `utf8mb4_bin` | `TEXT` (BINARY) |
| enum | `text` + `CHECK` | `VARCHAR(32)` + `CHECK` | `TEXT` + `CHECK` |

- Unique constraints compare bytes: no case-insensitive collation (`citext`,
  `utf8mb4_0900_ai_ci`, `NOCASE`). Normalization happens before writing.
- Nullable unique columns (`username`, `passkey_credential_id`, `provider`)
  allow many NULLs in all four engines.
- `site_users.(site_id, phone)` and `phone_channels.(site_id, phone)` are
  plain indexes. A `UNIQUE` on a phone column is non-conformant.
- Foreign keys to `sites` reference the table of `../core/site.json` (ACL schemas).
