// Clothes and hair up close, without a browser: does one layer come through another, does short cloth lie on a lap, is a tail of hair round?
//   node ferramentas/conferir-roupa.mjs [how many people] [first number]
// The bodies, the poses and the bones are those of the page; only the drawing is left out.
import { vestir } from '../jogo/gente/aparencia.js'
import { malhaDe } from '../jogo/gente/malha.js'
import { medidas, NB, O } from '../jogo/gente/corpo.js'
import { novoEstado, animar } from '../jogo/gente/animar.js'

const quantas = +(process.argv[2] ?? 96), primeira = +(process.argv[3] ?? 1)
const TRABALHO = { padeiro: 'amassar', ferreiro: 'martelar', carpinteiro: 'serrar', pescador: 'pescar', taberneiro: 'servir', oleiro: 'moldar', tecela: 'fiar', lavrador: 'capinar', apicultora: 'colher', pedreiro: 'assentar', lenhador: 'rachar', morador: 'varrer' }
const OFICIOS = Object.keys(TRABALHO)
// What lies over what. Everyday poses are held to the first limit, a body bent double or an arm across the chest to the second. In cm of crossing line.
const PARES = [['toalha', 'towel', ['xale', 'manto', 'colete', 'gola'], 0.5, 10], ['xale', 'shawl', ['colete', 'peitilho', 'alcas', 'manto', 'gola'], 5, 20], ['alcas', 'straps', ['colete', 'peitilho', 'tronco'], 12, 20], ['rede', 'rope', ['colete', 'tronco'], 1, 5], ['cesto', 'basket', ['xale', 'manto', 'colete'], 1, 5], ['tranca', 'plait', ['xale', 'manto'], 6, 15], ['rabo', 'pony tail', ['xale', 'manto'], 1, 5]]
const DOBRADO = new Set(['abaixar', 'olhar'])

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], vet = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], esc = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
// How long the line is along which two triangles go through each other.
function corta(A, B) {
  const nb = vet(sub(B[1], B[0]), sub(B[2], B[0])), da = A.map((p) => esc(nb, sub(p, B[0]))), na = vet(sub(A[1], A[0]), sub(A[2], A[0])), db = B.map((p) => esc(na, sub(p, A[0])))
  for (const d of [da, db]) if (d.every((v) => v > 0) || d.every((v) => v < 0)) return 0
  const D = vet(na, nb), l = Math.hypot(...D); if (l < 1e-14) return 0
  const trecho = (T, d) => { const s = []; for (let i = 0; i < 3; i++) { const j = (i + 1) % 3; if (d[i] > 0 !== d[j] > 0) { const t = d[i] / (d[i] - d[j]); s.push(esc(D, T[i].map((v, k) => v + (T[j][k] - v) * t)) / l) } } return s.length < 2 ? null : [Math.min(...s), Math.max(...s)] }
  const a = trecho(A, da), b = trecho(B, db)
  return a && b ? Math.max(0, Math.min(a[1], b[1]) - Math.max(a[0], b[0])) : 0
}
const caixa = (P) => [0, 1, 2].flatMap((k) => [Math.min(P[0][k], P[1][k], P[2][k]), Math.max(P[0][k], P[1][k], P[2][k])])
const longe = (a, b) => a[0] >= b[1] || b[0] >= a[1] || a[2] >= b[3] || b[2] >= a[3] || a[4] >= b[5] || b[4] >= a[5]

