import './assets/main.css'

import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import { applySystemTheme } from './lib/theme'

// Before the first frame, so the default "system" never flashes a light page on a dark OS.
applySystemTheme()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
)
