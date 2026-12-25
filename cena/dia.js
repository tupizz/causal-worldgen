// The light of the day, the same for the world, the village, the game, the villagers and the pictures taken of houses and plants.
// Whoever draws in colour takes its lamps from here, so nothing changes colour when a picture gives way to the model.
import * as THREE from 'three'
import { SOL } from './luz.js'
import { rumoDoSol, forcaDaSombra, seguir } from './sol.js'
import { noiteEm } from '../engine/hora.js'

const APOIO = [1, 0.35, 0.6]
// The lamps of each part of the day. `luz` and `sombra` are for what is drawn by formula: the light in the open, and what is left of it
// in the shade. `agua` is the light on water, which stays blue at any hour, `ar` the far haze and `cor` how rich the colours are.
const PARTES = {
  dia: { sol: 0xffebcd, solForca: 0.98, apoio: 0xd6e4f7, apoioForca: 0.1, ceu: 0xcfe1f7, chao: 0xc9b283, ceuForca: 0.4, cor: 0.13, luz: [1, 1, 1], sombra: [0.29, 0.36, 0.48], agua: [1, 1, 1], ar: [0.58, 0.72, 0.84], nuvem: [1, 1, 1] },
  amanhecer: { sol: 0xffc49a, solForca: 1.05, apoio: 0xc9cff2, apoioForca: 0.1, ceu: 0xb4c4ee, chao: 0xb09a94, ceuForca: 0.38, cor: 0.13, luz: [1.0, 0.84, 0.72], sombra: [0.27, 0.36, 0.60], agua: [0.93, 0.92, 0.96], ar: [0.86, 0.74, 0.76], nuvem: [1.02, 0.88, 0.84] },
  dourada: { sol: 0xffb365, solForca: 1.2, apoio: 0xb9c6f0, apoioForca: 0.1, ceu: 0xb7c6ec, chao: 0xc79a62, ceuForca: 0.34, cor: 0.13, luz: [1.10, 0.86, 0.60], sombra: [0.24, 0.32, 0.56], agua: [0.90, 0.94, 0.97], ar: [0.92, 0.76, 0.58], nuvem: [1.06, 0.90, 0.74] },
  noite: { sol: 0xa9c0f0, solForca: 0.34, apoio: 0x7f93c8, apoioForca: 0.05, ceu: 0x7389c4, chao: 0x4a5068, ceuForca: 0.24, cor: -0.45, luz: [0.135, 0.175, 0.30], sombra: [0.36, 0.42, 0.52], agua: [0.13, 0.22, 0.42], ar: [0.07, 0.10, 0.19], nuvem: [0.17, 0.20, 0.27] },
}
// The same for the ground of the village, where it is always day.
export const NA_SOMBRA = `vec3(${PARTES.dia.sombra.map((v) => v.toFixed(3)).join(', ')})`
const linear = (v) => (typeof v === 'number' && v > 255 ? new THREE.Color(v).toArray() : v)
for (const p of Object.values(PARTES)) for (const k in p) p[k] = linear(p[k])
const QUANDO = [[4.2, 'noite'], [5.9, 'amanhecer'], [6.6, 'amanhecer'], [8.6, 'dia'], [15.6, 'dia'], [17.6, 'dourada'], [18.5, 'dourada'], [20.4, 'noite']]
const NOMES = Object.keys(PARTES.dia), CURVAS = Object.fromEntries(NOMES.map((k) => [k, QUANDO.map(([h, p]) => [h, PARTES[p][k]])]))
const LAMPADAS = [[5, 1], [6.8, 0], [17.6, 0], [19.8, 1]]

