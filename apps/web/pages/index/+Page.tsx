import {
  ApiErrorResponseSchema,
  AuthMethodsResponseSchema,
  AuthSessionResponseSchema,
  LocalLoginRequestSchema,
  LocalRegisterRequestSchema,
  LocalLogoutResponseSchema,
  type AuthMethodsResponse,
  type AuthSessionResponse
} from '@equipo8/contracts/v1';
import { useEffect, useState, type FormEvent } from 'react';

async function readErrorMessage(response: Response): Promise<string> {
  const body: unknown = await response.json().catch(() => null);
  const error = ApiErrorResponseSchema.safeParse(body);
  return error.success ? error.data.detail : 'The request could not be completed.';
}

export default function Page() {
  const [session, setSession] = useState<AuthSessionResponse | null>(null);
  const [methods, setMethods] = useState<AuthMethodsResponse | null>(null);
  const [authMode, setAuthMode] = useState<'login' | 'signup'>('login');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [isCheckingSession, setIsCheckingSession] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const pageUrl = new URL(window.location.href);
    const callbackFailed = pageUrl.searchParams.get('auth_error') === '1';
    if (callbackFailed) {
      setError('Microsoft sign-in could not be completed. Please try again.');
      window.history.replaceState(null, '', pageUrl.pathname);
    } else if (pageUrl.searchParams.get('signed_in') === '1') {
      window.history.replaceState(null, '', pageUrl.pathname);
    }

    async function loadAuthState() {
      try {
        const methodsResponse = await fetch('/api/v1/auth/methods', { credentials: 'same-origin' });
        if (!methodsResponse.ok) throw new Error(await readErrorMessage(methodsResponse));
        const availableMethods = AuthMethodsResponseSchema.parse(await methodsResponse.json());
        if (active) setMethods(availableMethods);
      } catch (reason: unknown) {
        if (active) {
          setError(reason instanceof Error ? reason.message : 'Sign-in methods are unavailable.');
        }
      }

      try {
        const sessionResponse = await fetch('/api/v1/auth/session', { credentials: 'same-origin' });
        if (sessionResponse.status === 401) return;
        if (!sessionResponse.ok) throw new Error(await readErrorMessage(sessionResponse));
        const currentSession = AuthSessionResponseSchema.parse(await sessionResponse.json());
        if (active) {
          setSession(currentSession);
          setError(null);
        }
      } catch (reason: unknown) {
        if (active) {
          setError(reason instanceof Error ? reason.message : 'Sign-in is unavailable.');
        }
      } finally {
        if (active) setIsCheckingSession(false);
      }
    }

    void loadAuthState();
    return () => {
      active = false;
    };
  }, []);

  async function handleLocalSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    const isSigningUp = authMode === 'signup';
    if (isSigningUp && password !== confirmPassword) {
      setError('Las contraseñas no coinciden / Passwords do not match.');
      return;
    }

    const request = isSigningUp
      ? LocalRegisterRequestSchema.safeParse({ username, password })
      : LocalLoginRequestSchema.safeParse({ username, password });
    if (!request.success) {
      setError(
        isSigningUp
          ? 'Use 3–32 letters, numbers, dots, underscores, or hyphens and a password of at least 8 characters.'
          : 'Ingresa tu usuario y contraseña / Enter your username and password.'
      );
      return;
    }

    setIsSubmitting(true);
    try {
      const response = await fetch(isSigningUp ? '/api/v1/auth/register' : '/api/v1/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify(request.data)
      });
      if (!response.ok) throw new Error(await readErrorMessage(response));

      setSession(AuthSessionResponseSchema.parse(await response.json()));
      setPassword('');
      setConfirmPassword('');
    } catch (reason: unknown) {
      setError(reason instanceof Error ? reason.message : 'Local sign-in failed.');
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleLogout() {
    setError(null);
    try {
      const response = await fetch('/api/v1/auth/logout', {
        method: 'POST',
        credentials: 'same-origin'
      });
      if (!response.ok) throw new Error(await readErrorMessage(response));
      LocalLogoutResponseSchema.parse(await response.json());
      setSession(null);
    } catch (reason: unknown) {
      setError(reason instanceof Error ? reason.message : 'Sign-out failed.');
    }
  }

  const showMicrosoftSignIn = methods?.microsoft_sso_enabled === true;
  const showLocalSignIn = methods?.local_auth_enabled === true;
  const signInDescription =
    showMicrosoftSignIn && showLocalSignIn
      ? 'Use your company Microsoft account or create a local development account.'
      : showMicrosoftSignIn
        ? 'Use your company Microsoft account to sign in.'
        : showLocalSignIn
          ? 'Create a local development account or sign in with one.'
          : null;

  return (
    <section className="mx-auto w-full max-w-xl">
      <div className="rounded-3xl border border-white/10 bg-slate-900/80 p-8 shadow-2xl shadow-cyan-950/30 sm:p-10">
        <p className="text-sm font-semibold uppercase tracking-[0.2em] text-cyan-300">
          Learning Center
        </p>

        {session ? (
          <div className="mt-7 space-y-6" aria-live="polite">
            <div className="space-y-3">
              <h1 className="text-3xl font-bold tracking-tight">Sesión iniciada / Signed in</h1>
              {session.method === 'local' ? (
                <>
                  <p className="text-slate-300">
                    Cuenta local: <strong className="text-white">{session.username}</strong>
                  </p>
                  <p className="text-sm text-slate-400">
                    Cuenta sintética de desarrollo. No está vinculada a una identidad ni a registros reales.
                  </p>
                </>
              ) : (
                <p className="text-slate-300">Signed in with your Microsoft account.</p>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-4">
              <a
                className="inline-flex rounded-lg bg-cyan-300 px-4 py-2 font-semibold text-slate-950 transition hover:bg-cyan-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-200"
                href="/app/scaffold-check"
              >
                Revisar la app / Check the app
              </a>
              <button
                className="rounded-lg border border-white/15 px-4 py-2 font-semibold text-slate-100 transition hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-200 disabled:cursor-wait disabled:opacity-60"
                disabled={isSubmitting}
                onClick={handleLogout}
                type="button"
              >
                Salir / Sign out
              </button>
            </div>
          </div>
        ) : (
          <div className="mt-7 space-y-6">
            <div className="space-y-3">
              <h1 className="text-3xl font-bold tracking-tight">Iniciar sesión / Sign in</h1>
              {signInDescription ? <p className="text-slate-300">{signInDescription}</p> : null}
            </div>

            {isCheckingSession ? (
              <p className="text-sm text-slate-400" role="status">
                Revisando sesión / Checking session…
              </p>
            ) : null}

            {error ? (
              <p className="rounded-lg border border-rose-400/30 bg-rose-400/10 px-4 py-3 text-sm text-rose-200" role="alert">
                {error}
              </p>
            ) : null}

            {showMicrosoftSignIn ? (
              <a
                className="inline-flex w-full items-center justify-center rounded-xl bg-cyan-300 px-4 py-3 font-semibold text-slate-950 transition hover:bg-cyan-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-200"
                href="/api/v1/auth/microsoft/login"
                aria-disabled={isCheckingSession}
                onClick={(event) => {
                  if (isCheckingSession) event.preventDefault();
                }}
              >
                Sign in with Microsoft
              </a>
            ) : null}

            {showLocalSignIn ? (
              <div className="space-y-4 border-t border-white/10 pt-5">
                <div className="flex flex-wrap gap-3 text-sm font-medium" aria-label="Local account access">
                  <button
                    className={authMode === 'login' ? 'text-cyan-200 underline underline-offset-4' : 'text-slate-400 hover:text-white'}
                    onClick={() => {
                      setAuthMode('login');
                      setError(null);
                      setConfirmPassword('');
                    }}
                    type="button"
                  >
                    Iniciar sesión / Sign in
                  </button>
                  <button
                    className={authMode === 'signup' ? 'text-cyan-200 underline underline-offset-4' : 'text-slate-400 hover:text-white'}
                    onClick={() => {
                      setAuthMode('signup');
                      setError(null);
                    }}
                    type="button"
                  >
                    Crear cuenta / Sign up
                  </button>
                </div>
                <form className="space-y-5" onSubmit={handleLocalSubmit}>
                  <label className="block space-y-2">
                    <span className="text-sm font-medium">Usuario / Username</span>
                    <input
                      autoComplete="username"
                      className="w-full rounded-xl border border-white/15 bg-slate-950 px-4 py-3 text-white outline-none transition placeholder:text-slate-500 focus:border-cyan-300 focus:ring-2 focus:ring-cyan-300/20"
                      onChange={(event) => setUsername(event.currentTarget.value)}
                      required
                      value={username}
                    />
                  </label>

                  <label className="block space-y-2">
                    <span className="text-sm font-medium">Contraseña / Password</span>
                    <input
                      autoComplete={authMode === 'signup' ? 'new-password' : 'current-password'}
                      className="w-full rounded-xl border border-white/15 bg-slate-950 px-4 py-3 text-white outline-none transition placeholder:text-slate-500 focus:border-cyan-300 focus:ring-2 focus:ring-cyan-300/20"
                      onChange={(event) => setPassword(event.currentTarget.value)}
                      required
                      type="password"
                      value={password}
                    />
                  </label>

                  {authMode === 'signup' ? (
                    <label className="block space-y-2">
                      <span className="text-sm font-medium">Confirmar contraseña / Confirm password</span>
                      <input
                        autoComplete="new-password"
                        className="w-full rounded-xl border border-white/15 bg-slate-950 px-4 py-3 text-white outline-none transition placeholder:text-slate-500 focus:border-cyan-300 focus:ring-2 focus:ring-cyan-300/20"
                        onChange={(event) => setConfirmPassword(event.currentTarget.value)}
                        required
                        type="password"
                        value={confirmPassword}
                      />
                    </label>
                  ) : null}

                  <button
                    className="w-full rounded-xl border border-white/15 px-4 py-3 font-semibold text-slate-100 transition hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-200 disabled:cursor-wait disabled:opacity-60"
                    disabled={isSubmitting || isCheckingSession}
                    type="submit"
                  >
                    {isSubmitting
                      ? authMode === 'signup' ? 'Creando cuenta… / Creating account…' : 'Entrando… / Signing in…'
                      : authMode === 'signup' ? 'Crear cuenta / Create account' : 'Entrar / Sign in'}
                  </button>
                </form>
              </div>
            ) : null}

            {!isCheckingSession && methods && !showMicrosoftSignIn && !showLocalSignIn ? (
              <p className="text-sm text-slate-400" role="status">
                Sign-in is not configured. Contact the application owner.
              </p>
            ) : null}

            {showLocalSignIn ? (
              <p className="text-xs text-slate-500">
                Cuenta local de desarrollo; no es una cuenta de empresa ni da acceso a datos de empleados. / Local development account only; it is not a company identity and grants no employee-data access.
              </p>
            ) : null}
          </div>
        )}
      </div>
    </section>
  );
}
