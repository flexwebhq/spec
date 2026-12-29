# ACL evaluation (normative)

Every runtime (PHP, Go, Rust) evaluates the ACL with this algorithm and must
produce the same decision, the same WHERE tree and the same cache key for the
vectors in [`conformance/acl/`](../../conformance/acl). Records follow the
schemas in this directory; vectors follow
[`evaluation-vector.json`](evaluation-vector.json).

Everything is **closed by default**: no explicit grant means deny, an
evaluation failure means deny (and an audit entry), and a denied request
returns **zero rows** (`where: false`), never all rows.

## 1. Input and output

Input: the site `S` (`id`, `acl_version`), the site user `U` (`id`,
`site_id`, `status`, `external`), the instant `now`, the installed manifests, and the
requested permission `P` = `<app>.<resource>.<action>` (core permissions:
`<resource>.<action>`). The resource of `P` is `R` = `P` without its last
segment.

Output: `allowed` (boolean), `reason`, `where` (a
[`where-tree.json`](where-tree.json) node in canonical form, §5),
`stripped_fields` and `cache_key`.

## 2. Precedence

Apply in order; the first rule that decides ends the evaluation.

| # | Rule | Result |
| -- | -- | -- |
| 1 | **Site.** Only roles, groups, assignments and record groups whose `site_id` is `S.id` exist. If `U.site_id ≠ S.id`: deny. | `site_mismatch` |
| 2 | **Account.** `U.status` is `suspended` or `unverified`: deny everything. | `account_inactive` |
| 3 | **Explicit deny.** A deny grant for `P` with scope `null` (whole site): deny. | `denied` |
| 4 | **Grants.** At least one allow grant for `P`: allow; several are united (OR). Scoped denies are subtracted (§4). | `granted` |
| 5 | **No grant.** | `no_grant` |

Any failure while evaluating (§3, §4) yields `allowed: false`,
`reason: evaluation_error`, `where: false`, and is audited.

## 3. Effective roles and grants

1. **Effective roles** of `U`: roles assigned with `site_user_id = U.id`, plus roles
   assigned to a user group that has `U` as a member. An assignment whose
   `expires_at` is not null and `≤ now` is ignored. Roles are flat: no parent,
   no inheritance; `copied_from` is ignored. The ACL always evaluates a site
   user: a platform account acts in a site through the site user of its
   membership, and roles are never assigned to a platform account.
2. **Grants for `P`**: every grant of an effective role whose `permission`
   equals `P`, split into allows `A` and denies `D`.
3. **External users** (`U.external = true`) never hold core permissions: any
   grant whose permission starts with `usuarios.`, `roles.` or `auditoria.` is
   discarded. The core already rejects such a role when it is assigned; this is
   the evaluation-time guard.
4. **Validation** (failure ⇒ `evaluation_error`): a named scope must exist for
   `R` in its manifest; a record group must exist in `S` with resource `R`; an
   allow grant with scope `null` on a resource with `require_rule: true` is
   invalid.

## 4. WHERE tree

1. **Resolve each scope** of `A ∪ D` to a node:
   - `null` → `true` (the whole site);
   - named scope → the manifest condition, replacing variables by their values:
     `$user.id`, `$user.site_id`, `$user.group_ids` (ids of the user's groups,
     sorted), `$user.role_ids` (effective roles, sorted), `$now`;
   - `{ "record_group": "<id>" }` → `{ "field": "id", "op": "in", "value": [members] }`
     with the group's current members. An empty group resolves to `false`.
2. **Combine**: `allow = any(A nodes)`, `deny = any(D nodes)`,
   `where = all([{ "field": "site_id", "op": "eq", "value": S.id }, allow, { "not": deny }])`.
3. **Canonicalize** (§5). If `A` is empty the result is rule 5; if `deny` is
   `true` it is rule 3; in both cases `where` is `false`.

Every `value` is a bound parameter in SQL, never interpolated. A grant only
filters rows; it never grants fields (§6).

## 5. Canonical form

Trees are compared after these rules, applied bottom-up:

- `not true` → `false`; `not false` → `true`; `not not x` → `x`.
- `all`: children of a nested `all` are lifted; `true` children are dropped;
  a `false` child makes the node `false`. `any`: the same with `false` dropped
  and `true` absorbing.
- `in []` → `false`; `not_in []` → `true`; list values are deduplicated and
  sorted.
- Children are deduplicated and sorted by their
  [RFC 8785](https://www.rfc-editor.org/rfc/rfc8785) serialization (byte
  order). An empty `all` is `true`, an empty `any` is `false`, a single child
  replaces its parent.

## 6. Sensitive fields

For resource `R`, `stripped_fields` is the sorted union of the fields of every
sensitive group of `R` that no effective role grants in `role_field_grants`.
The core removes those fields from API responses, UI and agent context, and
rejects filtering or sorting on them. Views never grant a field.

## 7. Caching

- Only the user's **effective permissions** (effective roles, their grants and
  field grants) and installed manifests may be cached, for at most **5
  minutes**. The resolved WHERE tree lives for one request. Query results are
  **never** cached.
- Cache key: `acl:<site_id>:<acl_version>:<site_user_id>`.
- `S.acl_version` increments on every change of roles, grants, field grants,
  assignments, user groups or their members, record groups or their members,
  users, or installed manifests of the site. An entry under an older version
  is never read, so revocation lag is **zero**.
- Session tokens carry no permissions; they are always read from the server.

## 8. Test vectors

| Vector | Proves |
| -- | -- |
| [`union-of-two-roles`](../../conformance/acl/union-of-two-roles.json) | Two roles, two scopes of one permission: `any` of both. |
| [`deny-wins`](../../conformance/acl/deny-wins.json) | A site-wide deny beats an allow from another role. |
| [`scoped-deny-subtracts`](../../conformance/acl/scoped-deny-subtracts.json) | A record-group deny becomes `not id in (...)`. |
| [`zero-rows-without-scope`](../../conformance/acl/zero-rows-without-scope.json) | No grant for the action: deny, `where: false`. |
| [`record-group-resolution`](../../conformance/acl/record-group-resolution.json) | Members sorted into `id in (...)`; other sites ignored; field grant keeps its group. |
| [`acl-version-invalidation`](../../conformance/acl/acl-version-invalidation.json) | A cache entry under an older `acl_version` is never read. |
