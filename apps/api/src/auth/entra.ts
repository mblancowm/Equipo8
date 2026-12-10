import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import * as oidc from 'openid-client';

type EntraConfiguration = {
  tenantId: string;
  clientId: string;
  callbackUrl: string;
  clientSecret: string;
  issuer: string;
};

type PendingSignIn = {
  transactionCookie: string;
  codeVerifier: string;
  nonce: string;
  expiresAt: number;
  configurationFingerprint: string;
};

type EntraSession = {
  issuer: string;
  subject: string;
  tenantId: string;
  configurationFingerprint: string;
  expiresAt: number;
};

const transactionCookieName = 'learning_center_entra_transaction';
const sessionCookieName = 'learning_center_entra_session';
const transactionLifetimeSeconds = 5 * 60;
const pendingSignIns = new Map<string, PendingSignIn>();
const entraSessions = new Map<string, EntraSession>();

let discoveredConfiguration: Promise<oidc.Configuration> | undefined;
let discoveredFingerprint: string | undefined;

function fingerprint(configuration: EntraConfiguration): string {
  return createHash('sha256')
    .update(`${configuration.tenantId}
${configuration.clientId}
${configuration.callbackUrl}
${configuration.clientSecret}`)
    .digest('hex');
}

function readConfiguration(): EntraConfiguration | null {
  const tenantId = Bun.env.LEARNING_CENTER_ENTRA_TENANT_ID?.trim() ?? '';
  const clientId = Bun.env.LEARNING_CENTER_ENTRA_CLIENT_ID?.trim() ?? '';
  const callbackUrl = Bun.env.LEARNING_CENTER_ENTRA_CALLBACK_URL?.trim() ?? '';
  const clientSecret = Bun.env.LEARNING_CENTER_ENTRA_CLIENT_SECRET?.trim() ?? '';
  const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

  if (!uuid.test(tenantId) || !uuid.test(clientId) || !callbackUrl || !clientSecret) return null;

  let parsedCallback: URL;
  try {
    parsedCallback = new URL(callbackUrl);
  } catch {
    return null;
  }

  const callbackPath = '/api/v1/auth/microsoft/callback';
  const localHost = ['localhost', '127.0.0.1', '[::1]'].includes(parsedCallback.hostname);
  const secureCallback = parsedCallback.protocol === 'https:';
  const developmentCallback = parsedCallback.protocol === 'http:' && localHost && Bun.env.NODE_ENV !== 'production';

  if (
    (!secureCallback && !developmentCallback) ||
    parsedCallback.pathname !== callbackPath ||
    parsedCallback.search !== '' ||
    parsedCallback.hash !== '' ||
    parsedCallback.username !== '' ||
    parsedCallback.password !== ''
  ) {
    return null;
  }

  const normalizedTenantId = tenantId.toLowerCase();
  return {
    tenantId: normalizedTenantId,
    clientId,
    callbackUrl: parsedCallback.toString(),
    clientSecret,
    issuer: `https://login.microsoftonline.com/${normalizedTenantId}/v2.0`
  };
}

export function isEntraSignInConfigured(): boolean {
  return readConfiguration() !== null;
}

function getSecureCookieAttribute(configuration: EntraConfiguration): string {
  return new URL(configuration.callbackUrl).protocol === 'https:' ? '; Secure' : '';
}

function makeCookie(name: string, value: string, maxAge: number, configuration: EntraConfiguration): string {
  return `${name}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${getSecureCookieAttribute(configuration)}`;
}

function clearCookie(name: string, configuration: EntraConfiguration | null): string {
  const secure = configuration && getSecureCookieAttribute(configuration);
  return `${name}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${secure || ''}`;
}

export function entraTransactionCookieName(): string {
  return transactionCookieName;
}

export function entraSessionCookieName(): string {
  return sessionCookieName;
}

export function createEntraTransactionCookie(value: string): string | null {
  const configuration = readConfiguration();
  return configuration ? makeCookie(transactionCookieName, value, transactionLifetimeSeconds, configuration) : null;
}

export function createEntraSessionCookie(value: string, maxAge: number): string | null {
  const configuration = readConfiguration();
  return configuration ? makeCookie(sessionCookieName, value, maxAge, configuration) : null;
}

export function clearEntraTransactionCookie(): string {
  return clearCookie(transactionCookieName, readConfiguration());
}

export function clearEntraSessionCookie(): string {
  return clearCookie(sessionCookieName, readConfiguration());
}

async function getOpenIdConfiguration(configuration: EntraConfiguration): Promise<oidc.Configuration> {
  const currentFingerprint = fingerprint(configuration);
  if (discoveredConfiguration && discoveredFingerprint === currentFingerprint) return discoveredConfiguration;

  discoveredFingerprint = currentFingerprint;
  const attempt = oidc.discovery(
    new URL(configuration.issuer),
    configuration.clientId,
    undefined,
    oidc.ClientSecretBasic(configuration.clientSecret)
  );
  discoveredConfiguration = attempt.catch((error: unknown) => {
    if (discoveredFingerprint === currentFingerprint) discoveredConfiguration = undefined;
    throw error;
  });
  return discoveredConfiguration;
}

