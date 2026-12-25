// Which layers cross which, over people and poses, with no browser. node crossings.mjs <root> [filter of pair] [level] [people step]
import { registerHooks } from 'node:module'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
const raiz = resolve(process.argv[2] ?? '.'), filtro = process.argv[3] ?? '', nivel = +(process.argv[4] ?? 0), salto = +(process.argv[5] ?? 9), [fatia, de] = (process.argv[6] ?? '0/1').split('/').map(Number)
const linhas = {}
registerHooks({ load(url, ctx, prox) { const r = prox(url, ctx); if (url.endsWith('/gente/forma.js')) return { ...r, source: String(r.source).replace('const parte = (nome, fazer) => {', 'const parte = (nome, fazer0) => { const fazer = () => { const q = globalThis.PARTE; globalThis.PARTE = nome; fazer0(); globalThis.PARTE = q };').replace('pos.push(x, y, z); const t', '(globalThis.ROT ??= []).push(globalThis.PARTE ?? new Error().stack); pos.push(x, y, z); const t') }; return r } })
Error.stackTraceLimit = 12
const im = (p) => import(pathToFileURL(resolve(raiz, p)).href)
const { malhaDe } = await im('jogo/gente/malha.js'), { medidas, NB } = await im('jogo/gente/corpo.js'), { novoEstado, animar } = await im('jogo/gente/animar.js')
const nomes = [[/toalha/, 'toalha'], [/xale|m\.pescoco \+ 0\.004, -0\.004\], rx: 0\.052/, 'xale'], [/r\.colete|yc \+ 0\.01, |rx: rx \+ 0\.009/, 'colete'], [/manto|m\.pescoco - 0\.008/, 'manto'], [/'avental'/, 'avental'], [/rx: rx \+ 0\.018/, 'peitilho'], [/const fita/, 'fita'], [/const alca/, 'alca'], [/rx: wX \+ cinto/, 'cinto'], [/'saia'/, 'saia'], [/r\.bolsa/, 'bolsa'], [/r\.fuso/, 'fuso'], [/r\.rede/, 'rede'], [/vime/, 'cesto'], [/r\.lencoPescoco|m\.pescoco - 0\.026/, 'lencoPescoco'], [/alturas\.map/, 'tronco'], [/F\.anel\(nivel === 2 \? \[braco/, 'braco'], [/'perna'/, 'perna'], [/m\.pescoco - 0\.025/, 'pescoco'], [/branco/, 'gola'], [/tranca|const q = \[6, 4, 2\]|x \* 1\.17/, 'tranca'], [/'rabo'/, 'rabo'], [/'longo'/, 'longo'], [/'coque'/, 'coque'], [/ch === 'lenco'|RZ \* 1\.14|RZ \* 1\.15/, 'lenco'], [/F\.caixa|F\.bola/, 'miudo']]
const rotulo = (pilha) => {
  if (!pilha.includes('\n')) return pilha
  for (const l of pilha.split('\n')) { const q = l.match(/\/gente\/(roupa|cabeca|objetos)\.js:(\d+)/); if (!q) continue
    const src = (linhas[q[1]] ??= readFileSync(resolve(raiz, `jogo/gente/${q[1]}.js`), 'utf8').split('\n'))[q[2] - 1], n = nomes.find(([re]) => re.test(src))
    if (n && ['fita', 'alca'].includes(n[1])) { const p = pilha.split('\n').filter((x) => /\/gente\/roupa/.test(x)).map((x) => +x.match(/roupa\.js:(\d+)/)[1]).filter((x) => x !== +q[2]); const s2 = linhas.roupa[p[0] - 1] ?? ''; return /toalha/.test(s2) ? 'toalha' : /noPeito\(lerp\(-0\.6/.test(s2) ? 'alcas' : /rente|m\.peito \+ 0\.035/.test(s2) ? 'alcas' : 'alcas' }
    if (n) return n[1]; if (q[1] === 'roupa') return 'mao'; return q[1] } return '?' }
const todos = JSON.parse(readFileSync(new URL('./povo.json', import.meta.url))).filter((p, i) => i % salto === 0 && (!process.env.QUEM || new RegExp(process.env.QUEM).test(`${p.id}/${p.oficio}/${p.fem ? 'f' : 'm'}/${p.idade}`))).filter((_, i) => i % de === fatia)
const POSES = [{}, { anda: 1.2 }, { gesto: 'conversar' }, { gesto: 'sentar' }, { gesto: 'abaixar' }, { gesto: 'olhar' }, { carga: 'cesto', anda: 1.2 }, { gesto: 'OFICIO' }]
const OF = { padeiro: 'amassar', ferreiro: 'martelar', carpinteiro: 'serrar', pescador: 'pescar', taberneiro: 'servir', oleiro: 'moldar', tecela: 'fiar', lavrador: 'capinar', apicultora: 'colher', pedreiro: 'assentar', lenhador: 'rachar', morador: 'varrer' }
// Length of the crossing of two triangles, or 0.
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], vet = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], esc = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
function corta(A, B) {
  const nb = vet(sub(B[1], B[0]), sub(B[2], B[0])), da = A.map((p) => esc(nb, sub(p, B[0]))); if ((da[0] > 0 && da[1] > 0 && da[2] > 0) || (da[0] < 0 && da[1] < 0 && da[2] < 0)) return 0
  const na = vet(sub(A[1], A[0]), sub(A[2], A[0])), db = B.map((p) => esc(na, sub(p, A[0]))); if ((db[0] > 0 && db[1] > 0 && db[2] > 0) || (db[0] < 0 && db[1] < 0 && db[2] < 0)) return 0
  const D = vet(na, nb), l = Math.hypot(...D); if (l < 1e-14) return 0; const u = D.map((q) => q / l)
  const faixa = (T, d) => { const s = []; for (let i = 0; i < 3; i++) { const j = (i + 1) % 3; if ((d[i] > 0) !== (d[j] > 0)) { const t = d[i] / (d[i] - d[j]); s.push(esc(u, [0, 1, 2].map((k) => T[i][k] + (T[j][k] - T[i][k]) * t))) } } return s.length < 2 ? null : [Math.min(...s), Math.max(...s)] }
  const a = faixa(A, da), b = faixa(B, db); return a && b ? Math.max(0, Math.min(a[1], b[1]) - Math.max(a[0], b[0])) : 0
}
const soma = {}, ALVO = new Set((process.env.PARTES ?? 'toalha,xale,colete,manto,avental,peitilho,alcaBolsa,alcaCesto,alcaAvental,cinto,saia,rede,lencoPescoco,tronco,braco,perna,rabo,tranca,longo,coque,lenco,mao,bolsa,cesto,gola').split(','))
let tris = 0, n = 0, quadros = 0
const re = filtro ? new RegExp(filtro) : null, LIMITE = +(process.env.LIMITE ?? 45) * 1000, t0 = performance.now()
for (const p of todos) {
  if (performance.now() - t0 > LIMITE) { console.log('stopped: out of time'); break }
  const r = p.roupa, m = medidas(r), cache = new Map()
  for (const pose of POSES) {
    const e = novoEstado(r, m), b = { ...p, nasceu: -10, andou: 0, ang: 0, x: 0, z: 0, andando: !!pose.anda, gesto: pose.gesto === 'OFICIO' ? OF[p.oficio] : pose.gesto ?? null, carga: pose.carga ?? null, trabalhando: !!pose.gesto, obra: null }
    let q
    for (let f = 0; f < 100; f++) {
      if (pose.anda) { b.z += pose.anda / 30; b.andou += pose.anda / 30 }
      q = animar(e, b, 10 + f / 30, () => 0, false)
      if (f < 70 || f % 12) continue
      let M = cache.get(q.chave)
      if (!M) { globalThis.ROT = []; const f = malhaDe(r, nivel, q), rot = ROT.map(rotulo), g = {}; for (let i = 0; i < f.idx.length; i += 3) { const k = rot[f.idx[i]]; if (ALVO.has(k)) (g[k] ??= []).push([f.idx[i], f.idx[i + 1], f.idx[i + 2]]) } M = { f, g }; cache.set(q.chave, M); if (cache.size === 1) { tris += f.idx.length / 3; n++ } }
      const { f: F, g } = M, T = new Float32Array(NB * 12); e.gravar(T, 0, 1, [b.x, b.z])
      const V = new Array(F.n), pt = (i) => V[i] ??= (() => { const s = [0, 0, 0]; for (let k = 0; k < 3; k++) { const w = F.peso[i * 3 + k], o = F.osso[i * 3 + k] * 12; if (w) for (let l = 0; l < 3; l++) s[l] += w * (T[o + l * 4] * F.pos[i * 3] + T[o + l * 4 + 1] * F.pos[i * 3 + 1] + T[o + l * 4 + 2] * F.pos[i * 3 + 2] + T[o + l * 4 + 3]) } return s })()
      const L = []
      for (const [k, l] of Object.entries(g)) for (const t of l) { const P = t.map(pt); L.push({ k, P, t, x0: Math.min(P[0][0], P[1][0], P[2][0]), x1: Math.max(P[0][0], P[1][0], P[2][0]), y0: Math.min(P[0][1], P[1][1], P[2][1]), y1: Math.max(P[0][1], P[1][1], P[2][1]), z0: Math.min(P[0][2], P[1][2], P[2][2]), z1: Math.max(P[0][2], P[1][2], P[2][2]) }) }
      L.sort((a, b) => a.x0 - b.x0)
      const total = {}
      for (let i = 0; i < L.length; i++) { const A = L[i]; for (let j = i + 1; j < L.length && L[j].x0 < A.x1; j++) { const B = L[j]; if (A.k === B.k || A.y0 >= B.y1 || B.y0 >= A.y1 || A.z0 >= B.z1 || B.z0 >= A.z1) continue
        const par = A.k < B.k ? A.k + ' x ' + B.k : B.k + ' x ' + A.k; if (re && !re.test(par)) continue
        const c = corta(A.P, B.P); if (c) { total[par] = (total[par] ?? 0) + c; if (process.env.ONDE === par) { const w = (t) => { const q = [0, 1, 2].map((k) => t.reduce((s, i) => s + F.pos[i * 3 + k] / 3, 0)); return `y H${((q[1] - m.H) * 100).toFixed(1)} ang ${Math.round(Math.atan2(q[2], q[0]) * 57)}` }; const k = `${p.id}/${p.oficio} ${b.gesto ?? (b.andando ? 'andar' : 'parado')} | ${A.k} ${w(A.t)} | ${B.k} ${w(B.t)}`; (globalThis.DD ??= {})[k] = Math.max(DD[k] ?? 0, c * 100) } } } }
      quadros++
      for (const [par, c] of Object.entries(total)) { const s = (soma[par] ??= { cm: 0, casos: 0, pior: 0, onde: '' }); if (c > 0.005) { s.casos++; const pz = b.gesto ?? b.carga ?? (b.andando ? 'andar' : 'parado'); (s.por ??= {})[pz] = Math.max(s.por[pz] ?? 0, Math.round(c * 100)); s.cm += c * 100; if (c > s.pior) { s.pior = c; s.onde = `${p.id}/${p.oficio}/${p.fem ? 'f' : 'm'}/${p.idade} ${b.gesto ?? b.carga ?? (b.andando ? 'andar' : 'parado')}` } } }
    }
  }
}
console.log(`${n} people, ${Math.round(tris / n)} triangles on average`)
for (const [k, s] of Object.entries(soma).filter(([, s]) => s.casos).sort((a, b) => b[1].cm - a[1].cm)) console.log(k.padEnd(28), `${s.casos}/${quadros}`.padEnd(12), `average ${(s.cm / s.casos).toFixed(1)} cm`.padEnd(16), `worst ${(s.pior * 100).toFixed(1)} cm in ${s.onde}`, process.env.DET ? JSON.stringify(s.por) : '')

if (globalThis.DD) console.log(Object.entries(DD).sort((a, b) => b[1] - a[1]).slice(0, 26).map(([k, v]) => v.toFixed(1) + ' ' + k).join('\n'))
