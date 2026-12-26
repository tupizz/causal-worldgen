// The villagers: each one a single soft mesh of their own on a shared skeleton. All of one level of detail are drawn at once,
// their bones travelling in a texture. Who they are comes from `gente/aparencia.js`, how they move from `gente/passo.js` and `gente/gestos.js`.
import * as THREE from 'three'
import { acinzar } from '../cena/glsl.js'
import { vestir } from './gente/aparencia.js'
import { malhaDe } from './gente/malha.js'
import { LUZ_PELE } from '../cena/luz-que-entra.js'
import { O, NB, ESCALA, medidas } from './gente/corpo.js'
import { novoEstado, animar, sondar } from './gente/animar.js'

export { vestir }

const MAX = 48
// Room for one person at each level of detail, and the size of a metre on screen where each level gives way.
const CABE = [[6144, 10000], [3072, 5200], [1280, 2000]], TROCA = [0.0165, 0.046]

const OSSOS = `
  uniform highp sampler2D uOssos; attribute float pessoa; // whose bones, and above 64 whether this is skin, and thin skin above 128
  attribute vec3 osso; attribute vec3 peso;
  mat4 ossoDe(float i) { int x = int(i) * 3, y = int(pessoa) & 63; return transpose(mat4(texelFetch(uOssos, ivec2(x, y), 0), texelFetch(uOssos, ivec2(x + 1, y), 0), texelFetch(uOssos, ivec2(x + 2, y), 0), vec4(0.0, 0.0, 0.0, 1.0))); }
`
function ossudo(mat, textura, uni, sombra) {
  const antes = mat.onBeforeCompile, chave = mat.customProgramCacheKey()
  mat.onBeforeCompile = (s, r) => {
    antes.call(mat, s, r)
    s.uniforms.uOssos = textura; if (sombra) s.uniforms.uSolB = uni.uSol
    s.vertexShader = OSSOS + (sombra ? 'uniform vec3 uSolB;\n' : '') + s.vertexShader.replace('void main() {', 'void main() {\nmat4 doOsso = ossoDe(osso.x) * peso.x + ossoDe(osso.y) * peso.y + ossoDe(osso.z) * peso.z;')
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nobjectNormal = mat3(doOsso) * objectNormal;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed = (doOsso * vec4(transformed, 1.0)).xyz;')
      // People look up their shade a little towards the sun, or every fold shades itself in trembling stripes.
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\n' + (sombra ? '#ifdef USE_SHADOWMAP\nworldPosition.xyz += uSolB * 0.13;\n#endif' : ''))
    if (sombra) {
      s.vertexShader = 'varying vec2 vCarne;\n' + s.vertexShader.replace('#include <color_vertex>', '#include <color_vertex>\nvCarne = vec2(mod(floor(pessoa / 64.0), 2.0), step(128.0, pessoa));')
      s.fragmentShader = s.fragmentShader.replace('#include <lights_lambert_pars_fragment>', LUZ_PELE)
    }
  }
  mat.customProgramCacheKey = () => `osso-${sombra ? 1 : 0}-${chave}`
  return mat
}

