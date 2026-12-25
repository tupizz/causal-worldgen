// Light that goes into things and comes out somewhere else. All of it is light of the sun, already dimmed by whatever shades the point,
// so nothing glows in the shade of a house or at night, and all of it is multiplied by the colour of the thing, whatever that is.
import * as THREE from 'three'

const DIRETA = 'float dotNL = saturate( dot( geometryNormal, directLight.direction ) );', LAMBERT = THREE.ShaderChunk.lights_lambert_pars_fragment
if (!LAMBERT.includes(DIRETA)) throw new Error('three.js changed its Lambert light: update cena/luz-que-entra.js')
export const lambertCom = (luz) => LAMBERT.replace(DIRETA, luz)

// The edge of a shadow takes from nine to thirty readings of its map. A face turned away from the sun gets nothing from it either way, so
// it is not asked. `recebe`: whether the sun gives this point anything, in terms of `lado`, how much it faces the sun.
const LAMPADAS = THREE.ShaderChunk.lights_fragment_begin, PEDE = '( directLight.visible && receiveShadow ) ? getShadow( directionalShadowMap[ i ]'
if (!LAMPADAS.includes(PEDE)) throw new Error('three.js changed how it asks for shadows: update cena/luz-que-entra.js')
export const sombraOnde = (recebe) => LAMPADAS.replace(PEDE, PEDE.replace('receiveShadow', `receiveShadow && ( ${recebe.replace('lado', 'dot( geometryNormal, directLight.direction )')} )`))

// Leaves and petals: light wraps around them and comes through green and yellow.
export const LUZ_FOLHA = lambertCom('float dNL = dot( geometryNormal, directLight.direction ), bate = saturate( dNL ); vec3 dotNL = mix( vec3( bate ), bate + ( saturate( ( dNL + 0.5 ) / 1.5 ) - bate ) * vec3( 1.25, 1.45, 0.45 ), vFolha );')

// Skin: the edge between light and shade is a narrow band of red, as red goes further under the skin than green and blue. Ears and
// fingers let some of it right through. `vCarne`: whether this is skin, and whether it is that thin.
export const LUZ_PELE = 'varying vec2 vCarne;\n' + lambertCom(`float dNL = dot( geometryNormal, directLight.direction ), beira = max( 0.0, 1.0 - abs( dNL + 0.04 ) * 3.6 );
	vec3 dotNL = vec3( saturate( dNL ) ) + vCarne.x * beira * beira * vec3( 0.105, 0.026, 0.004 ) + vCarne.y * saturate( - dNL ) * vec3( 0.42, 0.13, 0.07 );`)

// Cloth hung in the air: seen from its dark side, the weave lets through about a third of the sun, a little warmer than it came.
export const PANO = 'saturate(-dNL) * vec3(0.40, 0.35, 0.27)'
// Cloth looks for shade a little nearer the sun, or its own other face would keep the light out of it.
export const PANO_AO_SOL = 'if (abs(vMat - 7.0) < 0.5) worldPosition.xyz += uSol * 0.14;\n#include <shadowmap_vertex>'
// How far the sun stands beyond what is looked at, from 0 to 1: blades of grass and awnings glow when they stand between it and the eye.
export const CONTRALUZ = 'float contraluz(vec3 sol) { return clamp(-(viewMatrix * vec4(sol, 0.0)).z, 0.0, 1.0); }\n'
