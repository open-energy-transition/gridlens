import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { loadCatalogue } from './lib/catalogueData'
import { holdIndex } from './lib/heroGate'
import { readSummary } from './lib/summary'

// On the home page with its inlined summary the hero field builds up from the summary at once; the index is parsed
// once that build-up is over or the field is out of view (heroGate), so the parse does not freeze it half way.
if (window.location.pathname === '/' && readSummary(new Date().getFullYear())) holdIndex()
// The index request starts before the first render (it is the longest download), not in an effect after it.
loadCatalogue().catch(() => {})

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
