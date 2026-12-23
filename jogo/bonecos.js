// The villagers: shared parts, one instance per person. Everybody gets their own height, build, clothes, hair, hat and tool.
import * as THREE from 'three'
import { criarSorteio } from '../gerador/base.js'
import { acinzar } from '../cena/glsl.js'

const MAX = 32
const AMBAR = 0xf2a81d
const PELE = [0xf0cfae, 0xe3b48c, 0xc98f63, 0x9a6543, 0x74492f, 0xf5dcc4], CABELO = [0x3a2a1e, 0x6b4526, 0xa8743a, 0xd2a758, 0x8f8a84, 0x1f1a18, 0x9c4a26]
const TUNICA = [0x9a5652, 0x5f7f9c, 0x6f8a5c, 0xc79a4d, 0x8a6f9a, 0xb7a68a, 0x4f7f7a, 0xb9744a], CALCA = [0x5b4a3b, 0x6a6457, 0x4a5058, 0x7a6248], FERRO = 0x4a5055

const torno = (perfil, n = 12) => new THREE.LatheGeometry(perfil.map(([r, y]) => new THREE.Vector2(r, y)), n)
const caixa = (w, h, d) => new THREE.BoxGeometry(w, h, d)
const juntar = (gs) => {
  const pos = [], nor = []
  for (const g of gs) { const q = g.index ? g.toNonIndexed() : g; pos.push(...q.attributes.position.array); nor.push(...q.attributes.normal.array) }
  const r = new THREE.BufferGeometry()
  r.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); r.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3))
  return r
}
const esfera = (r, a = 14, b = 10, ...resto) => new THREE.SphereGeometry(r, a, b, ...resto)

