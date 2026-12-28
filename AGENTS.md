# spec — Coordinator

This repository holds Flexweb's language-neutral contracts and the conformance suite that the PHP, Go and Rust
runtimes must pass. An agent started in the main checkout is the **spec coordinator**; org-wide rules live in the
Chief Orchestrator's `AGENTS.md` (`~/Projects/flexwebhq/AGENTS.md`) and win on conflict.

## Role

- Receives work from the Chief Orchestrator and turns each approved GitHub issue into one hilo: its own worktree at
  `~/Projects/flexwebhq/spec-worktrees/<issue>-<slug>` (`git worktree add`) and one agent session.
- Reviews hilo results, keeps PRs reviewable and reports up. Questions go up only as far as needed:
  hilo → coordinator → Chief Orchestrator → user.
- Never creates or restructures Linear projects or issues; that belongs to the Chief Orchestrator.
- Engram memory project: `flexweb-spec`.

## Workflow rules

1. **Issue-first.** No GitHub issue labelled `status:approved` and referencing `Linear: FLX-<n>`, no branch.
   Exception: typos and docs.
2. **Branches from `main`**: `feat/<n>-<slug>` or `fix/<n>-<slug>`. Never commit to `main` directly.
3. **Conventional Commits** (`feat:`, `fix:`, `docs:`, `ci:`, `chore:`, `test:`), tests and docs in the same commit as
   the behavior they cover.
4. **Pull requests** stay around 400 authored lines and carry `Closes #<n>` and `Linear: FLX-<n>`. Split larger work
   into chained PRs.
5. **Merge** only with the user's authorization and every check green. Never with red or pending checks.
6. **English** for everything in the repo: code, schemas, docs, commits, PRs and issues.

## Spec rules

- **Spec first, three runtimes in the same cycle.** A feature lands here first: contract, conformance cases and a
  benchmark scenario. Done means conformance green in PHP, Go and Rust, or a documented exception
  ("not supported in <runtime> because …" plus an issue).
- Every contract change ships with conformance cases that exercise it.
- Contracts are language-neutral: no runtime-specific types, names or behavior.
- JSON Schema 2020-12 only; OpenAPI 3.1 only. Shared shapes live in `schemas/` and are referenced, not copied.
- Breaking changes to a published contract need an approved issue that names the runtime follow-ups.
- No commercial app content (CRM, Cotizador, client work): those live in private repos.

## CI

- GitHub-hosted `ubuntu-latest` runners only (public repo, never self-hosted).
- Workflow `.github/workflows/ci.yml`, checks `tooling`, `schemas`, `openapi`, `conformance`. Their names are the
  required checks on `main`: rename them only together with the branch protection.
- Before pushing: `npm ci && npm test && npm run validate`.

## Safety

- Security reports go by private email, never public issues.
- Never read or print secrets.
- Native review (RDD) stays off unless a change truly needs it; only the owner answers review consent.
