/**
 * Application entry point.
 *
 * This file has one job: find the root DOM element and mount the React tree.
 * All provider configuration and application logic lives in src/app/index.tsx
 * so this file stays minimal and is easy to replace (e.g. for SSR or test
 * environments).
 *
 * StrictMode wraps the App to enable extra development-time checks:
 * - Detecting components with unsafe lifecycle methods
 * - Warning about deprecated string refs
 * - Detecting unexpected side effects by double-invoking render functions
 * These warnings appear only in development; StrictMode has no effect in
 * production builds.
 */

import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import { App } from './app/index'

// Find the root element. We use a null check instead of the non-null assertion
// operator (!) to satisfy the 'no non-null assertions' rule and to surface a
// clear error message if the HTML template is missing the div#root element.
const container = document.getElementById('root')
if (!container) {
  throw new Error(
    'Root container #root not found. Ensure index.html contains <div id="root"></div>.',
  )
}

// apply the saved theme before the first render so every page, not only the Shell, uses it
document.documentElement.classList.toggle('dark', localStorage.getItem('theme') === 'dark')

createRoot(container).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
