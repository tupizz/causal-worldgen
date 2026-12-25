import * as THREE from 'three'
import { ELEVACAO, RUMO_DO_SOL } from './sol.js'

export const FUNDO = 0xedf0ef
export { ELEVACAO }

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
// The endless world moves this one as its day goes by.
export const SOL = new THREE.Vector3(...RUMO_DO_SOL)
