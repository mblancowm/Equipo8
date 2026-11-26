---
title: "Confirm approved CI and preview environment"
type: chore
ticket: 5
created: 2026-11-26
status: built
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

Record the approved delivery choices for ticket 5.5, or clearly list each unresolved approval and its accountable owner. The repository has no configured CI or preview deployment, and no provider or target may be selected by assumption.

## Evidence and Decision Boundaries

- `_bmad-output/initiative-learning-center/README.md` states there is no configured CI, branch protection, pull-request template, or merge policy. The repository has no workflow, pipeline, or preview/deployment configuration files.
- Root `package.json` provides `typecheck` and `build:web`; `README.md` documents these and local SQLite checks. They are candidate CI checks only until the repository owner approves the required set.
- Architecture requires secrets and environment-specific settings to come from environment variables and commits only `.env.example`. No CI credential or deployment secret is configured.
- West Monroe's [hosting request and deployment guidance](https://howto.westmonroe.com/a/2072887-how-to-get-your-ai-solution-hosted-and-deployed) describes request, AI/engineering review, configuration after approval, and deployment through West Monroe Cloud for eligible AI solutions. It does not confirm that this Learning Center project qualifies, name a CI provider, or approve a preview target.
- Production hosting, region, and access remain separate organizational decisions under architecture AD-10 and the foundation epic.

## Decision Record

Create `docs/planning/5-5-ci-and-preview-environment.md` with an evidence-backed status table covering:

- CI provider and required repository checks; owner: repository owner. Until approved, keep provider and required-check set unresolved. List the existing `typecheck` and `build:web` scripts as candidates, not requirements.
- Non-production preview target and hosting approval; owner: Operations. West Monroe Cloud is only a possible request path if its hosting team confirms applicability and approves this project.
- Secret storage, injection, and deployment credential scope; owners: repository owner and Operations. Record the approved mechanism or the open decision; never include secret values.
- Named deployment owner and release responsibility; owner: Operations. Record the individual or leave the role-level owner unresolved until Operations names one.

Do not configure CI, create or store credentials, submit a hosting request, deploy the application, or enable production data as part of this spike. Add a link to the decision record beside the deferred CI and preview item in the architecture spine. Set the generated backlog view to show ticket 5.5 in progress and assigned to Harun.

## Implementation Notes

This is a documentation-only spike with no application code changes, so the automatic route is oneshot. Risk remains high because an incorrect CI, secret-handling, or hosting assumption could expose internal application data.

- Added the decision record with repository and internal hosting evidence; no project CI or preview choice is represented as approved.
- Linked the decision record from the architecture's deferred delivery-environment item. The hosting guidance is recorded only as a possible request path pending eligibility and approval.
- Kept ticket 5.6 blocked on the CI, check, target, secret, and deployment-owner decisions that remain open.
- Added plan lookup by ticket number in the plan frontmatter so spikes without a separate story Markdown file still link to their plan from the backlog card.

## Plan Change Log

## Review Triage Log

- Quick review reported that 5.5 status and assignment were absent because its `file` is null. The generated payload already contains `status: in-progress`, `state: in-progress`, and `assignee: Harun`; these fields come from `tickets.py status`. The concrete gap was that file-less tickets received no plan link. Added a plan-frontmatter lookup keyed by ticket number and confirmed the 5.5 card now links to its plan. No other actionable finding remained.
- Second quick review after the fix returned no findings and confirmed the 5.5 card opens the linked plan.

## Verification

**Commands:**

- `python3 _bmad-output/initiative-learning-center/scripts/refresh_backlog_web.py` — regenerates the backlog and all ticket HTML views.
- `python3 _bmad/method/scripts/tickets.py --project-root . status _bmad-output/initiative-learning-center` — exits successfully with no ticket/dependency conflicts.
- `git diff --check` — reports no whitespace errors.

**Manual checks:**

- The decision record labels each choice as approved or unresolved, names the accountable owner, and distinguishes the West Monroe Cloud request path from project approval.
- The 5.5 HTML card links to an existing HTML view that shows `En progreso` and `Harun`; every backlog card opens an HTML ticket view.
