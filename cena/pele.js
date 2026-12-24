// The skin of what is built: a normal map for each kind of material, drawn by the program itself when the page opens. Each layer is
// seamless and keeps, per point, the slant of its surface (two numbers), a tone and a height, like the ground in `solo.js`.
// The slant is worked out here, from the drawing itself, so it is the same from any distance and at any zoom; the card blurs it as it
// gets smaller than a point of the screen, so far relief lies down flat and does not sparkle.
import * as THREE from 'three'
import { criarSorteio } from '../gerador/base.js'
import { ruidoQueFecha } from './ruido.js'

export const PELE = { pedra: 0, talhada: 1, reboco: 2, barro: 3, madeira: 4, palha: 5, pano: 6 }
const N = 256, METROS = 1.28 // five millimetres a point: the nearest view shows no less than that

export function texturaDaPele() {
  const s = criarSorteio(91), camadas = Object.keys(PELE).length, dados = new Uint8Array(N * N * 4 * camadas), M = N - 1, seno = (v) => Math.sin(v * Math.PI * 2)
  const ruido = (gx, gy) => ruidoQueFecha(s, N, gx, gy), sobe = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t) }
  // `f` answers the height in millimetres and the tone of each point. Both are evened out around the middle, so a surface keeps its
  // colour when the drawing fades with distance.
  function desenhar(camada, f) {
    const alt = new Float32Array(N * N), tom = new Float32Array(N * N)
    let ma = 0, mt = 0, a0 = Infinity, a1 = -Infinity
    for (let y = 0, o = 0; y < N; y++) for (let x = 0; x < N; x++, o++) { const [h, t] = f(x, y); alt[o] = h; tom[o] = t; ma += h; mt += t; if (h < a0) a0 = h; if (h > a1) a1 = h }
    ma /= N * N; mt /= N * N
    const meio = Math.max(a1 - ma, ma - a0), porPasso = N / METROS / 2000 // millimetres across two points into a slope
    for (let y = 0, o = 0; y < N; y++) for (let x = 0; x < N; x++, o++) {
      const dx = (alt[y * N + ((x + 1) & M)] - alt[y * N + ((x - 1) & M)]) * porPasso, dy = (alt[((y + 1) & M) * N + x] - alt[((y - 1) & M) * N + x]) * porPasso, q = (camada * N * N + o) * 4
      dados[q] = 127.5 + Math.max(-1, Math.min(1, dx)) * 127; dados[q + 1] = 127.5 + Math.max(-1, Math.min(1, dy)) * 127
      dados[q + 2] = Math.max(0, Math.min(255, (tom[o] - mt + 0.5) * 255)); dados[q + 3] = Math.max(0, Math.min(255, ((alt[o] - ma) / meio / 2 + 0.5) * 255))
    }
  }
  // Broken stone: low swells, grit, and pits where a grain has fallen out.
  const pedra = () => { const a = ruido(9), b = ruido(27), c = ruido(84), furo = ruido(34), onde = ruido(5); return (x, y) => { const f = sobe(0.72, 0.9, furo(x, y)) * sobe(0.35, 0.7, onde(x, y)); return [a(x, y) * 13 + b(x, y) * 7 + c(x, y) * 3 - f * 6, 0.2 * a(x, y) + 0.45 * b(x, y) + 0.45 * c(x, y) - 0.3 * f] } }
  desenhar(PELE.pedra, pedra())
  // The same worked with a chisel: slanting strokes that start and stop.
  { const p = pedra(), a = ruido(7), b = ruido(20); desenhar(PELE.talhada, (x, y) => { const [h, t] = p(x, y), g = seno((x * 11 + y * 25) / N + a(x, y) * 1.6) * sobe(0.35, 0.7, b(x, y)); return [h * 0.65 + g * 2.6, t + g * 0.14] }) }
  // Plaster: broad sweeps of the trowel, sand, and a few dents.
  { const a = ruido(4), b = ruido(5, 17), c = ruido(100), d = ruido(15), e = ruido(46); desenhar(PELE.reboco, (x, y) => { const m = sobe(0.8, 0.95, d(x, y)); return [a(x, y) * 14 + b(x, y) * 5 + e(x, y) * 1.6 + c(x, y) * 1.3 - m * 4, 0.35 * b(x, y) + 0.4 * c(x, y) + 0.25 * e(x, y) - 0.25 * m] }) }
  // Fired clay: the drag of the mould along the tile, grit and pinholes.
  { const a = ruido(5, 40), b = ruido(70), c = ruido(20), d = ruido(52); desenhar(PELE.barro, (x, y) => { const f = sobe(0.82, 0.95, d(x, y)); return [a(x, y) * 4 + b(x, y) * 2 + c(x, y) * 5 - f * 3, 0.35 * a(x, y) + 0.4 * b(x, y) + 0.35 * c(x, y) - 0.25 * f] }) }
  // Wood: grain along x, finer pores in it, and cracks that open along it.
  { const a = ruido(2, 27), b = ruido(5, 82), c = ruido(2, 15), d = ruido(9, 9); desenhar(PELE.madeira, (x, y) => { const r = sobe(0.72, 0.82, c(x, y)) * sobe(0.3, 0.6, d(x, y)); return [a(x, y) * 7 + b(x, y) * 3 - r * 9, 0.5 * a(x, y) + 0.4 * b(x, y) - 0.5 * r] }) }
  // Thatch: straws lying side by side.
  { const a = ruido(4, 52), b = ruido(9, 118), c = ruido(6, 7); desenhar(PELE.palha, (x, y) => [a(x, y) * 9 + b(x, y) * 3 + c(x, y) * 12, 0.6 * a(x, y) + 0.4 * b(x, y)]) }
  // Cloth: folds across it and the lumps of a coarse yarn.
  { const a = ruido(3, 9), b = ruido(64, 20), c = ruido(20, 64), d = ruido(4); desenhar(PELE.pano, (x, y) => [a(x, y) * 26 + d(x, y) * 12 + b(x, y) * 1.4 + c(x, y) * 1.4, 0.3 * a(x, y) + 0.35 * b(x, y) + 0.35 * c(x, y)]) }

  const t = new THREE.DataArrayTexture(dados, N, N, camadas)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4
  t.needsUpdate = true
  return t
}

