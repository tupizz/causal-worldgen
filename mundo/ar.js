// The air between the land and the eye: shadows of drifting clouds, and a veil that thickens towards the back of the view.
// Both are nothing from near and grow as the camera rises. Needs the noise of `cena/glsl.js`.
import * as THREE from 'three'
import { LUZES } from '../cena/dia.js'

// The layer of clouds, high above any hill, and how far along the ground the sun throws their shadows.
export const NUVENS = { base: 72, topo: 104 }
export const ALTURA_NUVEM = NUVENS.base + (NUVENS.topo - NUVENS.base) * 0.2 // the height the eye gives to a cloud: its broad lower part
export const AR = /* glsl */ `
  uniform vec2 uSolNuvem; // from a point of the ground to the cloud that shades it
  uniform vec3 uCorDoAr;
  uniform vec4 uAr, uMira; // cloud, veil, half the height of the view, time; then the centre of the view and the way to the camera, on the ground
  uniform float uClaro; // how far the sky parts over what is being looked at
  float longe() { return smoothstep(26.0, 84.0, uAr.z); }
  // Near the middle of the picture (as the eye sees the layer) the clouds draw in and break into small puffs, and their shadows with them.
  float claro(vec2 p) {
    if (uClaro <= 0.0) return 0.0;
    vec2 d = p - uMira.xy - uMira.zw * ${(ALTURA_NUVEM * Math.SQRT2).toFixed(1)}, v = vec2(dot(d, vec2(uMira.w, -uMira.z)), dot(d, uMira.zw) * 0.577) / uAr.z;
    return uClaro * (1.0 - smoothstep(0.35, 1.15, length(v * vec2(0.75, 1.0))));
  }
  // The clouds, seen from above: where there is one, at this moment. The volume in nuvens.js and the shadows on the ground read the same.
  float fartura(vec2 p) { // how much cloud there is around p: past 0.55 there is one, and it stands taller the further past
    vec2 q = p - vec2(0.94, 0.34) * uAr.w * 2.4;
    float c = claro(p);
    float n = dot(vec3(ru(vec3(q * 0.0170, uAr.w * 0.010)), ru(vec3(q * 0.042 + 7.0, uAr.w * 0.016 + 3.0)), ru(vec3(q * 0.105 + 3.0, uAr.w * 0.03))), mix(vec3(0.60, 0.27, 0.13), vec3(0.26, 0.40, 0.34), c));
    return n - c * 0.11;
  }
  float nuvemEm(vec2 p) { return smoothstep(0.55, 0.65, fartura(p)); }
  // Light left on the ground at p: the cloud that stands between it and the sun.
  float nuvem(vec2 p) { return uAr.x <= 0.0 ? 1.0 : 1.0 - uAr.x * nuvemEm(p + uSolNuvem); }
  vec3 comAr(vec3 cor, vec3 p) {
    if (uAr.y <= 0.0) return cor;
    float fundo = dot(uMira.xy - p.xz, uMira.zw) / (uAr.z * 1.75), v = smoothstep(-0.35, 1.25, fundo + (ru(vec3(p.xz * 0.012, 31.0)) - 0.5) * 0.35 - p.y * 0.006);
    return mix(cor, uCorDoAr, uAr.y * v);
  }
`
export function criarAr(uni) {
  Object.assign(uni, { uCorDoAr: LUZES.uCorDoAr, uSolNuvem: { value: new THREE.Vector2() }, uClaro: { value: 0 }, uAr: { value: new THREE.Vector4() }, uMira: { value: new THREE.Vector4() } })
  const sobe = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t) }
  return {
    // The maps of height and climate are drawings, not places: no weather over them.
    respirar(vista, semSombra) { const s = uni.uSol.value; uni.uSolNuvem.value.set(s.x, s.z).multiplyScalar(ALTURA_NUVEM / s.y); const k = Math.max(0, 1 - uni.uRelevo.value - uni.uClima.value); uni.uClaro.value = sobe(30, 48, vista.alt) * (1 - 0.3 * sobe(70, 150, vista.alt)); uni.uAr.value.set(semSombra ? 0 : 0.7 * sobe(24, 84, vista.alt) * k, 0.30 * sobe(30, 130, vista.alt) * k, vista.alt, uni.uTempo.value); uni.uMira.value.set(vista.x, vista.z, Math.sin(vista.giro), Math.cos(vista.giro)) },
    // Runs `f` in still, clear air near the ground.
    semAr(f) { const v = uni.uAr.value.clone(); uni.uAr.value.set(0, 0, 10, 0); try { return f() } finally { uni.uAr.value.copy(v) } },
  }
}
