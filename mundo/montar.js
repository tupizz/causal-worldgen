// Pieces of a building into compact numbers, ready to be handed over from a worker: 32 bytes per corner, with the shade of tight places already worked out.
import { gravar, espalhar } from '../cena/gravar.js'
import { SOES, ELEVACAO } from '../cena/sol.js'
import { pintar, MAT } from '../gerador/materiais.js'
import { avista } from './avista.js'

const CEL = 0.27
export const ESC = 1000, ESC_FIO = 500 // lengths travel as whole numbers: millimetres, and half that precision for the grain

function sombreador(solidos) {
  // A coarse box of cells around the building, and the same at half the detail.
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity]
  for (const { f } of solidos) for (const q of f) for (const p of q) for (let k = 0; k < 3; k++) { if (p[k] < min[k]) min[k] = p[k]; if (p[k] > max[k]) max[k] = p[k] }
  const O = min.map((v) => v - 1.4), N = max.map((v, k) => Math.min(200, Math.ceil((v + 1.4 - O[k]) / CEL / 2) * 2)), g = new Float32Array(N[0] * N[1] * N[2]), celula = (x, y, z) => { const i = Math.floor((x - O[0]) / CEL), j = Math.floor((y - O[1]) / CEL), k = Math.floor((z - O[2]) / CEL); return i < 0 || j < 0 || k < 0 || i >= N[0] || j >= N[1] || k >= N[2] ? -1 : i + N[0] * (j + N[1] * k) }
  const M = N.map((v) => v / 2), h = new Float32Array(M[0] * M[1] * M[2])
  const ler = (d, n, cel, x, y, z) => {
    const u = (x - O[0]) / cel - 0.5, v = (y - O[1]) / cel - 0.5, w = (z - O[2]) / cel - 0.5, i = Math.floor(u), j = Math.floor(v), k = Math.floor(w)
    if (i < 0 || j < 0 || k < 0 || i >= n[0] - 1 || j >= n[1] - 1 || k >= n[2] - 1) return 0
    const a = u - i, b = v - j, c = w - k, Y = n[0], o = i + Y * (j + n[1] * k), q = o + Y * n[1]
    const m0 = d[o] + (d[o + 1] - d[o]) * a, m1 = d[o + Y] + (d[o + Y + 1] - d[o + Y]) * a, m2 = d[q] + (d[q + 1] - d[q]) * a, m3 = d[q + Y] + (d[q + Y + 1] - d[q + Y]) * a, p = m0 + (m1 - m0) * b
    return p + (m2 + (m3 - m2) * b - p) * c
  }
  return {
    encher(medida) { const l = []; espalhar(medida, CEL, celula, l); for (let i = 0; i < l.length; i += 2) g[l[i]] += l[i + 1] },
    fechar() { for (let i = 0; i < g.length; i++) if (g[i] > 1) g[i] = 1; for (let k = 0; k < M[2]; k++) for (let j = 0; j < M[1]; j++) for (let i = 0; i < M[0]; i++) { let s = 0; for (let q = 0; q < 8; q++) s += g[i * 2 + (q & 1) + N[0] * (j * 2 + ((q >> 1) & 1) + N[1] * (k * 2 + (q >> 2)))]; h[i + M[0] * (j + M[1] * k)] = s / 8 } },
    // How much open air a corner sees, from 0 to 1.
    aberto(x, y, z, a, b, c) {
      const deitada = Math.abs(b) > 0.7, ex = deitada ? 0.958 : 0, ey = deitada ? 0 : 1, ez = deitada ? 0.287 : 0
      let tx = b * ez - c * ey, ty = c * ex - a * ez, tz = a * ey - b * ex
      const q = Math.hypot(tx, ty, tz) || 1; tx /= q; ty /= q; tz /= q
      const bx = b * tz - c * ty, by = c * tx - a * tz, bz = a * ty - b * tx
      let s = 0
      for (let i = 0; i < 4; i++) {
        const k = i % 2 ? -0.67 : 0.67, u = i < 2 ? tx : bx, v = i < 2 ? ty : by, w = i < 2 ? tz : bz, dx = a * 0.743 + u * k, dy = b * 0.743 + v * k, dz = c * 0.743 + w * k, px = x + a * 0.1, py = y + b * 0.1, pz = z + c * 0.1
        s += ler(g, N, CEL, px + dx * 0.38, py + dy * 0.38, pz + dz * 0.38) * 0.55 + ler(h, M, CEL * 2, px + dx * 0.95, py + dy * 0.95, pz + dz * 0.95) * 0.5
      }
      return 1 / (1 + s * 0.62)
    },
  }
}

