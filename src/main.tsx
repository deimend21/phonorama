import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import ControlPage from './control/ControlPage'
import { loadFontStylesheet } from './text/fonts'
import './index.css'

// Kick off webfont loading immediately so the text layer is ready sooner.
loadFontStylesheet()

const path = window.location.pathname.replace(/\/+$/, '') || '/'
const isControl =
  path === '/control' || path.endsWith('/control')

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {isControl ? <ControlPage /> : <App />}
  </StrictMode>,
)