// The light at this moment, for every page: eleven in the morning unless `porHora` says otherwise, as only the endless world does.
// The shaders hold these same objects, so a change reaches all of them. `uLume`: how much the lamps show, and how far into the night it is. `uFirme`: how much of the shadows shows.
export const agora = { hora: 11, firme: 1 } // `firme`: how much of the shadows shows
export const LUZES = { uLuz: { value: new THREE.Vector3() }, uNaSombra: { value: new THREE.Vector3() }, uLuzAgua: { value: new THREE.Vector3() }, uCorDoAr: { value: new THREE.Vector3() }, uLuzNuvem: { value: new THREE.Vector3() }, uLume: { value: new THREE.Vector2() }, uFirme: { value: 1 } }
// What the sun leaves of a colour in its own shadow is `uNaSombra`: ground, blades of grass, pictures of plants.
export const LUZ_DA_HORA = /* glsl */ `
  uniform vec3 uLuz, uNaSombra; uniform vec2 uLume;
  // The lamps of a house are out between two moments of the night, \`h\`, each from 0 to 1.
  float aceso(vec2 h) { return uLume.x * (1.0 - step(h.x, uLume.y) * step(uLume.y, h.y)); }
`
// Puts every shader and `SOL` at hour `h`. Whoever has lamps of its own dresses them after with `vestir`.
export function porHora(h) {
  for (const k of NOMES) agora[k] = seguir(CURVAS[k], h)
  agora.hora = h; LUZES.uFirme.value = agora.firme = forcaDaSombra(h)
  SOL.fromArray(rumoDoSol(h))
  for (const [u, k] of [['uLuz', 'luz'], ['uNaSombra', 'sombra'], ['uLuzAgua', 'agua'], ['uCorDoAr', 'ar'], ['uLuzNuvem', 'nuvem']]) LUZES[u].value.fromArray(agora[k])
  LUZES.uLume.value.set(seguir(LAMPADAS, h), noiteEm(h))
}
porHora(11)

// The sun, a weak light from the other side and the sky, whose lower half is what the ground gives back. `lugar` moves them to `alvo`,
// `vestir` gives them the colours of this moment.
export function luzesDoDia() {
  const sol = new THREE.DirectionalLight(), apoio = new THREE.DirectionalLight(), ceu = new THREE.HemisphereLight()
  const l = {
    sol, apoio, ceu, todas: [sol, sol.target, apoio, apoio.target, ceu],
    lugar(alvo, longe) { sol.target.position.copy(alvo); sol.position.copy(SOL).multiplyScalar(longe).add(alvo); apoio.target.position.copy(alvo); apoio.position.set(...APOIO).add(alvo) },
    vestir() {
      sol.color.fromArray(agora.sol); sol.intensity = Math.PI * agora.solForca; sol.shadow.intensity = agora.firme
      apoio.color.fromArray(agora.apoio); apoio.intensity = Math.PI * agora.apoioForca
      ceu.color.fromArray(agora.ceu); ceu.groundColor.fromArray(agora.chao); ceu.intensity = Math.PI * agora.ceuForca
    },
  }
  l.vestir(); l.lugar(new THREE.Vector3(), 40)
  return l
}

// The lamps of a scene as large as a village, `alcance` metres to each side.
export function iluminarDia(cena, alcance, mapa = 4096) {
  prepararDia()
  const { sol, todas } = luzesDoDia(), c = sol.shadow.camera
  sol.castShadow = true
  sol.shadow.mapSize.set(mapa, mapa)
  c.left = c.bottom = -alcance; c.right = c.top = alcance; c.near = 1; c.far = 80
  sol.shadow.bias = -0.0004; sol.shadow.normalBias = 0.02
  amaciar(sol)
  cena.add(...todas)
  return sol
}

// What reaches a wall from all round: less in tight places, and near the ground the warm light the ground gives back.
export const EM_VOLTA = /* glsl */ `
  vec3 emVolta(float aberto, float altura) { return aberto * mix(0.45, 1.0, smoothstep(0.35, 1.0, aberto)) * mix(vec3(1.02, 0.86, 0.66), vec3(1.0), smoothstep(0.0, 1.6, altura)); }
  // The foot of a wall: the corner it makes with the ground sees half the sky, and that is gone a hand further up.
  float rodape(float altura, float deitada) { return 1.0 - 0.42 * exp(-max(altura, 0.0) * 6.0) * (1.0 - abs(deitada)); }
`