// The camera only turns around: from any side about half the faces of a building look away, and the shadows only need those that face the sun.
// So the triangles are kept in order of where they look, and each pass draws the one stretch it can see. The ones seen from anywhere
// (`T`) are repeated between the two halves of the compass (`A`, `B`), so any half turn is one stretch holding them:
// [never seen] [A] [T] [B] [T] [A] [T] [B, its first two sectors] [the faces the sun reaches]
// The first four hold every face once, for whoever looks from another side: the mirror in the water, and a building still growing.
// The faces the sun reaches come in one stretch for each stretch of the day (`trechoDoSol`). A face lit in two that follow is
// written once, at the end of the first and the start of the second: [only 1st] [1st and 2nd] [only 2nd] [2nd and 3rd] and so on.
export const SETORES = 16, MEIA = SETORES / 2, PASSO = (2 * Math.PI) / SETORES, FOLGA = 0.02, JANELA = Math.acos(-FOLGA)
const TAN = Math.tan(ELEVACAO)
export const volta = (k) => ((k % SETORES) + SETORES) % SETORES
// Where sector `s` of the compass starts in the list, counting on past a full turn.
export const onde = (s) => s + Math.floor(s / MEIA)
function ordenar(idx, pos, giro, enxuto) {
  const c = Math.cos(giro), k = Math.sin(giro), soes = SOES.map(([x, y, z]) => [x * c - z * k, y, x * k + z * c]), VAOS = soes.length - 1 // where the sun stands along the day, as the building sees it
  const lotes = Array.from({ length: SETORES + 2 }, () => []), sol = Array.from({ length: VAOS * 2 - 1 }, () => []), bate = new Uint8Array(VAOS + 1), T = SETORES, NUNCA = SETORES + 1, vistas = enxuto ? avista(pos, idx, giro) : null
  for (let t = 0; t < idx.length; t += 3) {
    const a = idx[t] * 4, b = idx[t + 1] * 4, d = idx[t + 2] * 4, ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2], vx = pos[d] - pos[a], vy = pos[d + 1] - pos[a + 1], vz = pos[d + 2] - pos[a + 2]
    const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx, h = Math.hypot(x, z), q = h ? (-y * TAN) / h : y > 0 ? -2 : 2 // seen while cos(its direction - the camera's) > q
    lotes[q >= 1 || (vistas && !vistas.olho[t / 3]) ? NUNCA : q < -FOLGA ? T : volta(Math.floor(Math.atan2(x, z) / PASSO))].push(t)
    for (let i = 0; i <= VAOS; i++) { const s = soes[i]; bate[i] = x * s[0] + y * s[1] + z * s[2] > 0 && (!vistas || vistas.soes[i][t / 3]) ? 1 : 0 }
    for (let v = 0; v < VAOS; v++) if (bate[v] || bate[v + 1]) { if (v + 1 < VAOS && (bate[v + 1] || bate[v + 2])) { sol[v * 2 + 1].push(t); v++ } else sol[v * 2].push(t) }
  }
  const meio = lotes.slice(0, MEIA), outro = lotes.slice(MEIA, SETORES), ordem = [lotes[NUNCA], ...meio, lotes[T], ...outro, lotes[T], ...meio, lotes[T], ...outro.slice(0, 2), ...sol], inicio = [0]
  for (const l of ordem) inicio.push(inicio.at(-1) + l.length * 3)
  const saida = new idx.constructor(inicio.at(-1))
  let n = 0
  for (const l of ordem) for (const t of l) { saida[n++] = idx[t]; saida[n++] = idx[t + 1]; saida[n++] = idx[t + 2] }
  return { idx: saida, faces: { inicio: inicio.slice(1), todas: inicio[SETORES + 2], sol: Array.from({ length: VAOS }, (_, v) => { const l = inicio.slice(-VAOS * 2); return [l[Math.max(0, v * 2 - 1)], l[Math.min(l.length - 1, v * 2 + 2)]] }) } }
}

