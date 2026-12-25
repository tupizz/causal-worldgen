// The drawing behind `pele.js`: seven kinds of surface as plain numbers. No Three.js here, so the world page has it painted by a worker.
import { criarSorteio } from '../gerador/base.js'
import { ruidoQueFecha } from './ruido.js'

export const PELE = { pedra: 0, talhada: 1, reboco: 2, barro: 3, madeira: 4, palha: 5, pano: 6 }
export const N = 256, METROS = 1.28 // five millimetres a point: the nearest view shows no less than that

export function pintarPele() {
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
  { const p = pedra(), a = ruido(7), b = ruido(20); desenhar(PELE.talhada, (x, y) => { const [h, t] = p(x, y), g = seno((x * 11 + y * 25) / N + a(x, y) * 2.6) * sobe(0.35, 0.7, b(x, y)); return [h * 0.75 + g * 1.4, t + g * 0.08] }) }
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
  return dados
}
