// Who lives in a village and how each one spends the day: out of the door, to where the trade is, back with something in their hands,
// a word with a neighbour, a rest. A day is a loop of segments, so where somebody is follows from the clock alone.
import { sorteioEm } from './nucleo.js'
import { paraFora, paraDentro, metros, portaDoCampo } from './povo.js'
import { noTronco } from './tronco.js'
import { criarChao, porta } from './andar.js'

export const DIA = 240 // seconds a whole day takes
// Each trade as it is said of a man and of a woman.
const NOMES = { padeiro: ['Padeiro', 'Padeira'], ferreiro: ['Ferreiro', 'Ferreira'], carpinteiro: ['Carpinteiro', 'Carpinteira'], pescador: ['Pescador', 'Pescadora'], taberneiro: ['Taberneiro', 'Taberneira'], oleiro: ['Oleiro', 'Oleira'], tecela: ['Tecelão', 'Tecelã'], lavrador: ['Lavrador', 'Lavradora'], apicultora: ['Apicultor', 'Apicultora'], pedreiro: ['Pedreiro', 'Pedreira'], lenhador: ['Lenhador', 'Lenhadora'] }
const nome = (papel, fem, idade) => (idade === 'crianca' ? (fem ? 'Menina' : 'Menino') : idade === 'idoso' ? (fem ? 'Avó' : 'Avô') : NOMES[papel]?.[fem ? 1 : 0] ?? (fem ? 'Moradora' : 'Morador'))
export const andamento = (p) => 1.2 * p.vel * (p.idade === 'crianca' ? 1.1 : p.idade === 'idoso' ? 0.7 : 1)

// A way as [x, y, z] corners, measured from the middle of the village.
export function pontos(chao, v, lista) {
  const r = []
  for (let i = 0; i < lista.length; i++) {
    const [x, z] = lista[i], a = lista[i - 1], k = a ? Math.ceil(Math.hypot(x - a[0], z - a[1]) / 1.4) : 1
    for (let q = 1; q <= k; q++) { const u = a ? a[0] + ((x - a[0]) * q) / k : x, w = a ? a[1] + ((z - a[1]) * q) / k : z; r.push(u - v.x, chao.altura(u, w), w - v.z) }
  }
  return Float32Array.from(r)
}
export const comprimento = (p) => { let c = 0; for (let i = 3; i < p.length; i += 3) c += Math.hypot(p[i] - p[i - 3], p[i + 1] - p[i - 2], p[i + 2] - p[i - 1]); return c }
// Where somebody is at a time inside a list of segments that follow one another.
export function amostra(segs, t) {
  let a = 0, b = segs.length - 1
  while (a < b) { const m = (a + b + 1) >> 1; if (segs[m].t0 <= t) a = m; else b = m - 1 }
  const s = segs[a], p = s.p, n = p.length / 3, f = Math.min(1, Math.max(0, (t - s.t0) / (s.t1 - s.t0 || 1)))
  let x = p[0], y = p[1], z = p[2], dx = 0, dz = 0, feito = 0
  if (n > 1) {
    let falta = f * (s.comp ??= comprimento(p))
    feito = falta
    for (let i = 1; i < n; i++) {
      const o = i * 3, d = Math.hypot(p[o] - p[o - 3], p[o + 1] - p[o - 2], p[o + 2] - p[o - 1])
      if (falta <= d || i === n - 1) { const k = d ? Math.min(1, falta / d) : 1; x = p[o - 3] + (p[o] - p[o - 3]) * k; y = p[o - 2] + (p[o + 1] - p[o - 2]) * k; z = p[o - 1] + (p[o + 2] - p[o - 1]) * k; dx = p[o] - p[o - 3]; dz = p[o + 2] - p[o - 1]; break }
      falta -= d
    }
  }
  const ang = s.olha ? Math.atan2(s.olha[0] - x, s.olha[1] - z) : dx || dz ? Math.atan2(dx, dz) : 0
  return { x, y, z, ang, s, andou: s.anda ? feito : 0 }
}