// Panes carry the hours their lamp is out instead of the two numbers drawn for every solid. Without a lamp they are never lit.
function acender(alvo, de, [apaga, acende]) { for (let i = de; i < alvo.n; i++) { alvo.dentro[i * 4 + 3] = Math.round((apaga * 2 - 1) * 127); alvo.meia[i * 4 + 3] = Math.round(acende * 255) } }
const APAGADA = [0, 1]
// Room for `n` corners. Everything written by `gravar` uses these same kinds of list: given plain ones now and then, the engine
// compiles it for both and every building after that takes half as long again.
const vazio = (n) => ({ n: 0, pos: new Float64Array(n * 3), nor: new Float64Array(n * 4), cor: new Uint8Array(n * 4), fio: new Float64Array(n * 3), dentro: new Int8Array(n * 4), meia: new Uint8Array(n * 4), ids: new Float64Array(n), idx: [] })
const cantos = (p) => { let n = 0; for (const f of p.solidos ?? []) for (const face of f) n += face.length; return n }
// `onde` turns and places each sketch when many go into one mesh. Returns one fixed part and the turning ones.
// `enxuto` also leaves out the faces nobody can ever see, which takes as long again as all the rest.
export function montar(pecas, { sombra = true, giro, enxuto = false, lampada = APAGADA } = {}) {
  const partes = new Map(), plantas = [], solidos = [], cabem = new Map(), eixo = (p) => (p.gira ? p.gira.centro.join() : '')
  let n = 0, ultima = 0
  for (const p of pecas) if (!p.flora) { const k = eixo(p); cabem.set(k, (cabem.get(k) ?? 0) + cantos(p)) }
  for (const p of pecas) {
    if (p.flora) { plantas.push(p.flora); continue }
    if (p.ordem > ultima) ultima = p.ordem
    const chave = eixo(p)
    if (!partes.has(chave)) partes.set(chave, { alvo: vazio(cabem.get(chave)), gira: p.gira ?? null })
    const { alvo } = partes.get(chave), etiqueta = Math.round((p.musgo ?? 0.4) * 15) * 16
    for (const f of p.solidos) { const cor = pintar(p, f), de = alvo.n, o = gravar(alvo, f, cor, etiqueta + cor[3], p.liso, p.ordem, p.gira?.centro ?? [0, 0, 0], n++); if (cor[3] === MAT.vidro) acender(alvo, de, lampada); if (sombra && !p.gira) solidos.push({ f, o }) }
  }
  const luz = sombra && solidos.length ? sombreador(solidos) : null
  if (luz) { for (const { o } of solidos) luz.encher(o); luz.fechar() }
  const saida = [...partes.values()].map(({ alvo: a, gira }) => {
    const pos = new Int16Array(a.n * 4), nor = new Int8Array(a.n * 4), fio = new Int16Array(a.n * 4), { cor, dentro, meia } = a
    let r = 0
    for (let i = 0; i < a.n; i++) {
      const b = i * 3, c = i * 4, x = a.pos[b], y = a.pos[b + 1], z = a.pos[b + 2]
      pos[c] = Math.round(x * ESC); pos[c + 1] = Math.round(y * ESC); pos[c + 2] = Math.round(z * ESC)
      for (let k = 0; k < 3; k++) { nor[c + k] = a.nor[c + k]; fio[c + k] = Math.max(-32767, Math.min(32767, Math.round(a.fio[b + k] * ESC_FIO))) }
      nor[c + 3] = luz && !gira ? Math.round(luz.aberto(x, y, z, a.nor[c] / 127, a.nor[c + 1] / 127, a.nor[c + 2] / 127) * 127) : 120
      fio[c + 3] = Math.round((a.ids[i] / (ultima || 1)) * 32767)
      r = Math.max(r, x * x + y * y + z * z)
    }
    let idx = a.n > 65535 ? Uint32Array.from(a.idx) : Uint16Array.from(a.idx), faces = null
    // What turns shows every side in its time; the rest is put in order for the passes to draw only what they see.
    if (giro !== undefined && !gira) ({ idx, faces } = ordenar(idx, pos, giro, enxuto))
    return { pos, nor, fio, cor, dentro, meia, idx, faces, raio: Math.sqrt(r), gira }
  })
  return { partes: saida, plantas }
}

// Many sketches as one mesh, measured from the corner of their square of land.
export function juntarEsbocos(lista) {
  const alvo = vazio(lista.reduce((n, { pecas }) => pecas.reduce((q, p) => q + cantos(p), n), 0))
  let n = 0
  const donos = []
  for (const [i, { pecas, x, y, z, giro }] of lista.entries()) {
    const c = Math.cos(giro), k = Math.sin(giro)
    for (const p of pecas) for (const f of p.solidos ?? []) { const q = f.map((face) => face.map(([a, b, d]) => [a * c + d * k + x, b + y, d * c - a * k + z])); q.tinta = f.tinta; const cor = pintar(p, f), de = alvo.n; gravar(alvo, q, cor, Math.round((p.musgo ?? 0.4) * 15) * 16 + cor[3], p.liso, 0, [0, 0, 0], n++); if (cor[3] === MAT.vidro) acender(alvo, de, APAGADA) }
    while (donos.length < alvo.n) donos.push(Math.min(i, 63))
  }
  return { pos: Float32Array.from(alvo.pos), nor: Int8Array.from({ length: alvo.n * 4 }, (_, i) => (i % 4 === 3 ? 120 : alvo.nor[i])), fio: Int16Array.from({ length: alvo.n * 4 }, (_, i) => (i % 4 === 3 ? donos[(i - 3) / 4] : Math.max(-32767, Math.min(32767, Math.round(alvo.fio[Math.floor(i / 4) * 3 + (i % 4)] * ESC_FIO))))), cor: Uint8Array.from(alvo.cor), dentro: Int8Array.from(alvo.dentro), meia: Uint8Array.from(alvo.meia), idx: Uint32Array.from(alvo.idx) }
}
