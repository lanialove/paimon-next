import React, { lazy, Suspense } from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router';
import '@fontsource-variable/onest';
import '@fontsource-variable/outfit';
import '@fontsource/playfair-display/400.css';
import '@fontsource/playfair-display/400-italic.css';
import './styles.css';
import { preloadStartRoute } from './app/startRoute';

function startPublicApp() {
  // The shell goes first, so its stylesheet stays ahead of the page's one, as during navigation.
  const shell = import('./app/App');
  preloadStartRoute(window.location.pathname, window.location.search);
  return lazy(() => shell.then(module => ({ default: module.App })));
}

const RootApp = import.meta.env.MODE === 'staff'
  ? lazy(() => import('./staff/StaffApp').then(module => ({ default: module.StaffApp })))
  : startPublicApp();

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode><BrowserRouter><Suspense fallback={null}><RootApp /></Suspense></BrowserRouter></React.StrictMode>,
);
