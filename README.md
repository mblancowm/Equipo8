# Equipo 8 Learning Center

Local Learning Center development app with local username/password accounts for development. It uses synthetic identities and data only.

## Supported development platform

| Operating system | Architecture | Bun | FTS5 smoke check |
| --- | --- | --- | --- |
| macOS 15.8.2 | ARM64 (Apple Silicon) | 1.4.4 | Passed on 2026-11-18 |

Other operating systems and architectures are not yet listed as supported because the scaffold has only been verified on the platform above.

## Requirements

- Bun 1.4.4 (pinned in `.bun-version` and root package metadata).

## Clean install

From the repository root:

```sh
bun install --frozen-lockfile
```

## Local database

The SQLite database is created at `.local-data/learning-center.sqlite` by default. The directory is ignored by Git. The local account table stores salted password hashes; catalog and employee tables are not part of this identity story.

Apply the checked-in Drizzle migrations to a fresh local database:

```sh
bun run db:migrate
```

Check the SQLite FTS5 extension using an in-memory table that is removed after the check:

```sh
bun run db:fts5-smoke
```

Record the OS, architecture, Bun version, and actual result in the supported-platform table before adding another platform.

## Type check

Run a no-emit strict TypeScript check for contracts, API, and web:

```sh
bun run typecheck
```

## Start the API and web app

Start each process in its own terminal from the repository root:

```sh
bun run dev:api
```

```sh
bun run dev:web
```

The API listens on port 3001 and the Vike/Vite web server listens on port 5173 by default. For Microsoft sign-in, open the app through `http://localhost:5173` so the browser returns to the same local host after the Entra callback. The web server proxies `/api/v1` to the API; the browser uses only origin-relative API paths.

Verify the health response through the web proxy:

```sh
curl -i http://localhost:5173/api/v1/health
```

The expected response is HTTP 200 with exactly `{"status":"ok"}`. Open `http://localhost:5173/app/scaffold-check` directly and refresh it to verify nested-route handling and browser-side health-contract parsing.

## Configuration

Local username/password access is opt-in and works only when the API is not running in production. Copy `.env.example` to `.env`, set `LEARNING_CENTER_LOCAL_AUTH_ENABLED=true`, then run `bun run db:migrate`. Open the sign-in page and choose **Crear cuenta / Sign up**. Usernames are case-insensitive and may contain 3–32 letters, numbers, dots, underscores, or hyphens; passwords must be at least 8 characters. Accounts persist in the local SQLite database. Existing demo credentials in `LEARNING_CENTER_LOCAL_USERNAME` and `LEARNING_CENTER_LOCAL_PASSWORD` remain optional for compatibility. Keep `.env` ignored; never commit credentials or real employee data. Sessions use an HttpOnly, SameSite=Strict cookie, expire after eight hours, and are kept in memory, so they expire when the API restarts. Local accounts are not company identities and do not grant access to employee data. Microsoft sign-in remains a separate option.

Microsoft Entra sign-in uses the team's existing company Microsoft accounts; it does not create user accounts or request access to protected company data. To enable it, configure the Learning Center app registration in the company tenant and set the tenant ID, app-registration client ID, exact callback URL, and client secret in the API environment. Store the secret only in the ignored local `.env` file or an approved secret store; never commit or send it in chat. The callback URL must end in `/api/v1/auth/microsoft/callback`; the local example is `http://localhost:5173/api/v1/auth/microsoft/callback`. Register it under the Web platform in Entra. The web dev server forwards this callback to the API and returns the browser to the sign-in page. With any missing or invalid value, SSO stays disabled and creates no session. The API uses the tenant-specific OIDC authority and requests only the `openid` sign-in scope. It does not call Microsoft Graph or SharePoint, store provider tokens, or send credentials to the browser. The opaque application session is held in memory until the validated ID token expires or the API restarts. Signing out clears the Learning Center session; it does not sign the user out of Microsoft in other apps.

## Shared API contracts

Versioned Zod contracts live in `packages/contracts`. Object schemas use strict objects so unknown keys are rejected. Request schemas describe wire values without implicit coercion. Use optional fields for omitted values and nullable fields for explicit `null`; combine both only when both states are allowed.
