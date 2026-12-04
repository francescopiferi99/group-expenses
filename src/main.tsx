import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './themes/tokens.css';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);

// Register Service Worker in production so Android/Chrome enables native PWA install
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {
      // Non-blocking if SW registration is restricted in private browsing
    });
  });
}
