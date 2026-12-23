import { StrictMode, lazy } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import { Recover } from './ui/Recover'
import './ui/styles.css'

const PerfTest = lazy(() => import('./PerfTest'))
const perf = new URLSearchParams(location.search).has('perf')

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Recover>{perf ? <PerfTest /> : <App />}</Recover>
  </StrictMode>,
)
