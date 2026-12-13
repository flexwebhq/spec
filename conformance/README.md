# conformance

Golden cases that every runtime (PHP, Go, Rust) must pass. A feature is done
when its cases pass in all three runtimes, or a documented exception exists.

```
conformance/
  case.schema.json          schema every case file must match
  <category>/<case>.json    one case per file, grouped by category
```

A case looks like:

```json
{
  "id": "acl.deny-without-grant",
  "description": "A user without a grant cannot read the record.",
  "input": {},
  "expected": {}
}
```

`id` is `<category>.<name>` in kebab-case and must be unique. `input` and
`expected` are category-specific; each category's README documents them.

CI (`conformance` job) validates every case against
[`case.schema.json`](case.schema.json) and rejects files outside a category
directory. Run it locally with `npm run validate:conformance`.