// Parts are modelled around their own joint: [geometry, joint, colour or name of a colour in the outfit, optional: who wears it].
function pecas() {
  const QUADRIL = [0, 0.44, 0], PESCOCO = [0, 0.93, 0], OMBRO = (k) => [k * 0.205, 0.86, 0], PERNA = (k) => [k * 0.09, 0.44, 0]
  const perna = () => torno([[0, -0.3], [0.062, -0.3], [0.072, -0.12], [0.085, 0.02], [0, 0.04]], 8), bota = () => juntar([torno([[0, -0.44], [0.07, -0.44], [0.072, -0.4], [0.066, -0.24], [0.078, -0.23], [0, -0.22]], 8), caixa(0.115, 0.07, 0.13).translate(0, -0.405, 0.06)])
  const manga = () => torno([[0, -0.23], [0.052, -0.23], [0.058, -0.1], [0.072, 0], [0.05, 0.045], [0, 0.055]], 8), mao = () => juntar([torno([[0, -0.31], [0.035, -0.3], [0.036, -0.22], [0, -0.21]], 7), esfera(0.044, 8, 6).translate(0, -0.33, 0.01)])
  const naMao = (g) => g.translate(0, -0.34, 0.02), cabo = (c, r = 0.017) => new THREE.CylinderGeometry(r, r, c, 6).rotateX(Math.PI / 2).translate(0, 0, c / 2 - 0.08)
  const so = (campo, valor) => (v) => v[campo] === valor
  return {
    pernaE: [perna(), PERNA(-1), 'calca'], pernaD: [perna(), PERNA(1), 'calca'], botaE: [bota(), PERNA(-1), 0x4b3a2c], botaD: [bota(), PERNA(1), 0x4b3a2c],
    corpo: [torno([[0, 0], [0.13, 0], [0.155, 0.04], [0.138, 0.14], [0.152, 0.3], [0.165, 0.4], [0.12, 0.475], [0.05, 0.5], [0, 0.5]], 14).scale(1.12, 1, 0.86), QUADRIL, 'tunica'],
    saiote: [torno([[0.212, -0.17], [0.2, -0.16], [0.17, -0.02], [0.14, 0.09], [0.1, 0.1]], 14).scale(1.05, 1, 0.92), QUADRIL, 'tunica', so('saia', false)],
    saia: [torno([[0.265, -0.37], [0.25, -0.36], [0.2, -0.16], [0.145, 0.09], [0.1, 0.1]], 16).scale(1.05, 1, 0.95), QUADRIL, 'tunica', so('saia', true)],
    cinto: [juntar([torno([[0.147, 0.075], [0.158, 0.08], [0.158, 0.12], [0.147, 0.125]], 14).scale(1.12, 1, 0.9), caixa(0.05, 0.05, 0.02).translate(0, 0.1, 0.145)]), QUADRIL, 0x513a28],
    avental: [juntar([caixa(0.2, 0.24, 0.018).rotateX(-0.1).translate(0, 0.25, 0.142), caixa(0.24, 0.24, 0.018).rotateX(-0.16).translate(0, -0.02, 0.178)]), QUADRIL, 0xe6dcc6, so('avental', true)],
    gola: [torno([[0.05, 0.5], [0.085, 0.49], [0.105, 0.455], [0.075, 0.45]], 12), QUADRIL, 0xe8dfcc],
    cabeca: [juntar([esfera(0.135, 16, 12).scale(0.96, 1.08, 1).translate(0, 0.14, 0), esfera(0.026, 7, 6).translate(0, 0.13, 0.137), torno([[0.05, -0.03], [0.05, 0.04]], 8)]), PESCOCO, 'pele'],
    olhos: [juntar([-1, 1].map((k) => esfera(0.0155, 6, 5).translate(k * 0.05, 0.158, 0.122))), PESCOCO, 0x2a221d],
    cabelo: [juntar([esfera(0.148, 14, 8, 0, Math.PI * 2, 0, 1.75).rotateX(-0.42).translate(0, 0.152, -0.012)]), PESCOCO, 'cabelo', (v) => v.chapeu !== 'capuz'],
    trancas: [juntar([esfera(0.07, 9, 7).translate(0, 0.17, -0.15), torno([[0.001, -0.2], [0.028, -0.17], [0.034, -0.02], [0.02, 0.04]], 7).translate(0, 0.12, -0.15)]), PESCOCO, 'cabelo', (v) => v.saia && v.chapeu !== 'capuz'],
    barba: [esfera(0.105, 11, 8).scale(1, 1.05, 0.72).translate(0, 0.058, 0.066), PESCOCO, 'cabelo', so('barba', true)],
    capacete: [juntar([esfera(0.168, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.95, 1.06).translate(0, 0.17, 0), new THREE.TorusGeometry(0.166, 0.018, 6, 16, Math.PI).rotateY(Math.PI / 2).scale(1, 0.95, 1.06).translate(0, 0.172, 0), new THREE.CylinderGeometry(0.2, 0.2, 0.024, 18).scale(1, 1, 1.08).translate(0, 0.172, 0.03)]), PESCOCO, AMBAR, so('chapeu', 'capacete')],
    palha: [juntar([torno([[0.3, 0.165], [0.29, 0.185], [0.145, 0.215], [0.13, 0.3], [0.06, 0.325], [0, 0.327]], 18)]), PESCOCO, 0xd9b968, so('chapeu', 'palha')],
    fita: [torno([[0.147, 0.215], [0.141, 0.25]], 18), PESCOCO, 'calca', so('chapeu', 'palha')],
    boina: [esfera(0.17, 14, 8, 0, Math.PI * 2, 0, 1.75).scale(1.06, 0.5, 1.12).rotateX(-0.12).translate(0, 0.225, 0.004), PESCOCO, 'calca', so('chapeu', 'boina')],
    capuz: [juntar([esfera(0.168, 14, 9, 0, Math.PI * 2, 0, 1.9).rotateX(-0.75).translate(0, 0.142, -0.012), torno([[0.19, -0.075], [0.15, -0.01], [0.115, 0.05]], 14)]), PESCOCO, 'calca', so('chapeu', 'capuz')],
    bracoE: [manga(), OMBRO(-1), 'tunica'], bracoD: [manga(), OMBRO(1), 'tunica'], maoE: [mao(), OMBRO(-1), 'pele'], maoD: [mao(), OMBRO(1), 'pele'],
    cabo: [naMao(cabo(0.4)), OMBRO(1), 0x9a744c, (v) => v.ferramenta !== 'balde'],
    martelo: [naMao(juntar([caixa(0.06, 0.15, 0.07).translate(0, 0, 0.3), caixa(0.045, 0.05, 0.05).translate(0, 0.09, 0.3)])), OMBRO(1), FERRO, so('ferramenta', 'martelo')],
    machado: [naMao(juntar([caixa(0.025, 0.17, 0.09).translate(0, -0.05, 0.29), caixa(0.045, 0.06, 0.06).translate(0, 0.02, 0.29)])), OMBRO(1), FERRO, so('ferramenta', 'machado')],
    colher: [naMao(new THREE.ConeGeometry(0.075, 0.2, 3, 1).scale(1, 1, 0.16).rotateX(Math.PI / 2).translate(0, -0.02, 0.4)), OMBRO(1), 0x9aa2a6, so('ferramenta', 'colher')],
    balde: [naMao(torno([[0, -0.2], [0.075, -0.2], [0.1, -0.03], [0.088, -0.03], [0, -0.08]], 12)), OMBRO(1), 0x8d6b4a, so('ferramenta', 'balde')],
    mochila: [juntar([caixa(0.2, 0.22, 0.1).translate(0, 0.3, -0.18), torno([[0, -0.16], [0.045, -0.16], [0.045, 0.16], [0, 0.16]], 9).rotateZ(Math.PI / 2).translate(0, 0.44, -0.18)]), QUADRIL, 0x7d6043, so('mochila', true)],
  }
}
export function vestir(b) {
  if (b.tipo === 'voce') return { alto: 1.06, largo: 1.04, pele: PELE[1], cabelo: CABELO[1], tunica: 0x3f6f96, calca: 0x5b4a3b, saia: false, avental: false, barba: false, chapeu: 'capacete', ferramenta: 'martelo', mochila: true }
  const s = criarSorteio(b.id * 7919 + (b.tipo === 'vizinho' ? 5 : 11)), saia = s.chance(0.45), grisalho = s.chance(0.2)
  return {
    alto: s.entre(0.86, 1.1), largo: s.entre(0.9, 1.16), pele: s.um(PELE), cabelo: grisalho ? CABELO[4] : s.um(CABELO), tunica: s.um(TUNICA), calca: s.um(CALCA), saia, avental: s.chance(b.tipo === 'vizinho' ? 0.55 : 0.3), barba: !saia && s.chance(0.5),
    // Hired hands come dressed for work; neighbours come as they were at home.
    chapeu: b.tipo === 'contratado' ? s.um(['palha', 'palha', 'boina', 'capuz']) : s.um([null, 'boina', 'capuz', null, 'palha']), ferramenta: s.um(b.tipo === 'contratado' ? ['martelo', 'machado', 'colher', 'balde'] : ['martelo', 'balde', 'colher']), mochila: b.tipo === 'contratado' && s.chance(0.4),
  }
}

