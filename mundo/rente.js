// How much of the sky the ground sees around and under a building: walls, barrels, eaves and porches take some of it away.
// Worked out once with the building, on a grid of its plot, without Three.js. `cena/contato.js` lays it on the land.
export const RENTE = 96 // squares of the grid on each side
const FOLGA = 1.7, FATIAS = 32, FAIXAS = 16, LONGES = [0.14, 0.3, 0.55, 0.95, 1.6], RUMOS = Array.from({ length: 8 }, (_, i) => [Math.cos((i / 8) * 2 * Math.PI + 0.2), Math.sin((i / 8) * 2 * Math.PI + 0.2)])
// Slices of height, thinner near the ground, where a step a hand high still matters.
const altura = (k) => 0.07 * k * (1 + k * 0.1), fatiaDe = (y) => Math.min(FATIAS - 1, Math.max(0, Math.floor((-1 + Math.sqrt(1 + (0.4 * y) / 0.07)) / 0.2)))
// Seen from a point of the ground, slice `k` at each distance hides these bands of the sky, all worth the same light.
const TAPA = LONGES.map((d) => Array.from({ length: FATIAS }, (_, k) => { const alto = (y) => (y * y) / (y * y + d * d), a = alto(altura(k)), b = alto(altura(k + 1)); let m = 0; for (let i = 0; i < FAIXAS; i++) { const c = (i + 0.5) / FAIXAS; if (c >= a && c < b) m |= 1 << i } return m }))
const faixa = (a, b) => (b === 31 ? 0xffffffff : (1 << (b + 1)) - 1) & ~((1 << a) - 1) // the bits of slices `a` to `b`
// The same for any mix of slices at once: eight of them at a time, for each distance.
const TAPADAS = TAPA.map((t) => Uint32Array.from({ length: 1024 }, (_, i) => { let m = 0; for (let k = 0; k < 8; k++) if ((i >> k) & 1) m |= t[(i >> 8) * 8 + k]; return m }))
const BITS = Uint8Array.from({ length: 1 << FAIXAS }, (_, v) => { let n = 0; for (; v; v &= v - 1) n++; return n })

