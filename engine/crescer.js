// The village grows because its people build it: who fetches what and from where, who lays each piece and when.
// Everything is worked out ahead from the seed, so where the work stands follows from the world's clock alone.
import { noTronco } from './tronco.js'
import { paraFora, paraDentro, metros } from './povo.js'
import { construir, ALTURA } from './construir.js'
import { planoDeObra, ETAPAS, CAMADAS } from './obra.js'
import { porta } from './andar.js'
import { pontos, comprimento, andamento, amostra, DIA } from './gente.js'

export const MATERIAIS = { pedra: ['Pedra', 'pedra', 'quebrar', 'marreta'], madeira: ['Madeira', 'tora', 'rachar', 'machado'], cobertura: ['Telhas', 'telhas', 'colher', null], barro: ['Barro e cal', 'barro', 'cavar', 'balde'] }
const EQUIPE = [['mestre', 'Mestre pedreiro'], ['carpinteiro', 'Carpinteiro'], ['servente', 'Servente'], ['ajudante', 'Ajudante']]
const FRASE = {
  marcar: 'Finca as estacas e estica a corda: é o desenho da casa no chão.', cavar: 'Limpa o mato e abre a vala onde as pedras de baixo vão assentar.', fundacao: 'Assenta as pedras grandes da fundação, para a umidade não subir.', paredes: 'Levanta a parede fiada por fiada, travando cada pedra na de baixo.',
  vigas: 'Atravessa as vigas que vão segurar o piso de cima.', esqueleto: 'Monta o esqueleto de madeira: esteios, frechais e travas.', enchimento: 'Enche com barro os vãos do esqueleto.', caibros: 'Levanta os caibros do telhado, apoiados nas paredes.', ripas: 'Prega as ripas onde a cobertura vai se apoiar.',
  cobertura: 'Cobre o telhado de baixo para cima, para a chuva correr por fora.', esquadrias: 'Põe a porta, as janelas e as venezianas.', reboco: 'Reboca e pinta, para a chuva não entrar.', desmontar: 'Desmonta o andaime de cima para baixo.', acabamento: 'Faz os últimos acabamentos antes de a família entrar.', limpar: 'Recolhe a terra e as sobras do canteiro.',
}
const GESTO = { marcar: ['medir', 'martelo'], cavar: ['cavar', 'pa'], fundacao: ['assentar', 'colher'], paredes: ['assentar', 'colher'], vigas: ['martelar', 'martelo'], esqueleto: ['martelar', 'martelo'], enchimento: ['pintar', 'colher'], caibros: ['martelar', 'martelo'], ripas: ['martelar', 'martelo'], cobertura: ['assentar', 'martelo'], esquadrias: ['martelar', 'martelo'], reboco: ['pintar', 'colher'], desmontar: ['martelar', 'martelo'], acabamento: ['martelar', 'martelo'], limpar: ['cavar', 'pa'] }
const SOLTOS = new Set(['andaime', 'marca', 'vala', 'mato'])
const CARPINTARIA = new Set(['vigas', 'esqueleto', 'caibros', 'ripas', 'esquadrias', 'desmontar', 'marcar'])

// The four who build: whoever in the village knows the trade, else whoever is free.
export function equipe(gente, moradia) {
  const livres = moradia.filter((p) => p.idade === 'adulto' && !p.desde), quer = [['pedreiro', 'morador'], ['carpinteiro', 'lenhador'], ['morador', 'lavrador'], ['lenhador', 'morador']]
  return quer.map((q, k) => { let i = -1; for (const papel of q) { i = livres.findIndex((p) => p.papel === papel); if (i >= 0) break } const p = livres.splice(Math.max(0, i), 1)[0]; return p && { p: gente[moradia.indexOf(p)], casa: p.casa, papel: EQUIPE[k][0], nome: EQUIPE[k][1] } }).filter(Boolean)
}

