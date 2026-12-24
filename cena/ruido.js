// The noise everything here is drawn with, on both sides: in JavaScript for what is painted once when the page opens, and in the
// shaders for what is worked out at each point. No Three.js.
//
// In the shaders (`RUIDO` needs the 3D table `uRuido`, from `texturas.js`; `MIUDO` also needs `uPixel`, the size of a point in metres):
//   sorte(p)     one number for a whole cell: this stone, this tile. Changes at once from one to the next.
//   ru(p)        smooth noise from 0 to 1, one swell per unit of `p`. One reading of the table.
//   escalas(p)   the same at three sizes at once. Wear, damp and moss all read these three, so they gather in the same places, as
//                they do on a wall, and the table is read once for all of them.
//   manchas(e)   the three together: broad patches with an uneven rim, nothing that repeats.
//   nit(f)       how much of a detail that repeats `f` times a metre can still be seen: 0 once it is smaller than a point, so it never flickers.
//   fino(p, f)   `ru` that fades out by `nit`.
// Grain with relief does not come from here but from `pele.js` and `solo.js`, whose pictures the card itself blurs with distance.
export const RUIDO = /* glsl */ `
  float sorte(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
  uniform highp sampler3D uRuido;
  float ru(vec3 x) { vec3 i = floor(x), f = fract(x); return textureLod(uRuido, (i + f * f * (3.0 - 2.0 * f) + 0.5) / 64.0, 0.0).r; }
  vec3 escalas(vec3 p) { return vec3(ru(p), ru(p * 2.63 + 7.1), ru(p * 8.3 + 3.7)); }
  float manchas(vec3 e) { return dot(e, vec3(0.58, 0.28, 0.14)); }
`
export const MIUDO = /* glsl */ `
  uniform float uPixel;
  float nit(float f) { return 1.0 - smoothstep(0.22, 0.6, f * uPixel); }
  float fino(vec3 p, float f) { float k = nit(f); return k > 0.0 ? mix(0.5, ru(p), k) : 0.5; }
`

// Smooth noise that wraps around a picture `n` points wide (a power of two), `gx` cells across and `gy` down, so that two sides meet
// without a seam. Different numbers each way give streaks. Worked out once for every point, a row of cells at a time.
export function ruidoQueFecha(s, n, gx, gy = gx) {
  const t = Float32Array.from({ length: gx * gy }, () => s.r()), mapa = new Float32Array(n * n), M = n - 1
  const eixo = (g) => { const de = new Int32Array(n), ate = new Int32Array(n), a = new Float32Array(n), passo = g / n; for (let x = 0; x < n; x++) { const u = x * passo, i = u | 0, f = u - i; de[x] = i % g; ate[x] = (i + 1) % g; a[x] = f * f * (3 - 2 * f) } return { de, ate, a } }
  const X = eixo(gx), Y = gy === gx ? X : eixo(gy)
  for (let y = 0; y < n; y++) {
    const c = Y.de[y] * gx, d = Y.ate[y] * gx, b = Y.a[y]
    for (let x = 0; x < n; x++) { const i = X.de[x], j = X.ate[x], p = t[c + i] + (t[c + j] - t[c + i]) * X.a[x], q = t[d + i] + (t[d + j] - t[d + i]) * X.a[x]; mapa[y * n + x] = p + (q - p) * b }
  }
  return (x, y) => mapa[(y & M) * n + (x & M)]
}