const pior = {}, colo = { curto: 9, onde: '-', medidos: 0 }, cabelo = { quina: 0, onde: '', medidos: 0 }
for (let i = 0; i < quantas; i++) {
  const oficio = OFICIOS[i % 12], id = primeira + i, idade = i % 5 === 1 ? 'idoso' : i % 5 === 3 && oficio === 'morador' ? 'crianca' : 'adulto', quem = { id, tipo: 'vizinho', oficio, idade, fem: (i / 12 | 0) % 2 === i % 2 }, r = vestir(quem), m = medidas(r), malhas = new Map()
  for (const pose of [{}, { anda: 1.2 }, { gesto: 'conversar' }, { gesto: 'sentar' }, { gesto: 'abaixar' }, { gesto: 'olhar' }, { gesto: TRABALHO[oficio] }]) {
    const e = novoEstado(r, m), b = { ...quem, roupa: r, nasceu: -10, andou: 0, ang: 0, x: 0, z: 0, andando: !!pose.anda, gesto: pose.gesto ?? null, carga: null, trabalhando: !!pose.gesto, obra: null }, nome = pose.gesto ?? (pose.anda ? 'andar' : 'parado')
    for (let f = 0; f < 90; f++) {
      if (pose.anda) { b.z += pose.anda / 30; b.andou += pose.anda / 30 }
      const q = animar(e, b, 10 + f / 30, () => 0, false)
      if (f < 60 || f % 14) continue
      let M = malhas.get(q.chave)
      if (!M) { M = malhaDe(r, 0, q); M.de = new Map(Object.entries(M.partes).flatMap(([n, l]) => l.map((v) => [v, n]))); M.tri = {}; for (let k = 0; k < M.idx.length; k += 3) { const n = M.de.get(M.idx[k]); if (n) (M.tri[n] ??= []).push(k) } malhas.set(q.chave, M) }
      const T = new Float32Array(NB * 12), V = []; e.gravar(T, 0, 1, [b.x, b.z])
      const ponto = (v) => (V[v] ??= [0, 4, 8].map((l) => { let s = 0; for (let k = 0; k < 3; k++) { const o = M.osso[v * 3 + k] * 12 + l; s += M.peso[v * 3 + k] * (T[o] * M.pos[v * 3] + T[o + 1] * M.pos[v * 3 + 1] + T[o + 2] * M.pos[v * 3 + 2] + T[o + 3]) } return s }))
      const faces = (n) => (M.tri[n] ?? []).map((k) => { const P = [ponto(M.idx[k]), ponto(M.idx[k + 1]), ponto(M.idx[k + 2])]; return [P, caixa(P)] })
      for (const [cima, , baixo] of PARES) if (M.tri[cima]) {
        const A = faces(cima)
        for (const outro of baixo) {
          let cm = 0
          for (const [Q, cq] of faces(outro)) for (const [P, cp] of A) if (!longe(cp, cq)) cm += corta(P, Q) * 100
          const s = (pior[cima] ??= [{ cm: 0, onde: '-' }, { cm: 0, onde: '-' }])[DOBRADO.has(nome) ? 1 : 0]
          if (cm > s.cm) { s.cm = cm; s.onde = `${outro}, ${id} ${oficio} ${idade} ${nome}` }
        }
      }
      // A short apron on somebody seated: how far below the knee its end hangs. One that stays in the air like a board never gets there.
      if (nome === 'sentar' && M.partes.avental && !(r.saia && (r.roupaTopo === 'vestido' || r.comprimento > 0.3))) {
        const J = [O.canelaE, O.canelaD].map((o) => e.W[o * 12 + 7])
        colo.medidos++
        const pende = Math.min(...J) - Math.min(...M.partes.avental.map((v) => ponto(v)[1])); if (pende < colo.curto) { colo.curto = pende; colo.onde = `${id} ${oficio} ${idade}` }
      }
      // The sharpest corner of a pony tail, between two faces that share an edge.
      if (M.partes.rabo && nome === 'parado') {
        const arestas = new Map(), n = (k) => { const P = [0, 1, 2].map((q) => ponto(M.idx[k + q])), c = vet(sub(P[1], P[0]), sub(P[2], P[0])), l = Math.hypot(...c) || 1; return c.map((v) => v / l) }
        const alturas = M.partes.rabo.map((v) => M.pos[v * 3 + 1]), topo = Math.max(...alturas), fim = Math.min(...alturas)
        for (const k of M.tri.rabo) for (let q = 0; q < 3; q++) {
          const [a, c] = [M.idx[k + q], M.idx[k + ((q + 1) % 3)]].sort((x, y) => x - y), chave = a * 65536 + c, y = (M.pos[a * 3 + 1] + M.pos[c * 3 + 1]) / 2
          if (y > topo - (topo - fim) * 0.22 || y < fim + 0.012) continue // the band above and the very tip
          if (arestas.has(chave)) { const g = Math.acos(Math.min(1, esc(n(k), n(arestas.get(chave))))) * 57.3; if (g > cabelo.quina) { cabelo.quina = g; cabelo.onde = `${id} ${oficio}, ${((y - fim) * 100).toFixed(1)} of ${((topo - fim) * 100).toFixed(1)} cm above its tip` } } else arestas.set(chave, k)
        }
        cabelo.medidos++
      }
    }
  }
}
let falhas = 0
const conferir = (nome, esperado, obtido, ok) => { if (!ok) falhas++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${nome} | expected: ${esperado} | found: ${obtido}`) }
console.log(`${quantas} people from number ${primeira}`)
for (const [cima, nome, , dia, dobrado] of PARES) if (pior[cima]) for (const [k, limite, quando] of [[0, dia, 'every day'], [1, dobrado, 'bent double or arms crossed']]) { const p = pior[cima][k]; conferir(`${nome}, ${quando}: line along which it goes through another layer`, `up to ${limite} cm`, `${p.cm.toFixed(1)} cm (${p.onde})`, p.cm <= limite) }
if (colo.medidos) conferir(`short apron on ${colo.medidos / 3} people seated: its end hangs below the knee`, '1 cm or more', `${(colo.curto * 100).toFixed(1)} cm at worst (${colo.onde})`, colo.curto >= 0.01)
if (cabelo.medidos) conferir('pony tail: sharpest corner between two faces', 'up to 45 degrees', `${cabelo.quina.toFixed(0)} degrees (${cabelo.onde})`, cabelo.quina <= 45)
console.log(falhas ? `${falhas} failed` : 'all good')
process.exit(falhas ? 1 : 0)
