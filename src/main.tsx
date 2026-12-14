// First: inside the creator page's play-test frame, swap storage before anything reads it.
import { playtestFrame } from './playtestGate'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import './campaignPacks'
import { registerRememberedLibrary } from './paidCampaigns'
import App from './App.tsx'
import { applyTheme, readTheme } from './theme'
import { registerOffline } from './offline'
import { ErrorBoundary } from './ui/ErrorBoundary'

if (playtestFrame) {
  // The creator page's play-test: it waits for the draft, then starts the game (src/create/playtestFrame.tsx).
  void import('./create/playtestFrame')
} else {
  applyTheme(readTheme())
  // Paid campaigns this device remembers (#3): in the catalog before the desk loads its runs.
  registerRememberedLibrary()
  registerOffline()

  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <ErrorBoundary where="play">
        <App />
      </ErrorBoundary>
    </StrictMode>,
  )
}
