// The people, measured where the page puts them. The scenarios and limits come from FALHAS-GENTE.md.
//   node ferramentas/testar-gente.mjs [variedade] [caras] [piso] [olhar] [obra] [pano] [andar] [gestos] [ladeira]
// Writes fotos/testar-gente.json with the commit, every scenario, what was expected and what came out.
import { writeFileSync, mkdirSync } from 'node:fs'
import { execSync } from 'node:child_process'
import { criarEngine } from '../engine/engine.js'
import { vidaDaVila } from '../engine/crescer.js'
import { criarMoradores } from '../mundo/moradores.js'
import { abrirPalco, PRONTOS } from './palco.mjs'
import { medidas, ESCALA } from '../jogo/gente/corpo.js'
import { novoEstado, animar, sondar } from '../jogo/gente/animar.js'
import { raiz, abrir } from './navegador.mjs'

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

// At rest, seen as the game sees people (from above, at the isometric elevation), no brow rises towards its outer end.
if (quer('caras')) {
  const { navegador, pagina, erros } = await abrirPalco()
  await pagina.evaluate(PRONTOS)
  const r = await pagina.evaluate(() => {
    const ce = Math.sqrt(2 / 3), se = Math.sqrt(1 / 3), nota = { pior: -9, quem: '', medidas: 0 }
    for (let n = 0; n < 6; n++) {
      const gente = Array.from({ length: 8 }, (_, i) => fazer({ id: 300 + n * 8 + i, oficio: 'morador', fem: i % 2 === 0, idade: i === 5 ? 'crianca' : i === 6 ? 'idoso' : undefined, x: i * 1.2, z: 0, ang: 0 }))
      palco.vestirGrupo(gente); palco.por(gente); palco.olhar({ x: 4, z: 0, alt: 3 }); rodar(10 + n * 9, 13 + n * 9)
      for (const b of gente) {
        const s = palco.bonecos.pele(b)
        for (const [v, lado] of ['sobrancelha', 'cilio'].flatMap((n) => [-1, 1].map((l) => [s.partes[n] ?? [], l]))) {
          const meus = v.filter((i) => Math.sign(s.antes[i][0]) === lado).sort((a, c) => Math.abs(s.antes[a][0]) - Math.abs(s.antes[c][0]))
          if (meus.length < 6) continue
          // Height on the screen of a camera in front and above, with the head straight: where it looks must not decide.
          const tela = (l) => l.reduce((q, i) => q + s.antes[i][1] * ce - s.antes[i][2] * se, 0) / l.length * s.escala, sobe = tela(meus.slice(-5)) - tela(meus.slice(0, 5))
          nota.medidas++
          if (sobe > nota.pior) { nota.pior = sobe; nota.quem = `${b.oficio} ${b.id ?? ''}` }
        }
      }
    }
    return nota
  })
  conferir('em repouso, vista de cima: quanto a ponta de fora da sobrancelha ou do cílio fica acima da de dentro', 'até 2 mm', `${(r.pior * 1000).toFixed(1)} mm (${r.quem}; ${r.medidas} linhas)`, r.medidas > 40 && r.pior <= 0.002)
  conferir('sem erros no console do palco (caras)', '0', `${erros.length}${erros.length ? ': ' + erros[0] : ''}`, !erros.length)
  await navegador.close()
}

