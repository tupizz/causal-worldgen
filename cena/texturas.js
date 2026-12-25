// Textures drawn by the program itself when the page opens: no image files anywhere.
import * as THREE from 'three'
import { criarSorteio } from '../gerador/base.js'

// Random values on a grid; the shader blends between them. One lookup replaces eight hash calculations.
export function texturaDeRuido(n = 64) {
  const s = criarSorteio(77), d = new Uint8Array(n ** 3)
  for (let i = 0; i < d.length; i++) d[i] = Math.floor(s.r() * 256)
  const t = new THREE.Data3DTexture(d, n, n, n)
  t.format = THREE.RedFormat
  t.minFilter = t.magFilter = THREE.LinearFilter
  t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping
  t.unpackAlignment = 1
  t.needsUpdate = true
  return t
}

// Square drawings one behind the other, seamless, for the shaders to pick from. Without `dados` nothing is sent to the card until they come (`chegou`).
export function emCamadas(dados, n, quantas) {
  const t = new THREE.DataArrayTexture(dados, n, n, quantas)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.magFilter = THREE.LinearFilter
  t.minFilter = THREE.LinearMipmapLinearFilter
  t.generateMipmaps = true
  t.anisotropy = 4
  if (dados) t.needsUpdate = true
  return t
}
// Once on the card they are not read again, and there are megabytes of them.
export function chegou(t, dados) { t.image.data = dados; t.needsUpdate = true; t.onUpdate = () => { t.image.data = null; t.onUpdate = null } }

// The ground seen from above, 2.56 m wide and seamless: pebbles (height, tone), blades of grass, fallen leaves. With it goes its normal
// map: how the pebbles climb and how the blades do, two numbers each, up to `CLIVE` metres a metre.
export const LADRILHO = 2.56, CLIVE = 1.5
export function texturaDoChao(n = 1024) {
  const s = criarSorteio(31), d = new Uint8Array(n * n * 4), k = n / LADRILHO, volta = (v) => ((v % n) + n) % n
  const escrever = (x, y, canal, v) => { d[(volta(x) + volta(y) * n) * 4 + canal] = v }
  const ler = (x, y, canal) => d[(volta(x) + volta(y) * n) * 4 + canal]
  // Stones as low domes with an uneven outline; the higher one wins where two meet.
  const seixo = (r) => {
    const cx = s.r() * n, cy = s.r() * n, R = r * k, a = s.entre(0, 6.28), e = s.entre(0.6, 1), c = Math.cos(a), q = Math.sin(a), tom = Math.round(s.entre(30, 255)), f = s.entre(0, 6.28), altura = Math.min(1, 0.25 + r * 16)
    for (let y = -Math.ceil(R); y <= R; y++) for (let x = -Math.ceil(R); x <= R; x++) {
      const u = (x * c + y * q) / R, v = (-x * q + y * c) / (R * e), g = Math.atan2(v, u), m = Math.hypot(u, v) / (0.88 + 0.08 * Math.sin(g * 3 + f) + 0.05 * Math.sin(g * 5 - f))
      if (m >= 1) continue
      const h = Math.round(255 * altura * Math.sqrt(1 - m * m)), px = Math.floor(cx + x), py = Math.floor(cy + y)
      if (h > ler(px, py, 0)) { escrever(px, py, 0, h); escrever(px, py, 1, tom) }
    }
  }
  for (let i = 0; i < 3400; i++) seixo(0.007 + 0.045 * s.r() ** 4)
  // Grass combed in small tufts: each blade is painted over the ones before it, dark at the root and light at the tip.
  for (let i = 0; i < n * n * 4; i += 4) d[i + 2] = 70
  for (let i = 0; i < 12500; i++) {
    let x = s.r() * n, y = s.r() * n, a = s.entre(0, 6.28)
    const comp = s.entre(0.05, 0.13) * k, dobra = s.mais(0.03), tom = s.entre(0.55, 1.05), larg = Math.max(1, s.entre(0.003, 0.0065) * k)
    for (let t = 0; t < comp; t++) {
      const w = larg * (1 - (t / comp) ** 2), v = Math.min(255, Math.round((60 + 175 * (t / comp) ** 0.7) * tom))
      for (let j = -w / 2; j <= w / 2; j++) escrever(Math.floor(x - Math.sin(a) * j), Math.floor(y + Math.cos(a) * j), 2, v)
      x += Math.cos(a); y += Math.sin(a); a += dobra / Math.max(1, k / 200)
    }
  }
  // Leaves on the ground: 0 is none, the value is the tone, darker along the midrib.
  for (let i = 0; i < 1050; i++) {
    const cx = s.r() * n, cy = s.r() * n, a = s.entre(0, 6.28), L = s.entre(0.03, 0.055) * k, W = L * s.entre(0.4, 0.6), tom = s.entre(90, 250), c = Math.cos(a), q = Math.sin(a)
    for (let y = -Math.ceil(L); y <= L; y++) for (let x = -Math.ceil(L); x <= L; x++) {
      const u = (x * c + y * q) / L, v = (-x * q + y * c) / W, borda = Math.sqrt(Math.max(0, 1 - u * u)) * (1 - 0.35 * u)
      if (Math.abs(v) < borda && Math.abs(u) < 1) escrever(Math.floor(cx + x), Math.floor(cy + y), 3, Math.round(tom * (Math.abs(v) < 0.09 ? 0.72 : v > 0 ? 1 : 0.9)))
    }
  }
  const e = new Uint8Array(n * n * 4), passo = (2 * LADRILHO) / n, M = n - 1, clive = (a, b, alto) => 127.5 + Math.max(-1, Math.min(1, ((d[a] - d[b]) / 255) * (alto / passo / CLIVE))) * 127
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const o = (x + y * n) * 4, l = (((x - 1) & M) + y * n) * 4, r = (((x + 1) & M) + y * n) * 4, c = (x + ((y - 1) & M) * n) * 4, b = (x + ((y + 1) & M) * n) * 4
    e[o] = clive(r, l, 0.022); e[o + 1] = clive(b, c, 0.022); e[o + 2] = clive(r + 2, l + 2, 0.012); e[o + 3] = clive(b + 2, c + 2, 0.012)
  }
  return [d, e].map((q) => {
    const t = new THREE.DataTexture(q, n, n)
    t.wrapS = t.wrapT = THREE.RepeatWrapping
    t.magFilter = THREE.LinearFilter
    t.minFilter = THREE.LinearMipmapLinearFilter
    t.generateMipmaps = true
    t.anisotropy = 4
    t.needsUpdate = true
    return t
  })
}