// --- the picture as a whole ---
// Richer colour and a little more depth between light and shade, with white and black left where they were. It is worked out as
// each thing is painted on the screen, so it costs no pass of its own; what is painted into a picture first gets it only once.
// How rich is `cor` above, which changes with the hour: it travels in the one number Three.js has for this, the exposure.
const FUNDO_LUZ = 0.55, MEIO = 0.20
const REVELAR = /* glsl */ `vec3 CustomToneMapping( vec3 color ) {
	float luz = dot( color, vec3( 0.2126, 0.7152, 0.0722 ) ), k = min( luz, 1.0 );
	return max( mix( vec3( luz ), color, 1.0 + toneMappingExposure * ( 1.0 - k ) ), 0.0 ) * ( 1.0 + ${FUNDO_LUZ.toFixed(3)} * ( k - ${MEIO.toFixed(3)} ) * ( 1.0 - k ) * ( 1.0 - k ) );
}`
// The same for a plain colour, for the background behind what is drawn.
export function revelada(hex) {
  const c = new THREE.Color(hex), luz = c.r * 0.2126 + c.g * 0.7152 + c.b * 0.0722, k = 1 + FUNDO_LUZ * (luz - MEIO) * (1 - luz) ** 2, cor = 1 + agora.cor * (1 - luz)
  return c.setRGB(...[c.r, c.g, c.b].map((v) => Math.max(0, luz + (v - luz) * cor) * k))
}
export function revelar(renderer) { prepararDia(); renderer.toneMapping = THREE.CustomToneMapping; renderer.toneMappingExposure = agora.cor }

