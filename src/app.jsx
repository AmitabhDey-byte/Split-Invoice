import React, { lazy, Suspense, useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Route, Routes, useLocation } from 'react-router-dom';
import { ErrorBoundary, ErrorScreen, Loading } from './components/Screen';
import { ThemeProvider } from './components/Theme';
import Auth, { RequireAccount, SessionProvider } from './features/auth/Session';
import { CookieConsent } from './features/privacy/CookieConsent';
import Landing from './features/site/Landing';
import './styles/base.css';
import './styles/site.css';
import './styles/workspace.css';
import './styles/auth.css';
import './styles/public-info.css';
import './styles/help.css';

const Workspace = lazy(() => import('./features/workspace/Workspace'));
const SharePage = lazy(() => import('./features/checkout/SharePage'));
const Guide = lazy(() => import('./features/site/Guide'));
const PublicInfo = lazy(() => import('./features/site/PublicInfo'));
const HelpPage = lazy(() => import('./features/help/HelpPage'));

function ScrollReset() {
  const location = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [location.pathname]);
  return null;
}

function WorkspaceRoute() {
  return (
    <RequireAccount>
      <Workspace />
    </RequireAccount>
  );
}

function App() {
  const location = useLocation();
  return (
    <SessionProvider>
      <ScrollReset />
      <ErrorBoundary key={location.pathname}>
        <Suspense fallback={<Loading />}>
          <Routes>
            <Route path="/" element={<Landing />} />
            {['/how-it-works', '/security'].map((path) => (
              <Route path={path} element={<Guide />} key={path} />
            ))}
            <Route path="/help" element={<HelpPage />} />
            {['/about', '/privacy', '/terms', '/contact'].map((path) => (
              <Route path={path} element={<PublicInfo />} key={path} />
            ))}
            <Route path="/workspace/:projectId?" element={<WorkspaceRoute />} />
            <Route path="/sign-in" element={<Auth key="sign-in" />} />
            <Route path="/register" element={<Auth key="register" />} />
            <Route path="/review" element={<SharePage key={location.hash} />} />
            <Route path="/checkout" element={<SharePage key={location.hash} />} />
            <Route
              path="*"
              element={
                <ErrorScreen
                  code="404"
                  title="Page not found"
                  text="Check the address or return to the SplitInvoice home page."
                />
              }
            />
          </Routes>
        </Suspense>
      </ErrorBoundary>
    </SessionProvider>
  );
}

createRoot(document.getElementById('root')).render(
  <BrowserRouter>
    <CookieConsent>
      <ThemeProvider>
        <App />
      </ThemeProvider>
    </CookieConsent>
  </BrowserRouter>,
);