// `pecas` in metres around the middle of the plot, whose ground is at zero. Returns the light left at each square, 0 to 255,
// and how far the grid reaches to each side.
export function sombraRente(pecas, L, D) {
  const T = RENTE * RENTE, mx = L / 2 + FOLGA, mz = D / 2 + FOLGA, cx = (2 * mx) / RENTE, cz = (2 * mz) / RENTE, malha = Math.min(cx, cz) * 0.9, cheio = new Uint32Array(T), visto = new Int32Array(T).fill(-1), baixo = new Float32Array(T), alto = new Float32Array(T), tocadas = new Uint32Array(T)
  let id = 0, n = 0
  const por = (x, y, z) => {
    const i = (x + mx) / cx, j = (z + mz) / cz
    if (!(i >= 0 && j >= 0 && i < RENTE && j < RENTE)) return -1
    const o = (i | 0) + (j | 0) * RENTE
    if (visto[o] !== id) { visto[o] = id; baixo[o] = alto[o] = y; tocadas[n++] = o } else { baixo[o] = Math.min(baixo[o], y); alto[o] = Math.max(alto[o], y) }
    return o
  }
  for (const p of pecas) if (!p.gira && p.solidos) for (const f of p.solidos) {
    // The squares a solid stands over and, in each, from what height to what height.
    n = 0
    for (const q of f) {
      const a = q[0], ax = a[0], ay = a[1], az = a[2]
      for (let k = 1; k < q.length - 1; k++) {
        const b = q[k], c = q[k + 1], bx = b[0], by = b[1], bz = b[2], dx = c[0], dy = c[1], dz = c[2]
        const ab = (bx - ax) * (bx - ax) + (bz - az) * (bz - az), ac = (dx - ax) * (dx - ax) + (dz - az) * (dz - az), bc = (dx - bx) * (dx - bx) + (dz - bz) * (dz - bz), m = Math.max(1, Math.min(160, Math.ceil(Math.sqrt(Math.max(ab, ac, bc)) / malha)))
        // Most pieces are smaller than a square: their corners are enough.
        if (m === 1) { if (k === 1) { por(ax, ay, az); por(bx, by, bz) } por(dx, dy, dz); continue }
        // Points as close together as the squares, in rows along the shortest edge: a beam is long and thin, and a row that starts and
        // ends in one square has its highest and its lowest point at its ends.
        const lado = ac <= ab && ac <= bc ? 0 : ab <= bc ? 1 : 2
        for (let w = 0; w <= m; w++) {
          const e = m - w
          for (let i = 0; i <= e; i++) {
            const s = (lado === 0 ? w : i) / m, t = (lado === 0 ? i : lado === 1 ? w : e - i) / m, r = 1 - s - t, o = por(ax * r + bx * s + dx * t, ay * r + by * s + dy * t, az * r + bz * s + dz * t)
            if (i === 0 && e > 1) { const s = (lado === 0 ? w : e) / m, t = (lado === 0 ? e : lado === 1 ? w : 0) / m, r = 1 - s - t; if (por(ax * r + bx * s + dx * t, ay * r + by * s + dy * t, az * r + bz * s + dz * t) === o && o >= 0) break }
          }
        }
      }
    }
    for (let k = 0; k < n; k++) { const o = tocadas[k]; if (alto[o] <= 0.02) continue; const a = fatiaDe(Math.max(0, baixo[o])), b = fatiaDe(alto[o]); cheio[o] |= faixa(a, b) }
    id++
  }
  // What each slice hides at each distance, on a grid with an empty border as wide as the farthest look, so no look has to ask where it lands.
  const B = Math.ceil(LONGES.at(-1) / Math.min(cx, cz)) + 1, W = RENTE + 2 * B, some = new Uint8Array(T)
  const tapa = TAPADAS.map((t) => { const m = new Uint16Array(W * W); for (let o = 0; o < T; o++) { const c = cheio[o]; if (c) m[(((o / RENTE) | 0) + B) * W + (o % RENTE) + B] = t[c & 255] | t[256 | ((c >>> 8) & 255)] | t[512 | ((c >>> 16) & 255)] | t[768 | (c >>> 24)] } return m }), [t0, t1, t2, t3, t4] = tapa
  for (const [x, z] of RUMOS) {
    const [p0, p1, p2, p3, p4] = LONGES.map((d) => Math.round((x * d) / cx) + Math.round((z * d) / cz) * W)
    for (let j = 0, o = 0; j < RENTE; j++) for (let i = 0, q = (j + B) * W + B; i < RENTE; i++, o++, q++) some[o] += BITS[t0[q + p0] | t1[q + p1] | t2[q + p2] | t3[q + p3] | t4[q + p4]]
  }
  // At the rim of the grid nothing is left of it, or its square would show on the land.
  const cru = new Float32Array(T), r = new Uint8Array(T)
  for (let j = 0; j < RENTE; j++) for (let i = 0; i < RENTE; i++) cru[i + j * RENTE] = 1 - (0.92 * Math.min(1, Math.min(i, j, RENTE - 1 - i, RENTE - 1 - j) / 10) * some[i + j * RENTE]) / (FAIXAS * RUMOS.length)
  for (let j = 0; j < RENTE; j++) for (let i = 0; i < RENTE; i++) { let s = 0, t = 0; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const x = i + a, z = j + b; if (x < 0 || z < 0 || x >= RENTE || z >= RENTE) continue; const w = (2 - Math.abs(a)) * (2 - Math.abs(b)); s += cru[x + z * RENTE] * w; t += w } r[i + j * RENTE] = Math.round((s / t) * 255) }
  return { luz: r, mx, mz }
}
