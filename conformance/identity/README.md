# identity

Identity cases (category R of the ACL proposal). Database cases come later.

## person-key-*

Vectors for [`schemas/identity/person-key.md`](../../schemas/identity/person-key.md).

| Field | Meaning |
| --- | --- |
| `input.instance_key` | `{ id, secret_hex }`: key id and public test secret (hex). |
| `input.email_verified` | Whether the emails are verified. |
| `input.emails` | Emails as the user typed them. |
| `expected.results[i]` | `{ normalized_email, person_key }` for `input.emails[i]`; `person_key` is null when unverified. |