export function criarObras({ mundo, chao, v, gente, moradia }) {
  const { terra } = mundo, plano = chao.plano, turma = equipe(gente, moradia)
  if (!turma.length || !plano.futuros.length) return { obras: [], turma: [], fim: 0 }
  const rel = (x, y, z) => [x - v.x, y, z - v.z]
  const trilha = new Map(turma.map((q) => [q, { segs: [], t: 0, onde: porta(q.casa), alto: null }]))
  // Who is idle stands where they are until the next order.
  const esperar = (q, ate, f = 'Espera o material chegar.') => { const e = trilha.get(q); if (ate <= e.t + 1e-6) return; const u = e.segs.at(-1), p = u ? u.p.slice(-3) : pontos(chao, v, [e.onde]); e.segs.push({ t0: e.t, t1: ate, p, f, olha: u?.olha ?? null }); e.t = ate }
  const fazer = (q, dur, extra) => { const e = trilha.get(q); e.segs.push({ t0: e.t, t1: e.t + dur, ...extra }); e.t += dur }
  const paraMundo = (p) => [p[p.length - 3] + v.x, p[p.length - 1] + v.z]
  const passos = (p) => comprimento(p) / 2
  const andar = (q, p, extra) => { if (p.length > 3) fazer(q, Math.max(0.2, passos(p)), { p, anda: true, ...extra }); else fazer(q, 0.2, { p, ...extra }) }
  // Across the village from where someone stands.
  const via = (de, para) => pontos(chao, v, [de, ...(chao.caminho(de, para) ?? []), para])

  const obras = []
  let inicio = 0
  for (const [k, t] of plano.futuros.entries()) {
    const planoDaCasa = planoDeObra(t, construir(t, mundo)), { atos, muro, decks, beiral } = planoDaCasa
    const mundoDe = (u, w, y = 0) => { const [x, z] = paraFora(t, u, w); return [x, t.y + y, z] }
    // --- heaps beside the lot, on free ground ---
    const precisa = {}
    for (const a of atos) if (a.material) precisa[a.material] = (precisa[a.material] ?? 0) + a.unidades
    const vagas = []
    for (const f of [0.32, -0.32, 0.05, -0.05, 0.6, -0.6]) vagas.push([f * t.L, t.D / 2 + 1], [t.L / 2 + 0.9, f * t.D], [-t.L / 2 - 0.9, f * t.D], [f * t.L, -t.D / 2 - 0.9])
    const montes = {}
    for (const m of Object.keys(precisa)) {
      const i = vagas.findIndex(([u, w]) => { const [x, z] = paraFora(t, u, w); return chao.pesar(x, z) && Object.values(montes).every((o) => Math.hypot(o.u - u, o.w - w) > 1.25) })
      const [u, w] = i >= 0 ? vagas.splice(i, 1)[0] : vagas[0], [x, z] = paraFora(t, u, w), [ax, az] = paraFora(t, u * 0.86, w * 0.86)
      montes[m] = { u, w, x, z, y: chao.altura(x, z), ang: t.giro, pe: [ax, az], eventos: [] }
    }
    const base = Object.values(montes)[0]?.pe ?? porta(t)
    // --- where each material comes from ---
    const troncos = [...chao.troncos.values()].flat(), [bx, bz] = base
    const junto = (rocha) => troncos.filter((q) => (q.sp === 'rochedo') === rocha).map((q) => [Math.hypot(q.x - bx, q.z - bz), q]).filter((q) => q[0] > 6).sort((a, b) => a[0] - b[0]).map((q) => q[1]).find((q) => chao.caminho(base, [q.x + q.r + 0.4, q.z]))
    const margem = () => { const a = terra.aguaPerto(t.x, t.z, 55); if (!a) return null; const g = a.lago, ax = g ? g.x : a.x, az = g ? g.z : a.z, d = Math.hypot(t.x - ax, t.z - az) || 1; for (let q = 0; q < 70; q += 0.5) { const x = ax + ((t.x - ax) / d) * q, z = az + ((t.z - az) / d) * q; if (chao.pesar(x, z)) return chao.caminho(base, [x, z]) ? { ali: [x, z], olha: [ax, az], nome: a.nome } : null } return null }
    const terreiro = () => { for (let d = 9; d < 30; d += 1.5) for (let g = 0; g < 6.2; g += 0.7) { const x = t.x + Math.cos(g) * d, z = t.z + Math.sin(g) * d; if (chao.pesar(x, z) && chao.caminho(base, [x, z])) return { ali: [x, z], olha: [x + 1, z] } } return { ali: base, olha: [t.x, t.z] } }
    const arvore = (q) => q && noTronco(chao, v, q, q.sp === 'rochedo', 1)
    const fonte = {
      madeira: () => ({ ...(arvore(junto(false)) ?? terreiro()), que: 'Corta madeira', onde: 'na mata' }),
      pedra: () => { const r = arvore(junto(true)); return r ? { ...r, que: 'Parte pedra', onde: 'num rochedo' } : { ...terreiro(), que: 'Desenterra pedra', onde: 'num afloramento' } },
      barro: () => { const r = margem(); return r ? { ...r, que: 'Cava barro', onde: `na margem (${r.nome})` } : { ...terreiro(), que: 'Cava barro', onde: 'num barreiro' } },
      cobertura: () => {
        if (t.telhado === 'palha') { const c = plano.lotes.filter((o) => o.cultura === 'trigo').sort((a, b) => Math.hypot(a.x - t.x, a.z - t.z) - Math.hypot(b.x - t.x, b.z - t.z)).find((o) => chao.caminho(base, porta(o))); if (c) return { ali: porta(c), olha: [c.x, c.z], que: 'Junta palha', onde: 'no campo de trigo' } }
        if (t.telhado === 'telha') { const c = plano.lotes.find((o) => o.oficio === 'oleiro' && chao.caminho(base, porta(o))); if (c) return { ali: porta(c), olha: [c.x, c.z], que: 'Busca telhas', onde: 'na olaria' }; const r = margem(); if (r) return { ...r, que: 'Cava barro e queima telhas', onde: 'na margem' } }
        const r = arvore(junto(true)); return r ? { ...r, que: 'Lasca ardósia', onde: 'num rochedo' } : { ...terreiro(), que: 'Lasca ardósia', onde: 'num afloramento' }
      },
    }
    const fontes = Object.fromEntries(Object.keys(precisa).map((m) => [m, fonte[m]()]))

    // --- everyone walks to the site ---
    for (const q of turma) { const e = trilha.get(q); esperar(q, inicio, 'Descansa antes da próxima casa.'); const de = e.segs.length ? paraMundo(e.segs.at(-1).p) : e.onde; andar(q, via(de, base), { f: 'Vai para o canteiro da casa nova.' }); e.alto = null }

    // --- the loads: enough trips that nobody waits long ---
    const carga = Object.fromEntries(Object.entries(precisa).map(([m, u]) => [m, Math.ceil(u / Math.min(8, Math.max(2, Math.ceil(u / 50))))]))
    const viagens = [], somado = {}, pedido = {}
    for (const a of atos) if (a.material) { somado[a.material] = (somado[a.material] ?? 0) + a.unidades; while ((pedido[a.material] ?? 0) < somado[a.material]) { const n = Math.min(carga[a.material], precisa[a.material] - (pedido[a.material] ?? 0)); viagens.push({ m: a.material, n, ate: (pedido[a.material] = (pedido[a.material] ?? 0) + n) }) } }
    const [mestre, carpinteiro, servente, ajudante] = [0, 1, 2, 3].map((i) => turma[i] ?? turma[i % turma.length])
    const carregadores = [...new Set([servente, ajudante])], chegou = {}
    const comecam = Math.max(...turma.map((q) => trilha.get(q).t))
    for (const q of carregadores) esperar(q, comecam, 'Separa as ferramentas.')
    for (const viagem of viagens) {
      const q = carregadores.reduce((a, b) => (trilha.get(b).t < trilha.get(a).t ? b : a)), e = trilha.get(q), f = fontes[viagem.m], [rotulo, carregado, gesto, ferramenta] = MATERIAIS[viagem.m], pilha = montes[viagem.m]
      const ida = via(e.segs.length ? paraMundo(e.segs.at(-1).p) : e.onde, f.ali), longe = metros(Math.hypot(f.ali[0] - t.x, f.ali[1] - t.z))
      andar(q, ida, { c: ferramenta, f: `${f.que} ${f.onde}, a ${longe} da obra: falta ${rotulo.toLowerCase()} no canteiro.`, obra: k })
      fazer(q, 7, { p: ida.slice(-3), g: gesto, t: f.toca, c: ferramenta, olha: [f.olha[0] - v.x, f.olha[1] - v.z], f: `${f.que} ${f.onde} para a casa nova.`, obra: k })
      andar(q, via(f.ali, pilha.pe), { c: carregado, f: `Leva ${rotulo.toLowerCase()} para o canteiro.`, obra: k })
      // Loads of one material arrive in the order they were asked for.
      const t1 = e.t
      pilha.eventos.push([t1, viagem.n, viagem.ate])
      fazer(q, 1.2, { p: pontos(chao, v, [pilha.pe]), g: 'abaixar', olha: [pilha.x - v.x, pilha.z - v.z], f: `Descarrega ${rotulo.toLowerCase()} no monte.`, obra: k })
    }
    for (const [m, pilha] of Object.entries(montes)) { pilha.eventos.sort((a, b) => a[0] - b[0]); let soma = 0; chegou[m] = pilha.eventos.map(([quando, n]) => [(soma += n), quando]) }
    const quando = (m, u) => chegou[m].find(([s]) => s >= u)?.[1] ?? 0

    // --- where one stands to lay a piece: outside the walls, up the scaffold, or on the roof itself ---
    const anel = [muro[0] - 0.62, muro[1] + 0.62, muro[2] - 0.62, muro[3] + 0.62]
    const dentro = (u, w) => u > anel[0] && u < anel[1] && w > anel[2] && w < anel[3]
    const noAnel = (u, w) => { if (!dentro(u, w)) return [Math.min(anel[1], Math.max(anel[0], u)), Math.min(anel[3], Math.max(anel[2], w))]; const d = [u - anel[0], anel[1] - u, w - anel[2], anel[3] - w], i = d.indexOf(Math.min(...d)); return i === 0 ? [anel[0], w] : i === 1 ? [anel[1], w] : i === 2 ? [u, anel[2]] : [u, anel[3]] }
    function posto(a) {
      const cu = (a.caixa.min[0] + a.caixa.max[0]) / 2, cw = (a.caixa.min[2] + a.caixa.max[2]) / 2, baixo = a.caixa.min[1], telhado = a.etapa === 'caibros' || a.etapa === 'ripas' || a.etapa === 'cobertura'
      if (telhado && baixo > beiral - 0.6) return { u: cu, y: Math.max(0, baixo - 0.12), w: cw, cu, cw, no: true }
      let u = cu, w = cw
      if (a.camada === 'vala' || a.camada === 'mato' || a.camada === 'marca' || a.etapa === 'fundacao') { const l = Math.hypot(cu, cw) || 1; u = cu + (cu / l) * 0.55; w = cw + (cw / l) * 0.55 }
      else if (baixo > 1.9 && a.camada !== 'andaime') { [u, w] = noAnel(cu, cw); if (Math.hypot(u - cu, w - cw) > 1.3) { u = cu; w = cw } }
      else if (dentro(cu, cw)) [u, w] = noAnel(cu, cw)
      else { const l = Math.hypot(cu, cw) || 1; u = cu + (cu / l) * 0.55; w = cw + (cw / l) * 0.55; if (dentro(u, w)) [u, w] = noAnel(u, w) }
      let y = 0
      if (baixo > 1.9) { const d = [...decks].reverse().find((h) => h <= baixo - 0.1 && baixo - h < 1.9 && (a.camada !== 'andaime' || h < baixo - 0.2)); y = d ?? Math.max(0, baixo - 1) }
      return { u, y, w, cu, cw }
    }
    function cruza(u0, w0, u1, w1) {
      let t0 = 0, t1 = 1
      for (const [p, d, lo, hi] of [[u0, u1 - u0, muro[0] - 0.3, muro[1] + 0.3], [w0, w1 - w0, muro[2] - 0.3, muro[3] + 0.3]]) {
        if (Math.abs(d) < 1e-6) { if (p <= lo || p >= hi) return false; continue }
        const a = (lo - p) / d, b = (hi - p) / d; t0 = Math.max(t0, Math.min(a, b)); t1 = Math.min(t1, Math.max(a, b))
      }
      return t0 < t1
    }
    // Ground, round the ring the short way, then up: never through a wall.
    function rota(e, alvo) {
      const fim = mundoDe(alvo.u, alvo.w, alvo.y), P = (u, w, y = 0) => rel(...mundoDe(u, w, y))
      let de = e.alto
      if (!de) { const s = e.segs.at(-1), p = s ? paraMundo(s.p) : e.onde, [u, w] = paraDentro(t, ...p); de = { u, w, y: 0 } }
      const lista = [P(de.u, de.w, de.y)]
      // Straight across when nothing is in the way: up on the roof, or past the walls rather than through them.
      const a = noAnel(de.u, de.w), b = noAnel(alvo.u, alvo.w), junto = Math.hypot(alvo.u - de.u, alvo.w - de.w) < 1.6 && Math.abs(alvo.y - de.y) < 0.8
      const encima = de.y > beiral - 0.7 && alvo.y > beiral - 0.7, livre = Math.abs(alvo.y - de.y) < 0.8 && !cruza(de.u, de.w, alvo.u, alvo.w)
      if (!junto && !encima && !livre) {
        const [x0, x1, z0, z1] = anel, W = x1 - x0, H = z1 - z0, volta = 2 * (W + H)
        const s = ([u, w]) => (Math.abs(w - z0) < 1e-6 ? u - x0 : Math.abs(u - x1) < 1e-6 ? W + (w - z0) : Math.abs(w - z1) < 1e-6 ? W + H + (x1 - u) : 2 * W + H + (z1 - w))
        const sa = s(a), sb = s(b), d = ((((sb - sa) % volta) + volta * 1.5) % volta) - volta / 2
        if (de.y > 0.05) lista.push(P(a[0], a[1], de.y))
        lista.push(P(...a))
        const quinas = [0, W, W + H, 2 * W + H].map((q, i) => [q, [[x0, z0], [x1, z0], [x1, z1], [x0, z1]][i]]).map(([q, c]) => [d > 0 ? (((q - sa) % volta) + volta) % volta : (((sa - q) % volta) + volta) % volta, c]).filter(([q]) => q > 1e-6 && q < Math.abs(d)).sort((p, q) => p[0] - q[0])
        for (const [, c] of quinas) lista.push(P(...c))
        lista.push(P(...b))
        if (alvo.y > 0.05) lista.push(P(b[0], b[1], alvo.y))
      }
      lista.push(rel(...fim))
      return Float32Array.from(lista.flat())
    }

    // --- every piece, in order, each put by somebody who is standing there ---
    const camadas = Object.fromEntries(CAMADAS.map((c) => [c, { n: planoDaCasa.camadas[c].length, poe: new Float32Array(planoDaCasa.camadas[c].length).fill(1e9), tira: new Float32Array(planoDaCasa.camadas[c].length).fill(1e9) }]))
    const levas = []
    for (const a of atos) {
      const u = levas.at(-1), c = (q) => [(q.caixa.min[0] + q.caixa.max[0]) / 2, (q.caixa.min[1] + q.caixa.max[1]) / 2, (q.caixa.min[2] + q.caixa.max[2]) / 2]
      // One handful: pieces side by side of one stage, taken from one heap.
      const cabe = u && u[0].etapa === a.etapa && (!a.material || u.every((q) => !q.material || q.material === a.material)) && u.length < (a.etapa === 'marcar' ? 4 : 24) && (SOLTOS.has(a.camada) || Math.hypot(...c(a).map((q, i) => q - c(u.at(-1))[i])) < 3.4)
      if (cabe) u.push(a)
      else levas.push([a])
    }
    const gasto = {}, etapas = [], retiradas = Object.fromEntries(Object.keys(montes).map((m) => [m, []]))
    const construtores = [mestre, carpinteiro], bolso = new Map(construtores.map((q) => [q, {}]))
    let livre = comecam
    for (const leva of levas) {
      const a = leva[0], m = leva.find((q) => q.material)?.material, unidades = leva.reduce((s, q) => s + q.unidades, 0), prefere = CARPINTARIA.has(a.etapa) || m === 'madeira' ? carpinteiro : mestre
      // Whoever can be there first; the one whose trade it is, when it makes little difference.
      const outro = construtores.find((q) => q !== prefere) ?? prefere, q = trilha.get(outro).t + 3 < trilha.get(prefere).t ? outro : prefere, e = trilha.get(q), [gesto, ferramenta] = GESTO[a.etapa]
      const nome = ETAPAS.find((x) => x[0] === a.etapa)[1].toLowerCase()
      const texto = `${FRASE[a.etapa]}`
      let p = posto(a), levando = null
      const tem = bolso.get(q) ?? bolso.set(q, {}).get(q)
      if (m && (tem[m] ?? 0) < unidades) {
        const pilha = montes[m], leva1 = Math.min(precisa[m] - (gasto[m] ?? 0), Math.max(unidades - (tem[m] ?? 0), 90))
        gasto[m] = (gasto[m] ?? 0) + leva1
        tem[m] = (tem[m] ?? 0) + leva1
        // To the heap, and wait there until enough has arrived.
        const [hu, hw] = paraDentro(t, ...pilha.pe), r = rota(e, { u: hu, w: hw, y: 0 })
        andar(q, r, { f: `Vai ao monte buscar ${MATERIAIS[m][0].toLowerCase()}.`, obra: k }); e.alto = { u: hu, w: hw, y: 0 }
        esperar(q, quando(m, gasto[m]), `Espera ${MATERIAIS[m][0].toLowerCase()} chegar ao canteiro.`)
        retiradas[m].push([e.t, -leva1])
        fazer(q, 0.8, { p: rel(...mundoDe(hu, hw)), g: 'abaixar', olha: [pilha.x - v.x, pilha.z - v.z], c: null, f: `Pega ${MATERIAIS[m][0].toLowerCase()} no monte.`, obra: k })
      }
      if (m) { tem[m] -= unidades; levando = MATERIAIS[m][1] }
      andar(q, rota(e, p), { c: levando ?? ferramenta, f: texto, obra: k }); e.alto = p
      // Pieces go up in order: nobody starts before the one below is laid.
      esperar(q, livre, `Espera a vez para ${nome}.`)
      const onde = leva.map((ato) => (ato === a ? p : posto(ato)))
      // Piece by piece, round the walls when the next one is out of reach: it shows up with its maker beside it.
      const t0 = e.t, cada = a.etapa === 'marcar' ? 0.7 : Math.min(2.8, 0.7 + leva.length * 0.1) / leva.length
      let aqui = p
      leva.forEach((ato, i) => {
        const o = onde[i], caminho = rota({ alto: aqui, segs: [] }, o), longe = comprimento(caminho) > 1.2, [ox, oz] = paraFora(t, o.no ? o.cu : o.cu * 0.9, o.no ? o.cw + 0.01 : o.cw * 0.9)
        if (longe) andar(q, caminho, { c: levando ?? ferramenta, f: texto, obra: k })
        const dura = longe ? cada : Math.max(cada, passos(caminho))
        // The spot of the piece the tool works: the nearest of it to where the hands of somebody standing there are.
        const cx = ato.caixa, du = o.cu - o.u, dw = o.cw - o.w, passo = Math.min(1, 0.55 / (Math.hypot(du, dw) || 1)), dentroDe = (q, e) => Math.min(cx.max[e], Math.max(cx.min[e], q))
        const toca = gesto === 'medir' ? undefined : rel(...mundoDe(dentroDe(o.u + du * passo, 0), dentroDe(o.w + dw * passo, 2), dentroDe(o.y + 0.7, 1)))
        fazer(q, dura, { p: longe ? caminho.slice(-3) : caminho, g: gesto, t: toca, c: ferramenta, olha: [ox - v.x, oz - v.z], f: texto, obra: k, poe: [[ato.camada, ato.i, ato.modo]] })
        const c = camadas[ato.camada]; (ato.modo === 'poe' ? c.poe : c.tira)[ato.i] = e.t - dura * 0.05
        aqui = o
      })
      e.alto = onde.at(-1); livre = e.t
      // Nobody stays inside while the walls are about to rise around them.
      if ((a.etapa === 'marcar' || a.etapa === 'cavar' || a.etapa === 'fundacao') && dentro(e.alto.u, e.alto.w)) { const [u, w] = noAnel(e.alto.u, e.alto.w), fora = { u, w, y: 0 }; andar(q, Float32Array.from([...rel(...mundoDe(e.alto.u, e.alto.w)), ...rel(...mundoDe(u, w))]), { f: texto, obra: k }); e.alto = fora }
      const u = etapas.at(-1)
      if (u?.id === a.etapa) u.t1 = livre
      else etapas.push({ id: a.etapa, nome: ETAPAS.find((x) => x[0] === a.etapa)[1], t0: u?.t1 ?? inicio, t1: livre })
    }
    for (const [m, l] of Object.entries(retiradas)) { montes[m].eventos = [...montes[m].eventos.map(([q, n]) => [q, n]), ...l].sort((a, b) => a[0] - b[0]) }
    // Down from the roof and round to the front.
    for (const q of construtores) { const e = trilha.get(q); if (e.alto) { const [u, w] = paraDentro(t, ...base); andar(q, rota(e, { u, w, y: 0 }), { f: 'Desce e olha a casa pronta.' }); e.alto = null } }
    const fim = Math.max(livre, ...turma.map((q) => trilha.get(q).t)) + 2
    // Whoever has carried everything stays by the heaps, mixing mortar, until the house is done.
    const pilhaDeMassa = montes.pedra ?? Object.values(montes)[0]
    for (const [n, q] of carregadores.entries()) if (!construtores.includes(q) && pilhaDeMassa) { const [px, pz] = pilhaDeMassa.pe, lado = [[0, 0], [1.1, 0], [-1.1, 0], [0, 1.1], [0, -1.1]].slice(n).find(([a, b]) => chao.pesar(px + a, pz + b)) ?? [0, 0]; andar(q, via(paraMundo(trilha.get(q).segs.at(-1).p), [px + lado[0], pz + lado[1]]), { c: 'pa', f: 'Volta ao canteiro para amassar o barro.', obra: k }); const e = trilha.get(q); if (fim - 2 > e.t) fazer(q, fim - 2 - e.t, { p: e.segs.at(-1).p.slice(-3), g: 'misturar', c: 'pa', olha: [pilhaDeMassa.x - v.x, pilhaDeMassa.z - v.z], f: 'Amassa o barro no canteiro, para assentar as peças.', obra: k }) }
    for (const q of turma) esperar(q, fim, 'Olha a casa pronta antes de começar a outra.')
    obras.push({
      id: t.id, k, t0: inicio, t1: fim, etapas, camadas,
      lote: { id: t.id, tipo: 'casa', x: t.x, y: t.y, z: t.z, giro: t.giro, L: t.L, D: t.D, raio: Math.hypot(t.L, t.D) / 2 + 1, alto: ALTURA.casa + (t.casa.andar ?? 0), futuro: k + 1, nome: t.nome, porque: t.porque },
      montes: Object.entries(montes).map(([m, p]) => ({ m, nome: MATERIAIS[m][0], x: p.x, y: p.y, z: p.z, ang: p.ang, eventos: p.eventos, total: precisa[m] })),
    })
    inicio = fim
  }
  // Home again.
  for (const q of turma) { const e = trilha.get(q); andar(q, via(paraMundo(e.segs.at(-1).p), porta(q.casa)), { f: 'Volta para casa: a vila está completa.' }) }
  const fim = Math.max(...turma.map((q) => trilha.get(q).t))
  for (const q of turma) esperar(q, fim, 'Descansa na porta de casa.')
  return { obras, turma: turma.map((q) => ({ id: q.p.id, nome: q.nome, segs: trilha.get(q).segs })), fim }
}

