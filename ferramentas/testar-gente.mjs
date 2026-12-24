// The people, measured where the page puts them. The scenarios and limits come from FALHAS-GENTE.md.
//   node ferramentas/testar-gente.mjs [variedade] [andar] [gestos] [ladeira]
// Writes fotos/testar-gente.json with the commit, every scenario, what was expected and what came out.
import { writeFileSync, mkdirSync } from 'node:fs'
import { execSync } from 'node:child_process'
import { criarEngine } from '../engine/engine.js'
import { vidaDaVila } from '../engine/crescer.js'
import { criarMoradores } from '../mundo/moradores.js'
import { abrirPalco, PRONTOS } from './palco.mjs'
import { raiz } from './navegador.mjs'

const linhas = []
let falhas = 0
function conferir(cenario, esperado, obtido, ok) { if (!ok) falhas++; linhas.push({ cenario, esperado, obtido, ok }); console.log(`${ok ? 'ok   ' : 'FALHA'} ${cenario} | esperado: ${esperado} | obtido: ${obtido}`) }
const cm = (v) => `${(v * 100).toFixed(1)} cm`
const quais = process.argv.slice(2), quer = (q) => !quais.length || quais.includes(q)

// --- twelve villages of twelve worlds, dressed the way the page dresses them ---
// Differences an eye catches, counted here on their own from what each person wears.
const longe = (p, q) => (p == null || q == null ? p !== q && (p != null || q != null) : Math.hypot((p >> 16) - (q >> 16), ((p >> 8) & 255) - ((q >> 8) & 255), (p & 255) - (q & 255)) > 50)
const visiveis = (a, b) => [
  Math.abs(a.alto / b.alto - 1) > 0.06, Math.abs(a.gordo / b.gordo - 1) > 0.12, a.saia !== b.saia || a.roupaTopo !== b.roupaTopo, longe(a.tunica, b.tunica), longe(a.pele, b.pele),
  a.chapeu !== b.chapeu || longe(a.chapeu ? a.chapeucor : null, b.chapeu ? b.chapeucor : null), a.penteado !== b.penteado || longe(a.cabelo, b.cabelo), a.barbaTipo !== b.barbaTipo, longe(a.avental, b.avental), longe(a.colete, b.colete), longe(a.xale ?? a.manto, b.xale ?? b.manto),
].filter(Boolean).length
if (quer('variedade')) {
  const moradores = criarMoradores(), oficios = {}
  let vilas = 0, pessoas = 0, gemeos = 0, criancaBarba = 0, pior = 99
  const alturas = [], larguras = []
  for (let semente = 1; vilas < 12; semente++) {
    const m = criarEngine({ semente })
    let v = null
    for (let i = 0; i < 5 && !v; i++) for (let j = 0; j < 5 && !v; j++) v = m.povo.sitios.em(i, j)
    if (!v) continue
    const r = vidaDaVila(m, v)
    moradores.receber(vilas++, r)
    const gente = r.gente.map((p) => p.vivo)
    pessoas += gente.length
    for (let i = 0; i < gente.length; i++) {
      const a = gente[i].roupa
      if (a.idade === 'crianca' && a.barba) criancaBarba++
      if (gente[i].idade === 'adulto') { alturas.push(a.alto); larguras.push(a.gordo); const o = (oficios[gente[i].oficio] ??= { homens: 0, mulheres: 0, jeitos: new Set() }); o[a.fem ? 'mulheres' : 'homens']++; o.jeitos.add([a.chapeu, a.roupaTopo, a.tunica, a.avental != null, a.colete != null].join()) }
      for (let j = i + 1; j < gente.length; j++) { const n = visiveis(a, gente[j].roupa); pior = Math.min(pior, n); if (n < 3) gemeos++ }
    }
  }
  conferir('12 vilas: pares da mesma vila com menos de 3 diferenças visíveis', '0', `${gemeos} (o par mais parecido tem ${pior}; ${pessoas} pessoas)`, gemeos === 0)
  const comuns = Object.entries(oficios).filter(([, o]) => o.homens + o.mulheres >= 6)
  conferir('cada ofício com 6 pessoas ou mais tem homens, mulheres e mais de um jeito de vestir', 'todos', comuns.map(([n, o]) => `${n} ${o.homens}h/${o.mulheres}m/${o.jeitos.size}`).join(', '), comuns.length > 0 && comuns.every(([, o]) => o.homens && o.mulheres && o.jeitos.size > 1))
  const faixa = (l) => Math.max(...l) - Math.min(...l)
  conferir('corpos adultos variam de altura e de largura', 'faixa de 0,15 e 0,35 ou mais', `${faixa(alturas).toFixed(2)} e ${faixa(larguras).toFixed(2)}`, faixa(alturas) >= 0.15 && faixa(larguras) >= 0.35)
  conferir('nenhuma criança de barba', '0', `${criancaBarba}`, criancaBarba === 0)
}

