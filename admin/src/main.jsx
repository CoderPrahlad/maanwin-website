import { Suspense } from 'react';

import ReactDOM from 'react-dom/client';
import App from './App.jsx';
import './Records.css';
import './Midnight.css';

ReactDOM.createRoot(
  document.getElementById('root')
).render(<Suspense fallback={<div role="status">Loading dashboard...</div>}><App /></Suspense>);
