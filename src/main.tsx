import React, { lazy, Suspense } from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router';
import '@fontsource-variable/onest';
import '@fontsource-variable/outfit';
import '@fontsource/playfair-display/400.css';
import '@fontsource/playfair-display/400-italic.css';
import './styles.css';

// Start the home chunk alongside the shell only when entering through "/".
if (import.meta.env.MODE !== 'staff' && window.location.pathname === '/') {
  void import('./pages/HomePage').catch(() => undefined);
}

const RootApp = import.meta.env.MODE === 'staff'
  ? lazy(() => import('./staff/StaffApp').then(module => ({ default: module.StaffApp })))
  : lazy(() => import('./app/App').then(module => ({ default: module.App })));

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode><BrowserRouter><Suspense fallback={null}><RootApp /></Suspense></BrowserRouter></React.StrictMode>,
);