// In the builder, the boots rest on the paving stones, standing and walking.
if (quer('piso')) {
  execSync('node ferramentas/build.mjs construtor.html', { cwd: raiz })
  const { navegador, novaPagina } = await abrir({ largura: 1200, altura: 800, arquivo: 'construtor.html' })
  const pagina = await novaPagina('')
  const r = await pagina.evaluate(async () => {
    const nota = { afunda: 0, voa: 0, sobre: 0, quadros: 0, andando: 0 }, dt = 1 / 30
    // The paved spots, from the stones themselves.
    const caixa = (f) => f.flat().reduce((c, p) => [Math.min(c[0], p[0]), Math.max(c[1], p[0]), Math.max(c[2], p[1]), Math.min(c[3], p[2]), Math.max(c[4], p[2])], [1e9, -1e9, -1e9, 1e9, -1e9])
    const olhar = () => {
      const s = jogo.estado.sim, v = s.voce, pele = jogo.bonecos.pele(v), J = jogo.bonecos.sonda(v).juntas
      const lajes = jogo.estado.vila.pecas.map((p, i) => (p.tipo === 'laje' && !p.obra && s.quando[i] >= 0 ? caixa(p.solidos[0]) : null)).filter(Boolean)
      // Each boot: its lowest corner against the top of the stone it is over.
      const sola = (pele.partes.perna ?? []).filter((i) => pele.antes[i][1] < 0.03)
      const pes = [-1, 1].map((l) => sola.filter((i) => Math.sign(pele.antes[i][0]) === l).reduce((m, i) => (pele.depois[i][1] < m[1] ? pele.depois[i] : m), [0, 1e9, 0]))
      let baixo = 1e9, ambos = 0
      for (const p of pes) {
        const l = lajes.filter((c) => p[0] > c[0] && p[0] < c[1] && p[2] > c[3] && p[2] < c[4])
        if (!l.length) continue
        const topo = Math.max(...l.map((c) => c[2]))
        nota.sobre++; ambos++; nota.afunda = Math.max(nota.afunda, topo - p[1]); baixo = Math.min(baixo, p[1] - topo)
      }
      // With stone under both, at least one is down.
      // (once the last step has come down)
      nota.quieto = v.andando ? 0 : (nota.quieto ?? 0) + 1
      if (ambos === 2 && nota.quieto > 8) nota.voa = Math.max(nota.voa, baixo)
      nota.quadros++
    }
    for (let i = 0; i < 90; i++) jogo.avancar(dt)
    jogo.desenhar(dt); olhar()
    const p = jogo.estado.vila.praca, v = jogo.estado.sim.voce
    for (const [dx, dz] of [[2, 0], [-2, 1], [0, -2], [3, 3], [-3, -2]]) {
      jogo.estado.sim.irPara(p.x + dx, p.z + dz)
      for (let i = 0; i < 90; i++) { jogo.avancar(dt); jogo.desenhar(dt); if (i > 5 && i % 3 === 0) { olhar(); if (v.andando) nota.andando++ } }
    }
    return nota
  })
  conferir('construtor, parado e andando na laje: quanto a sola afunda na pedra', 'até 2,5 cm', `${cm(r.afunda)} (${r.sobre} pés sobre pedra em ${r.quadros} quadros, ${r.andando} andando)`, r.sobre > 30 && r.andando > 10 && r.afunda <= 0.025)
  conferir('construtor, na laje: parado, quanto o pé mais baixo fica acima da pedra', 'até 4 cm', cm(r.voa), r.voa <= 0.04)
  conferir('sem erros no console do construtor', '0', `${pagina.erros.length}${pagina.erros.length ? ': ' + pagina.erros[0] : ''}`, !pagina.erros.length)
  await navegador.close()
}

// Who talks looks at whoever they talk to, and the page's own people are told who that is.
if (quer('obra')) {
  // Every builder at work on the first house of three villages, four seconds of the gesture each. No page: world, residents and bodies only.
  const moradores = criarMoradores(), por = {}
  for (let semente = 1, vilas = 0; vilas < 3; semente++) {
    const m = criarEngine({ semente })
    let v = null
    for (let i = 0; i < 5 && !v; i++) for (let j = 0; j < 5 && !v; j++) v = m.povo.sitios.em(i, j)
    if (!v) continue
    const r = vidaDaVila(m, v)
    if (!r.obras.length) continue
    moradores.limpar(); moradores.receber(vilas++, r)
    for (let t = 0, n = 0; t < r.obras[0].t1 && n < 150; t += 1.3) for (const b of moradores.andar(t, 0.1, { naTela: () => true, centro: { x: v.x, z: v.z }, max: 200 })) {
      if (b.obra == null || !b.alvo || b.andando || !['cavar', 'assentar', 'martelar', 'pintar'].includes(b.gesto) || n >= 150) continue
      n++
      const e = novoEstado(b.roupa, medidas(b.roupa)), parado = { ...b }
      e.k = ESCALA * b.roupa.alto
      let perto = Infinity
      for (let f = 0; f < 240; f++) {
        animar(e, parado, 10 + f / 60, () => b.y, false)
        const s = sondar(e)
        if (f >= 60 && s.ferramenta?.contato) perto = Math.min(perto, Math.hypot(...s.ferramenta.ponta.map((q, k) => q - b.alvo[k])))
      }
      ;(por[b.gesto] ??= []).push(perto)
    }
  }
  for (const g of ['cavar', 'assentar', 'martelar', 'pintar']) {
    const l = (por[g] ?? []).sort((a, b) => a - b), meio = l[l.length >> 1] ?? Infinity
    conferir(`obra, ${g}: ferramenta até a peça no golpe (mediana dos trabalhos)`, 'até 6 cm', `${cm(meio)}; ${l.filter((d) => d <= 0.08).length} de ${l.length} trabalhos chegam a 8 cm ou menos`, meio <= 0.06)
  }
}

