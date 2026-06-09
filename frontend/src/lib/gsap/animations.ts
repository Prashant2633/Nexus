import { gsap } from 'gsap'
import { ScrollToPlugin } from 'gsap/ScrollToPlugin'

// Register plugins once at module level
if (typeof window !== 'undefined') {
  gsap.registerPlugin(ScrollToPlugin)
}

export function animateHeroIn(
  titleEl: HTMLElement,
  subtitleEl: HTMLElement,
  buttonEl: HTMLElement
): void {
  const text = titleEl.textContent || ''
  const words = text.split(' ').filter(Boolean)
  // Wrap each word in a span for individual animation
  titleEl.innerHTML = words
    .map(w => `<span style="display:inline-block;margin-right:12px">${w}</span>`)
    .join('')
  const spans = Array.from(titleEl.querySelectorAll<HTMLElement>('span'))

  gsap.from(spans, {
    y: 40,
    opacity: 0,
    stagger: 0.1,
    duration: 0.9,
    ease: 'power2.out',
    delay: 0.1,
  })
  gsap.from(subtitleEl, {
    opacity: 0,
    y: 20,
    delay: 0.5,
    duration: 0.8,
    ease: 'power2.out',
  })
  gsap.from(buttonEl, {
    opacity: 0,
    scale: 0.95,
    delay: 0.8,
    duration: 0.6,
    ease: 'power2.out',
  })
}

export function animateButtonBooting(
  buttonEl: HTMLElement,
  textEl: HTMLElement
): gsap.core.Timeline {
  const tl = gsap.timeline()
  tl.to(buttonEl, { width: '200px', duration: 0.4, ease: 'power2.inOut' })
    .to(textEl, { opacity: 0, y: -8, duration: 0.2 }, '<')
    // Use onComplete callback — GSAP v3 .call() schedules at current position
    // but modifying DOM inside a timeline can miss if tween time is 0
    .add(() => { textEl.textContent = 'Initializing...' })
    .to(textEl, { opacity: 1, y: 0, duration: 0.2 })
  return tl
}

export function animateButtonLive(
  buttonEl: HTMLElement,
  textEl: HTMLElement
): gsap.core.Timeline {
  const tl = gsap.timeline()
  tl.to(textEl, { opacity: 0, y: -8, duration: 0.15 })
    .add(() => { textEl.textContent = 'Session Live' })
    .to(textEl, { opacity: 1, y: 0, duration: 0.15 })
    .to(buttonEl, { borderColor: '#27ae60', duration: 0.4 }, '<')
  return tl
}

export function animateButtonReset(
  buttonEl: HTMLElement,
  textEl: HTMLElement
): gsap.core.Timeline {
  const tl = gsap.timeline()
  tl.to(buttonEl, {
      width: 'auto',
      borderColor: 'var(--accent)',
      duration: 0.4,
      ease: 'power2.inOut',
    })
    .to(textEl, { opacity: 0, y: -8, duration: 0.15 }, '<')
    .add(() => { textEl.textContent = 'Start Session' })
    .to(textEl, { opacity: 1, y: 0, duration: 0.15 })
  return tl
}

export function animateStreamIn(streamEl: HTMLElement): void {
  gsap.from(streamEl, {
    scale: 0.92,
    opacity: 0,
    duration: 0.8,
    ease: 'elastic.out(1, 0.7)',
  })
}

export function animateStatusItem(itemEl: HTMLElement): void {
  gsap.from(itemEl, {
    x: -20,
    opacity: 0,
    duration: 0.35,
    ease: 'power2.out',
  })
}

export function animateScrollToStream(): void {
  if (typeof window === 'undefined') return
  gsap.to(window, {
    scrollTo: '#stream-section',
    duration: 0.9,
    ease: 'power2.inOut',
  })
}
