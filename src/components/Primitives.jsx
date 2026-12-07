import React, { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, Check, CircleAlert, X } from 'lucide-react';
import { date, money, names } from '../lib/format';
import { reviewPath } from '../lib/paths';

export function Status({ state, children }) {
  return (
    <span className={`status ${state}`}>
      <span />
      {children || names[state]}
    </span>
  );
}

export function Network() {
  return (
    <span className="network">
      <span /> Stellar testnet
    </span>
  );
}

export function Notice({ children }) {
  return (
    <div className="notice" role="alert">
      <CircleAlert size={18} aria-hidden="true" />
      {children}
    </div>
  );
}

export function Amount({ value, unit = true }) {
  return (
    <span className="amount">
      <span>${money(value)}</span>
      {unit && <small> test USD</small>}
    </span>
  );
}

export function Avatar({ member, index }) {
  return (
    <span className={`avatar tone-${index}`} aria-hidden="true">
      {member.name
        .split(/\s+/)
        .slice(0, 2)
        .map((part) => part[0])
        .join('')
        .toUpperCase()}
    </span>
  );
}

export function Dialog({ title, close, children }) {
  const ref = useRef(null);
  useEffect(() => {
    ref.current.showModal();
  }, []);
  return (
    <dialog ref={ref} onCancel={close} aria-label={title}>
      <header>
        <h2>{title}</h2>
        <button className="icon-button" onClick={close} aria-label="Close dialog">
          <X size={19} />
        </button>
      </header>
      {children}
    </dialog>
  );
}

export function Receipt({ receipt }) {
  return (
    <section className="receipt">
      <div className="receipt-icon">
        <Check size={20} />
      </div>
      <div>
        <strong>Payment confirmed</strong>
        <p>
          Ledger {receipt.ledger.toLocaleString()} · {date(receipt.at)}
        </p>
        <a
          className="external"
          href={`https://stellar.expert/explorer/testnet/tx/${receipt.hash}`}
          target="_blank"
          rel="noreferrer"
        >
          View transaction <ArrowUpRight size={15} />
        </a>
      </div>
    </section>
  );
}

export function SplitRows({ members, milestone, reviewLinks = false }) {
  return (
    <div className="split-rows">
      {members.map((member, index) => (
        <div className="split-row" key={member.id}>
          <Avatar member={member} index={index} />
          <div className="member-info">
            <strong>{member.name}</strong>
            <small>{member.role}</small>
          </div>
          <Amount value={milestone.amounts[index]} unit={false} />
          <div className="row-end">
            {reviewLinks ? (
              <Link className="row-link" to={reviewPath(milestone.reviews[index])}>
                {milestone.approvals.includes(index) ? 'Approved' : 'Review'} <ArrowUpRight size={14} />
              </Link>
            ) : (
              <code title={member.wallet}>
                {member.wallet.slice(0, 6)}…{member.wallet.slice(-4)}
              </code>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}
