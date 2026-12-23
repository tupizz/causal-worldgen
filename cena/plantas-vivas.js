// Draws the plants: every species is one shared model, repeated by the graphics card for each plant in the village.
import * as THREE from 'three'
import { modelo } from '../gerador/flora.js'
import { RUIDO } from './glsl.js'

// Lambert light that wraps around leaves, because leaves let light through.
export const LUZ_FOLHA = THREE.ShaderChunk.lights_lambert_pars_fragment.replace('float dotNL = saturate( dot( geometryNormal, directLight.direction ) );', 'float dNL = dot( geometryNormal, directLight.direction ), dotNL = mix( saturate( dNL ), saturate( ( dNL + 0.4 ) / 1.4 ), vFolha );')
// Leaves are lit by the shape of the crown, whichever side of them is seen.
const NORMAL_COPA = 'float faceDirection = 1.0; vec3 normal = normalize( vNormal ); vec3 nonPerturbedNormal = normal;'

const VERTICE = /* glsl */ `
  attribute vec4 cor; attribute vec2 vento; attribute vec3 fol; attribute vec4 aVida; // born at, tint, phase, brightness
  uniform float uTempo, uRelogio, uFolhas;
  varying vec4 vCor; varying float vFolha;
  vec3 crescer(vec3 p) {
    float t = (uRelogio - aVida.x) / 0.8;
    if (t <= 0.0) return vec3(0.0);
    p += fol * (uFolhas - 1.0) * cor.a;
    float f = vento.y + aVida.z, raj = 0.55 + 0.45 * sin(uTempo * 0.7 + aVida.z);
    p += vec3(sin(uTempo * 2.0 + f), 0.3 * sin(uTempo * 3.1 + f * 1.7), cos(uTempo * 1.6 + f)) * vento.x * 0.045 * raj;
    p.xz += vec2(sin(uTempo * 0.9 + aVida.z), cos(uTempo * 0.7 + aVida.z)) * vento.x * 0.03 * raj;
    return t >= 1.0 ? p : p * (1.0 - pow(1.0 - t, 3.0) + sin(3.14159 * t) * 0.1);
  }
`
const parte = (s, uniformes) => {
  Object.assign(s.uniforms, uniformes)
  s.vertexShader = VERTICE + s.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = crescer(position);')
}
const lerCor = /* glsl */ `
  vec3 c0 = pow(cor.rgb, vec3(2.2)) * aVida.w;
  c0 *= vec3(1.0 + 0.16 * aVida.y, 1.0 + 0.03 * aVida.y, 1.0 - 0.18 * aVida.y);
  vCor = vec4(mix(c0, vec3(0.545, 0.565, 0.56) * (0.25 + 1.5 * dot(c0, vec3(0.3, 0.6, 0.1))), uCinza), 1.0); vFolha = step(0.5, cor.a); vParte = cor.a * 255.0; vLocal = position; vChao = (modelMatrix * instanceMatrix * vec4(position, 1.0)).xyz;`

// Close up, a leaf has a pale midrib, a darker rim, a waxy side and a dull one; bark has furrows, and birch has dark dashes.
const PELE = /* glsl */ `
  vec3 pele(vec3 c, out float altura, out float cera) {
    altura = 0.0; cera = 0.0;
    float perto = 1.0 - smoothstep(0.006, 0.02, uPixel);
    if (vFolha > 0.5) {
      vec3 face = normalize(cross(dFdx(vChao), dFdy(vChao))); float bate = abs(dot(face, uSol)), borda = clamp((255.0 - vParte) / 5.0, 0.0, 1.0);
      c *= 0.80 + 0.36 * bate;
      c *= 1.0 + perto * (0.30 * (1.0 - smoothstep(0.03, 0.12, borda)) - 0.16 * smoothstep(0.7, 1.0, borda));
      if (!gl_FrontFacing) c = mix(c, vec3(dot(c, vec3(0.33))) * vec3(1.0, 1.06, 0.9), 0.22);
      cera = pow(bate, 9.0) * 0.32;
    } else if (vParte > 5.0) {
      float k = 1.0 - smoothstep(0.012, 0.05, uPixel), sulco = ru(vec3(vLocal.x * 26.0, vLocal.y * 5.5, vLocal.z * 26.0)), fino = ru(vec3(vLocal.x * 60.0, vLocal.y * 17.0, vLocal.z * 60.0));
      if (vParte > 15.0) {
        float risco = smoothstep(0.66, 0.76, ru(vec3(vLocal.x * 5.0, vLocal.y * 34.0, vLocal.z * 5.0))) * smoothstep(0.3, 0.55, ru(vLocal * 6.0 + 5.0));
        c = mix(c * (0.9 + 0.16 * fino), vec3(0.07, 0.065, 0.06), max(risco, 0.8 * (1.0 - smoothstep(0.05, 0.4, vLocal.y + (sulco - 0.5) * 0.5))) * 0.8); altura = -risco * 0.006;
      } else {
        c *= mix(1.0, 0.5 + 0.7 * sulco + 0.3 * fino, k); altura = sulco * 0.02 + fino * 0.005;
        float musgo = smoothstep(0.5, 0.85, ru(vLocal * 4.0 + 2.0) * 0.7 + 0.5 * exp(-max(vLocal.y, 0.0) * 1.7) + 0.12 * step(0.0, -vLocal.z));
        c = mix(c, mix(vec3(0.20, 0.27, 0.08), vec3(0.19), uCinza) * (0.7 + 0.6 * fino), musgo * 0.6 * step(vLocal.y, 2.4));
      }
      altura *= k;
    }
    return c;
  }
`
const RUGA = 'if (altura != 0.0) { vec3 px = dFdx(vViewPosition), py = dFdy(vViewPosition), r1 = cross(py, normal), r2 = cross(normal, px); float det = dot(px, r1); vec3 g = sign(det) * (dFdx(altura) * r1 + dFdy(altura) * r2); normal = normalize(abs(det) * normal + g); }'

