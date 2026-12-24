import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import {
  ApiErrorResponseSchema,
  AuthMethodsResponseSchema,
  AuthSessionResponseSchema,
  HealthRequestSchema,
  HealthResponseSchema,
  LocalLoginRequestSchema,
  LocalLogoutResponseSchema,
  LocalRegisterRequestSchema,
  LocalSessionResponseSchema
} from '@equipo8/contracts/v1';
import { Hono, type Context } from 'hono';
import {
  beginEntraSignIn,
  clearEntraSessionCookie,
  clearEntraTransactionCookie,
  completeEntraSignIn,
  createEntraSessionCookie,
  createEntraTransactionCookie,
  entraSessionCookieName,
  entraTransactionCookieName,
  hasEntraSession,
  isEntraSignInConfigured,
  revokeEntraSession
} from './auth/entra';
import { createLocalAccount, normalizeUsername, verifyLocalAccount } from './auth/local-accounts';

const app = new Hono();
const localSessionCookie = 'learning_center_local_session';
const localSessionLifetimeSeconds = 60 * 60 * 8;
const localAuthEnabled =
  Bun.env.NODE_ENV !== 'production' && Bun.env.LEARNING_CENTER_LOCAL_AUTH_ENABLED === 'true';

type LocalSession = {
  username: string;
  expiresAt: number;
};

type ValidationIssue = {
  code: string;
  path: readonly PropertyKey[];
  message: string;
  keys?: readonly string[];
};

const localSessions = new Map<string, LocalSession>();

function toJsonPointer(segments: readonly PropertyKey[]): string {
  return segments.length === 0
    ? ''
    : '/' + segments.map((segment) => String(segment).replaceAll('~', '~0').replaceAll('/', '~1')).join('/');
}

function toFieldErrors(issues: readonly ValidationIssue[]): Record<string, string[]> {
  const fieldErrors: Record<string, string[]> = {};

  for (const issue of issues) {
    const paths =
      issue.code === 'unrecognized_keys' && issue.keys
        ? issue.keys.map((key) => toJsonPointer([...issue.path, key]))
        : [toJsonPointer(issue.path)];

    for (const path of paths) {
      (fieldErrors[path] ??= []).push(issue.message);
    }
  }

  return fieldErrors;
}

function apiError(
  context: Context,
  detail: string,
  status: 400 | 401 | 404 | 409 | 503,
  fieldErrors: Record<string, string[]> = {}
) {
  context.header('Cache-Control', 'no-store');
  return context.json(
    ApiErrorResponseSchema.parse({ detail, field_errors: fieldErrors }),
    status
  );
}

function constantTimeMatches(candidate: string, expected: string): boolean {
  const candidateHash = createHash('sha256').update(candidate).digest();
  const expectedHash = createHash('sha256').update(expected).digest();
  return timingSafeEqual(candidateHash, expectedHash);
}

function readCookie(context: Context, name: string): string | null {
  const values = (context.req.header('Cookie') ?? '')
    .split(';')
    .map((part) => part.trim())
    .filter((part) => part.startsWith(name + '='));
  if (values.length !== 1) return null;
  const cookie = values[0];
  if (!cookie) return null;
  const token = cookie.slice(name.length + 1);
  return token.length > 0 ? token : null;
}

function appendCookie(context: Context, value: string): void {
  context.header('Set-Cookie', value, { append: true });
}

function readLocalSession(context: Context): { token: string; session: LocalSession } | null {
  const token = readCookie(context, localSessionCookie);
  if (!token) return null;

  const session = localSessions.get(token);
  if (!session) return null;

  if (session.expiresAt <= Date.now()) {
    localSessions.delete(token);
    return null;
  }

  return { token, session };
}

function clearLocalSessionCookie(context: Context): void {
  appendCookie(context, localSessionCookie + '=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0');
}

app.get('/api/v1/health', (context) => {
  const query = Object.fromEntries(new URL(context.req.url).searchParams.entries());
  const request = HealthRequestSchema.safeParse(query);

  if (!request.success) {
    const response = ApiErrorResponseSchema.parse({
      detail: 'Invalid request.',
      field_errors: toFieldErrors(request.error.issues)
    });
    return context.json(response, 400);
  }

  const response = HealthResponseSchema.parse({ status: 'ok' });
  return context.json(response, 200);
});

app.get('/api/v1/auth/methods', (context) => {
  context.header('Cache-Control', 'no-store');
  const response = AuthMethodsResponseSchema.parse({
    local_auth_enabled: localAuthEnabled,
    microsoft_sso_enabled: isEntraSignInConfigured()
  });
  return context.json(response, 200);
});

app.get('/api/v1/auth/microsoft/login', async (context) => {
  context.header('Cache-Control', 'no-store');
  try {
    const signIn = await beginEntraSignIn();
    if (!signIn) return context.redirect('/?auth_error=1', 302);
    const transactionCookie = createEntraTransactionCookie(signIn.transactionCookie);
    if (!transactionCookie) return context.redirect('/?auth_error=1', 302);
    appendCookie(context, transactionCookie);
    return context.redirect(signIn.authorizationUrl, 302);
  } catch {
    return context.redirect('/?auth_error=1', 302);
  }
});

