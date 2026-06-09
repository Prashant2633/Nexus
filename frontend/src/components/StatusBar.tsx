'use client'
import React, { useEffect, useRef } from 'react'
import { animateStatusItem } from '../lib/gsap/animations'
import type { StatusMessage } from '../hooks/useSession'

interface StatusBarProps {
  messages: StatusMessage[]
}

export default function StatusBar({ messages }: StatusBarProps) {
  const prevLengthRef = useRef(0)
  const itemRefs = useRef<Map<string, HTMLDivElement>>(new Map())

  useEffect(() => {
    if (messages.length > prevLengthRef.current) {
      const latest = messages[messages.length - 1]
      const el = itemRefs.current.get(latest.id)
      if (el) animateStatusItem(el)
    }
    prevLengthRef.current = messages.length
  }, [messages])

  if (messages.length === 0) {
    return (
      <div style={{
        fontFamily: 'JetBrains Mono, monospace',
        fontSize: 11,
        color: 'var(--muted)',
        marginTop: 8,
        height: 20,
      }}>
        —
      </div>
    )
  }

  return (
    <div style={{ marginTop: 12, minHeight: 24 }}>
      {messages.map(msg => (
        <div
          key={msg.id}
          ref={el => {
            if (el) itemRefs.current.set(msg.id, el)
            else itemRefs.current.delete(msg.id)
          }}
          style={{
            fontFamily: 'JetBrains Mono, monospace',
            fontSize: 11,
            letterSpacing: '0.05em',
            color: msg.type === 'error'
              ? 'var(--danger)'
              : msg.type === 'success'
              ? 'var(--accent)'
              : 'var(--muted)',
            display: 'flex',
            gap: 10,
            marginBottom: 2,
            lineHeight: 1.6,
          }}
        >
          <span style={{ opacity: 0.5, flexShrink: 0 }}>{msg.timestamp}</span>
          <span>{msg.message}</span>
        </div>
      ))}
    </div>
  )
}
