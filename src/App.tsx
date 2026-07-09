import { useCallback, useEffect, useRef, useState } from 'react'
import UploadScreen from './components/UploadScreen'
import ProcessingScreen from './components/ProcessingScreen'
import Dashboard from './components/Dashboard'
import type { RawConversation, Stats, WorkerResponse } from './lib/types'

type Screen = 'upload' | 'processing' | 'dashboard'

export default function App() {
  const [screen, setScreen] = useState<Screen>('upload')
  const [progress, setProgress] = useState({ stage: 'Starting…', percent: 0, detail: '' })
  const [stats, setStats] = useState<Stats | null>(null)
  const [conversations, setConversations] = useState<RawConversation[]>([])
  const [error, setError] = useState<string | null>(null)
  const [theme, setTheme] = useState<'dark' | 'light'>('dark')
  const workerRef = useRef<Worker | null>(null)

  useEffect(() => {
    document.documentElement.dataset.theme = theme
  }, [theme])

  useEffect(() => () => workerRef.current?.terminate(), [])

  const handleFiles = useCallback((files: File[]) => {
    setError(null)
    setProgress({ stage: 'Starting…', percent: 0, detail: '' })
    setScreen('processing')

    workerRef.current?.terminate()
    const worker = new Worker(new URL('./worker/parser.worker.ts', import.meta.url), { type: 'module' })
    workerRef.current = worker
    worker.onmessage = (e: MessageEvent<WorkerResponse>) => {
      const msg = e.data
      if (msg.type === 'progress') {
        setProgress({ stage: msg.stage, percent: msg.percent, detail: msg.detail ?? '' })
      } else if (msg.type === 'done') {
        setStats(msg.stats)
        setConversations(msg.conversations)
        setScreen('dashboard')
        worker.terminate()
        workerRef.current = null
      } else {
        setError(msg.message)
        setScreen('upload')
        worker.terminate()
        workerRef.current = null
      }
    }
    worker.onerror = () => {
      setError('Something went wrong while processing your export.')
      setScreen('upload')
    }
    worker.postMessage({ type: 'process', files })
  }, [])

  const reset = useCallback(() => {
    workerRef.current?.terminate()
    workerRef.current = null
    setStats(null)
    setConversations([])
    setError(null)
    setScreen('upload')
  }, [])

  return (
    <>
      {screen === 'upload' && <UploadScreen onFiles={handleFiles} error={error} />}
      {screen === 'processing' && <ProcessingScreen {...progress} />}
      {screen === 'dashboard' && stats && (
        <Dashboard
          stats={stats}
          conversations={conversations}
          theme={theme}
          onToggleTheme={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
          onReset={reset}
        />
      )}
    </>
  )
}
