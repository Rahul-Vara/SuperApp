import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { applyTheme, getInitialTheme } from '@superapp/ui';
import { App } from './App';
import './index.css';

applyTheme(getInitialTheme());

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
