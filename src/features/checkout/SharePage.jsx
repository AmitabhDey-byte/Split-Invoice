import React, { useCallback, useEffect, useState } from 'react';
import { Check, LockKeyhole, Wallet } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import AppHeader from '../../components/AppHeader';
import { Amount, Notice, Receipt, SplitRows, Status } from '../../components/Primitives';
import { ErrorScreen, Loading } from '../../components/Screen';
import { money } from '../../lib/format';
import { request } from '../../lib/http';

export default function SharePage() {
  const location = useLocation();
  const token = location.hash.slice(1);
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const refresh = useCallback(async () => {
    try {
      setData(await request('/share', { token }));
    } catch (failure) {
      setError(failure);
    }
  }, [token]);

  useEffect(() => {
    refresh();
    window.addEventListener('focus', refresh);
    return () => window.removeEventListener('focus', refresh);
  }, [refresh]);

  async function act(action) {
    setError(null);
    setBusy(true);
    try {
      setData(
        await request(`/share/${action}`, {
          method: 'POST',
          token,
          body: { version: data.milestone.version },
        }),
      );
    } catch (failure) {
      setError(failure);
      await refresh();
    } finally {
      setBusy(false);
    }
  }

  if (
    error?.status === 404 ||
    (data && location.pathname !== (data.mode === 'review' ? '/review' : '/checkout'))
  ) {
    return (
      <ErrorScreen
        code="404"
        title="Link unavailable"
        text="This link may have expired or been replaced. Ask the project owner for a fresh link."
      />
    );
  }
  if (error && !data)
    return (
      <ErrorScreen
        title="Milestone unavailable"
        text={error.message}
        requestId={error.requestId}
        retry={() => {
          setError(null);
          refresh();
        }}
      />
    );
  if (!data) return <Loading label="Opening milestone" />;
  const { milestone, members, mode, member } = data;
  const review = mode === 'review';

  return (
    <div className="workspace link-page">
      <AppHeader showNetwork>
        <Link className="button secondary" to="/workspace">
          Workspace
        </Link>
      </AppHeader>
      <main className="link-content">
        <div className="eyebrow">
          {data.title} · {data.client}
        </div>
        <h1>{review ? 'Review your split' : 'Milestone checkout'}</h1>
        {error && <Notice>{error.message}</Notice>}
        <section className="panel link-panel">
          <header>
            <div>
              <h2>{milestone.title}</h2>
              <p>
                {milestone.note} · Revision {milestone.version}
              </p>
            </div>
            <Status state={milestone.status} />
          </header>
          <Amount value={milestone.total} />
          <SplitRows members={members} milestone={milestone} />
          {review && (
            <div className="review-box">
              <Wallet size={20} />
              <div>
                <strong>{members[member].name} · Your receiving wallet</strong>
                <code>{members[member].wallet}</code>
              </div>
            </div>
          )}
          {milestone.receipt ? (
            <Receipt receipt={milestone.receipt} />
          ) : review ? (
            milestone.approvals.includes(member) ? (
              <div className="approved-note" role="status">
                <Check size={18} /> You approved revision {milestone.version}.
              </div>
            ) : (
              <button className="button primary full" disabled={busy} onClick={() => act('approve')}>
                {busy ? 'Approving…' : 'Approve amount and wallet'}
              </button>
            )
          ) : milestone.status === 'review' ? (
            <div className="lock-note">
              <LockKeyhole size={17} /> Waiting for all collaborators to approve this revision.
            </div>
          ) : data.demoEnabled ? (
            <>
              <p className="payment-hint">
                A generated demo wallet pays {members.length} recipients in one transaction using SPLITUSD on
                Stellar testnet.
              </p>
              <button
                className="button primary full"
                disabled={busy}
                aria-live="polite"
                onClick={() => act('pay')}
              >
                {busy
                  ? 'Confirming on Stellar…'
                  : milestone.status === 'processing'
                    ? 'Check payment'
                    : `Pay $${money(milestone.total)} test USD`}
              </button>
            </>
          ) : (
            <div className="lock-note">
              <LockKeyhole size={17} /> Testnet checkout is disabled in this environment.
            </div>
          )}
        </section>
        <p className="policy-notice">
          <Link to="/privacy">Privacy Policy</Link> · <Link to="/terms">Terms of Use</Link>
        </p>
      </main>
    </div>
  );
}
