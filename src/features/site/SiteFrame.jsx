import React from 'react';
import { Link, NavLink } from 'react-router-dom';
import Brand from '../../components/Brand';
import { ThemeToggle } from '../../components/Theme';
import { CookieSettingsButton } from '../privacy/CookieConsent';

export function SiteHeader({ overlay = false }) {
  return (
    <header className={`landing-header ${overlay ? '' : 'interior-header'}`}>
      <Brand />
      <nav aria-label="Main navigation">
        <NavLink className="text-link" to="/how-it-works">
          How it works
        </NavLink>
        <NavLink className="text-link" to="/security">
          Security
        </NavLink>
        <NavLink className="text-link" to="/help">
          Help
        </NavLink>
        <div className="site-header-actions">
          <Link className="pill" to="/workspace">
            Open workspace
          </Link>
          <ThemeToggle />
        </div>
      </nav>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="site-footer">
      <div>
        <Brand />
        <p>Milestone payments for independent teams.</p>
      </div>
      <div className="site-footer-links">
        <nav aria-label="Product">
          <Link to="/how-it-works">How it works</Link>
          <Link to="/security">Security</Link>
          <Link to="/help">Help</Link>
          <Link to="/about">About</Link>
          <Link to="/contact">Contact</Link>
        </nav>
        <nav aria-label="Policies">
          <Link to="/privacy">Privacy Policy</Link>
          <Link to="/terms">Terms of Use</Link>
          <CookieSettingsButton />
        </nav>
      </div>
      <span>Stellar testnet</span>
    </footer>
  );
}
