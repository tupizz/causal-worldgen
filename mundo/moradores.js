// The residents of the villages in sight, and the clock their days and their building sites run on.
// Where each one is follows from the clock alone; only the clock is remembered, on the person's own device.
import { estadoDe } from '../engine/crescer.js'
import { vestirGrupo } from '../jogo/gente/aparencia.js'
import { DIA, horaDe, segundoDe } from '../engine/hora.js'

// A visitor arrives on the second morning, with the first walls already going up.
const INICIO = DIA + segundoDe(11), FOLGA = 0.55
// The page always opens by day. A clock left in the dark goes on to the next morning, and never back, or a wall would come down again.
const MANHA = 8, TARDE = 17
const deDia = (t) => { const h = horaDe(t), s = segundoDe(MANHA); return h >= MANHA && h <= TARDE ? t : t + (((s - t) % DIA) + DIA) % DIA }

const naHora = (t, h) => { const v = Math.floor(t / DIA) * DIA + segundoDe(h); return v < INICIO - 1 ? v + DIA : v }
// `fixa` is the hour the page is held at, if it is: the residents begin at that hour too, never before a first visit does.
export function criarRelogio(mundo, fixa = null) {
  const chave = () => `mundo-relogio:${mundo.semente}:${Object.values(mundo.ajustes).join(',')}`
  let t = INICIO, gravado = 0, de = ''
  const gravar = () => { try { localStorage.setItem(de, t.toFixed(1)) } catch { /* private windows may refuse */ } gravado = t }
  return {
    get agora() { return t },
    abrir() { de = chave(); let v = NaN; try { v = +localStorage.getItem(de) } catch { /* as above */ } t = v > 0 ? v : INICIO; t = fixa === null ? deDia(t) : naHora(t, fixa); gravado = t },
    andar(dt) { t += dt; if (Math.abs(t - gravado) > 3) gravar() },
    por(v) { t = v; gravar() },
    gravar,
  }
}

export function vestirVila(r) {
  for (const p of r.gente) {
    p.vivo = { id: p.id + 1, tipo: 'vizinho', nasceu: -1, some: null, andou: 0, ang: 0, x: 0, y: 0, z: 0, ox: 0, oz: 0, nome: p.nome, vila: r.v.nome, fem: p.fem, idade: p.idade, oficio: { mestre: 'pedreiro', carpinteiro: 'carpinteiro' }[p.funcao] ?? p.papel, cargo: p.fem ? { 'Mestre pedreiro': 'Mestra pedreira', Carpinteiro: 'Carpinteira' }[p.cargo] ?? p.cargo : p.cargo }
  }
  // Dressed together, so that nobody in a village comes out as a copy of a neighbour.
  vestirGrupo(r.gente.map((p) => p.vivo))
}

