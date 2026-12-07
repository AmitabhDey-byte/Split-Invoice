import React, { createContext, useContext, useLayoutEffect, useSyncExternalStore } from 'react';
import { Moon, Sun } from 'lucide-react';
import { useThemePreference } from '../features/privacy/CookieConsent';

const Theme = createContext(null);
const system = window.matchMedia('(prefers-color-scheme: dark)');

function watchSystem(update) {
  system.addEventListener('change', update);
  return () => system.removeEventListener('change', update);
}

export function ThemeProvider({ children }) {
  const [preferred, setPreferred] = useThemePreference();
  const systemDark = useSyncExternalStore(watchSystem, () => system.matches);
  const mode = preferred || (systemDark ? 'dark' : 'light');
  const nextMode = mode === 'dark' ? 'light' : 'dark';

  useLayoutEffect(() => {
    const root = document.documentElement;
    root.dataset.theme = mode;
    const color = getComputedStyle(root).backgroundColor;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', color);
  }, [mode]);

  return (
    <Theme.Provider value={{ nextMode, toggle: () => setPreferred(nextMode) }}>{children}</Theme.Provider>
  );
}

export function ThemeToggle() {
  const { nextMode, toggle } = useContext(Theme);
  const Icon = nextMode === 'light' ? Sun : Moon;
  const label = `Switch to ${nextMode} mode`;
  return (
    <button type="button" className="theme-toggle" aria-label={label} title={label} onClick={toggle}>
      <Icon size={18} aria-hidden="true" />
    </button>
  );
}