// Turns the normal by the climb of the relief from one point of the screen to the next, across and up. A triangle is flat and the
// camera has no perspective, so how a place changes between two points is exact, and the relief leans the same way at any zoom and
// whichever way the light comes from. Differences of the height itself come in blocks of four points, and change with the zoom.
export const RELEVAR = /* glsl */ `
  vec3 relevar(vec3 normal, float hx, float hy) {
    vec3 px = dFdx(vViewPosition), py = dFdy(vViewPosition), r1 = cross(py, normal), r2 = cross(normal, px); float det = dot(px, r1);
    return normalize(abs(det) * normal + sign(det) * (hx * r1 + hy * r2));
  }
`
// For shaders. `fio` is a place on a solid measured along its grain, `fx` and `fy` how it changes from one point of the screen to the
// next and `face` the way the surface looks, all along the grain. Answers [tone, height], both around 0.5, and adds the climb of the
// surface to `sobe`. Every solid starts at a place of its own (cena/gravar.js), so no two show the same piece of the drawing.
export const PELES = /* glsl */ `
  // The same for a solid, whose place \`p\` in metres changes by \`px\` from one point of the screen to the next. Without perspective that
  // step and the normal say how wide a point is, and the rest follows, so nothing more has to be carried across its many triangles.
  vec3 relevarReta(vec3 n, vec3 px, float hx, float hy) {
    vec2 h = vec2(hx, hy) / max(1e-6, length(px) * abs(n.z) / max(1e-4, length(n.xz)));
    return normalize(n * (1.0 + dot(h, n.xy)) - vec3(h, 0.0));
  }
  uniform highp sampler2DArray uPele;
  vec2 pele(int c, vec3 fio, vec3 fx, vec3 fy, vec3 face, float forca, inout vec3 sobe) {
    if (uPixel > 0.07) return vec2(0.5);
    vec3 q = abs(face); int lado = q.x > max(q.y, q.z) ? 0 : q.y > q.z ? 1 : 2; const float s = ${(1 / METROS).toFixed(5)};
    vec2 p = lado == 0 ? fio.zy : lado == 1 ? fio.xz : fio.xy, px = lado == 0 ? fx.zy : lado == 1 ? fx.xz : fx.xy, py = lado == 0 ? fy.zy : lado == 1 ? fy.xz : fy.xy;
    vec4 t = textureGrad(uPele, vec3(p * s, float(c)), px * s, py * s); vec2 g = (t.rg * 255.0 - 127.5) / 127.0 * forca;
    sobe += lado == 0 ? vec3(0.0, g.y, g.x) : lado == 1 ? vec3(g.x, 0.0, g.y) : vec3(g, 0.0);
    return t.ba;
  }
`
