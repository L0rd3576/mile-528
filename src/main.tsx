import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './app/App';
import { loadSettings } from './core/settings';

const root = document.getElementById('root');
if (!root) throw new Error('index.html has no #root element');

// The first frame needs the saved style. If the data cannot be read, the app still opens and explains why.
await loadSettings().catch(() => {});
createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
