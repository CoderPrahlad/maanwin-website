import { Suspense } from 'react';

import ReactDOM from 'react-dom/client';
import App from './App.jsx';
import {BrandProvider} from './AdminBrand';
import './Records.css';
import './Midnight.css';

ReactDOM.createRoot(
  document.getElementById('root')
).render(<Suspense fallback={<div role="status">Loading dashboard...</div>}><BrandProvider><App /></BrandProvider></Suspense>);
