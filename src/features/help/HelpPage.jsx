import React, { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Loading, ErrorScreen } from '../../components/Screen';
import { request } from '../../lib/http';
import { SiteFooter, SiteHeader } from '../site/SiteFrame';
import HelpAssistant from './HelpAssistant';

export default function HelpPage() {
  const { hash } = useLocation();
  const [library, setLibrary] = useState(null);
  const [error, setError] = useState(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    request('/help', { signal: controller.signal })
      .then(setLibrary)
      .catch((failure) => {
        if (failure.name !== 'AbortError') setError(failure);
      });
    return () => controller.abort();
  }, [attempt]);

  useEffect(() => {
    if (library && hash) document.getElementById(hash.slice(1))?.scrollIntoView();
  }, [hash, library]);

  if (error)
    return (
      <ErrorScreen
        title="Help is temporarily unavailable"
        text={error.message}
        retry={() => {
          setError(null);
          setAttempt((value) => value + 1);
        }}
      />
    );

  return (
    <div className="guide-page">
      <SiteHeader />
      <main className="editorial-section guide-content help-page">
        <div className="eyebrow">Help</div>
        <h1>Get a milestone unstuck.</h1>
        <p className="guide-intro">Find answers about splits, approval links, and Stellar test payments.</p>
        {!library ? (
          <Loading label="Loading help" inline />
        ) : (
          <div className="help-layout">
            <HelpAssistant geminiEnabled={library.geminiEnabled} />
            <section className="help-library" aria-labelledby="help-library-title">
              <h2 id="help-library-title">Help articles</h2>
              {library.articles.map((article) => (
                <article key={article.id} id={article.id}>
                  <h3>{article.title}</h3>
                  <p>{article.text}</p>
                </article>
              ))}
              <Link className="line-link" to="/contact">
                Contact SplitInvoice
              </Link>
            </section>
          </div>
        )}
      </main>
      <SiteFooter />
    </div>
  );
}