if (quer('olhar')) {
  const moradores = criarMoradores()
  let conversas = 0, semPar = 0, ladeiras = 0, vilas = 0
  for (let semente = 1; vilas < 6; semente++) {
    const m = criarEngine({ semente })
    let v = null
    for (let i = 0; i < 5 && !v; i++) for (let j = 0; j < 5 && !v; j++) v = m.povo.sitios.em(i, j)
    if (!v) continue
    moradores.limpar(); moradores.receber(vilas++, vidaDaVila(m, v))
    for (let t = 0; t < 600; t += 2) {
      const gente = moradores.andar(t, 0.1, { naTela: () => true, centro: { x: v.x, z: v.z }, max: 200 })
      for (const b of gente) if (b.gesto === 'conversar' && gente.some((o) => o !== b && o.gesto === 'conversar' && Math.hypot(o.x - b.x, o.z - b.z) < 1.8)) { conversas++; if (!b.outro) semPar++ }
      ladeiras += gente.filter((b) => b.andando && Math.abs(b.rampa) > 0.05).length
    }
  }
  conferir('na vila, quem conversa sabe onde está a outra pessoa', 'todos', `${conversas - semPar} de ${conversas}`, conversas > 0 && semPar === 0)
  conferir('na vila, quem anda em ladeira recebe a inclinação', 'algum', `${ladeiras} quadros`, ladeiras > 0)
  const { navegador, pagina, erros } = await abrirPalco()
  await pagina.evaluate(PRONTOS)
  const graus = await pagina.evaluate(() => {
    let pior = 0
    for (const lado of [-1, 1]) {
      const a = fazer({ id: 11, oficio: 'morador', x: 0, z: 0, ang: 0, gesto: 'conversar', trabalhando: true }), b = fazer({ id: 24, oficio: 'padeiro', x: lado * 0.87, z: 0.5, ang: 0, gesto: 'conversar', trabalhando: true })
      palco.vestirGrupo([a, b]); palco.por([a, b]); palco.olhar({ alt: 3 })
      a.outro = [b.x, 1.15, b.z]; b.outro = [a.x, 1.15, a.z]
      rodar(10, 14)
      const s = palco.bonecos.pele(a), J = palco.bonecos.sonda(a).juntas, v = s.partes.sobrancelha
      const rosto = v.reduce((q, i) => [q[0] + s.depois[i][0] / v.length, q[1] + s.depois[i][2] / v.length], [0, 0])
      const g = Math.abs(Math.atan2(rosto[0] - J.cabeca[0], rosto[1] - J.cabeca[2]) - Math.atan2(b.x - a.x, b.z - a.z)) * 180 / Math.PI
      pior = Math.max(pior, Math.min(g, 360 - g))
    }
    return pior
  })
  conferir('conversando com alguém a 60 graus do corpo: quanto o rosto erra o outro', 'até 20 graus', `${graus.toFixed(0)} graus`, graus <= 20)
  conferir('sem erros no console do palco (olhar)', '0', `${erros.length}${erros.length ? ': ' + erros[0] : ''}`, !erros.length)
  await navegador.close()
}

