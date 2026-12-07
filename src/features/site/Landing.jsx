import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowRight,
  Check,
  ChevronDown,
  History,
  Layers,
  LockKeyhole,
  Wallet,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAmbience } from './Ambience';
import Fireflies from './Fireflies';
import { SiteFooter, SiteHeader } from './SiteFrame';

const steps = [
  {
    icon: Layers,
    label: 'Set the split',
    heading: 'Give each milestone its own split.',
    text: 'Production costs and creative work land at different points. Decide how much each collaborator gets at each milestone.',
    status: 'Draft',
    amounts: [600, 250, 150],
  },
  {
    icon: LockKeyhole,
    label: 'Collect approvals',
    heading: 'Put the agreement in everyone’s hands.',
    text: 'Each person gets a private review link to confirm their amount and receiving wallet. A changed split returns to review.',
    status: '2 of 3 approved',
    amounts: [550, 300, 150],
  },
  {
    icon: Wallet,
    label: 'Settle together',
    heading: 'One client payment. One shared receipt.',
    text: 'Once everyone approves, send the client a checkout link. Stellar records the whole split as a single transaction.',
    status: 'Payment confirmed',
    amounts: [550, 300, 150],
  },
];

function Animated({ children, className = '' }) {
  const target = useRef(null);
  useEffect(() => {
    const element = target.current;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    element.classList.add('reveal-ready');
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        element.classList.add('reveal-visible');
        observer.disconnect();
      },
      { threshold: 0.13 },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  return (
    <div ref={target} className={`scroll-reveal ${className}`}>
      {children}
    </div>
  );
}

function Hero() {
  const hero = useRef(null);
  const [quiet, setQuiet] = useState(false);
  const { playing, toggle } = useAmbience(quiet);
  useEffect(() => {
    const element = hero.current;
    let pending = 0;
    function scroll() {
      if (pending || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      pending = requestAnimationFrame(() => {
        element.style.setProperty(
          '--scroll-pan',
          `${Math.min(window.scrollY, element.clientHeight) * 0.13}px`,
        );
        pending = 0;
      });
    }
    window.addEventListener('scroll', scroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', scroll);
      cancelAnimationFrame(pending);
    };
  }, []);
  const explore = () =>
    document
      .getElementById('workflow')
      .scrollIntoView({
        behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
      });

  return (
    <section className="night-hero" ref={hero}>
      <img className="valley" src="/night-valley.webp" alt="" fetchPriority="high" />
      <div className="night-shade" />
      <Fireflies hero={hero} paused={quiet} />
      <SiteHeader overlay />
      <div className="hero-copy">
        <div className="hero-kicker">Milestone payments for independent teams</div>
        <h1>Get paid together.</h1>
        <p>
          Agree on the split before the work starts.
          <br />
          One milestone payment goes straight to the team.
        </p>
        <Link
          to="/workspace"
          className="hero-go"
          aria-label="Open the SplitInvoice workspace"
          onPointerEnter={() => setQuiet(true)}
          onPointerLeave={() => setQuiet(false)}
          onFocus={() => setQuiet(true)}
          onBlur={() => setQuiet(false)}
        >
          <ArrowRight aria-hidden="true" />
        </Link>
      </div>
      <div className="hero-bottom">
        <button className="text-link" onClick={explore}>
          <ArrowDown size={15} /> Explore the workflow
        </button>
        <span aria-hidden="true" />
        <button className="sound" aria-label="Ambient sound" aria-pressed={playing} onClick={toggle}>
          {playing ? <Volume2 /> : <VolumeX />}
        </button>
      </div>
    </section>
  );
}

function Workflow() {
  const [active, setActive] = useState(0);
  const step = steps[active];
  return (
    <section className="editorial-section" id="workflow" aria-labelledby="workflow-title">
      <Animated className="section-top">
        <div className="eyebrow">The workflow</div>
        <h2 id="workflow-title">
          From agreement
          <br />
          to receipt.
        </h2>
        <p>Follow a production deposit through the same steps your team and client see.</p>
      </Animated>
      <Animated className="workflow-grid">
        <div className="workflow-controls">
          <div className="step-options" aria-label="Workflow steps">
            {steps.map(({ icon: Icon, label }, index) => (
              <button key={label} aria-pressed={active === index} onClick={() => setActive(index)}>
                <Icon size={17} />
                {label}
                <ArrowRight size={16} />
              </button>
            ))}
          </div>
          <div className="step-description" key={step.label}>
            <h3>{step.heading}</h3>
            <p>{step.text}</p>
          </div>
        </div>
        <div className="sample-frame" aria-label="Example milestone" aria-live="polite">
          <div className="sample-top">
            <span>Orbit Labs / Launch film</span>
            <span>Production deposit</span>
          </div>
          <div className="sample-body">
            <div className="sample-title">
              <div>
                <p>Milestone total</p>
                <strong>$1,000.00</strong>
              </div>
              <span>
                <Check size={15} />
                {step.status}
              </span>
            </div>
            {['Maya Chen', 'Arjun Rao', 'Sofia Diaz'].map((name, index) => (
              <div className="sample-row" key={name}>
                <span className={`avatar tone-${index}`}>
                  {name
                    .split(' ')
                    .map((part) => part[0])
                    .join('')}
                </span>
                <span>{name}</span>
                <strong>${step.amounts[index]}.00</strong>
              </div>
            ))}
          </div>
        </div>
      </Animated>
    </section>
  );
}

export const questions = [
  [
    'Who is SplitInvoice for?',
    'Independent production and creative teams that decide compensation together and can settle each milestone as a group.',
  ],
  [
    'What happens if someone changes the split?',
    'The new revision clears the previous approvals. Everyone reviews their updated amount and wallet before the client can pay.',
  ],
  [
    'Do collaborators need a workspace account?',
    'They can review through their individual link. The owner can replace those links if they are shared further than intended.',
  ],
  [
    'Can I use real funds?',
    'This deployment is a testnet prototype. Checkout uses generated demo wallets and SPLITUSD, which has no monetary value.',
  ],
];

export function Questions() {
  return (
    <div className="faq-list">
      {questions.map(([question, answer]) => (
        <details key={question}>
          <summary>
            {question}
            <ChevronDown size={18} />
          </summary>
          <p>{answer}</p>
        </details>
      ))}
    </div>
  );
}

export default function Landing() {
  return (
    <div className="landing">
      <main>
        <Hero />
        <Workflow />
        <section className="editorial-section principles">
          <Animated className="statement">
            <div className="eyebrow">A shared record</div>
            <h2>Everyone can see what they agreed to.</h2>
          </Animated>
          <Animated className="principles-grid">
            <article>
              <LockKeyhole size={24} />
              <h3>Review stays with the revision</h3>
              <p>Approvals belong to a specific version of the payment plan.</p>
            </article>
            <article>
              <History size={24} />
              <h3>Changes leave a record</h3>
              <p>The workspace records edits, approvals, and settlements in its activity log.</p>
            </article>
            <article>
              <Wallet size={24} />
              <h3>Payment settles as a group</h3>
              <p>All transfers in the milestone succeed together, or the transaction fails.</p>
            </article>
          </Animated>
          <Link className="line-link" to="/security">
            Read about security <ArrowRight size={17} />
          </Link>
        </section>
        <section className="editorial-section faq-section">
          <Animated className="statement">
            <h2>Good to know.</h2>
            <Link className="line-link" to="/help">
              Open the help guide <ArrowRight size={17} />
            </Link>
          </Animated>
          <Animated>
            <Questions />
          </Animated>
        </section>
        <section className="closing-section">
          <Animated>
            <h2>Try your first milestone.</h2>
            <Link className="pill" to="/workspace">
              Open workspace
            </Link>
          </Animated>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
