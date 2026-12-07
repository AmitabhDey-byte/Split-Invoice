import React, { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Clipboard, Plus } from 'lucide-react';
import { Dialog, Notice } from '../../components/Primitives';
import { date, money } from '../../lib/format';
import { checkoutPath, reviewPath } from '../../lib/paths';

export function EditSplit({ project, milestone, close, save }) {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function submit(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true);
    setError('');
    try {
      await save(project.members.map((_, index) => form.get(`amount-${index}`)));
    } catch (failure) {
      setError(failure.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <Dialog title="Edit the split" close={close}>
      <form onSubmit={submit} className="dialog-form">
        <p>
          Keep the milestone total at <strong>${money(milestone.total)}</strong>. Changing amounts clears all
          approvals for this milestone.
        </p>
        {project.members.map((member, index) => (
          <label key={member.id}>
            {member.name}{' '}
            <input
              name={`amount-${index}`}
              type="number"
              inputMode="decimal"
              min="0.01"
              max="999999"
              step="0.01"
              defaultValue={(milestone.amounts[index] / 100).toFixed(2)}
              required
            />
          </label>
        ))}
        {error && <Notice>{error}</Notice>}
        <div className="actions">
          <button type="button" className="button secondary" onClick={close}>
            Cancel
          </button>
          <button className="button primary" disabled={busy}>
            {busy ? 'Saving…' : 'Save split'}
          </button>
        </div>
      </form>
    </Dialog>
  );
}

export function NewProject({ close, save }) {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [stage, setStage] = useState(0);
  const [memberCount, setMemberCount] = useState(3);
  const [milestoneCount, setMilestoneCount] = useState(2);
  const form = useRef(null);
  const people = Array.from({ length: memberCount }, (_, index) => index);
  const payments = Array.from({ length: milestoneCount }, (_, index) => index);

  async function submit(event) {
    event.preventDefault();
    if (stage === 0) {
      setError('');
      setStage(1);
      return;
    }
    const data = new FormData(event.currentTarget);
    const members = people.map((i) => ({ name: data.get(`name-${i}`), role: data.get(`role-${i}`) }));
    const milestones = payments.map((i) => ({
      title: data.get(`title-${i}`),
      note: data.get(`note-${i}`),
      due: data.get(`due-${i}`),
      amounts: people.map((j) => data.get(`amount-${i}-${j}`)),
    }));
    setBusy(true);
    setError('');
    try {
      await save({
        title: data.get('title'),
        client: data.get('client'),
        description: data.get('description'),
        members,
        milestones,
      });
    } catch (failure) {
      setError(failure.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog title={stage === 0 ? 'New project' : 'Set the milestone splits'} close={close}>
      <form ref={form} onSubmit={submit} className="dialog-form">
        <div className="fields" hidden={stage !== 0}>
          <label>
            Project name <input name="title" maxLength="80" required={stage === 0} />
          </label>
          <label>
            Client <input name="client" maxLength="80" required={stage === 0} />
          </label>
          <label>
            Description <input name="description" maxLength="240" required={stage === 0} />
          </label>
          <fieldset>
            <legend>Collaborators</legend>
            {people.map((i) => (
              <div className="form-grid" key={i}>
                <label>
                  Name {i + 1}
                  <input name={`name-${i}`} maxLength="80" required={stage === 0} />
                </label>
                <label>
                  Role {i + 1}
                  <input name={`role-${i}`} maxLength="80" required={stage === 0} />
                </label>
              </div>
            ))}
            <div className="actions">
              <button
                type="button"
                className="button secondary"
                disabled={memberCount <= 2}
                onClick={() => setMemberCount(memberCount - 1)}
              >
                Remove last
              </button>
              <button
                type="button"
                className="button secondary"
                disabled={memberCount >= 8}
                onClick={() => setMemberCount(memberCount + 1)}
              >
                <Plus size={15} /> Add collaborator
              </button>
            </div>
          </fieldset>
        </div>
        <div className="fields" hidden={stage !== 1}>
          {payments.map((i) => (
            <fieldset key={i}>
              <legend>Milestone {i + 1}</legend>
              <div className="form-grid">
                <label>
                  Name{' '}
                  <input
                    name={`title-${i}`}
                    defaultValue={['Deposit', 'Final delivery'][i] || ''}
                    maxLength="80"
                    required={stage === 1}
                  />
                </label>
                <label>
                  Due date <input name={`due-${i}`} type="date" required={stage === 1} />
                </label>
              </div>
              <label>
                Description <input name={`note-${i}`} maxLength="160" required={stage === 1} />
              </label>
              <div className="form-grid three">
                {people.map((j) => (
                  <label key={j}>
                    {form.current?.elements.namedItem(`name-${j}`)?.value || `Person ${j + 1}`}{' '}
                    <input
                      name={`amount-${i}-${j}`}
                      type="number"
                      inputMode="decimal"
                      min="0.01"
                      max="999999.99"
                      step="0.01"
                      required={stage === 1}
                    />
                  </label>
                ))}
              </div>
            </fieldset>
          ))}
          <div className="actions">
            <button
              type="button"
              className="button secondary"
              disabled={milestoneCount <= 1}
              onClick={() => setMilestoneCount(milestoneCount - 1)}
            >
              Remove last
            </button>
            <button
              type="button"
              className="button secondary"
              disabled={milestoneCount >= 10}
              onClick={() => setMilestoneCount(milestoneCount + 1)}
            >
              <Plus size={15} /> Add milestone
            </button>
          </div>
        </div>
        {error && <Notice>{error}</Notice>}
        <div className="actions">
          <button
            type="button"
            className="button secondary"
            onClick={stage === 0 ? close : () => setStage(0)}
          >
            {stage === 0 ? 'Cancel' : 'Back'}
          </button>
          <button className="button primary" disabled={busy}>
            {busy ? 'Creating…' : stage === 0 ? 'Set milestones' : 'Create project'}
          </button>
        </div>
      </form>
    </Dialog>
  );
}

export function Share({ project, milestone, close, replace }) {
  const [copied, setCopied] = useState('');
  const [error, setError] = useState('');
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  async function copy(token) {
    try {
      await navigator.clipboard.writeText(
        new URL(token === milestone.checkout ? checkoutPath(token) : reviewPath(token), location.href).href,
      );
      setCopied(token);
    } catch {
      setError('Clipboard access failed. Open the link and copy it from your address bar.');
    }
  }
  async function rotate() {
    setBusy(true);
    setError('');
    try {
      await replace();
      setConfirm(false);
      setCopied('');
    } catch (failure) {
      setError(failure.message);
    } finally {
      setBusy(false);
    }
  }
  const expired = Date.parse(milestone.linksExpireAt) <= Date.now();
  const ready = milestone.status !== 'review';
  const entries = project.members.map((member, index) => ({
    name: member.name,
    token: milestone.reviews[index],
  }));
  if (ready) entries.push({ name: 'Client checkout', token: milestone.checkout });
  return (
    <Dialog title="Share milestone links" close={close}>
      <div className="dialog-form">
        <p>
          {expired
            ? 'These links have expired.'
            : `Links expire ${date(milestone.linksExpireAt)}. Share each collaborator’s link only with that person.`}
          {!ready && ' The client link becomes available after everyone approves.'}
        </p>
        {!expired &&
          entries.map(({ name, token }) => (
            <div className="share-row" key={token}>
              <strong>{name}</strong>
              <Link
                className="button secondary"
                to={token === milestone.checkout ? checkoutPath(token) : reviewPath(token)}
                onClick={close}
              >
                Open
              </Link>
              <button className="button secondary" onClick={() => copy(token)}>
                <Clipboard size={15} /> {copied === token ? 'Copied' : 'Copy'}
              </button>
            </div>
          ))}
        {confirm && (
          <p>
            Replacing links immediately disables the old URLs. Recorded approvals stay with this revision.
          </p>
        )}
        <button
          className="button secondary"
          disabled={busy}
          onClick={() => (confirm ? rotate() : setConfirm(true))}
        >
          {busy ? 'Replacing…' : confirm ? 'Confirm replacement' : 'Replace links'}
        </button>
        {error && <Notice>{error}</Notice>}
      </div>
    </Dialog>
  );
}
