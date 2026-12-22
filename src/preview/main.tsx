import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { Preview } from './Preview';

const root = document.getElementById('root');
if (!root) throw new Error('preview.html has no #root element');

createRoot(root).render(
  <StrictMode>
    <Preview />
  </StrictMode>,
);
