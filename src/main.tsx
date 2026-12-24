import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import {ErrorBoundary} from './components/ErrorBoundary.tsx';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <ErrorBoundary
    fallbackTitle="SHAHBAZ TECH LABS encountered a display issue"
    fallbackMessage="Please click Retry to reload the application."
    onReset={() => window.location.reload()}
  >
    <App />
  </ErrorBoundary>
);
