import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import './index.css';

import { isNativeAndroidApk } from './utils/platformUtils';

// Register PWA service worker for offline caching + silent auto-updates (browser & live-URL APK; skip only on bundled file/localhost APK)
const shouldRegisterSW =
  typeof window !== "undefined" &&
  "serviceWorker" in navigator &&
  window.location.protocol.startsWith("http") &&
  (!isNativeAndroidApk() || window.location.hostname !== "localhost");

if (shouldRegisterSW) {
  window.addEventListener("load", () => {
    navigator.serviceWorker
      .register("/sw.js", { scope: "/" })
      .then((reg) => {
        console.log("SLG Village Finance Service Worker registered:", reg.scope);
        reg.update().catch(() => {});
      })
      .catch((err) => {
        console.warn("SLG Service Worker registration note:", err);
      });
  });
}

createRoot(document.getElementById('root')!).render(
  <ErrorBoundary>
    <App />
  </ErrorBoundary>
);
