---
title: "Confirm approved CI and preview environment"
type: chore
ticket: 5
created: 2026-11-26
status: done
baseline_revision: ddc4db89aa5d949ad9b15c7a3dd76e0a68497781
route: oneshot
route_source: auto
review: quick
review_source: pinned
review_loop_iteration: 1
lenses_ran: [quick]
risk: high
assignee: "Harun"
context:
  - AGENTS.md
  - _bmad-output/initiative-learning-center/tickets/epic-application-foundation/epic-application-foundation.md
  - _bmad-output/initiative-learning-center/tickets/epic-application-foundation/tickets/tickets.toml
  - _bmad-output/initiative-learning-center/architecture-learning-center/architecture-learning-center.md
  - _bmad-output/initiative-learning-center/README.md
  - README.md
---

## Goal

Record the Product Owner-approved CI choices, define local interaction testing for the current POC, and list deferred hosted-preview decisions with their accountable owners. Do not select or deploy a hosted target by assumption.

## Evidence and Decision Boundaries

- `_bmad-output/initiative-learning-center/README.md` states there is no configured CI, branch protection, pull-request template, or merge policy. The repository has no workflow, pipeline, or preview/deployment configuration files.
- Harun approved GitHub Actions as the CI provider and approved frozen install, typecheck, web build, SQLite migration, and FTS5 smoke checks. Repository owner Marcos Blanco is aware; confirm repository Actions policy and workflow permissions when configuring CI.
- Architecture requires secrets and environment-specific settings to come from environment variables and commits only `.env.example`. No CI credential or deployment secret is configured.
- West Monroe's [hosting request and deployment guidance](https://howto.westmonroe.com/a/2072887-how-to-get-your-ai-solution-hosted-and-deployed) describes request, AI/engineering review, configuration after approval, and deployment through West Monroe Cloud for eligible AI solutions. It does not confirm that this Learning Center project qualifies, name a CI provider, or approve a preview target.
- Production hosting, region, and access remain separate organizational decisions under architecture AD-10 and the foundation epic.

## Decision Record

Record GitHub Actions and the five approved CI checks in the decision record. Define per-developer local interaction tests from the commands already documented in `README.md`: frozen install, local SQLite migration, API and web servers on loopback, scaffold route refresh, and proxied health check. Each developer uses a separate ignored SQLite database and synthetic data.

Defer a shared hosted preview until the application is finalized. West Monroe Cloud is a possible future request path, subject to eligibility and review by Operations. Deployment secrets and the named deployment/rollback owner remain unresolved until then. Do not create CI credentials, submit a hosting request, deploy the app, or enable production data as part of ticket 5.5. Add a link to the decision record beside the deferred delivery-environment item in the architecture spine. Keep ticket 5.6 blocked on the future hosted-preview decisions and show ticket 5.5 assigned to Harun in the generated backlog.

## Implementation Notes

This is a documentation-only spike with no application code changes, so the automatic route is oneshot. Risk remains high because an incorrect CI, secret-handling, or hosting assumption could expose internal application data.

- Added the decision record with repository and internal hosting evidence. GitHub Actions and the initial check set are approved by the Product Owner; hosted preview is deferred.
- Linked the decision record from the architecture's deferred delivery-environment item. The hosting guidance is recorded only as a possible request path pending eligibility and approval.
- Recorded per-developer local interaction testing for the current POC and deferred shared hosting until the application is finalized.
- Kept ticket 5.6 blocked for its hosted-deployment scope on future preview eligibility, secret handling, and deployment-owner decisions. Its 5.5 prerequisite is complete; the open decision is distinct from an unmet ticket dependency. The current POC can continue with local interaction testing and approved CI checks.
- Added plan lookup by ticket number in the plan frontmatter so spikes without a separate story Markdown file still link to their plan from the backlog card.

## Plan Change Log

- 2026-11-27: Harun, Product Owner, approved GitHub Actions and the initial five checks; selected per-developer local execution for POC interaction testing and deferred a shared preview until the application is finalized.
- 2026-12-03: Harun, Product Owner, marked ticket 5.5 complete after reviewing the approved CI choices and local interaction runbook.

## Review Triage Log

- Quick review reported that 5.5 status and assignment were absent because its `file` is null. The generated payload already contains `status: in-progress`, `state: in-progress`, and `assignee: Harun`; these fields come from `tickets.py status`. The concrete gap was that file-less tickets received no plan link. Added a plan-frontmatter lookup keyed by ticket number and confirmed the 5.5 card now links to its plan. No other actionable finding remained.
- Second quick review after the fix returned no findings and confirmed the 5.5 card opens the linked plan.
- Follow-up review found 5.6's unresolved hosted-preview question was not explicit about blocking its hosted-deployment scope. Updated the question to call it a blocking decision and distinguish it from the 5.5 prerequisite; the generated ticket view will show both separately.
- Follow-up review after the wording change returned no findings and confirmed the hosted-preview decision is distinct from unmet ticket dependencies.

## Verification

**Commands:**

- `python3 _bmad-output/initiative-learning-center/scripts/refresh_backlog_web.py` — regenerates the backlog and all ticket HTML views.
- `python3 _bmad/method/scripts/tickets.py --project-root . status _bmad-output/initiative-learning-center` — exits successfully with no ticket/dependency conflicts.
- `git diff --check` — reports no whitespace errors.

**Manual checks:**

- The decision record labels each choice as approved or unresolved, names the accountable owner, and distinguishes the West Monroe Cloud request path from project approval.
- The 5.5 HTML card links to an existing HTML view that shows `Completado` and `Harun`; every backlog card opens an HTML ticket view.
- The decision record reproduces the README's local commands, loopback URLs, per-developer SQLite boundary, and synthetic-data constraint; it records shared hosting as deferred rather than approved.
- Ticket 5.6's HTML view states that its hosted-deployment decision is blocking while its 5.5 prerequisite is met in review; “Ninguna registrada” under pending ticket dependencies does not mean the open hosted decision is resolved.