// One level of detail: a big mesh with a fixed room for each person.
function criarNivel(nivel, uni) {
  const [V, T] = CABE[nivel], linhas = MAX + 1, dados = new Float32Array(NB * 12 * linhas), textura = new THREE.DataTexture(dados, NB * 3, linhas, THREE.RGBAFormat, THREE.FloatType), uOssos = { value: textura }
  const mat = ossudo(acinzar(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), uni), uOssos, uni, true)
  const vulto = new THREE.MeshBasicMaterial({ color: 0xf6c25c, depthFunc: THREE.GreaterDepth, depthWrite: false })
  // A fine screen of dots instead of flat paint, so the wall still reads behind it.
  vulto.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', 'if (fract((floor(gl_FragCoord.x) + floor(gl_FragCoord.y)) * 0.5) < 0.25) discard;') }
  ossudo(vulto, uOssos, uni, false)
  const malha = new THREE.Mesh(new THREE.BufferGeometry(), mat), sombra = new THREE.Mesh(new THREE.BufferGeometry(), vulto)
  malha.castShadow = malha.receiveShadow = true; malha.frustumCulled = sombra.frustumCulled = false; malha.renderOrder = 3; sombra.renderOrder = 1; malha.visible = sombra.visible = false
  malha.customDepthMaterial = ossudo(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide }), uOssos, uni, false)
  const lugares = Array.from({ length: MAX }, () => ({ dono: null, chave: '', visto: -1 }))
  let attr = null, versoes = 0, assinatura = ''
  function alocar() {
    const g = malha.geometry, a = (nome, T, n, norm) => { const q = new THREE.BufferAttribute(new T(V * MAX * n), n, norm); q.setUsage(THREE.DynamicDrawUsage); g.setAttribute(nome, q); return q }
    attr = { position: a('position', Float32Array, 3), normal: a('normal', Int8Array, 3, true), color: a('color', Uint16Array, 3, true), osso: a('osso', Uint8Array, 3), peso: a('peso', Uint8Array, 3, true), pessoa: a('pessoa', Uint8Array, 1) }
    attr.index = new THREE.BufferAttribute(new Uint32Array(T * 3 * MAX), 1); attr.index.setUsage(THREE.DynamicDrawUsage); g.setIndex(attr.index)
    for (const [n, q] of Object.entries(attr)) if (n !== 'index') sombra.geometry.setAttribute(n, q)
    sombra.geometry.setIndex(attr.index); sombra.geometry.setDrawRange(0, 0)
  }
  function gravar(i, f) {
    if (!attr) alocar()
    if (f.n > V || f.idx.length > T * 3) throw new Error(`pessoa grande demais para o nível ${nivel}: ${f.n} cantos, ${f.idx.length / 3} faces`)
    const de = i * V
    attr.position.array.set(f.pos, de * 3)
    for (let k = 0; k < f.n * 3; k++) { attr.normal.array[de * 3 + k] = Math.round(f.nor[k] * 127); attr.color.array[de * 3 + k] = Math.round(f.cor[k] * 65535); attr.osso.array[de * 3 + k] = f.osso[k]; attr.peso.array[de * 3 + k] = Math.round(f.peso[k] * 255) }
    // The three weights must add up to exactly one: a part in 255 short moves a corner by metres far from the origin.
    for (let k = de * 3; k < (de + f.n) * 3; k += 3) { const p = attr.peso.array, resto = 255 - p[k] - p[k + 1] - p[k + 2], m = p[k] >= p[k + 1] && p[k] >= p[k + 2] ? k : p[k + 1] >= p[k + 2] ? k + 1 : k + 2; p[m] += resto }
    for (let k = 0; k < f.n; k++) attr.pessoa.array[de + k] = i | (f.carne[k] << 6)
    lugares[i].faces = f.idx.map((k) => de + k); lugares[i].versao = ++versoes
    for (const [n, a] of Object.entries(attr)) if (n !== 'index') { a.addUpdateRange(i * V * a.itemSize, f.n * a.itemSize); a.needsUpdate = true }
  }
  // The faces of whoever is here this frame, one after another, so the card never works through empty room. Returns the player's.
  function juntar(quadro) {
    if (!attr) return 0
    const aqui = lugares.filter((l) => l.faces && l.visto === quadro), nova = aqui.map((l) => l.versao).join()
    const jogador = aqui[0] && aqui[0] === lugares[0] && lugares[0].dono?.tipo === 'voce' ? lugares[0].faces.length : 0
    if (nova !== assinatura) {
      assinatura = nova
      let n = 0
      for (const l of aqui) { attr.index.array.set(l.faces, n); n += l.faces.length }
      malha.geometry.setDrawRange(0, n); attr.index.clearUpdateRanges(); attr.index.addUpdateRange(0, n); attr.index.needsUpdate = true
    }
    return jogador
  }
  return { nivel, malha, sombra, textura, dados, lugares, gravar, juntar, V, T, donos: new Map() }
}

