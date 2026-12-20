import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { initialiseTheme } from './theme';
import './styles.css';
import './ux.css';

initialiseTheme();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
