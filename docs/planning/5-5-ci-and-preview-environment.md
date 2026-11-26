# Ticket 5.5 — CI and preview environment decision record

**Status:** No CI provider, project preview target, or deployment owner is approved in the available project record. This spike records the open choices and accountable owner roles without selecting a platform by assumption.

## Evidence

- The team kickoff says the repository has no configured CI, branch protection, pull-request template, or merge policy. A repository scan found no workflow, pipeline, or preview/deployment configuration.
- The root package scripts provide `typecheck` and `build:web`. The README also documents frozen Bun installation and local SQLite migration/FTS5 checks. These are candidate checks only; the required CI set has not been approved.
- Architecture requires secrets and environment-specific settings to come from environment variables and commits only `.env.example`. There is no CI credential or deployment secret configured.
- West Monroe's [hosting request and deployment guidance](https://howto.westmonroe.com/a/2072887-how-to-get-your-ai-solution-hosted-and-deployed) says eligible AI solutions go through a request and AI/engineering review, then environment configuration and deployment. It does not confirm that Learning Center qualifies, establish its CI provider, or approve a preview target.
- Architecture continues to defer production hosting, region, network topology, and operational ownership. Those choices remain separate from this non-production preview decision.

## Open decisions and accountable owners

| Decision | Status | Accountable owner | What is needed |
| --- | --- | --- | --- |
| CI provider and repository workflow | Unresolved | Repository owner | Confirm the approved provider, workflow ownership, trigger/branch policy, and whether the repository may use hosted runners. |
| Required CI checks | Unresolved | Repository owner | Approve the required checks. `bun install --frozen-lockfile`, `bun run typecheck`, and `bun run build:web` are available candidates; none is declared an approved gate here. Decide separately whether local SQLite migration and FTS5 checks belong in CI. |
| Non-production preview target | Unresolved | Operations | Name an approved target and deployment boundary. If West Monroe Cloud is considered, its hosting team must first confirm this app is eligible and approve the submitted request. |
| Secret storage and injection | Unresolved | Repository owner and Operations | Choose the approved secret store, injection mechanism, credential scope, and rotation owner after the provider and target are confirmed. No secret values belong in this repository. |
| Deployment and release owner | Unresolved | Operations | Name the individual accountable for deployment, rollback, and ongoing operational handoff. |

The source material names owner roles, not individual approvers. The repository owner and Operations must identify the people who can make these decisions before ticket 5.6 configures a delivery path. No hosting request has been submitted and no deployment has been performed as part of this spike.

## Guardrails

- Do not infer GitHub Actions or any other CI service from the repository's GitHub location.
- Do not treat the West Monroe Cloud request process as approval for Learning Center.
- Do not create CI credentials, configure deployment, publish a preview, or enable production employee data before the relevant owners approve the choices and applicable data gates.
- Preserve the architecture rule to keep environment-specific values in environment variables and commit only `.env.example`.
