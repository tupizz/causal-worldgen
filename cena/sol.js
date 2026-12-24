// Where the sun stands at each hour and how steep the camera looks down: the only place that says so. No Three.js here, as the workers
// that put the faces of a building in order read it too, and a face they leave out for one sun is missing under another.
export const ELEVACAO = Math.atan(Math.SQRT1_2) // true isometric

// --- the length of a day ---
// A whole day in seconds of the world's clock. From first to last light the hours pass slower than in the dark,
// when there is less to see: dawn and dusk take over a minute each.
export const DIA_INTEIRO = 720
const NASCE = 4.25, PORSE = 21, CLARO = 570
export const horaDe = (t) => { const s = ((t % DIA_INTEIRO) + DIA_INTEIRO) % DIA_INTEIRO; return s < CLARO ? NASCE + (s / CLARO) * (PORSE - NASCE) : (PORSE + ((s - CLARO) / (DIA_INTEIRO - CLARO)) * (24 - PORSE + NASCE)) % 24 }
// The first moment of a day at which the clock shows hour `h`.
export const segundoDe = (h) => { const q = (((h - NASCE) % 24) + 24) % 24; return q < PORSE - NASCE ? (q / (PORSE - NASCE)) * CLARO : CLARO + ((q - (PORSE - NASCE)) / (24 - PORSE + NASCE)) * (DIA_INTEIRO - CLARO) }

// A value that follows the hour: `marcos` are [hour, value], and between two of them it moves smoothly. Numbers or lists of numbers.
export function seguir(marcos, h) {
  let i = marcos.findIndex((m) => m[0] > h)
  const n = marcos.length
  if (i < 0) i = 0
  const a = marcos[(i + n - 1) % n], b = marcos[i], vao = (((b[0] - a[0]) % 24) + 24) % 24 || 24, u = ((((h - a[0]) % 24) + 24) % 24) / vao, k = u * u * (3 - 2 * u)
  return typeof a[1] === 'number' ? a[1] + (b[1] - a[1]) * k : a[1].map((v, j) => v + (b[1][j] - v) * k)
}

// --- the way to the sun ---
const angulos = ([x, y, z]) => [Math.atan2(x, z), Math.atan2(y, Math.hypot(x, z))]
const DIA = angulos([-0.47, 1, 0.585]), CEDO = angulos([-1.5, 0.62, 0.35]), TARDE = angulos([1.35, 0.62, 0.15])
// From the east over the south to the west. In the dark the moon stands where the sun was at eleven. One takes the place of the other
// at first and last light, while neither throws a shadow (`SOMBRA`), so nothing is seen to swing across the ground.
const RUMO = [[4.3, DIA], [5.5, CEDO], [6.3, CEDO], [10.5, DIA], [11.5, DIA], [18, TARDE], [19.2, TARDE], [20.6, DIA]]
const SOMBRA = [[3.8, 1], [4.3, 0], [5.5, 0], [6.2, 1], [18.5, 1], [19.2, 0], [20.6, 0], [21.2, 1]]
export const forcaDaSombra = (h) => seguir(SOMBRA, h)
export function rumoDoSol(h) { const [giro, alto] = seguir(RUMO, h), c = Math.cos(alto); return [Math.sin(giro) * c, Math.sin(alto), Math.cos(giro) * c] }
// The sun of the pages that are always by day.
export const RUMO_DO_SOL = rumoDoSol(11)
// The day in stretches: a shadow thrown between two of these hours is thrown by faces that one of the two suns reaches. They stand
// near enough to one another for that, about twenty degrees apart. The moon keeps the place of eleven.
const MARCOS = [5.5, 7.6, 8.6, 11, 13, 13.9, 14.8, 15.7, 16.8, 18], DA_LUA = 3
export const SOES = MARCOS.map(rumoDoSol)
export const trechoDoSol = (h) => (h < 4.3 || h > 20.6 ? DA_LUA : Math.min(SOES.length - 2, Math.max(0, MARCOS.findLastIndex((m) => m <= h))))

// --- lamps ---
// How far into the night an hour is, from 0 at four in the afternoon to 1 at eight in the morning: what the lamps of a house go by.
export const noiteEm = (h) => Math.min(1, ((((h - 16) % 24) + 24) % 24) / 16)
