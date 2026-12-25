// The air between the land and the eye: shadows of drifting clouds, a veil that thickens towards the back of the view, and the mist of
// the morning. The first two are nothing from near and grow as the camera rises; the mist lies where `engine/neblina.js` says. Needs the noise of `cena/glsl.js`.
import * as THREE from 'three'
import { LUZES } from '../cena/dia.js'
import { neblinaNaHora } from '../engine/neblina.js'
import { FINO } from './nevoa.js'

// The layer of clouds, high above any hill, and how far along the ground the sun throws their shadows.
export const NUVENS = { base: 72, topo: 104 }
export const ALTURA_NUVEM = NUVENS.base + (NUVENS.topo - NUVENS.base) * 0.2 // the height the eye gives to a cloud: its broad lower part
// A phone reads the noise of the mist once and not twice: at its size the smaller banks are hardly seen.
const LEVE = Math.min(innerWidth, innerHeight) < 600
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
  uniform sampler2D uNevoa; uniform vec4 uAreaNevoa; uniform vec3 uCorNevoa, uNevoaNaAgua; // top and thickness of the mist and how near water it is; corner of that map, one over its size, how much there is now
  // How much of the light from p the mist takes on its way to the eye. The layer is added up from p to its top along the line of sight,
  // so a wall comes out of it as it rises, and what stands behind a pool of mist is seen through all of it. Then how full it is there.
  vec3 neblina(vec3 p) {
    vec3 c = textureLod(uNevoa, (p.xz - uAreaNevoa.xy) * uAreaNevoa.z, 0.0).rgb;
    float h = c.x + 1.3 - p.y;
    if (h <= 0.0 || c.y <= 0.02) return vec3(0.0);
    // The noise is read half-way through the layer: banks that drift with the wind, thinner between them.
    vec2 q = p.xz + uMira.zw * min(h, 7.0) * 0.7 - vec2(0.94, 0.34) * uAr.w * 0.22;
    float n = ${LEVE ? 'ru(vec3(q * 0.085, p.y * 0.08 + uAr.w * 0.03))' : 'ru(vec3(q * 0.062, uAr.w * 0.025)) * 0.66 + ru(vec3(q * 0.19 + 9.0, p.y * 0.16 + uAr.w * 0.04)) * 0.34'};
    n = smoothstep(0.24, 0.76, n); h = max(0.0, c.x + (n - 0.5) * 2.4 - p.y);
    return vec3(1.0 - exp(-max(0.0, c.y * uAreaNevoa.w * 1.1 - (1.0 - n) * 0.40) * h * h / (h + 1.2) * 0.55), n, c.z);
  }
  vec3 comAr(vec3 cor, vec3 p) {
    if (uAreaNevoa.w > 0.0) { vec3 v = neblina(p); cor = mix(cor, mix(uCorNevoa, uNevoaNaAgua, v.z) * (0.88 + 0.24 * v.y), v.x * 0.92); }
    if (uAr.y <= 0.0) return cor;
    float fundo = dot(uMira.xy - p.xz, uMira.zw) / (uAr.z * 1.75), v = smoothstep(-0.35, 1.25, fundo + (ru(vec3(p.xz * 0.012, 31.0)) - 0.5) * 0.35 - p.y * 0.006);
    return mix(cor, uCorDoAr, uAr.y * v);
  }
`
const LADO = 256 // points of the mist's map each way: a kilometre, more than the highest view shows
export function criarAr(uni) {
  const mapa = new THREE.DataTexture(new Uint16Array(LADO * LADO * 4), LADO, LADO, THREE.RGBAFormat, THREE.HalfFloatType), area = new THREE.Vector4(0, 0, 1 / (LADO * FINO), 0)
  mapa.minFilter = mapa.magFilter = THREE.LinearFilter
  let velha = true
  Object.assign(uni, { uNevoa: { value: mapa }, uAreaNevoa: { value: area }, uCorNevoa: { value: new THREE.Vector3() }, uNevoaNaAgua: { value: new THREE.Vector3() }, uCorDoAr: LUZES.uCorDoAr, uSolNuvem: { value: new THREE.Vector2() }, uClaro: { value: 0 }, uAr: { value: new THREE.Vector4() }, uMira: { value: new THREE.Vector4() } })
  const sobe = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t) }
  return {
    // The maps of height and climate are drawings, not places: no weather over them.
    respirar(vista, semSombra) { const s = uni.uSol.value; uni.uSolNuvem.value.set(s.x, s.z).multiplyScalar(ALTURA_NUVEM / s.y); const k = Math.max(0, 1 - uni.uRelevo.value - uni.uClima.value); uni.uClaro.value = sobe(30, 48, vista.alt) * (1 - 0.3 * sobe(70, 150, vista.alt)); uni.uAr.value.set(semSombra ? 0 : 0.7 * sobe(24, 84, vista.alt) * k, 0.30 * sobe(30, 130, vista.alt) * k, vista.alt, uni.uTempo.value); uni.uMira.value.set(vista.x, vista.z, Math.sin(vista.giro), Math.cos(vista.giro)) },
    // The mist at hour `hora` over the squares of land the page holds. While there is none nothing is worked out.
    enevoar(hora, vista, pedacos) {
      area.w = neblinaNaHora(hora) * Math.max(0, 1 - uni.uRelevo.value - uni.uClima.value)
      if (area.w <= 0.004) { area.w = 0; return }
      // It takes the colour of the hour, and shines when the sun stands behind it.
      const s = uni.uSol.value, contra = Math.max(0, -(s.x * Math.sin(vista.giro) + s.z * Math.cos(vista.giro))) * LUZES.uFirme.value
      uni.uCorNevoa.value.copy(LUZES.uCorDoAr.value).addScaledVector(LUZES.uLuz.value, 0.16 * contra)
      // Over water it carries the light blue of the water, at any hour.
      const { x: vermelho, y: verde, z: azul } = uni.uCorNevoa.value
      uni.uNevoaNaAgua.value.set(0.60, 0.83, 1.06).multiplyScalar(0.3 * vermelho + 0.6 * verde + 0.1 * azul)
      const meio = LADO / 2, passo = 16, i0 = Math.round(vista.x / FINO / passo) * passo - meio, j0 = Math.round(vista.z / FINO / passo) * passo - meio, x = (i0 - 0.5) * FINO, z = (j0 - 0.5) * FINO
      if (!velha && x === area.x && z === area.y) return
      velha = false; area.x = x; area.y = z
      const d = mapa.image.data.fill(0)
      for (const { r, i, j } of pedacos) if (r) {
        const n = Math.sqrt(r.veu.length / 4), a0 = i * (n - 1) - i0, b0 = j * (n - 1) - j0, de = Math.max(0, -a0), ate = Math.min(n, LADO - a0)
        if (ate > de) for (let b = Math.max(0, -b0); b < n && b + b0 < LADO; b++) d.set(r.veu.subarray((de + b * n) * 4, (ate + b * n) * 4), (de + a0 + (b + b0) * LADO) * 4)
      }
      mapa.needsUpdate = true
    },
    outraTerra() { velha = true },
    // Runs `f` in still, clear air near the ground.
    semAr(f) { const v = uni.uAr.value.clone(), w = area.w; uni.uAr.value.set(0, 0, 10, 0); area.w = 0; try { return f() } finally { uni.uAr.value.copy(v); area.w = w } },
  }
}
