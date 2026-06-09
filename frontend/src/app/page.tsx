'use client'
import React, { useEffect, useRef, useState } from 'react'
import dynamic from 'next/dynamic'
import StartButton from '../components/StartButton'
import StreamView from '../components/StreamView'
import GrainOverlay from '../components/GrainOverlay'
import StatusBar from '../components/StatusBar'
import useSession from '../hooks/useSession'
import {
  animateHeroIn,
  animateScrollToStream,
  animateStreamIn,
} from '../lib/gsap/animations'

// Scene uses Three.js WebGL — client only, no SSR
const Scene = dynamic(() => import('../components/Scene'), { ssr: false })

export default function Page() {
  const {
    status,
    startSession,
    stopSession,
    sessionId,
    wsPort,
    statusMessages,
  } = useSession()

  const titleRef = useRef<HTMLHeadingElement | null>(null)
  const subtitleRef = useRef<HTMLParagraphElement | null>(null)
  const buttonRef = useRef<HTMLDivElement | null>(null)
  const streamRef = useRef<HTMLDivElement | null>(null)
  const [isMobile, setIsMobile] = useState(false)
  const streamAnimated = useRef(false)

  // Mobile detection
  useEffect(() => {
    setIsMobile(window.innerWidth < 768)
    const onResize = () => setIsMobile(window.innerWidth < 768)
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])

  // Hero entrance animation
  useEffect(() => {
    if (titleRef.current && subtitleRef.current && buttonRef.current) {
      animateHeroIn(titleRef.current, subtitleRef.current, buttonRef.current)
    }
  }, [])

  // Scroll to stream when session goes live
  useEffect(() => {
    if (status === 'live' && !streamAnimated.current) {
      streamAnimated.current = true
      setTimeout(() => {
        animateScrollToStream()
        if (streamRef.current) animateStreamIn(streamRef.current)
      }, 200)
    }
    if (status === 'idle') {
      streamAnimated.current = false
    }
  }, [status])

  if (isMobile) {
    return (
      <div style={{
        height: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        flexDirection: 'column',
        gap: 16,
        padding: 24,
        textAlign: 'center',
      }}>
        <p style={{
          fontFamily: 'JetBrains Mono, monospace',
          fontSize: 14,
          color: 'var(--muted)',
          letterSpacing: '0.1em',
        }}>
          NEXUS requires a desktop browser.
        </p>
      </div>
    )
  }

  return (
    <>
      <Scene sessionState={status} />
      <GrainOverlay />

      <div className="page-content">
        <div className="container">

          {/* Hero Section */}
          <section className="hero">
            <div style={{ textAlign: 'center', width: '100%' }}>
              <h1 className="hero-title" ref={titleRef}>
                N E X U S
              </h1>
              <p className="hero-subtitle" ref={subtitleRef}>
                Remote browser infrastructure.<br />
                Locally contained.
              </p>

              <div ref={buttonRef} style={{ marginTop: 40 }}>
                <StartButton
                  status={status}
                  onStart={() => startSession()}
                  onStop={() => stopSession()}
                />
              </div>

              <StatusBar messages={statusMessages} />
            </div>
          </section>

          {/* Stream Section */}
          <section
            id="stream-section"
            className="stream-section"
            style={{ display: status === 'live' && sessionId && wsPort ? 'block' : 'none' }}
          >
            <div ref={streamRef}>
              {/* Stream header */}
              <div className="stream-header">
                <span className="live-dot" />
                <span style={{ color: 'var(--accent)', letterSpacing: '0.15em' }}>LIVE</span>
                <span>nexus-browser</span>
                <span>1280×720</span>
                {sessionId && (
                  <span style={{ marginLeft: 'auto', opacity: 0.5 }}>
                    {sessionId.slice(0, 8)}
                  </span>
                )}
              </div>

              {/* noVNC stream + controls */}
              {status === 'live' && sessionId && wsPort && (
                <StreamView
                  sessionId={sessionId}
                  wsPort={wsPort}
                />
              )}

              {/* End session button */}
              <div style={{ marginTop: 16 }}>
                <button className="end-button" onClick={() => stopSession()}>
                  END SESSION
                </button>
              </div>
            </div>
          </section>

        </div>
      </div>
    </>
  )
}