if (quer('pano')) {
  const { navegador, pagina, erros } = await abrirPalco()
  await pagina.evaluate(PRONTOS)
  // Every trade, child and elder, in every pose the world puts people in, far from the world's origin as most of the map is.
  const r = await pagina.evaluate((oficios) => {
    const poses = [{ anda: 1.2 }, { gesto: 'conversar' }, { gesto: 'abaixar' }, { gesto: 'sentar' }, { gesto: 'cavar' }, { gesto: 'misturar' }, { gesto: 'martelar' }, { gesto: 'serrar' }, { gesto: 'colher' }, { gesto: 'varrer' }, { gesto: 'tirar' }, { gesto: 'fiar' }, { carga: 'pedra', anda: 1.2 }, { carga: 'tabua', anda: 1.2 }, { carga: 'balde', anda: 1.2 }, { gesto: 'brincar', anda: 1.3 }, {}, { carga: 'pao', anda: 1.2 }, { carga: 'cesto', anda: 1.2 }, { carga: 'pedra' }]
    const quem = [...oficios.map((oficio, i) => ({ id: 100 + i * 7, oficio, fem: i % 2 === 0 })), ...oficios.map((oficio, i) => ({ id: 900 + i * 13, oficio, fem: i % 2 === 1 })), { id: 41, oficio: 'morador', idade: 'crianca', fem: true }, { id: 42, oficio: 'morador', idade: 'crianca', fem: false }, { id: 43, oficio: 'morador', idade: 'idoso', fem: true }, { id: 44, oficio: 'morador', idade: 'idoso', fem: false }]
    const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], vet = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], esc = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], tam = (a) => Math.hypot(...a)
    // Does the line from p along d meet the triangle within `ate`?
    const fura = (p, d, a, b, c, ate) => { const e1 = sub(b, a), e2 = sub(c, a), h = vet(d, e2), k = esc(e1, h); if (Math.abs(k) < 1e-9) return false; const s = sub(p, a), u = esc(s, h) / k; if (u < 0 || u > 1) return false; const q = vet(s, e1), v = esc(d, q) / k; if (v < 0 || u + v > 1) return false; const t = esc(e2, q) / k; return t > 0.004 && t < ate }
    const nota = { barra: 0, barraBaixa: 0, barraOnde: '', fura: 0, furaOnde: '', pega: 0, pegaOnde: '', estica: 0, onde: '', aventais: 0, cantos: 0, dentro: 0, pior: '', medidos: 0 }
    const longe = [3170, -2410]
    for (let n = 0; n < quem.length; n += 8) {
      const gente = quem.slice(n, n + 8).map((o, i) => fazer({ ...o, ang: 0.7, x: longe[0] + i * 2, z: longe[1] }))
      palco.vestirGrupo(gente); palco.por(gente); palco.olhar({ x: longe[0] + 7, z: longe[1], alt: 4 })
      let t = 10
      for (const pose of poses) {
        for (const b of gente) Object.assign(b, { gesto: pose.gesto ?? null, trabalhando: !!pose.gesto, carga: pose.carga ?? null })
        for (let f = 0; f < 150; f++, t += 1 / 30) {
          for (const b of gente) { b.andando = !!pose.anda; if (pose.anda) { b.x += Math.sin(b.ang) * pose.anda / 30; b.z += Math.cos(b.ang) * pose.anda / 30; b.andou += pose.anda / 30 } }
          palco.quadro(t)
          if (f < 45 || f % 9) continue
          for (const b of gente) {
            const s = palco.bonecos.pele(b), nome = `${b.oficio} ${pose.gesto ?? pose.carga ?? (pose.anda ? 'andando' : 'parado')}`
            nota.medidos++
            for (const tri of s.faces) for (let e = 0; e < 3; e++) {
              const i = tri[e], j = tri[(e + 1) % 3], antes = tam(sub(s.antes[i], s.antes[j])) * s.escala, depois = tam(sub(s.depois[i], s.depois[j]))
              if (depois - antes > nota.estica) { nota.estica = depois - antes; nota.onde = nome }
            }
            const av = s.partes.avental ?? [], saia = new Set(s.partes.saia ?? [])
            const sonda = palco.bonecos.sonda(b), J = sonda.juntas
            if (saia.size) {
              const ys = [...saia].map((i) => s.antes[i][1]), yb = Math.min(...ys), yc = Math.max(...ys), pano = s.faces.filter((f) => f.every((i) => saia.has(i))).map((f) => f.map((i) => s.depois[i]))
              // Where the hem of a long skirt hangs when its owner sits.
              if (pose.gesto === 'sentar' && f > 100 && b.roupa.saia && b.roupa.idade !== 'crianca' && yb <= 0.175) for (const i of saia) if (s.antes[i][1] < yb + 0.025) {
                const h = s.depois[i][1] - sonda.raiz[1]
                if (h > nota.barra) { nota.barra = h; nota.barraOnde = nome }
                nota.barraBaixa = Math.min(nota.barraBaixa, h)
              }
              // A leg or a boot outside the cloth that covers it: the way from its own bone to the corner crosses the skirt.
              const ossos = [['coxaE', 'canelaE'], ['canelaE', 'peE'], ['coxaD', 'canelaD'], ['canelaD', 'peD']].map(([p, q]) => [J[p], J[q]])
              let fora = 0, cobertos = 0
              for (const i of s.partes.perna ?? []) {
                if (s.antes[i][1] < yb + 0.03 || s.antes[i][1] > yc - 0.02) continue
                cobertos++
                const p = s.depois[i]
                let perto = null, d = 9
                for (const [a, c] of ossos) { const ac = sub(c, a), u = Math.max(0, Math.min(1, esc(sub(p, a), ac) / esc(ac, ac))), q = [a[0] + ac[0] * u, a[1] + ac[1] * u, a[2] + ac[2] * u], l = tam(sub(p, q)); if (l < d) { d = l; perto = q } }
                const rumo = sub(p, perto).map((v) => v / (d || 1))
                if (pano.some((t) => fura(perto, rumo, ...t, d - 0.004))) fora++
              }
              if (cobertos && fora / cobertos > nota.fura) { nota.fura = fora / cobertos; nota.furaOnde = nome }
            }
            // Fists on the edge of what is carried in the arms.
            if (['pao', 'cesto', 'pedra'].includes(pose.carga) && f > 80) {
              const carga = s.partes.carga ?? []
              for (const mao of sonda.maos) { const d = Math.min(...carga.map((i) => tam(sub(s.depois[i], mao)))); if (d > nota.pega) { nota.pega = d; nota.pegaOnde = nome } }
            }
            if (av.length && saia.size) {
              const pano = s.faces.filter((f) => f.every((i) => saia.has(i))).map((f) => f.map((i) => s.depois[i]))
              let dentro = 0
              for (const i of av) {
                let fora = s.foras[i]; const l = tam(fora) || 1
                fora = fora.map((v) => v / l)
                if (pano.some((f) => fura(s.depois[i], fora, ...f, 0.14 * s.escala))) dentro++
              }
              nota.aventais++; nota.cantos += av.length
              if (dentro / av.length > nota.dentro) { nota.dentro = dentro / av.length; nota.pior = nome }
            }
          }
        }
      }
    }
    return nota
  }, ['padeiro', 'ferreiro', 'carpinteiro', 'pescador', 'taberneiro', 'oleiro', 'tecela', 'lavrador', 'apicultora', 'pedreiro', 'lenhador', 'morador'])
  conferir('pano em todas as poses, longe da origem: quanto uma aresta cresce', 'até 8 cm', `${cm(r.estica)} (${r.onde}; ${r.medidos} corpos medidos)`, r.medidos > 0 && r.estica <= 0.08)
  conferir('avental por fora da saia: parte dos cantos do avental que fica por dentro', 'até 2%', `${(r.dentro * 100).toFixed(0)}% no pior caso (${r.pior}; ${r.aventais} aventais medidos)`, r.aventais > 0 && r.dentro <= 0.02)
  conferir('sentada de saia comprida: altura da barra', 'entre -3 e 25 cm do chão', `de ${cm(r.barraBaixa)} a ${cm(r.barra)} (${r.barraOnde})`, r.barra > 0 && r.barra <= 0.25 && r.barraBaixa >= -0.03)
  conferir('perna, joelho ou bota por fora da saia: parte dos cantos cobertos que aparece', 'até 2%', `${(r.fura * 100).toFixed(0)}% no pior caso (${r.furaOnde})`, r.fura <= 0.02)
  conferir('pão, cesto e pedra nos braços: mão longe da carga', 'até 5 cm', `${cm(r.pega)} (${r.pegaOnde})`, r.pega > 0 && r.pega <= 0.05)
  conferir('sem erros no console do palco (pano)', '0', `${erros.length}${erros.length ? ': ' + erros[0] : ''}`, !erros.length)
  await navegador.close()
}

