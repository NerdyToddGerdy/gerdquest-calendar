// The campaign studio's page (create/index.html, ADR 0007). Its own entry: the
// game never loads any of this.
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '../index.css'
import './create.css'
import { applyTheme, readTheme } from '../theme'
import { ErrorBoundary } from '../ui/ErrorBoundary'
import { Studio } from './Studio'

applyTheme(readTheme())

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary where="create">
      <Studio />
    </ErrorBoundary>
  </StrictMode>,
)
