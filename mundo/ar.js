// The air between the land and the eye: shadows of drifting clouds, and a veil that thickens towards the back of the view.
// Both are nothing from near and grow as the camera rises. Needs the noise of `cena/glsl.js`.
import * as THREE from 'three'

export const AR = /* glsl */ `
  uniform vec4 uAr, uMira; // cloud, veil, half the height of the view, time; then the centre of the view and the way to the camera, on the ground
  float longe() { return smoothstep(26.0, 84.0, uAr.z); }
  float nuvem(vec2 p) {
    if (uAr.x <= 0.0) return 1.0;
    vec2 q = p - vec2(0.94, 0.34) * uAr.w * 2.4;
    float n = ru(vec3(q * 0.0105, uAr.w * 0.010)) * 0.64 + ru(vec3(q * 0.027 + 7.0, uAr.w * 0.016 + 3.0)) * 0.26 + ru(vec3(q * 0.075 + 3.0, uAr.w * 0.03)) * 0.10;
    return 1.0 - uAr.x * smoothstep(0.53, 0.635, n);
  }
  vec3 comAr(vec3 cor, vec3 p) {
    if (uAr.y <= 0.0) return cor;
    float fundo = dot(uMira.xy - p.xz, uMira.zw) / (uAr.z * 1.75), v = smoothstep(-0.35, 1.25, fundo + (ru(vec3(p.xz * 0.012, 31.0)) - 0.5) * 0.35 - p.y * 0.006);
    return mix(cor, vec3(0.58, 0.72, 0.84), uAr.y * v);
  }
`
export function criarAr(uni) {
  Object.assign(uni, { uAr: { value: new THREE.Vector4() }, uMira: { value: new THREE.Vector4() } })
  const sobe = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t) }
  return {
    // The maps of height and climate are drawings, not places: no weather over them.
    respirar(vista) { const k = Math.max(0, 1 - uni.uRelevo.value - uni.uClima.value); uni.uAr.value.set(0.42 * sobe(24, 84, vista.alt) * k, 0.30 * sobe(30, 130, vista.alt) * k, vista.alt, uni.uTempo.value); uni.uMira.value.set(vista.x, vista.z, Math.sin(vista.giro), Math.cos(vista.giro)) },
    // Runs `f` in still, clear air near the ground.
    semAr(f) { const v = uni.uAr.value.clone(); uni.uAr.value.set(0, 0, 10, 0); try { return f() } finally { uni.uAr.value.copy(v) } },
  }
}
