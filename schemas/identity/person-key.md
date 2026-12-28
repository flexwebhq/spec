# Person key (normative)

The person key recognizes the same person across the sites of one Flexweb
instance without linking their accounts. It is a keyed hash (HMAC) of the
verified, normalized email, stored on each site user
([`site-user.json`](site-user.json), column `person_key`).

The key words MUST, MUST NOT and SHOULD are used as in RFC 2119.

## Normalization

`normalize(email)`:

1. Remove leading and trailing ASCII whitespace (U+0009–U+000D, U+0020).
2. Apply Unicode Normalization Form C (NFC).
3. Map ASCII `A`–`Z` to `a`–`z`. Other characters are not case-mapped, so every
   runtime gets the same bytes without locale or Unicode-version differences.

No provider-specific rule applies: dots, `+tags` and domains are kept as given.
Stored emails (`site_users.email`, `platform_accounts.email`) use this same form.

## Derivation

```
message    = UTF-8("flexweb.person-key.v1") || 0x00 || UTF-8(normalize(email))
mac        = HMAC-SHA-256(instance_secret, message)
person_key = "pk1." || key_id || "." || lowercase_hex(mac)
```

- `instance_secret`: at least 32 random bytes, one per instance, held by the
  instance's secret store. It MUST NOT be stored in the database or sent to any
  site.
- `key_id`: `[a-z0-9][a-z0-9-]{0,31}`, names the instance secret (e.g. `prod-2026a`).

## Lifecycle

- `person_key` MUST be null until the email is verified.
- When the email changes it MUST be cleared, and computed again when the new
  email is verified.
- Rotation: add an instance secret with a new `key_id`, recompute the key of
  every verified site user, then retire the old one. While both exist, lookups
  compute the key with each; the `key_id` prefix tells which one a row uses.
- Deleting a site user deletes its key with it. Other sites are never touched;
  deleting everywhere needs an explicit platform request with verified identity.

## Exposure

`person_key` is platform level only. It MUST NOT appear in any site API schema,
site export or site admin screen, autocompletes nothing and shares no profile
data. Its uses are limited to cross-site data-subject requests, abuse handling
and promoting a person to a platform account; each use is audited.

## Test vectors

[`conformance/identity/person-key-*.json`](../../conformance/identity): for each
input email, the normalized form and the expected key. The test instance secrets
in them are public and MUST NOT be used outside tests.