export function criarMoradores() {
  const vilas = new Map() // id -> what the worker answered, or null while it thinks
  let aVista = []

  function receber(id, r) {
    if (!r.gente[0]?.vivo) vestirVila(r)
    r.noturnos = r.gente.filter((p) => p.dia.some((s) => s.luz))
    vilas.set(id, r)
  }
  const livreEm = (r, x, z) => { const m = r.mapa, i = Math.round((x - m.x0) / m.passo), j = Math.round((z - m.z0) / m.passo); return i >= 0 && j >= 0 && i < m.n && j < m.n && m.livre[i + j * m.n] !== 0 }

  // Nobody stands inside anybody: whoever is too close steps aside, if there is ground to step on.
  function afastar(dt) {
    const e = 1 - Math.exp(-dt * 6), quer = aVista.map(() => [0, 0])
    for (let i = 0; i < aVista.length; i++) for (let j = i + 1; j < aVista.length; j++) {
      const a = aVista[i], b = aVista[j]
      if (Math.abs(a.y - b.y) > 0.6) continue
      let dx = a.bx - b.bx, dz = a.bz - b.bz, d = Math.hypot(dx, dz)
      if (d >= FOLGA) continue
      if (d < 0.01) { dx = Math.cos(a.id * 2.4); dz = Math.sin(a.id * 2.4); d = 1 } else { dx /= d; dz /= d }
      // Whoever walks goes around whoever is at work.
      const pa = a.andando === b.andando ? 0.5 : a.andando ? 1 : 0, q = FOLGA - Math.min(FOLGA, Math.hypot(a.bx - b.bx, a.bz - b.bz))
      quer[i][0] += dx * q * pa; quer[i][1] += dz * q * pa; quer[j][0] -= dx * q * (1 - pa); quer[j][1] -= dz * q * (1 - pa)
    }
    aVista.forEach((b, i) => {
      b.ox += (quer[i][0] - b.ox) * e; b.oz += (quer[i][1] - b.oz) * e
      const ok = !b.alto && livreEm(b.dono, b.bx + b.ox, b.bz + b.oz)
      b.x = b.bx + (ok ? b.ox : 0); b.z = b.bz + (ok ? b.oz : 0)
    })
  }

  // Who is out and about at time `t` and passes `naTela`, nearest to the middle of the view first.
  function andar(t, dt, { naTela, centro, max, seguido }) {
    aVista = []
    for (const r of vilas.values()) if (r) for (const p of r.gente) {
      const s = estadoDe(p, t), b = p.vivo
      if (!s || (s.s.some && b !== seguido)) { b.fora = true; continue }
      b.bx = r.v.x + s.x; b.y = s.y; b.bz = r.v.z + s.z; b.alto = s.s.obra !== undefined && s.y - r.obras[s.s.obra].lote.y > 0.3
      if (!naTela(b.bx, b.y, b.bz)) { b.fora = true; continue }
      if (b.fora) { b.ox = b.oz = 0; b.fora = false }
      b.dono = r; b.ang = s.ang; b.andando = !!s.s.anda; b.andou = s.andou || b.andou; b.gesto = s.s.g ?? null; b.carga = s.s.c ?? null; b.trabalhando = !!s.s.g; b.faz = s.s.f ?? ''; b.obra = s.s.obra ?? null
      b.alvo = s.s.t ? [r.v.x + s.s.t[0], s.s.t[1], r.v.z + s.s.t[2]] : null
      b.d = Math.hypot(b.bx - centro.x, b.bz - centro.z); aVista.push(b)
    }
    if (aVista.length > max) aVista = aVista.sort((a, b) => a.d - b.d).slice(0, max)
    afastar(dt)
    for (const b of aVista) {
      // The slope underfoot, from how the walk itself climbs.
      const d = Math.hypot(b.x - (b.px ?? b.x), b.z - (b.pz ?? b.z))
      if (!b.andando || d > 0.5) b.rampa = b.andando ? 0 : b.rampa ?? 0
      else if (d > 0.002) b.rampa = (b.rampa ?? 0) + (Math.max(-0.6, Math.min(0.6, (b.y - b.py) / d)) - (b.rampa ?? 0)) * Math.min(1, dt * 6)
      b.px = b.x; b.py = b.y; b.pz = b.z
      // Who talks looks at the face of whoever stands with them.
      b.outro = null
      if (b.gesto === 'conversar') { let perto = 1.8; for (const o of aVista) { const l = Math.hypot(o.x - b.x, o.z - b.z); if (o !== b && o.gesto === 'conversar' && l < perto) { perto = l; b.outro = [o.x, o.y + (o.idade === 'crianca' ? 0.75 : 1.15), o.z] } } }
    }
    return aVista
  }
  // The lanterns of whoever is out in the dark, `[x, y, z]` each: held in front of those in sight, and seen from afar too.
  function lanternas(t) {
    const l = []
    for (const r of vilas.values()) if (r) for (const p of r.noturnos) {
      const s = estadoDe(p, t), b = p.vivo
      if (!s?.s.luz || s.s.some) continue
      const [x, z] = aVista.includes(b) ? [b.x, b.z] : [r.v.x + s.x, r.v.z + s.z]
      l.push([x + Math.sin(s.ang) * 0.3, s.y + 0.75, z + Math.cos(s.ang) * 0.3])
    }
    return l
  }
  // A level of detail can still hold its last pose after the village leaves the world.
  function esquecer(id) {
    const r = vilas.get(id)
    if (r) for (const p of r.gente) p.vivo.malhas = null
    vilas.delete(id)
  }
  return {
    vilas, receber, andar, lanternas, esquecer,
    get aVista() { return aVista },
    pedir(id) { if (vilas.has(id)) return false; vilas.set(id, null); return true },
    limpar() { for (const id of vilas.keys()) esquecer(id); aVista = [] },
  }
}
