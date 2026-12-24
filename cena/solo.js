// What the ground is made of: grass, clover, earth, sand, mud, stone and fallen leaves, drawn by the program itself when the page
// opens. Each layer is seamless and keeps, per point: the slant of its surface (two numbers), a tone, and a height. The height is what
// lets two materials meet grain by grain (stones stick out of the earth, grass grows between them) instead of fading like paint.
import * as THREE from 'three'
import { criarSorteio } from '../gerador/base.js'

export const SOLO = { grama: 0, trevo: 1, terra: 2, areia: 3, lama: 4, pedra: 5, folhas: 6 }
const METROS = [2.56, 1.92, 2.56, 2.24, 3.2, 2.88, 2.24] // how wide one tile of each is

export function texturaDosSolos(n = 512) {
  const s = criarSorteio(53), camadas = METROS.length, dados = new Uint8Array(n * n * 4 * camadas), M = n - 1, volta = (v) => v & M // `n` is a power of two
  let alt, tom, k // the layer being drawn and its texels per metre
  // Smooth noise that wraps around the tile, `g` cells across: worked out once for every texel, a row of cells at a time.
  const ruido = (g) => {
    const t = Float32Array.from({ length: g * g }, () => s.r()), mapa = new Float32Array(n * n), passo = g / n, de = new Int32Array(n), ate = new Int32Array(n), a = new Float32Array(n)
    for (let x = 0; x < n; x++) { const u = x * passo, i = u | 0, f = u - i; de[x] = i % g; ate[x] = (i + 1) % g; a[x] = f * f * (3 - 2 * f) }
    for (let y = 0; y < n; y++) {
      const c = de[y] * g, d = ate[y] * g, b = a[y]
      for (let x = 0; x < n; x++) { const i = de[x], j = ate[x], p = t[c + i] + (t[c + j] - t[c + i]) * a[x], q = t[d + i] + (t[d + j] - t[d + i]) * a[x]; mapa[y * n + x] = p + (q - p) * b }
    }
    return (x, y) => mapa[(y & M) * n + (x & M)]
  }
  const par = [0, 0], dar = (h, t) => { par[0] = h; par[1] = t; return par }
  const fundo = (f) => { for (let y = 0, o = 0; y < n; y++) for (let x = 0; x < n; x++, o++) { const q = f(x, y); alt[o] = q[0]; tom[o] = q[1] } }
  // Something laid on the ground: the higher of the two wins each point.
  const por = (x, y, h, t) => { const o = volta(y | 0) * n + volta(x | 0); if (h > alt[o]) { alt[o] = h; tom[o] = t } }
  // A blade or a twig: a tapering line that climbs from `h0` to `h1`.
  const fio = (x, y, a, comp, larg, h0, h1, t0, t1, dobra) => {
    const passos = Math.ceil(comp * k * 1.3)
    let c = 1, se = 0
    for (let q = 0; q <= passos; q++) {
      const u = q / passos, w = Math.max(0.6, larg * k * (1 - u * u * 0.9))
      if (!(q & 3)) { c = Math.cos(a); se = Math.sin(a) } // a blade bends slowly
      for (let j = -w / 2; j <= w / 2; j += 0.7) por(x - se * j, y + c * j, h0 + (h1 - h0) * u - (Math.abs(j) / w) * 0.08, t0 + (t1 - t0) * u)
      x += (c * comp * k) / passos; y += (se * comp * k) / passos; a += dobra / passos
    }
  }
  const borda = new Float32Array(64), domo = new Float32Array(64)
  // A leaf, a pebble, a clod: an oval with a domed or flat top and an uneven rim.
  const mancha = (cx, cy, R, achata, a, h0, h1, t, { nervura = 0, serra = 0.08, plano = 0.5 } = {}) => {
    // The rim and the dome are read from small tables: thousands of these are drawn, millions of points.
    const r = R * k, c = Math.cos(a), q = Math.sin(a), f = s.entre(0, 6.28), maior = 1 + serra * 1.6
    for (let i = 0; i < 64; i++) { const g = (i / 64) * 6.2832; borda[i] = 1 / (1 - serra + serra * Math.sin(g * 3 + f) + serra * 0.6 * Math.sin(g * 5 - f)); domo[i] = h0 + (h1 - h0) * Math.pow(1 - (i / 64) ** 2, plano) }
    for (let y = -Math.ceil(r * maior); y <= r * maior; y++) for (let x = -Math.ceil(r * maior); x <= r * maior; x++) {
      const u = (x * c + y * q) / r, v = (-x * q + y * c) / (r * achata), d = u * u + v * v
      if (d >= maior * maior) continue
      // A cheap stand-in for the angle, turning evenly enough for a rim.
      const g = d ? (v >= 0 ? 1 - u / (Math.abs(u) + v) : 3 + u / (Math.abs(u) - v)) * 16 : 0, m = Math.sqrt(d) * borda[g & 63]
      if (m >= 1) continue
      por(cx + x, cy + y, domo[(m * 64) | 0] - (nervura && v < 0.12 && v > -0.12 ? nervura : 0), t * (nervura && v < 0.1 && v > -0.1 ? 0.8 : 1))
    }
  }
  const salvar = (camada, forca) => {
    k = n / METROS[camada]
    const base = camada * n * n * 4
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const o = y * n + x, dx = alt[y * n + volta(x + 1)] - alt[y * n + volta(x - 1)], dy = alt[volta(y + 1) * n + x] - alt[volta(y - 1) * n + x], l = Math.sqrt(dx * dx * forca * forca + dy * dy * forca * forca + 1), q = base + o * 4
      dados[q] = 127.5 - (dx * forca * 127) / l; dados[q + 1] = 127.5 - (dy * forca * 127) / l
      dados[q + 2] = Math.max(0, Math.min(255, tom[o] * 255)); dados[q + 3] = Math.max(0, Math.min(255, alt[o] * 255))
    }
  }
  const desenhar = (camada, forca, f) => { k = n / METROS[camada]; alt = new Float32Array(n * n); tom = new Float32Array(n * n); f(METROS[camada]); salvar(camada, forca) }
  const onde = () => [s.r() * n, s.r() * n], muitos = (porMetro2, L, f) => { for (let i = Math.round(porMetro2 * L * L); i > 0; i--) f(...onde()) }

  // Grass: tufts of blades that fan out, dark at the root and light at the tip, over thatch.
  desenhar(SOLO.grama, 2.2, (L) => {
    const a = ruido(48), b = ruido(128), tufo = ruido(9)
    fundo((x, y) => dar(0.08 + 0.14 * a(x, y) + 0.08 * b(x, y), 0.22 + 0.22 * b(x, y)))
    muitos(330, L, (x, y) => {
      const viço = tufo(x, y), vira = s.entre(0, 6.28), tom = s.entre(0.3, 0.72) + 0.2 * viço
      for (let i = 0; i < 6; i++) fio(x, y, vira + i * 1.05 + s.entre(-0.4, 0.4), s.entre(0.035, 0.11) * (0.7 + 0.6 * viço), s.entre(0.004, 0.008), 0.25, s.entre(0.55, 0.95) * (0.75 + 0.35 * viço), tom * 0.6, Math.min(1, tom * 1.45), s.entre(-1.4, 1.4))
    })
  })
  // Clover and other broad leaves, where the ground stays moist.
  desenhar(SOLO.trevo, 1.8, (L) => {
    const a = ruido(32)
    fundo((x, y) => dar(0.1 + 0.2 * a(x, y), 0.2 + 0.2 * a(x, y)))
    muitos(130, L, (x, y) => fio(x, y, s.entre(0, 6.28), s.entre(0.04, 0.09), 0.005, 0.2, 0.55, 0.3, 0.75, s.entre(-1, 1)))
    muitos(120, L, (x, y) => { const g = s.entre(0, 6.28), R = s.entre(0.018, 0.032), h = s.entre(0.45, 0.95), t = s.entre(0.35, 0.85); for (let i = 0; i < 3; i++) { const b = g + i * 2.09; mancha(x + Math.cos(b) * R * k * 0.8, y + Math.sin(b) * R * k * 0.8, R * 0.85, 0.82, b, h - 0.14, h, t, { nervura: 0.05, serra: 0.05, plano: 0.3 }) } })
  })
  // Earth: clods and crumbs, a few small stones in it.
  desenhar(SOLO.terra, 2.6, (L) => {
    const a = ruido(9), b = ruido(27), c = ruido(90), d = ruido(200)
    fundo((x, y) => dar(0.18 + 0.24 * a(x, y) + 0.16 * b(x, y) + 0.1 * c(x, y) + 0.05 * d(x, y), 0.3 + 0.25 * b(x, y) + 0.2 * d(x, y)))
    muitos(120, L, (x, y) => mancha(x, y, 0.008 + 0.03 * s.r() ** 3, s.entre(0.6, 1), s.entre(0, 6.28), 0.3, s.entre(0.55, 0.8), s.entre(0.3, 0.6), { serra: 0.14 }))
    muitos(34, L, (x, y) => mancha(x, y, 0.008 + 0.028 * s.r() ** 3, s.entre(0.6, 1), s.entre(0, 6.28), 0.4, s.entre(0.7, 1), s.entre(0.75, 1), { serra: 0.06 }))
  })
  // Sand: grain, faint ripples that fork, bits of shell.
  desenhar(SOLO.areia, 1.4, (L) => {
    const a = ruido(5), b = ruido(14), c = ruido(220)
    fundo((x, y) => { const onda = Math.sin(((x * 2 + y * 9) / n) * 6.2832 + a(x, y) * 9 + b(x, y) * 3); return dar(0.3 + 0.16 * (onda * 0.5 + 0.5) * (0.4 + b(x, y)) + 0.14 * c(x, y), 0.42 + 0.34 * c(x, y) + 0.1 * onda) })
    muitos(22, L, (x, y) => mancha(x, y, 0.004 + 0.012 * s.r() ** 2, s.entre(0.5, 0.9), s.entre(0, 6.28), 0.45, 0.8, s.entre(0.1, 1), { serra: 0.1 }))
  })
  // Mud: smooth and low, with the hollows that hold water and the cracks of where it dried.
  desenhar(SOLO.lama, 2.0, (L) => {
    const a = ruido(7), b = ruido(19), c = ruido(64), g = 11, pontos = Array.from({ length: g * g }, (_, i) => [((i % g) + s.entre(0.1, 0.9)) * (n / g), (Math.floor(i / g) + s.entre(0.1, 0.9)) * (n / g)])
    fundo((x, y) => {
      const u = x + (b(x, y) - 0.5) * 18, v = y + (c(x, y) - 0.5) * 18, i = Math.floor((u / n) * g), j = Math.floor((v / n) * g)
      let p = 1e9, q = 1e9
      for (let e = -1; e <= 1; e++) for (let f = -1; f <= 1; f++) { const [cx, cy] = pontos[((j + f + g) % g) * g + ((i + e + g) % g)], dx = cx - u + Math.floor((i + e) / g) * n, dy = cy - v + Math.floor((j + f) / g) * n, d = dx * dx + dy * dy; if (d < p) { q = p; p = d } else if (d < q) q = d }
      const fresta = Math.max(0, 1 - (Math.sqrt(q) - Math.sqrt(p)) / (0.02 * k)) * Math.max(0, a(x, y) * 2.4 - 1.2), h = 0.12 + 0.5 * a(x, y) + 0.2 * b(x, y) + 0.04 * c(x, y) - 0.3 * fresta
      return dar(h, 0.35 + 0.35 * b(x, y) + 0.15 * c(x, y) - 0.3 * fresta)
    })
  })
  // Stone: broken blocks with flat faces, sharp seams and grit between them.
  desenhar(SOLO.pedra, 2.4, (L) => {
    const a = ruido(12), b = ruido(40), c = ruido(150)
    fundo((x, y) => dar(0.1 + 0.15 * b(x, y) + 0.08 * c(x, y), 0.25 + 0.3 * c(x, y)))
    muitos(46, L, (x, y) => mancha(x, y, 0.014 + 0.05 * s.r() ** 2, s.entre(0.6, 0.95), s.entre(0, 6.28), 0.2, s.entre(0.45, 0.75), s.entre(0.3, 0.9), { serra: 0.13, plano: 0.18 }))
    muitos(4.5, L, (x, y) => mancha(x, y, s.entre(0.12, 0.3), s.entre(0.5, 0.85), s.entre(-0.3, 0.3), 0.3, s.entre(0.7, 1), s.entre(0.4, 0.8), { serra: 0.16, plano: 0.12 }))
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const o = y * n + x; alt[o] = Math.max(0, alt[o] + 0.1 * (a(x, y) - 0.5) + 0.07 * (c(x, y) - 0.5)); tom[o] += 0.18 * (b(x, y) - 0.5) }
  })
  // Leaves fallen one over another, with twigs, on dark mould.
  desenhar(SOLO.folhas, 1.6, (L) => {
    const a = ruido(24), b = ruido(100)
    fundo((x, y) => dar(0.08 + 0.18 * a(x, y) + 0.08 * b(x, y), 0.08 + 0.12 * b(x, y)))
    const total = Math.round(230 * L * L)
    for (let i = 0; i < total; i++) { const [x, y] = onde(), h = 0.22 + 0.62 * (i / total); mancha(x, y, s.entre(0.028, 0.055), s.entre(0.42, 0.62), s.entre(0, 6.28), h - 0.12, h + s.entre(0, 0.12), s.entre(0.3, 1), { nervura: 0.05, serra: 0.04, plano: 0.25 }) }
    muitos(9, L, (x, y) => fio(x, y, s.entre(0, 6.28), s.entre(0.12, 0.3), 0.008, 0.6, s.entre(0.75, 1), 0.16, 0.28, s.entre(-0.8, 0.8)))
  })

  const t = new THREE.DataArrayTexture(dados, n, n, camadas)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.magFilter = THREE.LinearFilter
  t.minFilter = THREE.LinearMipmapLinearFilter
  t.generateMipmaps = true
  t.anisotropy = 4
  t.needsUpdate = true
  return t
}

// For shaders. `materia` reads layer `c` at the place `p` (metres on its own plane) with the pixel's footprint `dx`, `dy`. The tile is
// never seen twice in the same spot: `lugar` (slowly varying noise, 0..1) picks between shifted copies, the higher grain first.
export const MATERIAS = /* glsl */ `
  uniform highp sampler2DArray uSolos;
  const float METROS[${METROS.length}] = float[](${METROS.map((m) => m.toFixed(3)).join(', ')});
  vec4 materia(int c, vec2 p, vec2 dx, vec2 dy, float lugar) {
    float s = 1.0 / METROS[c], k = lugar * 9.0, i = floor(k), f = fract(k);
    vec4 a = textureGrad(uSolos, vec3(p * s + fract(sin(vec2(3.0, 7.0) * i) * 43.7), float(c)), dx * s, dy * s);
    vec4 b = textureGrad(uSolos, vec3(p * s + fract(sin(vec2(3.0, 7.0) * (i + 1.0)) * 43.7), float(c)), dx * s, dy * s);
    return mix(a, b, smoothstep(0.25, 0.75, f + (b.a - a.a) * 0.45));
  }
`