// The whole life of one village: what the page and the checks read.
export function vidaDaVila(mundo, v) {
  const { chao, gente, moradia } = mundo.gente(v), r = criarObras({ mundo, chao, v, gente, moradia })
  const daTurma = new Map(r.turma.map((q) => [q.id, q]))
  for (const p of gente) {
    const q = daTurma.get(p.id)
    // The builders start their own days only once the village is finished, at the start of one.
    if (q) Object.assign(p, { obra: q.segs, cargo: q.nome, inicio: r.fim, fimDaObra: r.fim })
  }
  // A new household moves in the moment its house is done.
  for (const p of gente) if (p.desde) { const o = r.obras[p.desde - 1]; p.nasce = o ? o.t1 : 1e9; p.inicio = p.nasce }
  return { v: { i: v.i, j: v.j, x: v.x, y: v.y, z: v.z, nome: v.nome }, gente, obras: r.obras, fim: r.fim, mapa: chao.mapa() }
}
// Where one resident is at time `t` of the world, and doing what.
export function estadoDe(p, t) {
  if (p.nasce !== undefined && t < p.nasce) return null
  if (p.obra && t < p.fimDaObra) return amostra(p.obra, t)
  return amostra(p.dia, (((t - p.inicio) % DIA) + DIA) % DIA)
}
