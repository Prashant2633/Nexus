'use client'
import React, { useEffect, useRef, useState } from 'react'
import useSocket from '../hooks/useSocket'

interface StreamViewProps {
  sessionId: string
  wsPort: number
  onNavigate?: (url: string) => void
}

export default function StreamView({ sessionId, wsPort, onNavigate }: StreamViewProps) {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const overlayRef = useRef<HTMLDivElement | null>(null)
  const rfbRef = useRef<unknown>(null)
  const [urlInput, setUrlInput] = useState('about:blank')
  const { sendMouse, sendKeyboard, connected } = useSocket(sessionId)

  // Load noVNC RFB dynamically (browser-only, no SSR)
  useEffect(() => {
    if (!containerRef.current) return

    let cancelled = false

    const loadVNC = async () => {
      try {
        const { default: RFB } = await import('@novnc/novnc/core/rfb')
        if (cancelled || !containerRef.current) return

        // CRITICAL FIX: RFB constructor signature is:
        //   new RFB(target, url, options?)
        // The options object does NOT take a 'credentials' key at top level.
        // Password is provided via rfb.sendCredentials() or options.credentials
        // For no-auth or password-auth use the correct API:
        const rfb = new RFB(
          containerRef.current,
          `ws://localhost:8000/api/session/${sessionId}/stream`
        )

        rfb.scaleViewport = true
        rfb.resizeSession = false
        rfb.viewOnly = false
        rfb.showDotCursor = false

        // Handle credential requests (VNC password)
        rfb.addEventListener('credentialsrequired', () => {
          rfb.sendCredentials({ password: 'nexus' })
        })

        rfb.addEventListener('connect', () => {
          console.log('[nexus:rfb] connected')
        })

        rfb.addEventListener('disconnect', (e: Event) => {
          const detail = (e as CustomEvent).detail
          if (detail?.clean === false) {
            console.warn('[nexus:rfb] unclean disconnect:', detail?.reason)
          }
        })

        rfbRef.current = rfb
      } catch (err) {
        console.error('[nexus] noVNC load error:', err)
      }
    }

    loadVNC()

    return () => {
      cancelled = true
      if (rfbRef.current) {
        try {
          (rfbRef.current as { disconnect: () => void }).disconnect()
        } catch {
          // ignore
        }
        rfbRef.current = null
      }
    }
  }, [sessionId, wsPort])

  // Input overlay — captures mouse/keyboard, forwards via Socket.io
  useEffect(() => {
    const el = overlayRef.current
    if (!el) return

    el.focus()

    const getScaledCoords = (e: MouseEvent): { x: number; y: number } => {
      const rect = el.getBoundingClientRect()
      const scaleX = 1280 / rect.width
      const scaleY = 720 / rect.height
      return {
        x: Math.round((e.clientX - rect.left) * scaleX),
        y: Math.round((e.clientY - rect.top) * scaleY),
      }
    }

    const onMouseMove = (e: MouseEvent) => {
      e.preventDefault()
      const { x, y } = getScaledCoords(e)
      sendMouse({ session_id: sessionId, type: 'move', x, y })
    }

    const onMouseDown = (e: MouseEvent) => {
      e.preventDefault()
      el.focus()
      const { x, y } = getScaledCoords(e)
      // Browser button: 0=left, 1=middle, 2=right -> xdotool: 1=left, 2=middle, 3=right
      const button = e.button === 2 ? 3 : e.button === 1 ? 2 : 1
      sendMouse({ session_id: sessionId, type: 'click', x, y, button })
    }

    const onContextMenu = (e: MouseEvent) => {
      e.preventDefault()
    }

    const onWheel = (e: WheelEvent) => {
      e.preventDefault()
      const { x, y } = getScaledCoords(e)
      sendMouse({ session_id: sessionId, type: 'scroll', x, y, delta_y: e.deltaY })
    }

    const onKeyDown = (e: KeyboardEvent) => {
      e.preventDefault()
      e.stopPropagation()

      if (e.ctrlKey && e.key.length === 1) {
        // CRITICAL FIX: xdotool key format for ctrl combos is "ctrl+key" (lowercase)
        // This must be sent as keydown type so it goes through KEY_MAP -> xdotool key
        sendKeyboard({
          session_id: sessionId,
          type: 'keydown',
          key: `ctrl+${e.key.toLowerCase()}`,
          text: '',
        })
      } else if (e.key.length === 1 && !e.altKey && !e.metaKey) {
        // Printable char — use xdotool type for accurate unicode support
        sendKeyboard({ session_id: sessionId, type: 'type', key: e.key, text: e.key })
      } else {
        // Special keys (Enter, Backspace, arrows, F-keys, etc.)
        sendKeyboard({ session_id: sessionId, type: 'keydown', key: e.key, text: '' })
      }
    }

    el.addEventListener('mousemove', onMouseMove)
    el.addEventListener('mousedown', onMouseDown)
    el.addEventListener('contextmenu', onContextMenu)
    el.addEventListener('wheel', onWheel, { passive: false })
    el.addEventListener('keydown', onKeyDown)

    return () => {
      el.removeEventListener('mousemove', onMouseMove)
      el.removeEventListener('mousedown', onMouseDown)
      el.removeEventListener('contextmenu', onContextMenu)
      el.removeEventListener('wheel', onWheel as EventListener)
      el.removeEventListener('keydown', onKeyDown)
    }
  }, [sessionId, sendMouse, sendKeyboard])

  const handleNavigate = () => {
    let url = urlInput.trim()
    if (url && !url.startsWith('http://') && !url.startsWith('https://') && url !== 'about:blank') {
      url = `https://${url}`
    }
    // Focus Chromium address bar via Ctrl+L, then type URL and press Enter
    sendKeyboard({ session_id: sessionId, type: 'keydown', key: 'ctrl+l', text: '' })
    setTimeout(() => {
      sendKeyboard({ session_id: sessionId, type: 'type', key: url, text: url })
      setTimeout(() => {
        sendKeyboard({ session_id: sessionId, type: 'keydown', key: 'Enter', text: '' })
      }, 120)
    }, 180)
    onNavigate?.(url)
  }

  return (
    <div>
      {/* URL navigation bar */}
      <div className="url-bar">
        <span style={{ color: 'var(--muted)', fontSize: 11, fontFamily: 'JetBrains Mono, monospace' }}>URL</span>
        <input
          className="url-input"
          value={urlInput}
          onChange={e => setUrlInput(e.target.value)}
          onKeyDown={e => {
            // Stop propagation so our overlay doesn't steal this
            e.stopPropagation()
            if (e.key === 'Enter') handleNavigate()
          }}
          placeholder="https://example.com"
          spellCheck={false}
        />
        <button className="url-go" onClick={handleNavigate}>GO</button>
        <span style={{
          fontSize: 10,
          fontFamily: 'JetBrains Mono, monospace',
          color: connected ? 'var(--success)' : 'var(--danger)',
          marginLeft: 8,
        }}>
          {connected ? '● INPUT' : '○ INPUT'}
        </span>
      </div>

      {/* Stream viewport: noVNC renders here, overlay captures input */}
      <div className="stream-viewport">
        <div
          ref={containerRef}
          style={{ width: '100%', height: '100%', background: '#000' }}
        />
        <div
          ref={overlayRef}
          className="stream-overlay"
          tabIndex={0}
          role="application"
          aria-label="Remote browser viewport — click to interact"
        />
      </div>
    </div>
  )
}