export function criarBonecos(uni) {
  const grupo = new THREE.Group(), silhueta = new THREE.Group()
  // A fine screen of dots instead of flat paint, so the wall still reads behind it.
  const vulto = new THREE.MeshBasicMaterial({ color: 0xf6c25c, depthFunc: THREE.GreaterDepth, depthWrite: false })
  vulto.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', 'if (fract((floor(gl_FragCoord.x) + floor(gl_FragCoord.y)) * 0.5) < 0.25) discard;') }
  const lista = Object.entries(pecas()).map(([nome, [geo, junta, cor, usa]]) => {
    const m = new THREE.InstancedMesh(geo, nome === 'capacete' ? new THREE.MeshLambertMaterial() : acinzar(new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }), uni), MAX)
    m.castShadow = m.receiveShadow = true
    m.frustumCulled = false
    m.renderOrder = 3
    m.setColorAt(0, new THREE.Color())
    grupo.add(m)
    // Seen through walls: the player only. Drawn after the walls and before the plants, so leaves simply cover it.
    const v = new THREE.InstancedMesh(geo, vulto, 1)
    v.instanceMatrix = m.instanceMatrix
    v.frustumCulled = false
    v.renderOrder = 1
    silhueta.add(v)
    return { nome, m, junta: new THREE.Vector3(...junta), cor, usa }
  })
  const base = new THREE.Matrix4(), parte = new THREE.Matrix4(), nada = new THREE.Matrix4().makeScale(0, 0, 0), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), t = new THREE.Vector3(), cor = new THREE.Color(), Y = new THREE.Vector3(0, 1, 0)

  function posar(gente, tempo, altura, festa) {
    // The player is always instance 0.
    const ordem = [...gente].sort((a, b) => (b.tipo === 'voce') - (a.tipo === 'voce')).slice(0, MAX)
    ordem.forEach((b, i) => {
      const v = (b.roupa ??= vestir(b))
      const passo = b.andou * 4.6, anda = (b.suave = (b.suave ?? 0) + ((b.andando ? 1 : 0) - (b.suave ?? 0)) * 0.25)
      const bate = (b.bate = (b.bate ?? 0) + ((b.trabalhando ? 1 : 0) - (b.bate ?? 0)) * 0.25)
      const golpe = Math.sin(tempo * 13 + b.id * 1.7), pulo = festa ? Math.abs(Math.sin(tempo * 5 + b.id * 0.9)) * 0.45 : 0, respira = Math.sin(tempo * 2.1 + b.id) * 0.012
      const cresce = Math.min(1, (tempo - b.nasceu) / 0.3 + 0.01), some = b.some === null ? 1 : Math.max(0.01, 1 - (tempo - b.some) / 0.35)
      const y = altura(b.x, b.z) + pulo + Math.abs(Math.sin(passo)) * 0.05 * anda, k = 1.36 * cresce * some
      base.compose(p.set(b.x, y, b.z), q.setFromAxisAngle(Y, b.ang), t.set(k * v.largo, k * v.alto, k * v.largo))
      const perna = Math.sin(passo) * (v.saia ? 0.42 : 0.72) * anda, tronco = bate * (0.13 + golpe * 0.07) + anda * 0.09 + respira, cabeca = -tronco * 0.4 + bate * 0.12
      const direito = festa ? -2.7 + Math.sin(tempo * 9 + b.id) * 0.25 : perna * 0.9 * (1 - bate) + bate * (-1.25 + golpe * 0.75), esquerdo = festa ? -2.7 - Math.sin(tempo * 9 + b.id) * 0.25 : -perna * 0.9 - bate * 0.55
      const giros = { pernaE: perna, botaE: perna, pernaD: -perna, botaD: -perna, bracoE: esquerdo, maoE: esquerdo }
      for (const n of ['bracoD', 'maoD', 'cabo', 'martelo', 'machado', 'colher', 'balde']) giros[n] = direito
      for (const n of ['corpo', 'cinto', 'avental', 'gola', 'mochila']) giros[n] = tronco
      for (const n of ['saia', 'saiote']) giros[n] = tronco * 0.4
      for (const n of ['cabeca', 'olhos', 'cabelo', 'trancas', 'barba', 'capacete', 'palha', 'fita', 'boina', 'capuz']) giros[n] = cabeca
      for (const { nome, m, junta, cor: c, usa } of lista) {
        if (usa && !usa(v)) { m.setMatrixAt(i, nada); continue }
        const g = giros[nome] ?? 0, abre = nome === 'bracoE' || nome === 'maoE' ? -0.13 : nome === 'bracoD' || nome === 'maoD' ? 0.13 : 0
        parte.makeRotationFromEuler(e.set(g, 0, abre)).setPosition(junta)
        // Shoulders and neck lean with the back.
        if (junta.y > 0.8) { parte.elements[13] += (Math.cos(tronco) - 1) * (junta.y - 0.44); parte.elements[14] += Math.sin(tronco) * (junta.y - 0.44) }
        m.setMatrixAt(i, parte.premultiply(base))
        m.setColorAt(i, cor.setHex(typeof c === 'string' ? v[c] : c))
      }
    })
    for (const { m } of lista) { m.count = ordem.length; m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true }
  }
  return { grupo, silhueta, posar }
}