app.get('/api/v1/auth/microsoft/callback', async (context) => {
  context.header('Cache-Control', 'no-store');
  const transactionCookie = readCookie(context, entraTransactionCookieName());
  try {
    const signIn = await completeEntraSignIn(new URL(context.req.url), transactionCookie);
    appendCookie(context, clearEntraTransactionCookie());
    if (!signIn) {
      appendCookie(context, clearEntraSessionCookie());
      return context.redirect('/?auth_error=1', 302);
    }

    const sessionCookie = createEntraSessionCookie(signIn.token, signIn.maxAgeSeconds);
    if (!sessionCookie) {
      revokeEntraSession(signIn.token);
      appendCookie(context, clearEntraSessionCookie());
      return context.redirect('/?auth_error=1', 302);
    }

    appendCookie(context, sessionCookie);
    return context.redirect('/?signed_in=1', 302);
  } catch {
    appendCookie(context, clearEntraTransactionCookie());
    appendCookie(context, clearEntraSessionCookie());
    return context.redirect('/?auth_error=1', 302);
  }
});

function issueLocalSession(context: Context, username: string, status: 200 | 201 = 200) {
  const now = Date.now();
  for (const [sessionToken, session] of localSessions) {
    if (session.expiresAt <= now) localSessions.delete(sessionToken);
  }

  const token = randomBytes(32).toString('hex');
  localSessions.set(token, {
    username,
    expiresAt: now + localSessionLifetimeSeconds * 1000
  });

  appendCookie(
    context,
    localSessionCookie +
      '=' +
      token +
      '; Path=/; HttpOnly; SameSite=Strict; Max-Age=' +
      localSessionLifetimeSeconds
  );

  const response = LocalSessionResponseSchema.parse({
    authenticated: true,
    method: 'local',
    username
  });
  return context.json(response, status);
}

app.post('/api/v1/auth/register', async (context) => {
  context.header('Cache-Control', 'no-store');
  if (!localAuthEnabled) return apiError(context, 'Local sign-in is disabled.', 404);

  let body: unknown;
  try {
    body = await context.req.json();
  } catch {
    return apiError(context, 'Invalid registration request.', 400);
  }

  const request = LocalRegisterRequestSchema.safeParse(body);
  if (!request.success) {
    return apiError(context, 'Invalid registration request.', 400, toFieldErrors(request.error.issues));
  }

  const username = normalizeUsername(request.data.username);
  const demoUsername = normalizeUsername(Bun.env.LEARNING_CENTER_LOCAL_USERNAME ?? 'demo');
  if (Bun.env.LEARNING_CENTER_LOCAL_PASSWORD && username === demoUsername) {
    return apiError(context, 'That username is unavailable.', 409);
  }

  try {
    if (!(await createLocalAccount(username, request.data.password))) {
      return apiError(context, 'That username is unavailable.', 409);
    }
  } catch {
    return apiError(context, 'Local account storage is unavailable.', 503);
  }

  return issueLocalSession(context, username, 201);
});

app.post('/api/v1/auth/login', async (context) => {
  context.header('Cache-Control', 'no-store');
  if (!localAuthEnabled) return apiError(context, 'Local sign-in is disabled.', 404);

  let body: unknown;
  try {
    body = await context.req.json();
  } catch {
    return apiError(context, 'Invalid login request.', 400);
  }

  const request = LocalLoginRequestSchema.safeParse(body);
  if (!request.success) {
    return apiError(context, 'Invalid login request.', 400, toFieldErrors(request.error.issues));
  }

  const username = normalizeUsername(request.data.username);
  const expectedUsername = normalizeUsername(Bun.env.LEARNING_CENTER_LOCAL_USERNAME ?? 'demo');
  const expectedPassword = Bun.env.LEARNING_CENTER_LOCAL_PASSWORD;
  const isConfiguredDemoAccount =
    expectedPassword !== undefined &&
    constantTimeMatches(username, expectedUsername) &&
    constantTimeMatches(request.data.password, expectedPassword);

  if (isConfiguredDemoAccount) return issueLocalSession(context, username);

  try {
    const isRegisteredAccount = await verifyLocalAccount(username, request.data.password);
    if (!isRegisteredAccount) {
      return apiError(context, 'Username or password is incorrect.', 401);
    }
  } catch {
    return apiError(context, 'Local account storage is unavailable.', 503);
  }

  return issueLocalSession(context, username);
});

app.get('/api/v1/auth/session', (context) => {
  context.header('Cache-Control', 'no-store');

  const localToken = readCookie(context, localSessionCookie);
  const local = localAuthEnabled ? readLocalSession(context) : null;
  if (local) {
    const response = AuthSessionResponseSchema.parse({
      authenticated: true,
      method: 'local',
      username: local.session.username
    });
    return context.json(response, 200);
  }
  if (localToken) clearLocalSessionCookie(context);

  const entraToken = readCookie(context, entraSessionCookieName());
  if (entraToken && hasEntraSession(entraToken)) {
    const response = AuthSessionResponseSchema.parse({
      authenticated: true,
      method: 'microsoft'
    });
    return context.json(response, 200);
  }
  if (entraToken) {
    revokeEntraSession(entraToken);
    appendCookie(context, clearEntraSessionCookie());
  }

  return apiError(context, 'Sign-in required.', 401);
});

app.post('/api/v1/auth/logout', (context) => {
  context.header('Cache-Control', 'no-store');

  const local = readLocalSession(context);
  if (local) localSessions.delete(local.token);
  const entraToken = readCookie(context, entraSessionCookieName());
  revokeEntraSession(entraToken);
  clearLocalSessionCookie(context);
  appendCookie(context, clearEntraSessionCookie());
  appendCookie(context, clearEntraTransactionCookie());

  const response = LocalLogoutResponseSchema.parse({ authenticated: false });
  return context.json(response, 200);
});

export default {
  hostname: '127.0.0.1',
  port: Number(Bun.env.API_PORT ?? 3001),
  fetch: app.fetch
};
