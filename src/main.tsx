import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import './campaignPacks'
import App from './App.tsx'
import { applyTheme, readTheme } from './theme'
import { registerOffline } from './offline'

applyTheme(readTheme())
registerOffline()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
