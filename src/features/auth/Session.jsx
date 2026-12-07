import React, { createContext, useContext, useEffect, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { Check, CircleAlert } from 'lucide-react';
import AppHeader from '../../components/AppHeader';
import { Notice } from '../../components/Primitives';
import { ErrorScreen, Loading } from '../../components/Screen';
import { request } from '../../lib/http';

const SessionContext = createContext(null);

export function SessionProvider({ children }) {
  const [session, setSession] = useState(null);
  const [error, setError] = useState(null);
  async function load() {
    setError(null);
    try {
      setSession(await request('/session'));
    } catch (failure) {
      setError(failure);
    }
  }
  useEffect(() => {
    load();
  }, []);

  async function signIn(method, body) {
    const result = await request(`/session/${method}`, { method: 'POST', body });
    setSession((previous) => ({ ...previous, account: result.account }));
  }
  async function signOut() {
    await request('/session/logout', { method: 'POST' });
    setSession((previous) => ({ ...previous, account: null }));
  }

  return (
    <SessionContext.Provider value={{ session, error, load, signIn, signOut }}>
      {children}
    </SessionContext.Provider>
  );
}

export const useSession = () => useContext(SessionContext);

export function RequireAccount({ children }) {
  const { session, error, load } = useSession();
  const location = useLocation();
  if (error)
    return (
      <ErrorScreen
        title="Workspace unavailable"
        text={error.message}
        requestId={error.requestId}
        retry={load}
      />
    );
  if (!session) return <Loading label="Checking your session" />;
  if (!session.account) return <Navigate to="/sign-in" state={{ from: location.pathname }} replace />;
  return children;
}

export default function Auth() {
  const { session, error: sessionError, load, signIn } = useSession();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');
  const location = useLocation();
  const navigate = useNavigate();
  const registration = location.pathname === '/register';
  const from = location.state?.from || '/workspace';
  const open = from.startsWith('/workspace') ? from : '/workspace';

  async function submit(method, body) {
    setError('');
    setBusy(method);
    try {
      await signIn(method, body);
      navigate(open, { replace: true });
    } catch (failure) {
      setError(failure.message);
    } finally {
      setBusy('');
    }
  }

  if (sessionError)
    return <ErrorScreen title="Sign-in unavailable" text={sessionError.message} retry={load} />;
  if (!session) return <Loading label="Checking your session" />;
  if (session.account) return <Navigate to={open} replace />;
  if (registration && !session.signupEnabled) return <Navigate to="/sign-in" replace />;
  return (
    <div className="auth-page">
      <AppHeader>
        <Link className="button secondary" to="/help">
          Help
        </Link>
      </AppHeader>
      <main className="auth-content">
        <section className="auth-intro">
          <div className="eyebrow">SplitInvoice workspace</div>
          <h1>
            Keep everyone
            <br />
            in the loop.
          </h1>
          <p>
            <Check size={17} /> Agree on amounts before the work starts.
          </p>
          <p>
            <Check size={17} /> Track approvals and every settled milestone.
          </p>
        </section>
        <section className="panel auth-card">
          <h2>{registration ? 'Create a workspace' : 'Sign in'}</h2>
          <form
            className="dialog-form"
            onSubmit={(event) => {
              event.preventDefault();
              submit(
                registration ? 'register' : 'login',
                Object.fromEntries(new FormData(event.currentTarget)),
              );
            }}
          >
            {registration && (
              <label>
                Your name
                <input name="name" autoComplete="name" maxLength={80} required />
              </label>
            )}
            <label>
              Email
              <input name="email" type="email" autoComplete="email" maxLength={254} required />
            </label>
            <label>
              Password
              <input
                name="password"
                type="password"
                minLength={12}
                maxLength={128}
                autoComplete={registration ? 'new-password' : 'current-password'}
                required
              />
            </label>
            {registration && <p>Use at least 12 characters.</p>}
            {registration && (
              <p className="policy-notice">
                By creating a workspace, you agree to the <Link to="/terms">Terms of Use</Link>. See the{' '}
                <Link to="/privacy">Privacy Policy</Link> for how we use your information.
              </p>
            )}
            {error && <Notice>{error}</Notice>}
            <button className="button primary full" disabled={Boolean(busy)}>
              {busy && busy !== 'demo' ? 'Opening workspace…' : registration ? 'Create workspace' : 'Sign in'}
            </button>
          </form>
          {session.demoEnabled && !registration && (
            <button className="button secondary full" disabled={Boolean(busy)} onClick={() => submit('demo')}>
              {busy === 'demo' ? 'Preparing the demo…' : 'Try a sample project'}
            </button>
          )}
          {session.signupEnabled && (
            <p className="auth-switch">
              {registration ? 'Already have an account?' : 'New to SplitInvoice?'}{' '}
              <Link to={registration ? '/sign-in' : '/register'} state={location.state}>
                {registration ? 'Sign in' : 'Create an account'}
              </Link>
            </p>
          )}
          {session.demoEnabled && !registration && (
            <p className="auth-note">
              <CircleAlert size={15} /> The sample project uses testnet only.
            </p>
          )}
          {!registration && (
            <p className="policy-notice">
              <Link to="/privacy">Privacy Policy</Link> · <Link to="/terms">Terms of Use</Link>
            </p>
          )}
        </section>
      </main>
    </div>
  );
}
