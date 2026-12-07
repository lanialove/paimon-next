import React, { lazy, Suspense } from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router';
import '@fontsource/onest/400.css';
import '@fontsource/onest/500.css';
import '@fontsource/onest/600.css';
import '@fontsource/outfit/400.css';
import '@fontsource/outfit/600.css';
import '@fontsource/playfair-display/400.css';
import '@fontsource/playfair-display/400-italic.css';
import './styles.css';

const RootApp = import.meta.env.MODE === 'staff'
  ? lazy(() => import('./staff/StaffApp').then(module => ({ default: module.StaffApp })))
  : lazy(() => import('./app/App').then(module => ({ default: module.App })));

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode><BrowserRouter><Suspense fallback={null}><RootApp /></Suspense></BrowserRouter></React.StrictMode>,
);
