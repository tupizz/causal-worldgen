// What the ground is made of: grass, clover, earth, sand, mud, stone and fallen leaves, drawn by the program itself when the page
// opens. Each layer is seamless and keeps, per point: the slant of its surface (two numbers), a tone, and a height. The height is what
// lets two materials meet grain by grain (stones stick out of the earth, grass grows between them) instead of fading like paint.
import { emCamadas } from './texturas.js'
import { pintarSolos, METROS } from './pintar-solo.js'

export { SOLO } from './pintar-solo.js'
// `dados` is null when a worker is still painting them.
export const texturaDosSolos = (n = 512, dados = pintarSolos(n)) => emCamadas(dados, n, METROS.length)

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
