'use client'
import React, { useEffect, useRef } from 'react'
import { initScene, setSessionState, disposeScene } from '../lib/three/scene'

interface SceneProps {
  sessionState: string
}

export default function Scene({ sessionState }: SceneProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const initialized = useRef(false)

  useEffect(() => {
    if (!canvasRef.current || initialized.current) return
    initialized.current = true
    initScene(canvasRef.current)

    return () => {
      initialized.current = false
      disposeScene()
    }
  }, [])

  useEffect(() => {
    const validStates = ['idle', 'booting', 'live', 'error', 'stopping']
    const mapped = validStates.includes(sessionState)
      ? (sessionState as 'idle' | 'booting' | 'live')
      : 'idle'
    setSessionState(mapped)
  }, [sessionState])

  return (
    <canvas
      id="three-canvas"
      ref={canvasRef}
      aria-hidden="true"
    />
  )
}
