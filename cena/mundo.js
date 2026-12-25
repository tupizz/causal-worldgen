// Everything the village page and the game share: light, ground, river, pieces and plants, drawn together.
import * as THREE from 'three'
import { SOL, FUNDO } from './luz.js'
import { iluminarDia, revelar, revelada } from './dia.js'
import { criarRecorte, QUADRO, SOMBRA, REFLEXO } from './recorte.js'
import { criarAgua, AZUL } from './agua.js'
import { criarChao } from './chao.js'
import { criarMundoDePecas } from './materia.js'
import { texturaDeRuido } from './texturas.js'
import { texturaDaPele } from './pele.js'
import { criarFumaca } from './fumaca.js'
import { criarPoeira } from './poeira.js'
import { criarSombraDeNuvem } from './nuvem.js'
import { criarContato, pisadas, PE } from './contato.js'
import { limites } from '../gerador/base.js'

// Where smoke comes out: the pots on the chimneys, and the flues of the forge and of the baker's oven.
function bocasDe(vila) {
  const forno = new Set(vila.terrenos.filter((t) => ['Ferraria', 'Padaria'].includes(t.nome)).map((t) => t.id)), altos = new Map(), r = []
  for (const p of vila.pecas) {
    if (p.tipo !== 'vaso' || !p.obra || p.pende) continue
    const { min, max } = limites(p.solidos.flat()), boca = { obra: p.obra, x: (min[0] + max[0]) / 2, y: max[1], z: (min[2] + max[2]) / 2 }
    if (min[1] > 2.75) r.push(boca)
    else if (forno.has(p.obra) && max[1] > 2.2 && max[1] > (altos.get(p.obra)?.y ?? 0)) altos.set(p.obra, { ...boca, escura: true })
  }
  return [...r, ...altos.values()]
}

