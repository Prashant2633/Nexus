import * as THREE from 'three'
import { gsap } from 'gsap'
import { createParticles } from './particles'

let renderer: THREE.WebGLRenderer | null = null
let scene: THREE.Scene | null = null
let camera: THREE.PerspectiveCamera | null = null
let animFrameId: number | null = null
let particleUniforms: Record<string, { value: number }> | null = null
let clock: THREE.Clock | null = null
let resizeHandler: (() => void) | null = null

export function initScene(canvas: HTMLCanvasElement): void {
  if (renderer) disposeScene()

  scene = new THREE.Scene()
  clock = new THREE.Clock()

  camera = new THREE.PerspectiveCamera(
    60,
    window.innerWidth / window.innerHeight,
    0.1,
    100
  )
  camera.position.z = 2.5

  renderer = new THREE.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: false,
    powerPreference: 'low-power',
  })
  renderer.setSize(window.innerWidth, window.innerHeight)
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5))
  renderer.setClearColor(0x000000, 0)

  const { points, u } = createParticles()
  particleUniforms = u as unknown as Record<string, { value: number }>
  scene.add(points)

  // Resize handler — stored so we can remove it on dispose
  resizeHandler = () => {
    if (!camera || !renderer) return
    camera.aspect = window.innerWidth / window.innerHeight
    camera.updateProjectionMatrix()
    renderer.setSize(window.innerWidth, window.innerHeight)
  }
  window.addEventListener('resize', resizeHandler)

  const animate = () => {
    animFrameId = requestAnimationFrame(animate)
    if (!renderer || !scene || !camera || !clock || !particleUniforms) return
    particleUniforms.uTime.value = clock.getElapsedTime()
    renderer.render(scene, camera)
  }
  animate()
}

export function setSessionState(state: 'idle' | 'booting' | 'live'): void {
  if (!particleUniforms) return

  if (state === 'booting') {
    gsap.to(particleUniforms.uSpeed, { value: 3.0, duration: 1.2, ease: 'power2.inOut' })
    gsap.to(particleUniforms.uScale, { value: 1.6, duration: 1.2, ease: 'power2.inOut' })
  } else if (state === 'live') {
    gsap.to(particleUniforms.uSpeed, { value: 0.6, duration: 2.0, ease: 'power2.out' })
    gsap.to(particleUniforms.uScale, { value: 1.1, duration: 2.0, ease: 'power2.out' })
  } else {
    // idle / error / stopping
    gsap.to(particleUniforms.uSpeed, { value: 0.4, duration: 2.0, ease: 'power2.out' })
    gsap.to(particleUniforms.uScale, { value: 1.0, duration: 2.0, ease: 'power2.out' })
  }
}

export function disposeScene(): void {
  if (animFrameId !== null) {
    cancelAnimationFrame(animFrameId)
    animFrameId = null
  }
  // Remove resize listener to avoid memory leak
  if (resizeHandler) {
    window.removeEventListener('resize', resizeHandler)
    resizeHandler = null
  }
  if (renderer) {
    renderer.dispose()
    renderer = null
  }
  scene = null
  camera = null
  clock = null
  particleUniforms = null
}
