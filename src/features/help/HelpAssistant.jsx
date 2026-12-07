import React, { useEffect, useRef, useState } from 'react';
import { ArrowUp, ChevronDown, MessageSquareText } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Notice } from '../../components/Primitives';
import { request } from '../../lib/http';
import { useHelpPanel } from '../privacy/CookieConsent';

const SUGGESTIONS = ['Why is checkout locked?', 'My review link expired', 'My payment is still processing'];

export default function HelpAssistant({ geminiEnabled }) {
  const [open, toggle] = useHelpPanel();
  const [question, setQuestion] = useState('');
  const [turns, setTurns] = useState([]);
  const [pending, setPending] = useState('');
  const [error, setError] = useState('');
  const thread = useRef(null);
  const active = useRef(null);

  useEffect(() => () => active.current?.abort(), []);
  useEffect(() => {
    if (thread.current) thread.current.scrollTop = thread.current.scrollHeight;
  }, [open, pending, turns]);

  async function ask(text) {
    const next = text.trim();
    if (active.current || next.length < 2) return;
    const controller = new AbortController();
    active.current = controller;
    setQuestion('');
    setPending(next);
    setError('');
    try {
      const result = await request('/help/ask', {
        method: 'POST',
        body: { question: next, history: turns.slice(-3).map((turn) => turn.question) },
        signal: controller.signal,
      });
      setTurns((current) => [...current.slice(-19), { question: next, ...result }]);
    } catch (failure) {
      if (failure.name !== 'AbortError') {
        setError(failure.message);
        setQuestion((current) => current || next);
      }
    } finally {
      if (!controller.signal.aborted) setPending('');
      active.current = null;
    }
  }

  return (
    <section className="panel help-assistant" aria-labelledby="help-assistant-title">
      <header>
        <MessageSquareText size={21} aria-hidden="true" />
        <div>
          <h2 id="help-assistant-title">Help Assistant</h2>
          <p>
            {geminiEnabled ? 'Gemini with SplitInvoice help sources' : 'Search the SplitInvoice help docs'}
          </p>
        </div>
        <button
          className="icon-button"
          type="button"
          aria-label={open ? 'Minimize assistant' : 'Open assistant'}
          aria-expanded={open}
          aria-controls="help-assistant-content"
          onClick={toggle}
        >
          <ChevronDown className={open ? '' : 'assistant-chevron-closed'} size={18} aria-hidden="true" />
        </button>
      </header>
      <div id="help-assistant-content" hidden={!open}>
        <p className="help-privacy">
          {geminiEnabled ? 'Google Gemini may process the question and up to three recent questions. ' : ''}
          Keep passwords, wallet keys, and personal details out of chat.{' '}
          <Link to="/privacy#help-assistant">Privacy policy</Link>
        </p>
        {turns.length === 0 && !pending && (
          <div className="help-suggestions" aria-label="Suggested questions">
            {SUGGESTIONS.map((item) => (
              <button className="button secondary" key={item} onClick={() => ask(item)}>
                {item}
              </button>
            ))}
          </div>
        )}
        <div className="help-thread" role="log" aria-label="Conversation" aria-live="polite" ref={thread}>
          {turns.map((turn, index) => (
            <article className="help-turn" key={index}>
              <p className="help-question">{turn.question}</p>
              <div className="help-answer">
                {turn.mode === 'docs' && <span>From the help docs</span>}
                <p>{turn.answer}</p>
                {turn.sources.length > 0 ? (
                  <ul aria-label="Sources">
                    {turn.sources.map((source) => (
                      <li key={source.id}>
                        <a href={source.url}>{source.title}</a>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <Link className="help-contact" to="/contact">
                    Contact SplitInvoice
                  </Link>
                )}
              </div>
            </article>
          ))}
          {pending && (
            <article className="help-turn">
              <p className="help-question">{pending}</p>
              <div className="loading-inline assistant-loading">
                <span className="loader-ring" aria-hidden="true" /> Finding an answer…
              </div>
            </article>
          )}
        </div>
        {error && <Notice>{error}</Notice>}
        <form
          className="help-compose"
          onSubmit={(event) => {
            event.preventDefault();
            ask(question);
          }}
        >
          <label htmlFor="help-question">Ask a question</label>
          <div>
            <textarea
              id="help-question"
              maxLength={400}
              rows={2}
              value={question}
              placeholder="How do I update a split?"
              onChange={(event) => setQuestion(event.target.value)}
            />
            <button
              className="button primary"
              type="submit"
              aria-label="Send question"
              disabled={Boolean(pending) || question.trim().length < 2}
            >
              <ArrowUp size={19} aria-hidden="true" />
            </button>
          </div>
        </form>
        {turns.length > 0 && (
          <button
            type="button"
            className="cookie-settings clear-chat"
            disabled={Boolean(pending)}
            onClick={() => {
              setTurns([]);
              setQuestion('');
              setError('');
            }}
          >
            Clear conversation
          </button>
        )}
      </div>
    </section>
  );
}
