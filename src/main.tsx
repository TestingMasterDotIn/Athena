import { createRoot } from 'react-dom/client'
import App from './App.tsx'
import './index.css'
import * as serviceWorkerRegistration from './services/serviceWorkerRegistration'

createRoot(document.getElementById("root")!).render(<App />);

// Register service worker for offline support and performance
serviceWorkerRegistration.register({
  onSuccess: (registration) => {
    console.log('App ready for offline use!', registration);
  },
  onUpdate: (registration) => {
    console.log('New version available!', registration);
  },
  onError: (error) => {
    console.error('Service worker error:', error);
  }
});
