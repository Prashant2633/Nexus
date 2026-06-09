'use client'
import { useEffect, useRef, useCallback, useState } from 'react'
import { io, Socket } from 'socket.io-client'

interface MousePayload {
  session_id: string
  type: 'click' | 'move' | 'scroll'
  x: number
  y: number
  button?: number
  delta_y?: number
}

interface KeyboardPayload {
  session_id: string
  type: 'keydown' | 'keyup' | 'type'
  key: string
  text?: string
}

const BACKEND = 'http://localhost:8000'
const MAX_RETRIES = 3
const RETRY_DELAY_MS = 2000

export default function useSocket(sessionId: string | null) {
  const socketRef = useRef<Socket | null>(null)
  const [connected, setConnected] = useState(false)
  const retryCountRef = useRef(0)
  const sessionIdRef = useRef(sessionId)

  useEffect(() => {
    sessionIdRef.current = sessionId
  }, [sessionId])

  useEffect(() => {
    if (!sessionId) {
      // Session ended — disconnect
      if (socketRef.current) {
        socketRef.current.disconnect()
        socketRef.current = null
        setConnected(false)
        retryCountRef.current = 0
      }
      return
    }

    // CRITICAL FIX: Socket.io is mounted at /ws in FastAPI.
    // The Socket.io path must be /ws/socket.io — NOT /socket.io
    // python-socketio ASGIApp strips the mount prefix (/ws),
    // so internally it handles /socket.io, but the client must
    // include the full path from the browser's perspective.
    const socket = io(BACKEND, {
      path: '/ws/socket.io',
      transports: ['websocket'],
      reconnection: false,   // Manual retry with status feedback
      timeout: 5000,
    })

    socketRef.current = socket

    socket.on('connect', () => {
      console.log('[nexus:socket] connected')
      setConnected(true)
      retryCountRef.current = 0
    })

    socket.on('disconnect', (reason) => {
      console.log(`[nexus:socket] disconnected: ${reason}`)
      setConnected(false)

      // Retry if session still active
      if (sessionIdRef.current && retryCountRef.current < MAX_RETRIES) {
        retryCountRef.current += 1
        console.log(`[nexus:socket] retry ${retryCountRef.current}/${MAX_RETRIES} in ${RETRY_DELAY_MS}ms`)
        setTimeout(() => {
          if (socketRef.current && sessionIdRef.current) {
            socketRef.current.connect()
          }
        }, RETRY_DELAY_MS)
      }
    })

    socket.on('connect_error', (err) => {
      console.error('[nexus:socket] connect error:', err.message)
    })

    return () => {
      socket.disconnect()
      socketRef.current = null
      setConnected(false)
    }
  }, [sessionId])

  const sendMouse = useCallback((data: MousePayload) => {
    if (socketRef.current?.connected) {
      socketRef.current.emit('input_mouse', data)
    }
  }, [])

  const sendKeyboard = useCallback((data: KeyboardPayload) => {
    if (socketRef.current?.connected) {
      socketRef.current.emit('input_keyboard', data)
    }
  }, [])

  return { sendMouse, sendKeyboard, connected }
}
