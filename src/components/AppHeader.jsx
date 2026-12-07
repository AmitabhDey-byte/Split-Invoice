import React from 'react';
import Brand from './Brand';
import { Network } from './Primitives';
import { ThemeToggle } from './Theme';

export default function AppHeader({ showNetwork = false, children }) {
  return (
    <header className="app-header">
      <Brand />
      {showNetwork && <Network />}
      <div className="app-header-actions">
        {children}
        <ThemeToggle />
      </div>
    </header>
  );
}