export function criarGente({ semente, terra, povo, mato }) {
  return (v) => {
    const chao = criarChao({ terra, povo, mato }, v), { plano } = chao, { lotes } = plano, s = sorteioEm(semente, 61, v.i, v.j)
    const casas = lotes.filter((t) => t.tipo === 'casa')
    // --- who lives where ---
    const gente = []
    let semOficio = 0
    // Men and women in every trade, drawn apart so that nothing else about the village changes.
    const sg = sorteioEm(semente, 67, v.i, v.j)
    const morar = (t, desde) => {
      const id = () => Math.floor(s.r() * 1e6), papel = t.oficio ?? ['pedreiro', 'lenhador', 'morador'][Math.min(2, semOficio++)], fem = t.oficio || semOficio < 3 ? sg.chance(0.5) : s.chance(0.6)
      gente.push({ id: id(), papel, fem, idade: 'adulto', casa: t, desde, vel: s.entre(0.9, 1.12) })
      const q = s.r()
      if (q < 0.55) { const idade = q < 0.34 ? 'crianca' : 'idoso', f = s.chance(0.5); gente.push({ id: id(), papel: idade, fem: f, idade, casa: t, desde, vel: s.entre(0.9, 1.1) }) }
    }
    for (const t of casas) morar(t, 0)
    const antigos = gente.length
    for (const t of plano.futuros) morar(t, t.futuro)
    for (const p of gente) p.nome = nome(p.papel, p.fem, p.idade)

    // --- places people need ---
    const de = (p, lista) => lista.filter((t) => t !== p.casa).sort((a, b) => Math.hypot(a.x - p.casa.x, a.z - p.casa.z) - Math.hypot(b.x - p.casa.x, b.z - p.casa.z))[0]
    const tipo = (p, ...q) => de(p, lotes.filter((t) => q.includes(t.tipo))), cultura = (p, ...q) => de(p, lotes.filter((t) => q.includes(t.cultura))), dono = (p, o) => de(p, casas.filter((t) => t.oficio === o))
    const agua = terra.aguaPerto(v.x, v.z, 75)
    // A dry step from the water, on the village side.
    const margem = (() => {
      if (!agua) return null
      const g = agua.lago, ax = g ? g.x : agua.x, az = g ? g.z : agua.z
      for (let d = 0; d < 90; d += 0.5) { const x = ax + ((v.x - ax) / Math.hypot(v.x - ax, v.z - az)) * d, z = az + ((v.z - az) / Math.hypot(v.x - ax, v.z - az)) * d; if (chao.pesar(x, z)) return { x, z, agua: [ax, az], nome: agua.nome } }
      return null
    })()
    const troncos = [...chao.troncos.values()].flat()
    const junto = (p, rocha) => troncos.filter((q) => (q.sp === 'rochedo') === rocha).sort((a, b) => Math.hypot(a.x - p.casa.x, a.z - p.casa.z) - Math.hypot(b.x - p.casa.x, b.z - p.casa.z))[0]
    const banco = (k) => { for (let i = 0; i < 40; i++) { const g = k * 2.4 + i * 0.7, d = v.r + 0.6 + (i % 4) * 0.7, x = v.x + Math.cos(g) * d, z = v.z + Math.sin(g) * d; if (chao.pesar(x, z) && chao.pesar(x + 0.9, z)) return [x, z] } return [v.x + v.r, v.z] }

    // --- errands: where to, what is done there and what comes back in the hands ---
    const oficina = (p) => { const k = p.id % 2 ? 1 : -1; return { ali: paraFora(p.casa, k * 1.25, p.casa.D / 2 + 0.75), olha: paraFora(p.casa, k * 1.25, p.casa.D / 2 + 2) } }
    const lugar = (t, extra) => t && { ali: porta(t), olha: [t.x, t.z], ...extra }
    const naArvore = (p, rocha) => { const q = junto(p, rocha); return q && noTronco(chao, v, q, rocha, p.casa.x > q.x ? 1 : -1) }
    const beira = () => margem && { ali: [margem.x, margem.z], olha: margem.agua }
    const dentro = (t) => t && { ali: paraFora(t, ((t.ordem % 3) - 1) * 1.2, portaDoCampo(t) * (t.D / 2 - 1.3)), via: porta(t), olha: paraFora(t, 0, 0), campo: t }
    const casaDe = (p) => p.casa
    // [place, seconds there, gesture, going, there, coming back, carried there, carried back]
    const DIAS = {
      padeiro: (p) => [[lugar(tipo(p, 'moinho d’água', 'moinho de vento')), 8, 'olhar', 'Vai ao moinho buscar farinha.', 'Enche o saco de farinha no moinho.', 'Volta com a farinha para o pão.', null, 'saco'], [oficina(p), 30, 'amassar', 'Volta à padaria.', 'Amassa o pão: a vila come o que sai deste forno.'], [lugar(dono(p, 'taberneiro') ?? tipo(p, 'barraca', 'poço')), 9, 'conversar', 'Leva pão fresco para quem não tem forno.', 'Entrega o pão.', 'Volta para acender o forno.', 'pao']],
      ferreiro: (p) => [[oficina(p), 34, 'martelar', 'Volta à forja.', 'Bate o ferro: pregos e dobradiças para as casas novas.'], [lugar(tipo(p, 'poço')), 7, 'tirar', 'Vai ao poço: o ferro quente se esfria na água.', 'Puxa água do poço.', 'Leva o balde para a forja.', 'balde', 'balde'], [lugar(dono(p, 'lavrador') ?? dono(p, 'carpinteiro') ?? tipo(p, 'igreja', 'barraca')), 8, 'conversar', 'Leva uma ferramenta que consertou.', 'Devolve a ferramenta ao dono.', 'Volta para a forja.', 'ferramenta']],
      carpinteiro: (p) => [[naArvore(p, false), 16, 'rachar', 'Vai à mata buscar um tronco.', 'Corta o tronco que vai virar viga.', 'Traz o tronco no ombro.', null, 'tora'], [oficina(p), 30, 'serrar', 'Volta à carpintaria.', 'Serra tábuas para portas e janelas.'], [lugar(tipo(p, 'igreja', 'barraca')), 14, 'martelar', 'Vai consertar o que quebrou na vila.', 'Conserta os bancos.', 'Volta para a oficina.', 'tabuas']],
      pescador: (p) => [[lugar(tipo(p, 'cais')) ?? beira(), 46, 'pescar', 'Vai pescar.', 'Pesca: hoje o peixe da vila depende dele.', 'Volta com os peixes.', 'vara', 'peixe'], [lugar(dono(p, 'taberneiro') ?? tipo(p, 'barraca', 'poço')), 8, 'conversar', 'Leva peixe para vender.', 'Troca o peixe por pão e conversa.', 'Volta para casa.', 'peixe'], [oficina(p), 18, 'fiar', 'Volta para remendar a rede.', 'Remenda a rede que rasgou nas pedras.']],
      oleiro: (p) => [[beira(), 16, 'cavar', 'Vai à margem buscar barro.', 'Cava o barro bom, que só há na beira.', 'Carrega o barro para a olaria.', null, 'barro'], [oficina(p), 32, 'moldar', 'Volta à olaria.', 'Molda potes e telhas com o barro.'], [lugar(tipo(p, 'barraca', 'poço')), 10, 'conversar', 'Leva potes para a feira.', 'Vende um pote.', 'Volta à olaria.', 'pote']],
      tecela: (p) => [[lugar(cultura(p, 'pasto')), 14, 'colher', 'Vai ao pasto buscar lã.', 'Recolhe a lã das ovelhas na porteira.', 'Volta com a lã no cesto.', 'cesto', 'la'], [oficina(p), 36, 'fiar', 'Volta à tecelagem.', 'Fia a lã para os panos do inverno.'], [lugar(tipo(p, 'barraca', 'igreja', 'poço')), 10, 'conversar', 'Leva pano para vender.', 'Mostra o pano novo.', 'Volta à tecelagem.', 'pano']],
      lavrador: (p) => [[dentro(cultura(p, 'trigo', 'horta')), 48, 'capinar', 'Vai cuidar da lavoura.', 'Capina entre as fileiras, antes que o mato tome a comida.', 'Volta com o que colheu.', 'enxada', 'cesto'], [oficina(p), 12, 'colher', 'Volta para casa.', 'Separa as sementes para o ano que vem.'], [dentro(cultura(p, 'horta', 'trigo', 'flores')), 30, 'cavar', 'Vai abrir os regos da água.', 'Abre um rego para a água chegar às raízes.', 'Volta da lavoura.', 'enxada']],
      apicultora: (p) => [[dentro(cultura(p, 'flores', 'pomar')) ?? lugar(cultura(p, 'flores', 'pomar')), 30, 'colher', 'Vai olhar as colmeias junto das flores.', 'Tira o mel sem assustar as abelhas.', 'Volta com o pote de mel.', null, 'pote'], [oficina(p), 26, 'moldar', 'Volta para casa.', 'Separa o mel da cera.'], [lugar(dono(p, 'taberneiro') ?? tipo(p, 'barraca', 'poço')), 9, 'conversar', 'Leva mel para trocar.', 'Troca mel por farinha.', 'Volta para as abelhas.', 'pote']],
      taberneiro: (p) => [[lugar(tipo(p, 'poço')), 8, 'tirar', 'Vai ao poço buscar água.', 'Puxa água para os viajantes.', 'Volta com o balde cheio.', 'balde', 'balde'], [oficina(p), 40, 'servir', 'Volta à taberna.', 'Serve quem chega pela estrada.'], [lugar(dono(p, 'padeiro') ?? tipo(p, 'barraca')), 8, 'conversar', 'Vai à padaria buscar pão.', 'Pede pão para os viajantes.', 'Volta à taberna com o pão.', null, 'pao']],
      pedreiro: (p) => [[naArvore(p, true) ?? beira(), 22, 'quebrar', 'Vai buscar pedra.', 'Parte a pedra em blocos para as próximas paredes.', 'Traz um bloco de pedra.', 'marreta', 'pedra'], [oficina(p), 26, 'martelar', 'Volta para casa.', 'Acerta as faces das pedras para assentarem firmes.']],
      lenhador: (p) => [[naArvore(p, false), 24, 'rachar', 'Vai à mata cortar lenha.', 'Corta um galho seco: ninguém passa o inverno sem lenha.', 'Traz a lenha nas costas.', 'machado', 'lenha'], [oficina(p), 26, 'rachar', 'Volta para casa.', 'Racha a lenha em achas.']],
      morador: (p) => [[lugar(tipo(p, 'poço')), 8, 'tirar', 'Vai ao poço buscar água.', 'Puxa água do poço.', 'Leva a água para casa.', 'balde', 'balde'], [lugar(casaDe(p)), 18, 'varrer', 'Volta para casa.', 'Varre a soleira.'], [dentro(cultura(p, 'horta', 'trigo')), 26, 'colher', 'Vai ajudar na horta.', 'Colhe o que já está maduro.', 'Volta com o cesto.', 'cesto', 'cesto']],
      idoso: (p) => [[{ ali: banco(p.id % 17), olha: [v.x, v.z] }, 56, 'sentar', 'Vai devagar até a praça.', 'Senta na praça e vê a vila crescer.', 'Volta para casa.'], [lugar(casaDe(p)), 30, 'sentar', 'Volta para a porta.', 'Toma sol na porta de casa.']],
      crianca: (p) => [[{ ali: banco((p.id % 5) + 3), olha: [v.x, v.z], roda: true }, 40, 'brincar', 'Corre para a praça.', 'Brinca de pega na praça.', 'Volta correndo para casa.'], [lugar(tipo(p, 'poço')), 14, 'olhar', 'Vai ver o poço.', 'Joga pedrinhas e escuta o fundo.', 'Volta para casa.']],
    }

    // --- chats: neighbours two by two, at the same hour ---
    const encontro = new Map(), falantes = gente.slice(0, antigos).filter((p) => p.idade !== 'crianca').sort(() => s.r() - 0.5)
    for (let i = 0; i + 1 < falantes.length; i += 2) {
      const [x, z] = banco(20 + i), quando = s.entre(0, DIA)
      falantes.slice(i, i + 2).forEach((p, k) => encontro.set(p, { ali: [x + k * 0.95 - 0.45, z], olha: [x + (k ? -0.45 : 0.5), z], quando, com: falantes[i + 1 - k] }))
    }

    const seg = (p, anda, dur, extra) => ({ p, anda, dur, ...extra })
    // Field work is done from between two rows, facing them: the hoe lands on the second one ahead, the hand on the first.
    const LAVRA = { capinar: [1.5, 0.05], cavar: [1.5, 0.03], colher: [0.5, 0.22] }
    function entreFileiras(l, g) {
      const t = l.campo, e = t.cultura === 'trigo' ? 0.46 : 0.56, D = t.D / 2 - 0.55, [u, w0] = paraDentro(t, ...l.ali)
      const w = -D + (Math.round((w0 + D) / e - 0.5) + 0.5) * e, para = w > 0 ? -1 : 1, [n, alto] = LAVRA[g], olha = paraFora(t, u, w + para * e * n)
      return { ...l, ali: paraFora(t, u, w), olha, toca: [olha[0] - v.x, chao.altura(...olha) + alto, olha[1] - v.z] }
    }
    function viagem(p, lugarDe, dur, g, ida, la, volta, leva, traz) {
      if (lugarDe.campo && LAVRA[g]) lugarDe = entreFileiras(lugarDe, g)
      const casa = porta(p.casa), meio = lugarDe.via ?? null, a = meio ? chao.caminho(casa, meio) : chao.caminho(casa, lugarDe.ali)
      if (!a) return null
      // Into a field: up to the gate by the path, then through it.
      const ida1 = meio ? [...a, meio, lugarDe.ali] : [...a, lugarDe.ali], trilha = pontos(chao, v, [casa, ...ida1]), comp = comprimento(trilha), anda = comp / andamento(p)
      const fim = trilha.slice(-3), olho = [lugarDe.olha[0] - v.x, lugarDe.olha[1] - v.z], volta1 = Float32Array.from({ length: trilha.length }, (_, i) => trilha[trilha.length - 3 - Math.floor(i / 3) * 3 + (i % 3)])
      let parado = fim
      // Children run in a ring while they play.
      if (lugarDe.roda) { const l = []; for (let k = 0; k <= 24; k++) { const w = (k / 8) * 6.283, x = fim[0] + Math.cos(w) * 1.1 - 1.1, z = fim[2] + Math.sin(w) * 1.1; if (chao.pesar(x + v.x, z + v.z)) l.push(x, chao.altura(x + v.x, z + v.z), z) } parado = Float32Array.from([...fim, ...l, ...fim]) }
      const longe = metros(comp)
      return [seg(trilha, true, anda, { f: `${ida.slice(0, -1)}, a ${longe} de casa.`, c: leva }), seg(parado, !!lugarDe.roda, dur, { g, f: la, olha: lugarDe.roda ? null : olho, t: lugarDe.toca, c: leva && !traz ? leva : null }), seg(volta1, true, anda, { f: volta ?? 'Volta para casa.', c: traz ?? null })]
    }

    for (const [i, p] of gente.entries()) {
      const soleira = pontos(chao, v, [porta(p.casa)]), rua = [p.casa.x - v.x, p.casa.z - v.z]
      const descanso = (dur, fora) => seg(soleira, false, dur, fora ? { g: 'sentar', f: 'Descansa na porta de casa.', olha: [soleira[0] * 2 - rua[0], soleira[2] * 2 - rua[1]] } : { some: true, f: 'Descansa dentro de casa.' })
      const lista = (DIAS[p.papel] ?? DIAS.morador)(p), blocos = [], par = encontro.get(p)
      let gasto = 0, antes = 0
      if (par) {
        const b = viagem(p, par, 15, 'conversar', 'Vai à praça.', `Conversa com ${par.com.nome.toLowerCase()} sobre a obra e o tempo.`, 'Volta da conversa.')
        if (b) { blocos.push(b); gasto = b.reduce((a, q) => a + q.dur, 0); antes = b[0].dur }
      }
      const giro = i % lista.length
      for (let k = 0; k < lista.length; k++) {
        const [onde, ...resto] = lista[(k + giro) % lista.length]
        if (!onde) continue
        const b = viagem(p, onde, ...resto)
        if (!b) continue
        const t = b.reduce((a, q) => a + q.dur, 0)
        if (gasto + t > DIA - 12) continue
        blocos.push(b); gasto += t
      }
      // The rest of the day is spent at the door or inside, in pieces between the errands.
      const sobra = (DIA - gasto) / (blocos.length + 1), dia = [descanso(sobra, p.id % 3 === 0), ...blocos.flatMap((b, k) => [...b, descanso(sobra, (p.id + k) % 2 === 0)])]
      // Meeting somebody sets the hour the day starts for this person.
      p.inicio = par && antes ? par.quando - sobra - antes : s.entre(0, DIA)
      if (p.desde) p.inicio = 0
      let t = 0
      p.dia = dia.map(({ dur, ...q }) => ({ ...q, t0: t, t1: (t += dur) }))
    }
    return { chao, gente: gente.map(({ casa, ...p }) => ({ ...p, casa: casa.id })), moradia: gente }
  }
}
