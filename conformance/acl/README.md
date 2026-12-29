# acl

ACL evaluation vectors. `input` and `expected` follow
[`schemas/acl/evaluation-vector.json`](../../schemas/acl/evaluation-vector.json);
the rules that produce `expected` are in
[`schemas/acl/evaluation.md`](../../schemas/acl/evaluation.md). Ids are opaque
strings. `expected.where` is in canonical form, so runtimes compare trees with
deep equality.