if (['andar', 'gestos', 'ladeira'].some(quer)) {
  const { navegador, pagina, erros } = await abrirPalco()
  await pagina.evaluate(PRONTOS)
  // Runs a little film at 60 frames a second and returns the worst of everything measured.
  await pagina.evaluate(() => {
    window.filme = (lista, segundos, mexer, rampa = 0) => {
      palco.vestirGrupo(lista); palco.por(lista); palco.ladeira(rampa); palco.olhar({ alt: 4 })
      const DT = 1 / 60, nota = { cai: 0, caiOnde: '', escorrega: 0, salto: 0, saltoOnde: '', sola: 0, alvo: 0, golpes: 0, mao: 0, dentro: 0, pes: 0 }, antes = new Map()
      for (let f = 0, t = 10; f < segundos * 60; f++, t += DT) {
        lista.forEach((b, i) => mexer?.(b, f * DT, DT, i))
        for (const b of lista) if (b.rampaX !== undefined) { b.y = b.rampaX * b.x; b.rampa = b.rampaX * Math.sin(b.ang) }
        palco.quadro(t)
        if (f < 30) { antes.clear(); continue }
        lista.forEach((b, i) => {
          const s = palco.bonecos.sonda(b), a = antes.get(i), chao = (p) => (b.rampaX ?? 0) * p[0]
          const nome = `${s.modo} aos ${(f * DT).toFixed(2)} s`
          if (b.rampaX === undefined && s.modo === 'andar') { const h = s.juntas.quadril[1], h0 = ((nota.alto ??= {})[i] ??= h); if (h0 - h > nota.cai) { nota.cai = h0 - h; nota.caiOnde = `${b.oficio}, ${nome}` } }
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
    if (nome.startsWith('andar')) conferir(`${nome}: quanto o quadril afunda andando no plano`, 'até 12 cm', `${cm(n.cai)} (${n.caiOnde})`, n.cai <= 0.12)
    conferir(`${nome}: pé apoiado escorrega`, 'até 1 cm', cm(n.escorrega), n.escorrega <= 0.01)
    conferir(`${nome}: maior salto de junta em 1/60 s`, 'até 12 cm', `${cm(n.salto)} (${n.saltoOnde})`, n.salto <= 0.12)
    conferir(`${nome}: mão ou antebraço dentro do corpo, pé dentro de pé`, 'até 3 cm', `${cm(Math.max(0, n.dentro))} e ${cm(Math.max(0, n.pes))}`, n.dentro <= 0.03 && n.pes <= 0.03)
    conferir(`${nome}: mão fora da pega`, 'até 4 cm', cm(n.mao), n.mao <= 0.04)
    if (golpe) conferir(`${nome}: ferramenta ao alvo no golpe`, 'até 6 cm, com golpes', `${cm(n.alvo)} em ${n.golpes} quadros de contato`, n.golpes > 0 && n.alvo <= 0.06)
  }
  const quemAnda = `[{ }, { idade: 'idoso', oficio: 'morador' }, { idade: 'crianca', oficio: 'morador' }, { oficio: 'taberneiro' }, { carga: 'pedra', oficio: 'pedreiro' }, { carga: 'balde' }, { carga: 'tabua' }, { carga: 'pa' }]`

  if (quer('andar')) {
    limites('andar reto (criança a idoso, com e sem carga)', await pagina.evaluate(`filme(gente(${quemAnda}), 6, (b, t, dt) => seguir(b, b.idade === 'idoso' ? 0.8 : 1.2, dt))`))
    limites('andar, parar, virar 90 e 180 graus, correr', await pagina.evaluate(`filme(gente(${quemAnda}), 16, (b, t, dt) => { if (t > 4 && t < 4 + dt) b.ang = Math.PI / 2; if (t > 9 && t < 9 + dt) b.ang = -Math.PI / 2; seguir(b, t > 6.5 && t < 8 ? 0 : t > 11 && t < 13 ? (b.idade === 'crianca' || b.idade === 'idoso' ? 1.8 : 3.4) : t > 14 ? 0 : 1.2, dt) })`))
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
