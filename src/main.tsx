import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import './campaignPacks'
import { registerRememberedLibrary } from './paidCampaigns'
import App from './App.tsx'
import { applyTheme, readTheme } from './theme'
import { registerOffline } from './offline'

applyTheme(readTheme())
// Paid campaigns this device remembers (#3): in the catalog before the desk loads its runs.
registerRememberedLibrary()
registerOffline()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
