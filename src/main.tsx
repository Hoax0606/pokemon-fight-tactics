import { StrictMode, lazy } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import './ui/styles.css'

const PerfTest = lazy(() => import('./PerfTest'))
const perf = new URLSearchParams(location.search).has('perf')

createRoot(document.getElementById('root')!).render(<StrictMode>{perf ? <PerfTest /> : <App />}</StrictMode>)
