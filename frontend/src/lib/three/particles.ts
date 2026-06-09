import * as THREE from 'three'

export function createParticles() {
  const count = 800
  const geometry = new THREE.BufferGeometry()
  const positions = new Float32Array(count * 3)
  const sizes = new Float32Array(count)

  // Fibonacci sphere distribution — uniform, no clustering at poles
  // Fixes: SphereGeometry-based seeds gave wrong vertex counts
  const goldenAngle = Math.PI * (3 - Math.sqrt(5))

  for (let i = 0; i < count; i++) {
    const y = 1 - (i / (count - 1)) * 2        // -1 to 1
    const radius = Math.sqrt(1 - y * y)
    const theta = goldenAngle * i

    const r = 1.0 * (0.7 + Math.random() * 0.3) // randomize radius slightly
    positions[i * 3 + 0] = r * radius * Math.cos(theta)
    positions[i * 3 + 1] = r * y
    positions[i * 3 + 2] = r * radius * Math.sin(theta)

    sizes[i] = 2 + Math.random() * 5
  }

  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3))
  geometry.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1))

  const uniforms = {
    uTime:  { value: 0.0 },
    uSpeed: { value: 0.4 },
    uScale: { value: 1.0 },
  }

  const vertexShader = /* glsl */`
    uniform float uTime;
    uniform float uSpeed;
    uniform float uScale;
    attribute float aSize;

    void main() {
      vec3 pos = position;
      pos.x += sin(uTime * uSpeed + position.y * 3.0) * 0.25;
      pos.y += cos(uTime * uSpeed + position.x * 3.0) * 0.25;
      pos.z += sin(uTime * uSpeed * 0.7 + position.z * 3.0) * 0.15;

      vec4 mvPosition = modelViewMatrix * vec4(pos * uScale, 1.0);
      gl_PointSize = aSize * (280.0 / -mvPosition.z);
      gl_Position = projectionMatrix * mvPosition;
    }
  `

  const fragmentShader = /* glsl */`
    void main() {
      float d = distance(gl_PointCoord, vec2(0.5));
      if (d > 0.5) discard;
      float alpha = 1.0 - smoothstep(0.3, 0.5, d);
      // #c8a97e = rgb(200, 169, 126) = vec3(0.784, 0.663, 0.494)
      gl_FragColor = vec4(0.784, 0.663, 0.494, alpha * 0.6);
    }
  `

  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader,
    fragmentShader,
    transparent: true,
    depthTest: false,
    depthWrite: false,
  })

  const points = new THREE.Points(geometry, material)
  return { points, u: uniforms }
}