export function criarMundo({ cena, renderer, tempo, relogio = tempo, cinza = false, nuvens = false }) {
  // `tempo` moves wind and water; `relogio` is the clock of the building work.
  const uni = { uTempo: tempo, uRelogio: relogio, uPixel: { value: 0.02 }, uFolhas: { value: 1 }, uCinza: { value: cinza ? 1 : 0 }, uSol: { value: SOL }, uRuido: { value: texturaDeRuido() }, uPele: { value: texturaDaPele() }, uOlho: { value: new THREE.Vector4() } }
  const pequeno = Math.min(innerWidth, innerHeight) < 600
  iluminarDia(cena, 27, pequeno ? 2048 : 4096)
  revelar(renderer)
  cena.background = revelada(FUNDO)
  const chao = criarChao(uni, { leve: pequeno }), agua = criarAgua(renderer, tempo, AZUL, uni)
  // Voxels of what is built shade the ground around it (`aberto`); plants and people, which are not in them, leave marks.
  const contato = criarContato(renderer, uni, { pequeno }), pes = new Float32Array(128 * 4)
  const poeira = criarPoeira(uni, { pequeno, calmo: matchMedia('(prefers-reduced-motion: reduce)').matches }), fumaca = criarFumaca(uni), recorte = criarRecorte(SOL)
  chao.relva.renderOrder = 2
  cena.add(chao.malha, chao.relva, agua.malha, fumaca.malha, poeira.malha)
  const sombraDeNuvem = nuvens ? criarSombraDeNuvem(uni) : null
  if (sombraDeNuvem) cena.add(sombraDeNuvem)
  // Three.js picks what a pass draws and then draws the shadows, so each is told which pass it is just before.
  const sombras = renderer.shadowMap, desenharSombras = sombras.render
  cena.onBeforeRender = (r, c, camera) => m.pecas?.passar(camera.userData.espelho ? REFLEXO : QUADRO)
  sombras.render = (luzes, c, camera) => { if (c === cena && sombras.needsUpdate) m.pecas?.passar(SOMBRA); desenharSombras.call(sombras, luzes, c, camera) }
  // Everything is placed once for the two or three passes of a frame.
  cena.matrixWorldAutoUpdate = false
  let brotos = [], raizes = null, dePe = -1, vez = 0, pisados = 0
  function encostar(pronta) {
    if (vez++ % 20 === 0 || dePe < 0) {
      const l = brotos.filter((b) => pronta(undefined, b.i))
      if (l.length !== dePe) { dePe = l.length; if (raizes) contato.tirar(raizes); raizes = l.length ? contato.marcas(Float32Array.from(l.flatMap((b) => b.marca))) : null }
    }
    // A foot on the ground stays where it is and a lifted one hardly marks it: every fourth frame is enough to look for them and to paint them.
    const pisa = vez % 4 === 1
    if (pisa) { pisados = 0; for (const b of m.gente) if (b.boneco && Math.abs((b.boneco.y ?? 0) - m.vila.relevo(b.x, b.z)) < 0.3) pisados = pisadas(b, pes, pisados) }
    contato.preparar(0, 0, 46, 1, pes, pisados, pisa)
    // The square is paved; the worn earth of the streets and yards is what `chao` painted.
    const { x, z, r } = m.vila.praca
    if (vez % 2) poeira.seguir(m.gente, (a, b) => (Math.hypot(a - x, b - z) < r + 0.4 ? 0 : chao.seca(a, b)))
    poeira.preparar(0, 0, 0, 99)
  }
  const m = {
    uni, chao, agua, contato, sombraDeNuvem, pecas: null, vila: null, gente: [],
    carregar(vila) {
      if (m.pecas) { cena.remove(m.pecas.grupo); m.pecas.liberar() }
      m.vila = vila; dePe = -1
      if (raizes) contato.tirar(raizes)
      raizes = null
      brotos = vila.pecas.flatMap(({ flora: f }, i) => (f && PE[f.sp] ? [{ i, marca: [f.x, f.z, PE[f.sp][0] * (f.k ?? 1), PE[f.sp][1]] }] : []))
      // The ground and the grass outlive the village, so the uniforms they hold are pointed at the new one instead of replaced.
      const daVila = { ...uni }
      m.pecas = criarMundoDePecas(vila.pecas, daVila)
      for (const k of ['uOcupa', 'uOrigem', 'uTamanho', 'uPecas']) (uni[k] ??= {}).value = daVila[k].value
      m.uni.uOnda.value = -9
      chao.moldar(vila)
      recorte.rio(vila.agua.margem)
      agua.moldar(vila.agua, vila.relevo)
      fumaca.moldar(bocasDe(vila))
      // Things that stand in the river: the two bridge piers and the feet of the arches, the wheel, the boats.
      const { x, z, id } = vila.ponte, roda = vila.pecas.find((p) => p.gira && Math.abs(p.gira.direcao[1]) < 0.1 && p.gira.centro[1] < 2)
      m.obstaculos = [...[-2.3, 0, 2.3].map((d) => ({ obra: id, e: [x + d, z - 1.4, d ? 0.8 : 1.25, d ? 0.8 : 1] })), ...(roda ? [{ obra: roda.obra, roda: true, e: [roda.gira.centro[0], roda.gira.centro[2] - 0.7, 1.9, 1.05] }] : []), ...vila.avulsas.filter((a) => a.tipo === 'barco').map((a) => ({ obra: a.id, e: [a.x, a.z - 1, 0.9, 0.62] })), ...vila.agua.rochas.map(({ x, z, r, i }) => ({ i, e: [x, z - r * 0.7, r * 1.9, 0.8] }))]
      cena.add(m.pecas.grupo)
    },
    cinza(v) { uni.uCinza.value = v ? 1 : 0 },
    // `pronta(id, i)` tells whether building `id`, or the loose piece `i`, already stands, so foam never shows around something that is not there yet.
    desenhar(camera, esconder, pronta, ja = false) {
      const px = (camera.top - camera.bottom) / renderer.domElement.height
      uni.uPixel.value = px
      // Far away fewer and larger leaves look the same and cost much less.
      const parte = Math.min(1, Math.max(0.3, 0.0135 / px)) * (pequeno ? 0.6 : 1)
      agua.espumar(m.obstaculos.filter((o) => pronta(o.obra, o.i)).map((o) => o.e))
      fumaca.atualizar(pronta, tempo.value, ja)
      m.pecas.ocupa.enviar(tempo.value, ja)
      chao.enviar(tempo.value)
      // One shadow map serves both the reflection and the picture.
      renderer.shadowMap.autoUpdate = false
      renderer.shadowMap.needsUpdate = true
      cena.updateMatrixWorld()
      encostar(pronta)
      uni.uFolhas.value = m.pecas.folhagem(parte, px)
      recorte.apontar(camera, agua.mirar(camera))
      m.pecas.recortar(recorte)
      agua.refletir(cena, camera, [chao.malha, chao.relva, fumaca.malha, poeira.malha, ...(sombraDeNuvem ? [sombraDeNuvem] : []), ...esconder])
      renderer.render(cena, camera)
    },
  }
  return m
}
