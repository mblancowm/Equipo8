- source_spec: `_bmad-output/initiative-learning-center/implementation-artifacts/spec-local-account-signup-login.md`
  summary: Exercise local signup, logout, restart, login, duplicate username, wrong password, and disabled/production gates through the Bun API.
  evidence: Typechecks, the Vite build, and an in-memory SQLite uniqueness check passed, but Bun is unavailable here and there is no API test harness; a Bun-enabled API run is needed to settle the full lifecycle.
- source_spec: `_bmad-output/initiative-learning-center/implementation-artifacts/spec-local-account-signup-login.md`
  summary: Make concurrent Microsoft sign-in transactions independent in the browser.
  evidence: `/api/v1/auth/microsoft/login` uses one transaction-cookie name while pending states are distinct, so a second sign-in overwrites the cookie required by the first callback.
- source_spec: `_bmad-output/initiative-learning-center/implementation-artifacts/spec-local-account-signup-login.md`
  summary: Decide and implement the Microsoft account revocation delay for application sessions.
  evidence: The app session remains valid until the validated ID token expires; the project identity/access policy leaves the revocation signal and permitted delay for IT/Identity and Security to decide.
