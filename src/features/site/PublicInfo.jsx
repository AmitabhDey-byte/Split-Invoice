import React, { useEffect, useState } from 'react';
import { ArrowUpRight, ClipboardCheck, GitFork, Mail } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import { request } from '../../lib/http';
import { CookieSettingsButton } from '../privacy/CookieConsent';
import { policies, policyDate } from './policies';
import { SiteFooter, SiteHeader } from './SiteFrame';

function useSiteInfo() {
  const [info, setInfo] = useState(null);
  const [unavailable, setUnavailable] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    request('/site-info', { signal: controller.signal })
      .then(setInfo)
      .catch((failure) => {
        if (failure.name !== 'AbortError') setUnavailable(true);
      });
    return () => controller.abort();
  }, []);
  return { info, unavailable };
}

function Policy({ policy }) {
  const { info, unavailable } = useSiteInfo();
  return (
    <article className="public-info-content policy-content">
      <header className="public-info-heading">
        <h1>{policy.title}</h1>
        <p>{policy.intro}</p>
        <time dateTime="2026-12-06">Last updated {policyDate}</time>
      </header>
      <div className="policy-layout">
        <nav className="policy-index" aria-label="On this page">
          <strong>On this page</strong>
          {policy.sections.map(([id, title]) => (
            <a key={id} href={`#${id}`}>
              {title}
            </a>
          ))}
          <a href="#contact">Contact</a>
        </nav>
        <div className="policy-body">
          {policy.sections.map(([id, title, paragraphs]) => (
            <section key={id} id={id}>
              <h2>{title}</h2>
              {paragraphs.map((paragraph) => (
                <p key={paragraph}>{paragraph}</p>
              ))}
              {id === 'storage' && <CookieSettingsButton />}
              {id === 'help-assistant' && (
                <p>
                  <a href="https://ai.google.dev/gemini-api/terms" target="_blank" rel="noreferrer">
                    Google Gemini API terms
                  </a>
                </p>
              )}
            </section>
          ))}
          <section id="contact">
            <h2>Contact</h2>
            {info?.operator && <p>SplitInvoice is operated by {info.operator}.</p>}
            {info && !info.operator && <p>Operator details are pending for this preview.</p>}
            {info?.privacyEmail && policy.title === 'Privacy Policy' && (
              <p>
                For a privacy request, email <a href={`mailto:${info.privacyEmail}`}>{info.privacyEmail}</a>.
              </p>
            )}
            {unavailable && <p>Contact details are temporarily unavailable.</p>}
            <Link className="line-link" to="/contact">
              Contact SplitInvoice <ArrowUpRight size={16} />
            </Link>
          </section>
        </div>
      </div>
    </article>
  );
}

function About() {
  return (
    <article className="public-info-content">
      <header className="public-info-heading">
        <div className="eyebrow">About SplitInvoice</div>
        <h1>Agree first. Get paid together.</h1>
        <p>
          SplitInvoice is for independent studios and collaborators who share revenue from client projects.
        </p>
      </header>
      <div className="about-grid">
        <section>
          <ClipboardCheck aria-hidden="true" size={23} />
          <h2>Make the agreement visible</h2>
          <p>
            A producer may need part of the deposit while an editor earns most of their share on delivery.
            SplitInvoice gives the team a record of what each person approved for each milestone.
          </p>
        </section>
        <section>
          <GitFork aria-hidden="true" size={23} />
          <h2>Give the client one checkout</h2>
          <p>
            Once everyone approves, one testnet transaction pays the agreed shares and gives the team a
            receipt they can verify.
          </p>
        </section>
      </div>
      <Link className="line-link" to="/how-it-works">
        See how it works <ArrowUpRight size={16} />
      </Link>
    </article>
  );
}

function Contact() {
  const { info, unavailable } = useSiteInfo();
  return (
    <article className="public-info-content">
      <header className="public-info-heading">
        <h1>Contact</h1>
        <p>Get help with a workspace, a review link, or a privacy request.</p>
      </header>
      <div className="about-grid">
        <section>
          <Mail aria-hidden="true" size={23} />
          <h2>Product support</h2>
          {info?.supportEmail && (
            <a className="contact-address" href={`mailto:${info.supportEmail}`}>
              {info.supportEmail}
            </a>
          )}
          <p>
            For checkout and approval questions, start with the help guide. If you report an error, include
            the request ID when available.
          </p>
          <Link className="line-link" to="/help">
            Open help <ArrowUpRight size={16} />
          </Link>
        </section>
        <section>
          <Mail aria-hidden="true" size={23} />
          <h2>Privacy requests</h2>
          {info?.privacyEmail && (
            <a className="contact-address" href={`mailto:${info.privacyEmail}`}>
              {info.privacyEmail}
            </a>
          )}
          {info && !info.privacyEmail && <p>A privacy contact hasn’t been added to this preview yet.</p>}
          {!info && (
            <p role="status">
              {unavailable ? 'Contact details are temporarily unavailable.' : 'Loading contact details…'}
            </p>
          )}
          <Link className="line-link" to="/privacy">
            Read the Privacy Policy <ArrowUpRight size={16} />
          </Link>
        </section>
      </div>
      {info?.operator && <p className="operator-note">SplitInvoice is operated by {info.operator}.</p>}
    </article>
  );
}

export default function PublicInfo() {
  const { pathname, hash } = useLocation();
  const path = pathname.replace(/\/+$/, '');
  const policy = policies[path];
  const title = policy?.title || (path === '/about' ? 'About' : 'Contact');
  useEffect(() => {
    const original = document.title;
    document.title = `${title} · SplitInvoice`;
    return () => {
      document.title = original;
    };
  }, [title]);
  useEffect(() => {
    const frame = requestAnimationFrame(() => document.getElementById(hash.slice(1))?.scrollIntoView());
    return () => cancelAnimationFrame(frame);
  }, [path, hash]);
  return (
    <div className="guide-page">
      <SiteHeader />
      <main>{policy ? <Policy policy={policy} /> : path === '/about' ? <About /> : <Contact />}</main>
      <SiteFooter />
    </div>
  );
}
