import React from 'react';
import { ArrowRight, BadgeCheck, KeyRound, LockKeyhole } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import { SiteFooter, SiteHeader } from './SiteFrame';

const guides = {
  '/how-it-works': {
    label: 'The workflow',
    title: 'From agreement to receipt.',
    intro: 'A project follows the same sequence from the first deposit to final delivery.',
    entries: [
      [
        'Create a payment plan',
        'Add your client, collaborators, and milestone dates. Set the amounts for each milestone independently.',
      ],
      [
        'Collect approvals',
        'Open Share links on a milestone. Send each collaborator their own review link so they can verify their amount and wallet.',
      ],
      [
        'Settle and verify',
        'After every collaborator approves the current revision, open the client checkout. Use its receipt to verify the transfers on the Stellar explorer.',
      ],
    ],
  },
  '/security': {
    label: 'Security',
    title: 'Control who can act.',
    intro: 'Project access, collaborator approval, and checkout each have their own permissions.',
    entries: [
      [
        'Workspace access',
        'A signed-in owner controls the project and link rotation. Passwords are hashed with Argon2id, and session cookies are HTTP-only.',
      ],
      [
        'Revocable links',
        'Each link is scoped to one milestone and one action. Links expire. The owner can replace them and invalidate the old ones.',
      ],
      [
        'Payment integrity',
        'The API checks the current revision before settlement. A signed transaction is recorded before submission, so a retry can reconcile the same payment.',
      ],
      [
        'Testnet limits',
        'Checkout uses an asset with no monetary value and generated test wallets. The app encrypts their keys at rest.',
      ],
    ],
  },
};
const icons = [KeyRound, LockKeyhole, BadgeCheck];

export default function Guide() {
  const { pathname } = useLocation();
  const guide = guides[pathname.replace(/\/+$/, '')];
  return (
    <div className="guide-page">
      <SiteHeader />
      <main className="editorial-section guide-content">
        <div className="eyebrow">{guide.label}</div>
        <h1>{guide.title}</h1>
        <p className="guide-intro">{guide.intro}</p>
        <div className="guide-list">
          {guide.entries.map(([title, text], index) => {
            const Icon = icons[index % icons.length];
            return (
              <article key={title}>
                <Icon size={22} aria-hidden="true" />
                <div>
                  <h2>{title}</h2>
                  <p>{text}</p>
                </div>
              </article>
            );
          })}
        </div>
        <Link className="line-link" to="/workspace">
          Open workspace <ArrowRight size={18} />
        </Link>
      </main>
      <SiteFooter />
    </div>
  );
}
