import * as THREE from 'three'

export const FUNDO = 0xedf0ef
export const ELEVACAO = Math.atan(Math.SQRT1_2) // true isometric

export function iluminar(alvo, sombra, alcance) {
  const sol = new THREE.DirectionalLight(0xffffff, 1)
  sol.position.set(-0.47, 1, 0.585).normalize().multiplyScalar(40)
  sol.intensity = Math.PI * 1.02
  if (sombra) {
    sol.castShadow = true
    sol.shadow.mapSize.set(4096, 4096)
    const c = sol.shadow.camera
    c.left = c.bottom = -alcance
    c.right = c.top = alcance
    c.near = 1
    c.far = 80
    sol.shadow.bias = -0.0004
    sol.shadow.normalBias = 0.012
  }
  // Weak fill from the shaded side, so the stones there still read one by one.
  const apoio = new THREE.DirectionalLight(0xf2f8ff, Math.PI * 0.03)
  apoio.position.set(1, 0.12, 0.75)
  alvo.add(sol, sol.target, apoio, new THREE.HemisphereLight(0xffffff, 0x8f9899, Math.PI * 0.04))
  return sol
}

// Daylight for the coloured village: warm sun, blue sky and a warm bounce from the ground, so faces in shade still have colour.
export const SOL = new THREE.Vector3(-0.47, 1, 0.585).normalize()
export function iluminarDia(alvo, alcance, mapa = 4096) {
  const sol = new THREE.DirectionalLight(0xfff0d9, Math.PI * 0.92)
  sol.position.copy(SOL).multiplyScalar(40)
  sol.castShadow = true
  sol.shadow.mapSize.set(mapa, mapa)
  const c = sol.shadow.camera
  c.left = c.bottom = -alcance
  c.right = c.top = alcance
  c.near = 1
  c.far = 80
  sol.shadow.bias = -0.0004
  sol.shadow.normalBias = 0.02
  sol.shadow.radius = 1.8
  const apoio = new THREE.DirectionalLight(0xdfeaf7, Math.PI * 0.1)
  apoio.position.set(1, 0.35, 0.6)
  alvo.add(sol, sol.target, apoio, new THREE.HemisphereLight(0xdce9f6, 0xc2b698, Math.PI * 0.4))
  return sol
}
