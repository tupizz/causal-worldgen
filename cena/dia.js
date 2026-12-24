// The light of the day, the same for the world, the village, the game, the villagers and the pictures taken of houses and plants.
// Whoever draws in colour takes its lamps from here, so nothing changes colour when a picture gives way to the model.
import * as THREE from 'three'
import { SOL } from './luz.js'

const APOIO = [1, 0.35, 0.6]
export const DIA = { sol: 0xffebcd, solForca: 0.98, apoio: 0xd6e4f7, apoioForca: 0.1, ceu: 0xcfe1f7, chao: 0xc9b283, ceuForca: 0.4 }
// What the sun leaves of a colour in its own shadow, for what is drawn by formula: ground, blades of grass, pictures of plants.
export const NA_SOMBRA = 'vec3(0.29, 0.36, 0.48)'

// The sun, a weak light from the other side and the sky, whose lower half is what the ground gives back. `lugar` moves them to `alvo`.
export function luzesDoDia() {
  const sol = new THREE.DirectionalLight(DIA.sol, Math.PI * DIA.solForca), apoio = new THREE.DirectionalLight(DIA.apoio, Math.PI * DIA.apoioForca)
  sol.position.copy(SOL).multiplyScalar(40)
  apoio.position.set(...APOIO)
  const ceu = new THREE.HemisphereLight(DIA.ceu, DIA.chao, Math.PI * DIA.ceuForca)
  return { sol, apoio, ceu, todas: [sol, sol.target, apoio, apoio.target, ceu], lugar(alvo, longe) { sol.target.position.copy(alvo); sol.position.copy(SOL).multiplyScalar(longe).add(alvo); apoio.target.position.copy(alvo); apoio.position.set(...APOIO).add(alvo) } }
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
`

// --- the picture as a whole ---
// Richer colour and a little more depth between light and shade, with white and black left where they were. It is worked out as
// each thing is painted on the screen, so it costs no pass of its own; what is painted into a picture first gets it only once.
const COR = 0.13, FUNDO_LUZ = 0.55, MEIO = 0.20
const REVELAR = /* glsl */ `vec3 CustomToneMapping( vec3 color ) {
	float luz = dot( color, vec3( 0.2126, 0.7152, 0.0722 ) ), k = min( luz, 1.0 );
	return max( mix( vec3( luz ), color, 1.0 + ${COR.toFixed(3)} * ( 1.0 - k ) ), 0.0 ) * ( 1.0 + ${FUNDO_LUZ.toFixed(3)} * ( k - ${MEIO.toFixed(3)} ) * ( 1.0 - k ) * ( 1.0 - k ) );
}`
// The same for a plain colour, for the background behind what is drawn.
export function revelada(hex) {
  const c = new THREE.Color(hex), luz = c.r * 0.2126 + c.g * 0.7152 + c.b * 0.0722, k = 1 + FUNDO_LUZ * (luz - MEIO) * (1 - luz) ** 2, cor = 1 + COR * (1 - luz)
  return c.setRGB(...[c.r, c.g, c.b].map((v) => Math.max(0, luz + (v - luz) * cor) * k))
}
export function revelar(renderer) { prepararDia(); renderer.toneMapping = THREE.CustomToneMapping }

// --- the edge of a shadow ---
// Sharp where a thing touches the ground and softer the further away it is, as the sun is a disc and not a point: the edge widens
// `ABRE` metres for each metre between the two, up to what is thrown from `ALTO` metres. The real sun gives 0.009, too little to
// see from this high.
const ABRE = 0.035, ALTO = 8
// Three.js has one free number for this, `radius`, and the shader needs two: how many metres deep the map is goes in the whole part,
// and the widest edge, in parts of the map, in the rest.
export function amaciar(sol) { const c = sol.shadow.camera; sol.shadow.radius = Math.round(c.far - c.near) + Math.min(0.9, (ALTO * ABRE) / (c.right - c.left)) }
// Three.js reads the map 17 times for every point. Here six readings tell the points that are all in the sun or all in the shade,
// which are nearly all of them, and only the edges are read again. Two of the six stay close by, or a rope casts a broken shadow.
// Each reading is written out with its numbers already worked out: a loop whose length the card finds out by itself cost a third more.
const SONDAS = ['vec2( 0.0 )', 'f * 1.7 * ponto', 'f * - 1.7 * ponto', 'e * busca', '( e * - 0.4 + f * 0.7 ) * busca', '( e * - 0.3 - f * 0.5 ) * busca'], LEITURAS = 8
const sondar = SONDAS.map((d, i) => `z = unpackRGBAToDepth( texture2D( shadowMap, shadowCoord.xy + ${d} ) ); tapa = step( z + ${i < 3 ? '0.02' : '0.12'} / fundura, shadowCoord.z ); soma += z * tapa; tampa += tapa;`).join('\n\t\t\t')
const espalhar = Array.from({ length: LEITURAS }, (_, i) => { const r = Math.sqrt((i + 0.5) / LEITURAS), g = i * 2.39996; return `step( z, unpackRGBAToDepth( texture2D( shadowMap, shadowCoord.xy + e * ${(r * Math.cos(g)).toFixed(4)} + f * ${(r * Math.sin(g)).toFixed(4)} ) ) )` }).join('\n\t\t\t\t\t+ ')
export function prepararDia() {
  const s = THREE.ShaderChunk.shadowmap_pars_fragment, a = s.indexOf('#if defined( SHADOWMAP_TYPE_PCF )'), b = s.indexOf('#elif defined( SHADOWMAP_TYPE_PCF_SOFT )')
  if (s.includes('BORDA_DO_DIA')) return
  if (a < 0 || b < 0) throw new Error('three.js changed how it reads shadows: update cena/dia.js')
  THREE.ShaderChunk.tonemapping_pars_fragment = THREE.ShaderChunk.tonemapping_pars_fragment.replace('vec3 CustomToneMapping( vec3 color ) { return color; }', REVELAR)
  THREE.ShaderChunk.shadowmap_pars_fragment = s.slice(0, a) + /* glsl */ `#if defined( SHADOWMAP_TYPE_PCF ) // BORDA_DO_DIA

			float ponto = 1.0 / shadowMapSize.x, fundura = floor( shadowRadius ), busca = clamp( fract( shadowRadius ), 2.0 * ponto, 24.0 * ponto );
			float giro = 6.2832 * fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( 0.06711056, 0.00583715 ) ) ) );
			vec2 e = vec2( cos( giro ), sin( giro ) ), f = vec2( - e.y, e.x );
			float tampa = 0.0, soma = 0.0, z, tapa;
			${sondar}
			if ( tampa > ${SONDAS.length - 0.5} ) shadow = 0.0;
			else if ( tampa > 0.5 ) {
				float longe = shadowCoord.z - soma / tampa, largo = clamp( longe * fundura * ${(1 / ALTO).toFixed(4)} * fract( shadowRadius ), 2.0 * ponto, busca );
				// A wide edge reads the map away from the point, where the ground itself may stand nearer the sun: it is given that much room.
				z = shadowCoord.z - longe * 0.04; e *= largo; f *= largo;
				shadow = ${(1 / LEITURAS).toFixed(4)} * ( ${espalhar} );
			}

		` + s.slice(b)
}
