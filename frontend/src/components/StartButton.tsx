'use client'
import React, { useEffect, useRef } from 'react'
import {
  animateButtonBooting,
  animateButtonLive,
  animateButtonReset,
} from '../lib/gsap/animations'

interface StartButtonProps {
  status: string
  onStart: () => void
  onStop: () => void
}

export default function StartButton({ status, onStart, onStop }: StartButtonProps) {
  const btnRef = useRef<HTMLButtonElement | null>(null)
  const textRef = useRef<HTMLSpanElement | null>(null)
  const prevStatus = useRef<string>('idle')

  useEffect(() => {
    if (!btnRef.current || !textRef.current) return
    if (status === prevStatus.current) return
    prevStatus.current = status

    if (status === 'booting') {
      animateButtonBooting(btnRef.current, textRef.current)
    } else if (status === 'live') {
      animateButtonLive(btnRef.current, textRef.current)
    } else if (status === 'idle' || status === 'error' || status === 'stopping') {
      animateButtonReset(btnRef.current, textRef.current)
    }
  }, [status])

  const handleClick = () => {
    if (status === 'live') {
      onStop()
    } else if (status === 'idle' || status === 'error') {
      onStart()
    }
    // booting / stopping: button is disabled, click does nothing
  }

  const isDisabled = status === 'booting' || status === 'stopping'

  return (
    <button
      ref={btnRef}
      className="button-ghost"
      onClick={handleClick}
      disabled={isDisabled}
      style={{ minWidth: 160 }}
    >
      <span ref={textRef}>
        {status === 'live' || status === 'stopping' ? 'End Session' : 'Start Session'}
      </span>
    </button>
  )
}
