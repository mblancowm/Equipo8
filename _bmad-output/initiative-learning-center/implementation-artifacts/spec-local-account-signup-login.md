---
title: "Local account signup and login"
type: feature
created: '2026-12-10'
status: 'done'
baseline_commit: 'f7b16457d398c3999989a242183591e3886db590'
route: 'dispatch'
review_loop_iteration: 0
context:
  - "{project-root}/AGENTS.md"
  - "{project-root}/_bmad-output/initiative-learning-center/architecture-learning-center/shared-contracts.md"
  - "{project-root}/_bmad-output/initiative-learning-center/architecture-learning-center/architecture-learning-center.md"
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** The local sign-in accepts only one configured demo username, so each developer cannot create and use a separate account.

**Approach:** Add local self-registration and sign-in with a username and password, persist local accounts in SQLite, and continue using the API's opaque HttpOnly session cookie. Keep this as a development-only identity adapter; it does not establish a company identity or grant access to employee records.

## Boundaries & Constraints

**Always:** Require the existing local-auth flag and non-production mode; keep the API loopback-only. Store password hashes made with a per-account random salt, never plaintext passwords. Normalize usernames and enforce uniqueness. Use generic sign-in errors and the existing HttpOnly, SameSite=Strict session cookie. Preserve the configured demo account for compatibility. Keep the Microsoft SSO path independent.

**Never:** Enable self-registration in production, collect email/company identity, create employee keys or roles, access Microsoft Graph/SharePoint, add a fixed Bearer token, or treat a local account as proof of a company identity. Do not change the organizational gates in AD-3/AD-10.

</frozen-after-approval>

## Code Map

- `apps/api/src/index.ts` -- local-auth flag, login/session/logout routes, in-memory session cookie; extend the API boundary and preserve the Microsoft routes.
- `apps/api/src/db/client.ts`, `schema.ts`, `migrate.ts`, `migrations/` -- existing local SQLite client and Drizzle migration path; add only a local account table.
- `packages/contracts/src/v1/index.ts` -- shared strict Zod request and response schemas for login/session; add the registration contract here.
- `apps/web/pages/index/+Page.tsx` -- current sign-in form and session view; add a sign-up/sign-in switch and submit to same-origin API routes.
- `README.md`, `.env.example` -- document local-only registration and preserve the existing local-auth gate.
- `AGENTS.md`, `shared-contracts.md`, and architecture AD-13 -- local identities must be synthetic and cannot enable production employee-data access.

## Tasks & Acceptance

**Execution:**
- [x] `apps/api/src/db/schema.ts`, `apps/api/src/db/migrations/`, and migration metadata -- add the unique local account table so registrations survive API restarts.
- [x] `packages/contracts/src/v1/index.ts` and `apps/api/src/index.ts` -- add validated registration, salted password hashing, generic login failures, and session issuance; keep registration and login unavailable when local auth is disabled or in production.
- [x] `apps/web/pages/index/+Page.tsx` -- let a developer switch between creating an account and signing in; sign in after successful registration and retain logout.
- [x] `README.md` -- explain the local registration flow, settings, and production boundary.

**Acceptance Criteria:**
- Given local auth is enabled outside production, when a developer registers a valid unused username and password, then a local account is stored as a salted password hash and an authenticated session starts.
- Given a username is already registered, when another registration uses it, then the API returns a conflict without creating another account.
- Given a valid local account, when correct credentials are submitted, then the API issues the existing HttpOnly session cookie; incorrect credentials return one generic sign-in error.
- Given local auth is disabled or the API runs in production, when registration or local login is requested, then no account or session is created.
- Given an API restart, when a registered developer signs in again, then the SQLite account remains available while the prior in-memory session has expired.

## Implementation Notes

- Added local SQLite accounts with normalized usernames, unique primary keys, per-account random salts, and scrypt password hashes. Registration starts a session using the existing HttpOnly cookie; the configured demo account remains available when its password is set.
- The auth-methods response now reports `local_auth_enabled`; local signup/login remain gated by `LEARNING_CENTER_LOCAL_AUTH_ENABLED=true` and non-production mode. Microsoft SSO remains independent.

## Spec Change Log

## Review Triage Log

- `medium / patch (applied)` — A valid configured demo login queried the new accounts table before issuing its session, so an unapplied migration made the compatibility login return 503. The demo path now issues its session before any database query.
- `low / patch (applied)` — Abandoned local sessions stayed in memory indefinitely after expiry. Session issuance now removes expired entries.
- `medium / defer` — Concurrent Microsoft sign-ins share one transaction-cookie name, so the later browser cookie can invalidate the earlier callback. This is in the existing SSO flow and is recorded in `deferred-work.md`.
- `low / rejected` — A burst can temporarily grow pending Microsoft sign-ins during their five-minute lifetime, but expired entries are pruned on new starts and callbacks; bounding a loopback-only development flow would add rate-limit state for an unlikely case.
- `medium / defer` — A Microsoft session remains valid until its ID token expires because no approved revocation signal or revocation-delay policy is available; production employee-data access remains gated under AD-3/AD-10. Recorded in `deferred-work.md`.
- `false / rejected` — The installed `openid-client` version gives discovery requests a 30-second default timeout (`AbortSignal.timeout`), so the request does not wait indefinitely.
- `low / rejected` — Password hashing is costly by design, but these endpoints are disabled in production and the API binds to loopback; local rate-limit state would add complexity for an unlikely development-only load.
- `medium / patch (applied)` — The sign-in description could advertise a disabled method. It now follows the methods returned by the API.
- `maybe-false / defer` — There is no API test harness, and the Bun runtime is unavailable in this environment, so the signup/login lifecycle could not be exercised end to end. The flow is recorded in `deferred-work.md` for a Bun-enabled run.
- `medium / patch (applied)` — A failed auth-methods request prevented the page from checking an existing session. The session request now runs independently.
- `medium / defer (same cause as the Microsoft transaction-cookie finding above)` — The Edge Case Hunter independently found that concurrent Microsoft sign-ins can overwrite the shared transaction cookie; recorded once in `deferred-work.md`.
- `medium / patch (same cause as the demo-login finding above)` — The Edge Case Hunter independently confirmed that a valid demo login could fail when the SQLite table was absent; the early demo-session path fixes it.
- `maybe-false / defer (same verification gap as the lifecycle finding above)` — The source writes and reads the same file-backed SQLite account table, but no Bun API runtime was available to confirm signup, logout, restart, and login together; recorded in `deferred-work.md`.
- `false / rejected` — The registration handler returns 404 before parsing or storing a request whenever `localAuthEnabled` is false; that flag is false in production even when the opt-in flag is true.

## Verification

**Commands:**
- `node node_modules/.bin/tsc --noEmit -p packages/contracts/tsconfig.json` — passed.
- `node node_modules/.bin/tsc --noEmit -p apps/api/tsconfig.json` — passed.
- `node node_modules/.bin/tsc --noEmit -p apps/web/tsconfig.json` — passed.
- Node.js 22.12 with Vite 8.3.8: web client and server builds — passed.
- `sqlite3 :memory:` applying `0001_local-accounts.sql`, inserting a duplicate normalized username, and checking the row count — passed; the unique key retained one row.

**Manual checks:**
- Not run end to end: Bun is not installed in this environment, so the Hono API and Drizzle migration command could not be started. The required flow is recorded in `deferred-work.md`.