function removeExpiredEntries(): void {
  const now = Date.now();
  for (const [state, signIn] of pendingSignIns) {
    if (signIn.expiresAt <= now) pendingSignIns.delete(state);
  }
  for (const [token, session] of entraSessions) {
    if (session.expiresAt <= now) entraSessions.delete(token);
  }
}

export async function beginEntraSignIn(): Promise<{ authorizationUrl: string; transactionCookie: string } | null> {
  const configuration = readConfiguration();
  if (!configuration) return null;

  removeExpiredEntries();
  const openIdConfiguration = await getOpenIdConfiguration(configuration);
  const codeVerifier = oidc.randomPKCECodeVerifier();
  const codeChallenge = await oidc.calculatePKCECodeChallenge(codeVerifier);
  const state = oidc.randomState();
  const nonce = oidc.randomNonce();
  const transactionCookie = randomBytes(32).toString('base64url');
  const authorizationUrl = oidc.buildAuthorizationUrl(openIdConfiguration, {
    redirect_uri: configuration.callbackUrl,
    response_type: 'code',
    scope: 'openid',
    state,
    nonce,
    code_challenge: codeChallenge,
    code_challenge_method: 'S256'
  });

  pendingSignIns.set(state, {
    transactionCookie,
    codeVerifier,
    nonce,
    expiresAt: Date.now() + transactionLifetimeSeconds * 1000,
    configurationFingerprint: fingerprint(configuration)
  });

  return { authorizationUrl: authorizationUrl.href, transactionCookie };
}

function constantTimeMatches(candidate: string, expected: string): boolean {
  const candidateHash = createHash('sha256').update(candidate).digest();
  const expectedHash = createHash('sha256').update(expected).digest();
  return timingSafeEqual(candidateHash, expectedHash);
}

export async function completeEntraSignIn(
  callbackUrl: URL,
  transactionCookie: string | null
): Promise<{ token: string; maxAgeSeconds: number } | null> {
  const configuration = readConfiguration();
  if (!configuration || !transactionCookie) return null;

  const expectedCallback = new URL(configuration.callbackUrl);
  if (callbackUrl.origin !== expectedCallback.origin || callbackUrl.pathname !== expectedCallback.pathname) return null;

  removeExpiredEntries();
  const states = callbackUrl.searchParams.getAll('state');
  if (states.length !== 1) return null;

  const state = states[0];
  if (!state) return null;
  const pending = pendingSignIns.get(state);
  if (!pending) return null;
  if (pending.expiresAt <= Date.now() || pending.configurationFingerprint !== fingerprint(configuration)) {
    pendingSignIns.delete(state);
    return null;
  }
  if (!constantTimeMatches(transactionCookie, pending.transactionCookie)) return null;
  pendingSignIns.delete(state);

  const errors = callbackUrl.searchParams.getAll('error');
  const codes = callbackUrl.searchParams.getAll('code');
  if (errors.length > 0 || codes.length !== 1 || callbackUrl.searchParams.has('error_description')) return null;

  const openIdConfiguration = await getOpenIdConfiguration(configuration);
  const tokenResponse = await oidc.authorizationCodeGrant(
    openIdConfiguration,
    callbackUrl,
    {
      pkceCodeVerifier: pending.codeVerifier,
      expectedState: state,
      expectedNonce: pending.nonce,
      idTokenExpected: true
    },
    { redirect_uri: configuration.callbackUrl }
  );

  const claims = tokenResponse.claims();
  if (
    !claims ||
    typeof claims.sub !== 'string' ||
    claims.sub.length === 0 ||
    claims.iss !== configuration.issuer ||
    typeof claims.tid !== 'string' ||
    claims.tid.toLowerCase() !== configuration.tenantId ||
    typeof claims.exp !== 'number' ||
    claims.exp * 1000 <= Date.now()
  ) {
    return null;
  }

  removeExpiredEntries();
  const maxAgeSeconds = Math.floor(claims.exp - Date.now() / 1000);
  if (maxAgeSeconds < 1) return null;

  const token = randomBytes(32).toString('base64url');
  entraSessions.set(token, {
    issuer: claims.iss,
    subject: claims.sub,
    tenantId: configuration.tenantId,
    configurationFingerprint: fingerprint(configuration),
    expiresAt: claims.exp * 1000
  });
  return { token, maxAgeSeconds };
}

export function hasEntraSession(token: string): boolean {
  removeExpiredEntries();
  const configuration = readConfiguration();
  const session = entraSessions.get(token);
  if (
    !configuration ||
    !session ||
    session.expiresAt <= Date.now() ||
    session.configurationFingerprint !== fingerprint(configuration)
  ) {
    entraSessions.delete(token);
    return false;
  }
  return true;
}

export function revokeEntraSession(token: string | null): void {
  if (token) entraSessions.delete(token);
}