export function criarBonecos(uni) {
  const grupo = new THREE.Group(), silhueta = new THREE.Group(), niveis = [0, 1, 2].map((n) => criarNivel(n, uni))
  for (const n of niveis) { grupo.add(n.malha); silhueta.add(n.sombra) }
  let quadro = 0
  const origem = [0, 0]

  // The room of somebody at one level: their own if they still have it, else the one unused for longest. The player keeps the first.
  function lugarDe(n, b) {
    let i = n.donos.get(b)
    if (i !== undefined && n.lugares[i].dono === b) return i
    if (b.tipo === 'voce') i = 0
    else { i = -1; for (let k = 1; k < MAX; k++) if (n.lugares[k].visto < quadro && (i < 0 || n.lugares[k].visto < n.lugares[i].visto)) i = k }
    if (i < 0) return -1
    const l = n.lugares[i]
    if (l.dono) n.donos.delete(l.dono)
    l.dono = b; l.chave = ''; l.faces = null; n.donos.set(b, i)
    return i
  }

  function posar(gente, tempo, altura, festa) {
    quadro++
    // The player is always first.
    const ordem = gente.length > MAX || gente.some((b, i) => i && b.tipo === 'voce') ? [...gente].sort((a, b) => (b.tipo === 'voce') - (a.tipo === 'voce')).slice(0, MAX) : gente
    const px = uni.uPixel?.value ?? 0.01, n = niveis[px < TROCA[0] ? 0 : px < TROCA[1] ? 1 : 2]
    if (ordem.length && (Math.abs(ordem[0].x - origem[0]) > 96 || Math.abs(ordem[0].z - origem[1]) > 96)) { origem[0] = Math.round(ordem[0].x / 64) * 64; origem[1] = Math.round(ordem[0].z / 64) * 64 }
    const inicio = performance.now()
    let novos = 0, algum = false
    for (const b of ordem) {
      const r = (b.roupa ??= vestir(b))
      let e = b.boneco
      if (!e || e.r !== r) e = b.boneco = novoEstado(r, medidas(r))
      const quer = animar(e, b, tempo, altura, festa)
      const i = lugarDe(n, b)
      if (i < 0) continue
      const l = n.lugares[i]
      if (l.chave !== quer.chave || l.r !== r) {
        // Building a body takes a moment: a few per frame, so nobody makes the picture stutter.
        if (novos > 1 && performance.now() - inicio > 5) { l.visto = quadro; continue }
        const malha = malhaDe(r, n.nivel, quer, b.malhas?.[n.nivel])
        n.gravar(i, malha); l.partes = malha.partes; l.chave = quer.chave; l.r = r; novos++
      }
      l.visto = quadro; algum = true
      const cresce = Math.min(1, (tempo - (b.nasceu ?? -10)) / 0.3 + 0.01), some = b.some == null ? 1 : Math.max(0.01, 1 - (tempo - b.some) / 0.35)
      e.gravar(n.dados, i * NB * 12, ESCALA * r.alto * cresce * some, origem)
    }
    for (const q of niveis) {
      const este = q === n && algum, jogador = este ? q.juntar(quadro) : 0
      q.malha.visible = este; q.sombra.visible = jogador > 0
      if (!este) continue
      q.malha.position.set(origem[0], 0, origem[1]); q.sombra.position.copy(q.malha.position)
      q.sombra.geometry.setDrawRange(0, jogador)
      q.textura.needsUpdate = true
    }
  }
  // Where somebody's joints, feet, hands and tool are in the world: the checks read this.
  const sonda = (b) => (b.boneco ? sondar(b.boneco) : null)
  // Somebody's mesh as the graphics card will draw it, worked out from the very same buffers, for the checks of the cloth.
  function pele(b) {
    const n = niveis.find((q) => q.malha.visible), i = n?.donos.get(b)
    if (i === undefined) return null
    const a = n.malha.geometry.attributes, de = i * n.V, faces = [], usados = new Map(), antes = [], depois = [], foras = [], todas = n.lugares[i].faces ?? []
    for (let k = 0; k < todas.length; k += 3) {
      const t = [todas[k], todas[k + 1], todas[k + 2]]
      if (t[0] === t[1]) continue
      faces.push(t.map((v) => {
        let w = usados.get(v)
        if (w !== undefined) return w
        const p = [a.position.array[v * 3], a.position.array[v * 3 + 1], a.position.array[v * 3 + 2]], m = new Float64Array(12)
        for (let q = 0; q < 3; q++) { const o = i * NB * 12 + a.osso.array[v * 3 + q] * 12, peso = a.peso.array[v * 3 + q] / 255; for (let e = 0; e < 12; e++) m[e] += n.dados[o + e] * peso }
        w = antes.length; usados.set(v, w); antes.push(p)
        depois.push([0, 4, 8].map((l, e) => m[l] * p[0] + m[l + 1] * p[1] + m[l + 2] * p[2] + m[l + 3] + (e === 0 ? origem[0] : e === 2 ? origem[1] : 0)))
        // The way out from the body, as it was built, carried along by the same bones.
        foras.push([0, 4, 8].map((l) => m[l] * p[0] + m[l + 2] * p[2]))
        return w
      }))
    }
    const partes = Object.fromEntries(Object.entries(n.lugares[i].partes ?? {}).map(([nome, l]) => [nome, l.map((v) => usados.get(de + v)).filter((v) => v !== undefined)]))
    return { antes, depois, foras, faces, partes, escala: b.boneco.k }
  }
  return { grupo, silhueta, posar, sonda, pele }
}
