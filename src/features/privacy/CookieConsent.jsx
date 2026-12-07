import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';

const CHOICE = 'split_cookie_choice_v2';
const PANEL = 'split_help_panel';
const THEME = 'split_color_theme';
const DAY = 86400;
const Consent = createContext(null);

function readCookie(name) {
  const prefix = `${name}=`;
  return document.cookie
    .split(';')
    .map((entry) => entry.trim())
    .find((entry) => entry.startsWith(prefix))
    ?.slice(prefix.length);
}

function setCookie(name, value, age) {
  const secure = location.protocol === 'https:' ? '; Secure' : '';
  document.cookie = `${name}=${value}; Path=/; Max-Age=${age}; SameSite=Lax${secure}`;
}

function savedChoice() {
  const [choice, until] = (readCookie(CHOICE) || '').split('.');
  const expiry = Number(until);
  return ['accepted', 'rejected'].includes(choice) && expiry > Date.now() / 1000 ? { choice, expiry } : null;
}

export function CookieConsent({ children }) {
  const [decision, setDecision] = useState(savedChoice);
  const [editing, setEditing] = useState(false);
  const trigger = useRef(null);
  const reject = useRef(null);
  const visible = !decision || editing;

  useEffect(() => {
    if (readCookie('split_cookie_choice_v1')) setCookie('split_cookie_choice_v1', '', 0);
    if (decision?.choice !== 'accepted') {
      setCookie(PANEL, '', 0);
      setCookie(THEME, '', 0);
    }
  }, [decision]);

  useEffect(() => {
    if (editing) reject.current?.focus();
  }, [editing]);

  function choose(choice) {
    const age = 180 * DAY;
    const expiry = Math.floor(Date.now() / 1000) + age;
    setCookie(CHOICE, `${choice}.${expiry}`, age);
    setDecision({ choice, expiry });
    setEditing(false);
    trigger.current?.focus();
    trigger.current = null;
  }

  function openSettings(target) {
    trigger.current = target;
    setEditing(true);
  }

  return (
    <Consent.Provider value={{ openSettings, decision }}>
      <div className={visible ? 'cookie-banner-space' : undefined}>{children}</div>
      {visible && (
        <aside className="cookie-banner" aria-label="Cookie preferences">
          <h2>Optional cookies</h2>
          <p>
            We use a session cookie for sign-in. Optional cookies remember your color theme and whether the
            Help Assistant is open. <Link to="/privacy#storage">Cookie details</Link>
          </p>
          <div className="cookie-actions">
            <button ref={reject} className="button secondary" onClick={() => choose('rejected')}>
              Reject optional
            </button>
            <button className="button secondary" onClick={() => choose('accepted')}>
              Accept optional
            </button>
          </div>
        </aside>
      )}
    </Consent.Provider>
  );
}

export function CookieSettingsButton() {
  const { openSettings } = useContext(Consent);
  return (
    <button type="button" className="cookie-settings" onClick={(event) => openSettings(event.currentTarget)}>
      Cookie settings
    </button>
  );
}

function useOptionalPreference(name, values) {
  const { decision } = useContext(Consent);
  const [value, setValue] = useState(() => {
    const saved = decision?.choice === 'accepted' && readCookie(name);
    return values.includes(saved) ? saved : null;
  });

  useEffect(() => {
    const remaining = decision?.expiry - Math.ceil(Date.now() / 1000);
    if (value && decision?.choice === 'accepted' && remaining > 0)
      setCookie(name, value, Math.min(30 * DAY, remaining));
  }, [decision, name, value]);

  return [value, setValue];
}

export function useHelpPanel() {
  const [value, setValue] = useOptionalPreference(PANEL, ['open', 'closed']);
  const open = value !== 'closed';
  return [open, () => setValue(open ? 'closed' : 'open')];
}

export function useThemePreference() {
  return useOptionalPreference(THEME, ['light', 'dark']);
}
