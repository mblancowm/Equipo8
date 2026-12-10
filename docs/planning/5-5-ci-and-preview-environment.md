# Ticket 5.5 — CI and preview environment decision record

**Status:** GitHub Actions and the initial CI check set are approved by Harun as Product Owner. Repository owner Marcos Blanco is aware. Interactive testing will run locally for this POC; no shared hosted preview is selected for the current phase.

## Evidence

- The team kickoff says the repository has no configured CI, branch protection, pull-request template, or merge policy. A repository scan found no workflow, pipeline, or preview/deployment configuration.
- Harun approved GitHub Actions and these required checks: `bun install --frozen-lockfile`, `bun run typecheck`, `bun run build:web`, `bun run db:migrate`, and `bun run db:fts5-smoke`. Confirm repository Actions settings and usage limits when implementing the workflow, especially after the repository becomes private.
- Architecture requires secrets and environment-specific settings to come from environment variables and commits only `.env.example`. There is no CI credential or deployment secret configured.
- The README already defines local interaction setup: install the frozen Bun workspace, apply the local SQLite migration, start the API and web servers in separate terminals, then open `/app/scaffold-check` and verify the `/api/v1/health` response through the web proxy. Each developer gets a separate `.local-data/learning-center.sqlite`; the scaffold has no catalog or employee tables and needs no credentials.
- The team will use these per-developer local environments for interaction testing until the application is ready for a shared preview. This does not create a shared URL or authorize real employee data.
- West Monroe's [hosting request and deployment guidance](https://howto.westmonroe.com/a/2072887-how-to-get-your-ai-solution-hosted-and-deployed) is a possible future route after the application is finalized. It requires a hosting request and AI/engineering review; it does not yet confirm this project's eligibility or approve a target.
- Production hosting, region, and access remain separate organizational decisions under architecture AD-10 and the foundation epic.

## Decisions and deferred approvals

| Decision | Status | Accountable owner | What is needed |
| --- | --- | --- | --- |
| CI provider | Approved for this POC | Harun, Product Owner; Marcos Blanco, repository owner, is aware | Use GitHub Actions. Confirm the repo's Actions policy and allowed workflow permissions before enabling the workflow. |
| Required CI checks | Approved by Product Owner | Harun, Product Owner | Run frozen install, typecheck, web build, SQLite migration, and FTS5 smoke check. These checks need no deployment credentials. |
| Interactive test environment | Approved for current phase | Harun, Product Owner | Each developer runs the application locally with the commands below and synthetic data only. No shared preview URL is needed now. |
| Shared non-production preview | Deferred until the application is finalized | Operations | Reassess a shared target then. West Monroe Cloud may be requested for eligibility and review; it is not approved for this project yet. |
| Deployment secrets and named release owner | Deferred with hosted preview | Repository owner and Operations | Decide the secret mechanism, credential scope, rotation, deployment/rollback owner, and access boundary only if a hosted preview is approved. No secret values belong in this repository. |

## Local interaction runbook

Each contributor uses their own checkout and local SQLite file. From the repository root:

1. Install dependencies with `bun install --frozen-lockfile`.
2. Initialize the local database with `bun run db:migrate`.
3. In one terminal, run `bun run dev:api`.
4. In another terminal, run `bun run dev:web`.
5. Open `http://127.0.0.1:5173/app/scaffold-check`, refresh the route, and confirm the health response at `http://127.0.0.1:5173/api/v1/health` is HTTP 200 with `{"status":"ok"}`.

The web server proxies the API request to the local API on port 3001. The local database stays under ignored `.local-data/`; use synthetic data only. This verifies scaffold routing and the API contract, not a shared environment or user-specific product workflows that have not been implemented yet.

The separate CI check set also runs `bun run typecheck`, `bun run build:web`, and `bun run db:fts5-smoke`. No hosting request has been submitted and no deployment has been performed.

## Guardrails

- Do not treat the Product Owner's CI choice as deployment approval; the hosted preview still requires Operations review.
- Do not treat the West Monroe Cloud request process as approval for Learning Center.
- Do not create deployment credentials, publish a shared preview, or enable production employee data before the relevant owners approve the hosting choice and applicable data gates.
- Preserve the architecture rule to keep environment-specific values in environment variables and commit only `.env.example`.
