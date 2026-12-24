// How much of the sky the ground sees around and under a building: walls, barrels, eaves and porches take some of it away.
// Worked out once with the building, on a grid of its plot, without Three.js. `cena/contato.js` lays it on the land.
export const RENTE = 96 // squares of the grid on each side
const FOLGA = 1.7, FATIAS = 32, FAIXAS = 16, LONGES = [0.14, 0.3, 0.55, 0.95, 1.6], RUMOS = Array.from({ length: 8 }, (_, i) => [Math.cos((i / 8) * 2 * Math.PI + 0.2), Math.sin((i / 8) * 2 * Math.PI + 0.2)])
// Slices of height, thinner near the ground, where a step a hand high still matters.
const altura = (k) => 0.07 * k * (1 + k * 0.1), fatiaDe = (y) => Math.min(FATIAS - 1, Math.max(0, Math.floor((-1 + Math.sqrt(1 + (0.4 * y) / 0.07)) / 0.2)))
// Seen from a point of the ground, slice `k` at each distance hides these bands of the sky, all worth the same light.
const TAPA = LONGES.map((d) => Array.from({ length: FATIAS }, (_, k) => { const alto = (y) => (y * y) / (y * y + d * d), a = alto(altura(k)), b = alto(altura(k + 1)); let m = 0; for (let i = 0; i < FAIXAS; i++) { const c = (i + 0.5) / FAIXAS; if (c >= a && c < b) m |= 1 << i } return m }))
const bits = (v) => { let n = 0; for (; v; v &= v - 1) n++; return n }

// `pecas` in metres around the middle of the plot, whose ground is at zero. Returns the light left at each square, 0 to 255,
// and how far the grid reaches to each side.
export function sombraRente(pecas, L, D) {
  const mx = L / 2 + FOLGA, mz = D / 2 + FOLGA, cx = (2 * mx) / RENTE, cz = (2 * mz) / RENTE, cheio = new Uint32Array(RENTE * RENTE), visto = new Int32Array(RENTE * RENTE).fill(-1), baixo = new Float32Array(RENTE * RENTE), alto = new Float32Array(RENTE * RENTE)
  let n = 0
  for (const p of pecas) for (const f of p.gira ? [] : p.solidos ?? []) {
    // The squares a solid stands over and, in each, from what height to what height.
    const tocadas = [], id = n++
    const por = (x, y, z) => {
      const i = Math.floor((x + mx) / cx), j = Math.floor((z + mz) / cz)
      if (i < 0 || j < 0 || i >= RENTE || j >= RENTE) return
      const o = i + j * RENTE
      if (visto[o] !== id) { visto[o] = id; baixo[o] = alto[o] = y; tocadas.push(o) } else if (y < baixo[o]) baixo[o] = y; else if (y > alto[o]) alto[o] = y
    }
    for (const q of f) for (let k = 1; k < q.length - 1; k++) {
      const [a, b, c] = [q[0], q[k], q[k + 1]], m = Math.max(1, Math.min(160, Math.ceil(Math.max(Math.hypot(b[0] - a[0], b[2] - a[2]), Math.hypot(c[0] - a[0], c[2] - a[2]), Math.hypot(c[0] - b[0], c[2] - b[2])) / (Math.min(cx, cz) * 0.9))))
      for (let u = 0; u <= m; u++) for (let v = 0; v <= m - u; v++) { const s = u / m, t = v / m, r = 1 - s - t; por(a[0] * r + b[0] * s + c[0] * t, a[1] * r + b[1] * s + c[1] * t, a[2] * r + b[2] * s + c[2] * t) }
    }
    for (const o of tocadas) { if (alto[o] <= 0.02) continue; const a = fatiaDe(Math.max(0, baixo[o])), b = fatiaDe(alto[o]); cheio[o] |= (b === 31 ? 0xffffffff : (1 << (b + 1)) - 1) & ~((1 << a) - 1) }
  }
  const passos = RUMOS.map(([x, z]) => LONGES.map((d) => [Math.round((x * d) / cx), Math.round((z * d) / cz)])), cru = new Float32Array(RENTE * RENTE)
  for (let j = 0; j < RENTE; j++) for (let i = 0; i < RENTE; i++) {
    let some = 0
    for (const rumo of passos) {
      let m = 0
      for (let d = 0; d < rumo.length; d++) {
        const a = i + rumo[d][0], b = j + rumo[d][1]
        if (a < 0 || b < 0 || a >= RENTE || b >= RENTE) break
        for (let c = cheio[a + b * RENTE]; c; c &= c - 1) m |= TAPA[d][31 - Math.clz32(c & -c)]
      }
      some += bits(m)
    }
    // At the rim of the grid nothing is left of it, or its square would show on the land.
    const borda = Math.min(1, Math.min(i, j, RENTE - 1 - i, RENTE - 1 - j) / 10)
    cru[i + j * RENTE] = 1 - (0.92 * borda * some) / (FAIXAS * RUMOS.length)
  }
  const r = new Uint8Array(RENTE * RENTE)
  for (let j = 0; j < RENTE; j++) for (let i = 0; i < RENTE; i++) { let s = 0, t = 0; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const x = i + a, z = j + b; if (x < 0 || z < 0 || x >= RENTE || z >= RENTE) continue; const w = (2 - Math.abs(a)) * (2 - Math.abs(b)); s += cru[x + z * RENTE] * w; t += w } r[i + j * RENTE] = Math.round((s / t) * 255) }
  return { luz: r, mx, mz }
}
