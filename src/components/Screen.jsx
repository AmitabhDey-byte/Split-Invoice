import React from 'react';
import { ArrowLeft, CircleAlert, RefreshCw } from 'lucide-react';
import { Link } from 'react-router-dom';
import AppHeader from './AppHeader';

export function Loading({ label = 'Opening SplitInvoice', inline = false }) {
  return (
    <div className={inline ? 'loading-inline' : 'loading-screen'} role="status" aria-live="polite">
      <span className="loader-ring" aria-hidden="true" />
      <span>{label}</span>
    </div>
  );
}

export function ErrorScreen({
  title = 'Something went wrong',
  text = 'Try loading the page again.',
  code,
  requestId,
  retry,
  home = '/',
}) {
  return (
    <div className="screen">
      <AppHeader />
      <main className="screen-content">
        <CircleAlert size={30} aria-hidden="true" />
        {code && <span className="eyebrow">{code}</span>}
        <h1>{title}</h1>
        <p>{text}</p>
        {requestId && <code>Request {requestId}</code>}
        <div className="actions">
          <Link className="button secondary" to={home}>
            <ArrowLeft size={16} /> Go back
          </Link>
          {retry && (
            <button className="button primary" onClick={retry}>
              <RefreshCw size={16} /> Try again
            </button>
          )}
        </div>
      </main>
    </div>
  );
}

export class ErrorBoundary extends React.Component {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? <ErrorScreen retry={() => window.location.reload()} /> : this.props.children;
  }
}
