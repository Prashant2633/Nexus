'use client'
import { useState, useEffect, useCallback, useRef } from 'react'

export type SessionState = 'idle' | 'booting' | 'live' | 'error' | 'stopping'

export interface SessionData {
  status: SessionState
  sessionId: string | null
  wsPort: number | null
  errorMessage: string | null
  startSession: (url?: string) => Promise<void>
  stopSession: () => Promise<void>
  addStatus: (msg: string, type?: 'info' | 'error' | 'success') => void
  statusMessages: StatusMessage[]
}

export interface StatusMessage {
  id: string
  timestamp: string
  message: string
  type: 'info' | 'error' | 'success'
}

const BACKEND = 'http://localhost:8000'

export default function useSession(): SessionData {
  const [status, setStatus] = useState<SessionState>('idle')
  const [sessionId, setSessionId] = useState<string | null>(null)
  const [wsPort, setWsPort] = useState<number | null>(null)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [statusMessages, setStatusMessages] = useState<StatusMessage[]>([])
  const sessionIdRef = useRef<string | null>(null)

  const addStatus = useCallback((message: string, type: 'info' | 'error' | 'success' = 'info') => {
    const now = new Date()
    const timestamp = now.toTimeString().slice(0, 8)
    const id = `${Date.now()}-${Math.random()}`
    setStatusMessages(prev => {
      const next = [...prev, { id, timestamp, message, type }]
      // Keep max 5 messages
      return next.length > 5 ? next.slice(next.length - 5) : next
    })
  }, [])

  const startSession = useCallback(async (url: string = 'about:blank') => {
    setStatus('booting')
    setErrorMessage(null)
    addStatus('Starting session...', 'info')

    try {
      const res = await fetch(`${BACKEND}/api/session/start`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url }),
      })

      if (!res.ok) {
        const err = await res.json().catch(() => ({ detail: res.statusText }))
        const msg = err.detail || `Server error ${res.status}`
        setStatus('error')
        setErrorMessage(msg)
        addStatus(msg, 'error')
        return
      }

      const data = await res.json()
      sessionIdRef.current = data.session_id
      setSessionId(data.session_id)
      setWsPort(data.ws_port)
      setStatus('live')
      addStatus('Session live — container ready', 'success')
    } catch (e: unknown) {
      const msg = e instanceof Error
        ? (e.message.includes('fetch') ? 'Backend not running. Start with: npm run dev:backend' : e.message)
        : 'Unknown error'
      setStatus('error')
      setErrorMessage(msg)
      addStatus(msg, 'error')
    }
  }, [addStatus])

  const stopSession = useCallback(async () => {
    const sid = sessionIdRef.current
    if (!sid) return

    setStatus('stopping')
    addStatus('Stopping session...', 'info')

    try {
      // keepalive: true ensures request survives tab close
      await fetch(`${BACKEND}/api/session/${sid}`, {
        method: 'DELETE',
        keepalive: true,
      })
    } catch {
      // Ignore — container cleanup attempted best-effort
    }

    sessionIdRef.current = null
    setSessionId(null)
    setWsPort(null)
    setStatus('idle')
    addStatus('Session ended', 'info')
  }, [addStatus])

  // Cleanup on tab close / page unload
  useEffect(() => {
    const handleUnload = () => {
      const sid = sessionIdRef.current
      if (sid) {
        // keepalive fetch survives tab close
        fetch(`${BACKEND}/api/session/${sid}`, {
          method: 'DELETE',
          keepalive: true,
        }).catch(() => {})
      }
    }
    window.addEventListener('beforeunload', handleUnload)
    return () => window.removeEventListener('beforeunload', handleUnload)
  }, [])

  return {
    status,
    sessionId,
    wsPort,
    errorMessage,
    startSession,
    stopSession,
    addStatus,
    statusMessages,
  }
}
