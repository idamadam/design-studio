import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { ControlsProvider } from './context/ControlsContext';
import { App } from './App';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ControlsProvider>
      <App />
    </ControlsProvider>
  </StrictMode>,
);
