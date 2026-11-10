import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import L from 'leaflet';
import './index.css';
import { ThemeProvider } from './context/ThemeContext';

window.L = L;

import('leaflet.heat')
  .then(() => import('./App.jsx'))
  .then(({ default: App }) => {
    createRoot(document.getElementById('root')).render(
      <StrictMode>
        <ThemeProvider>
          <App />
        </ThemeProvider>
      </StrictMode>
    );
  })
  .catch((error) => {
    console.error('HazardX initialization failed:', error);
  });