export function materiaisDePlanta(uniformes) {
  const folha = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide })
  folha.customProgramCacheKey = () => 'flora'
  folha.onBeforeCompile = (s) => {
    parte(s, uniformes)
    s.vertexShader = 'uniform float uCinza; uniform vec3 uSol; varying vec3 vLocal, vChao; varying float vParte;\n' + s.vertexShader
      .replace('#include <color_vertex>', lerCor)
      // Leaves look for shade a little closer to the sun, so a crown shades itself softly instead of in specks.
      .replace('#include <shadowmap_vertex>', 'worldPosition.xyz += uSol * (0.05 + 0.3 * cor.a);\n#include <shadowmap_vertex>')
    s.fragmentShader = 'varying vec4 vCor; varying float vFolha, vParte; varying vec3 vLocal, vChao; uniform vec3 uSol; uniform float uPixel, uCinza; uniform vec4 uOlho;\n' + RUIDO + PELE + s.fragmentShader
      .replace('#include <color_fragment>', 'if (uOlho.w > 0.0 && vViewPosition.z < uOlho.z - 0.5 && smoothstep(0.55, 1.5, length(vViewPosition.xy - uOlho.xy) / uOlho.w) < fract(52.98 * fract(dot(gl_FragCoord.xy, vec2(0.0671, 0.00584))))) discard; // leaves in front of the player thin out\nfloat altura = 0.0, cera = 0.0; diffuseColor.rgb = pele(vCor.rgb, altura, cera);')
      .replace('#include <normal_fragment_maps>', RUGA)
      .replace('#include <emissivemap_fragment>', '')
      .replace('#include <aomap_fragment>', 'totalEmissiveRadiance += cera * reflectedLight.directDiffuse;')
      .replace('#include <normal_fragment_begin>', NORMAL_COPA)
      .replace('#include <lights_lambert_pars_fragment>', LUZ_FOLHA)
  }
  const sombra = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide })
  sombra.customProgramCacheKey = () => 'flora-sombra'
  sombra.onBeforeCompile = (s) => parte(s, uniformes)
  return { folha, sombra }
}

const eixoY = new THREE.Vector3(0, 1, 0)
export function criarPlantas(lista, mats) {
  // lista: [{ i, sp, v, x, y, z, giro, k, tom, brilho }]
  const grupos = new Map(), onde = new Map(), grupo = new THREE.Group(), malhas = []
  for (const p of lista) { const c = `${p.sp}/${p.v}`; (grupos.get(c) ?? grupos.set(c, []).get(c)).push(p) }
  for (const ps of grupos.values()) {
    const m = modelo(ps[0].sp, ps[0].v), g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(m.pos, 3))
    g.setAttribute('normal', new THREE.BufferAttribute(m.nor, 3))
    g.setAttribute('cor', new THREE.BufferAttribute(m.cor, 4, true))
    g.setAttribute('vento', new THREE.BufferAttribute(m.vento, 2))
    g.setAttribute('fol', new THREE.BufferAttribute(m.fol, 3))
    g.setIndex(new THREE.BufferAttribute(m.idx, 1))
    const vida = new THREE.InstancedBufferAttribute(new Float32Array(ps.length * 4), 4)
    g.setAttribute('aVida', vida)
    const malha = new THREE.InstancedMesh(g, mats.folha, ps.length), M = new THREE.Matrix4(), q = new THREE.Quaternion(), a = new THREE.Vector3(), b = new THREE.Vector3()
    ps.forEach((p, n) => {
      malha.setMatrixAt(n, M.compose(a.set(p.x, p.y ?? 0, p.z), q.setFromAxisAngle(eixoY, p.giro ?? 0), b.setScalar(p.k ?? 1)))
      vida.setXYZW(n, 1e9, p.tom ?? 0, (p.x * 0.35 - p.z * 0.25) % 6.28, p.brilho ?? 1)
      onde.set(p.i, [vida, n])
    })
    malha.customDepthMaterial = mats.sombra
    malha.castShadow = malha.receiveShadow = true
    malha.frustumCulled = false
    malha.renderOrder = 2
    malhas.push({ malha, m })
    grupo.add(malha)
  }
  return {
    grupo,
    nascer(i, quando) { const [vida, n] = onde.get(i); vida.setX(n, quando); vida.needsUpdate = true },
    // `parcela` of the leaves is drawn; the rest of the crown is filled by drawing those larger.
    folhagem(parcela) {
      for (const { malha, m } of malhas) { const f = (m.idx.length - m.tronco) / 12, quantas = f > 300 ? Math.round(f * parcela) : Math.ceil(f); malha.geometry.setDrawRange(0, m.tronco + quantas * 12) }
      return 1 / Math.sqrt(parcela)
    },
    liberar() { for (const { malha } of malhas) { malha.geometry.dispose(); malha.dispose() } },
  }
}