// --- the edge of a shadow ---
// Sharp where a thing touches the ground and softer further away, as the sun is a disc and not a point. The card itself compares
// four neighbouring parts of the map in one reading, so the readings below weigh every part of the map under them, with none
// skipped and nothing left to chance: a rope casts a whole line and a crown keeps the flecks of sun between its leaves.
// An edge is half way to its widest, `LARGO` metres to each side, when what casts it is `LONGE[0]` metres off, and there at `LONGE[1]`.
const LONGE = [0.8, 2.8], LARGO = 0.09
// Three.js has one free number for this, `radius`, and the shader needs two: how many metres deep the map is goes in the whole
// part, and how much of the wide edge this map can show goes in the rest. Seen from far off a part of the map is wide enough alone.
export function amaciar(sol) {
  const c = sol.shadow.camera, parte = (c.right - c.left) / sol.shadow.mapSize.x
  sol.shadow.radius = Math.round(c.far - c.near) + Math.max(0, Math.min(0.99, (LARGO / (2.5 * parte) - 0.6) / 0.4))
  // Three.js does this itself when it makes the map, which here is made before it asks.
  c.updateProjectionMatrix()
  if (!sol.shadow.map) guardarFundura(sol.shadow)
}
// The card only compares on its own in a depth texture. Three.js paints one, but hands the lights the coloured picture next to it.
// This gives the painter the picture and everyone else the depth: the painter asks for `getFrameExtents` just before it starts
// and for `getFrustum` once the target is set up.
function guardarFundura(sombra) {
  const { x, y } = sombra.mapSize, fundo = new THREE.DepthTexture(x, y, THREE.UnsignedIntType), alvo = new THREE.WebGLRenderTarget(x, y, { format: THREE.RedFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthTexture: fundo }) // nobody reads the picture, so it is as small as one can be
  fundo.compareFunction = THREE.LessEqualCompare
  fundo.minFilter = fundo.magFilter = THREE.LinearFilter
  let pintando = false
  const { getFrameExtents, getFrustum } = sombra
  sombra.getFrameExtents = function () { pintando = true; return getFrameExtents.call(this) }
  sombra.getFrustum = function () { pintando = false; return getFrustum.call(this) }
  Object.defineProperty(alvo, 'texture', { get: () => (pintando ? alvo.textures[0] : fundo) })
  sombra.map = alvo
}
// A smooth edge 3, 5 or 7 parts of the map wide out of 2, 3 or 4 readings each way: where each one falls and what it weighs, by how
// far the point is into its part of the map (I. Castaño, "Shadow Mapping Summary"). Written out, as a loop costs a third more.
const FILTROS = {
  3: { soma: 16, peso: ['3.0 - 2.0 * d', '1.0 + 2.0 * d'], onde: ['( 2.0 - d ) / p0 - 1.0', 'd / p1 + 1.0'] },
  5: { soma: 144, peso: ['4.0 - 3.0 * d', 'vec2( 7.0 )', '1.0 + 3.0 * d'], onde: ['( 3.0 - 2.0 * d ) / p0 - 2.0', '( 3.0 + d ) / p1', 'd / p2 + 2.0'] },
  7: { soma: 2704, peso: ['5.0 * d - 6.0', '11.0 * d - 28.0', '- 11.0 * d - 17.0', '- 5.0 * d - 1.0'], onde: ['( 4.0 * d - 5.0 ) / p0 - 3.0', '( 4.0 * d - 16.0 ) / p1 - 1.0', '( - 7.0 * d - 5.0 ) / p2 + 1.0', '- d / p3 + 3.0'] },
}
const medir = (n) => FILTROS[n].peso.map((p, i) => `vec2 p${i} = ${p}, u${i} = ( ${FILTROS[n].onde[i]} ) * ponto;`).join(' ')
const ler = (n, z) => `( ${FILTROS[n].peso.flatMap((_, j) => FILTROS[n].peso.map((_, i) => `p${i}.x * p${j}.y * textureLod( shadowMap, vec3( base + vec2( u${i}.x, u${j}.y ), ${z(i, j)} ), 0.0 )`)).join('\n\t\t\t\t\t+ ')} ) * ${(1 / FILTROS[n].soma).toFixed(8)}`
// How much of what covers a point is far off: four readings around it, each asking about its own distance, the same on the whole
// for each row and each column.
const distante = [[-1.3, -1.3, 0], [1.3, -1.3, 1], [-1.3, 1.3, 1], [1.3, 1.3, 0]].map(([x, y, l]) => `textureLod( shadowMap, vec3( shadowCoord.xy + vec2( ${x.toFixed(1)}, ${y.toFixed(1)} ) * ponto, z - ${LONGE[l].toFixed(2)} * metro ), 0.0 )`).join('\n\t\t\t\t\t+ ')
export function prepararDia() {
  const s = THREE.ShaderChunk.shadowmap_pars_fragment, a = s.indexOf('#if defined( SHADOWMAP_TYPE_PCF )'), b = s.indexOf('#elif defined( SHADOWMAP_TYPE_PCF_SOFT )')
  if (s.includes('BORDA_DO_DIA')) return
  const MAPA = 'uniform sampler2D directionalShadowMap', LER = 'float getShadow( sampler2D shadowMap'
  if (a < 0 || b < 0 || !s.includes(MAPA) || !s.includes(LER)) throw new Error('three.js changed how it reads shadows: update cena/dia.js')
  THREE.ShaderChunk.tonemapping_pars_fragment = THREE.ShaderChunk.tonemapping_pars_fragment.replace('vec3 CustomToneMapping( vec3 color ) { return color; }', REVELAR)
  THREE.ShaderChunk.shadowmap_pars_fragment = (s.slice(0, a) + /* glsl */ `#if defined( SHADOWMAP_TYPE_PCF ) // BORDA_DO_DIA

			vec2 ponto = 1.0 / shadowMapSize, d = shadowCoord.xy * shadowMapSize + 0.5, base = floor( d );
			float metro = 1.0 / floor( shadowRadius ), macio = fract( shadowRadius ), z = shadowCoord.z;
			d -= base; base = ( base - 0.5 ) * ponto;
			if ( macio > 0.0 ) {
				${medir(5)}
				shadow = ${ler(5, () => 'z')};
				// Nearly every point is all in the sun or all in the shade, and is done here. Only an edge asks how far off what covers it is.
				if ( shadow > 0.002 && shadow < 0.998 )
					macio *= clamp( ( 1.0 - 0.25 * ( ${distante} ) ) / ( 1.0 - shadow ), 0.001, 1.0 );
				else macio = - 1.0;
			}
			if ( macio >= 0.0 ) {
				float largo = shadow;
				{ ${medir(3)}
				shadow = ${ler(3, () => 'z')}; }
				if ( macio > 0.0 ) {
					// A rope may be a single part of the map wide: the sharpest reading alone would show it as beads on a string.
					shadow = 0.5 * ( shadow + largo );
					// A fine map needs more of itself to make an edge as wide. What casts it is far off, so the point can be lifted clear of its own surface.
					if ( macio > 0.02 && fract( shadowRadius ) > 0.98 ) { ${medir(7)}
					largo = smoothstep( 0.03, 0.97, ${ler(7, () => 'z - 0.1 * metro')} ); }
					shadow = mix( shadow, largo, macio );
				}
			}

		` + s.slice(b)).replace(MAPA, 'uniform sampler2DShadow directionalShadowMap').replace(LER, 'float getShadow( sampler2DShadow shadowMap')
}