if (['andar', 'gestos', 'ladeira'].some(quer)) {
  const { navegador, pagina, erros } = await abrirPalco()
  await pagina.evaluate(PRONTOS)
  // Runs a little film at 60 frames a second and returns the worst of everything measured.
  await pagina.evaluate(() => {
    window.filme = (lista, segundos, mexer, rampa = 0) => {
      palco.vestirGrupo(lista); palco.por(lista); palco.ladeira(rampa); palco.olhar({ alt: 4 })
      const DT = 1 / 60, nota = { escorrega: 0, salto: 0, saltoOnde: '', sola: 0, alvo: 0, golpes: 0, mao: 0, dentro: 0, pes: 0 }, antes = new Map()
      for (let f = 0, t = 10; f < segundos * 60; f++, t += DT) {
        lista.forEach((b, i) => mexer?.(b, f * DT, DT, i))
        for (const b of lista) if (b.rampaX !== undefined) { b.y = b.rampaX * b.x; b.rampa = b.rampaX * Math.sin(b.ang) }
        palco.quadro(t)
        if (f < 30) { antes.clear(); continue }
        lista.forEach((b, i) => {
          const s = palco.bonecos.sonda(b), a = antes.get(i), chao = (p) => (b.rampaX ?? 0) * p[0]
          const nome = `${s.modo} aos ${(f * DT).toFixed(2)} s`
          s.pes.forEach((p, l) => {
            if (!p.apoio) return
            nota.sola = Math.max(nota.sola, Math.abs(p.pivo[1] - chao(p.pivo)))
            const q = a?.pes[l]
            // Slip adds up while the same spot of the sole stays down.
            if (q?.apoio && q.onde === p.onde) p.soma = q.soma ? [q.soma[0] + p.pivo[0] - q.pivo[0], q.soma[1] + p.pivo[2] - q.pivo[2]] : [p.pivo[0] - q.pivo[0], p.pivo[2] - q.pivo[2]]
            if (p.soma) nota.escorrega = Math.max(nota.escorrega, Math.hypot(...p.soma))
          })
          if (a) for (const [n, p] of Object.entries(s.juntas)) { const d = Math.hypot(p[0] - a.juntas[n][0], p[1] - a.juntas[n][1], p[2] - a.juntas[n][2]); if (d > nota.salto) { nota.salto = d; nota.saltoOnde = `${n}, ${nome}` } }
          if (s.ferramenta?.contato && s.ferramenta.alvo) { nota.golpes++; nota.alvo = Math.max(nota.alvo, Math.hypot(...s.ferramenta.ponta.map((v, k) => v - s.ferramenta.alvo[k]))) }
          if (s.obj && s.mistura >= 1) nota.mao = Math.max(nota.mao, s.pegaErro[1], s.pegaE ?? 0)
          // Wrists and elbows against the core of the trunk and the head.
          const m = s.medidas, k = s.k, J = s.juntas, seg = (p, q, r) => { const d = [q[0] - r[0], q[1] - r[1], q[2] - r[2]], v = [p[0] - r[0], p[1] - r[1], p[2] - r[2]], u = Math.max(0, Math.min(1, (v[0] * d[0] + v[1] * d[1] + v[2] * d[2]) / (d[0] ** 2 + d[1] ** 2 + d[2] ** 2 || 1))); return Math.hypot(v[0] - d[0] * u, v[1] - d[1] * u, v[2] - d[2] * u) }
          for (const n of ['maoE', 'maoD', 'anteE', 'anteD']) nota.dentro = Math.max(nota.dentro, 0.066 * m.gr * k - seg(J[n], J.peito, J.quadril), 0.085 * k - Math.hypot(J[n][0] - J.cabeca[0], J[n][1] - J.cabeca[1] - 0.09 * k, J[n][2] - J.cabeca[2]))
          nota.pes = Math.max(nota.pes, 0.062 * k - Math.hypot(s.pes[0].meio[0] - s.pes[1].meio[0], s.pes[0].meio[1] - s.pes[1].meio[1], s.pes[0].meio[2] - s.pes[1].meio[2]))
          antes.set(i, s)
        })
      }
      return nota
    }
    window.gente = (lista) => lista.map((o, i) => fazer({ id: 11 + i * 13, ang: 0, ...o, x: i * 1.6, z: 0 }))
    window.seguir = (b, v, dt) => { b.andando = v > 0; b.x += Math.sin(b.ang) * v * dt; b.z += Math.cos(b.ang) * v * dt; b.andou += v * dt }
  })
  const limites = (nome, n, { golpe = false } = {}) => {
    conferir(`${nome}: pé apoiado escorrega`, 'até 1 cm', cm(n.escorrega), n.escorrega <= 0.01)
    conferir(`${nome}: maior salto de junta em 1/60 s`, 'até 12 cm', `${cm(n.salto)} (${n.saltoOnde})`, n.salto <= 0.12)
    conferir(`${nome}: mão ou antebraço dentro do corpo, pé dentro de pé`, 'até 3 cm', `${cm(Math.max(0, n.dentro))} e ${cm(Math.max(0, n.pes))}`, n.dentro <= 0.03 && n.pes <= 0.03)
    conferir(`${nome}: mão fora da pega`, 'até 4 cm', cm(n.mao), n.mao <= 0.04)
    if (golpe) conferir(`${nome}: ferramenta ao alvo no golpe`, 'até 6 cm, com golpes', `${cm(n.alvo)} em ${n.golpes} quadros de contato`, n.golpes > 0 && n.alvo <= 0.06)
  }
  const quemAnda = `[{ }, { idade: 'idoso', oficio: 'morador' }, { idade: 'crianca', oficio: 'morador' }, { oficio: 'taberneiro' }, { carga: 'pedra', oficio: 'pedreiro' }, { carga: 'balde' }, { carga: 'tabua' }, { carga: 'pa' }]`

  if (quer('andar')) {
    limites('andar reto (criança a idoso, com e sem carga)', await pagina.evaluate(`filme(gente(${quemAnda}), 6, (b, t, dt) => seguir(b, b.idade === 'idoso' ? 0.8 : 1.2, dt))`))
    limites('andar, parar, virar 90 e 180 graus, correr', await pagina.evaluate(`filme(gente(${quemAnda}), 16, (b, t, dt) => { if (t > 4 && t < 4 + dt) b.ang = Math.PI / 2; if (t > 9 && t < 9 + dt) b.ang = -Math.PI / 2; seguir(b, t > 6.5 && t < 8 ? 0 : t > 11 && t < 13 ? 3.4 : t > 14 ? 0 : 1.2, dt) })`))
  }
  if (quer('ladeira')) {
    const n = await pagina.evaluate(`filme(gente(${quemAnda}).map((b) => ({ ...b, ang: Math.PI / 2, rampaX: 0 })).map((b, i) => Object.assign(b, { rampaX: 0.22, x: 0, z: i * 1.5 })), 9, (b, t, dt) => { if (t > 4.5 && t < 4.5 + dt) b.ang = -Math.PI / 2; seguir(b, 1.0, dt) }, 0.22)`)
    conferir('subir e descer ladeira: sola contra o chão no apoio', 'até 3 cm', cm(n.sola), n.sola <= 0.03)
    conferir('subir e descer ladeira: pé apoiado escorrega', 'até 1 cm', cm(n.escorrega), n.escorrega <= 0.01)
  }
  if (quer('gestos')) {
    const comAlvo = ['martelar', 'assentar', 'amassar', 'cavar', 'misturar', 'capinar', 'rachar', 'quebrar', 'serrar', 'moldar', 'remendar', 'varrer', 'pintar']
    const todos = [...comAlvo, 'tirar', 'pescar', 'fiar', 'colher', 'abaixar', 'servir', 'medir', 'conversar', 'olhar', 'sentar', 'brincar']
    for (const g of todos) limites(`gesto ${g}`, await pagina.evaluate(([g]) => filme(gente([{ }, { idade: 'idoso', oficio: 'morador' }, { oficio: 'taberneiro' }]).map((b) => Object.assign(b, { gesto: g, trabalhando: true })), 7), [g]), { golpe: comAlvo.includes(g) })
    limites('trocas: gesto, andar, outro gesto, parar', await pagina.evaluate(`filme(gente([{ }, { oficio: 'ferreiro' }, { idade: 'idoso', oficio: 'morador' }]), 20, (b, t, dt) => { const g = t < 3 ? 'martelar' : t < 6 ? null : t < 9 ? 'cavar' : t < 9.3 ? 'serrar' : t < 12 ? 'sentar' : t < 15 ? null : t < 18 ? 'abaixar' : null; b.gesto = g; b.trabalhando = !!g; seguir(b, !g && t < 15 ? 1.2 : 0, dt) })`))
  }
  conferir('sem erros no console do palco', '0', `${erros.length}${erros.length ? ': ' + erros[0] : ''}`, !erros.length)
  await navegador.close()
}
mkdirSync(raiz + 'fotos', { recursive: true })
writeFileSync(raiz + 'fotos/testar-gente.json', JSON.stringify({ commit: execSync('git rev-parse --short HEAD', { cwd: raiz }).toString().trim(), comando: `node ferramentas/testar-gente.mjs ${quais.join(' ')}`.trim(), simulado: 'palco.mjs: luzes e chão do mundo, gente posta pelo próprio teste', linhas }, null, 1))
console.log(falhas ? `${falhas} falha(s)` : 'tudo certo')
process.exit(falhas ? 1 : 0)
