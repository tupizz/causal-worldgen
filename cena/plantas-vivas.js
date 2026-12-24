// Draws the plants: every species is one shared model, repeated by the graphics card for each plant in the village.
import * as THREE from 'three'
import { modelo } from '../gerador/flora.js'
import { RUIDO } from './glsl.js'
import { RELEVAR } from './pele.js'
import { SOMBRA, REFLEXO } from './recorte.js'

// Lambert light that wraps around leaves, because leaves let light through.
export const LUZ_FOLHA = THREE.ShaderChunk.lights_lambert_pars_fragment.replace('varying vec3 vViewPosition;', '').replace('float dotNL = saturate( dot( geometryNormal, directLight.direction ) );', 'float dNL = dot( geometryNormal, directLight.direction ), bate = saturate( dNL ); vec3 dotNL = mix( vec3( bate ), bate + ( saturate( ( dNL + 0.5 ) / 1.5 ) - bate ) * vec3( 1.25, 1.45, 0.45 ), vFolha );')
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
  vec3 pele(vec3 c, out vec3 sobe, out float cera) {
    sobe = vec3(0.0); cera = 0.0;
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
        c = mix(c * (0.9 + 0.16 * fino), vec3(0.07, 0.065, 0.06), max(risco, 0.8 * (1.0 - smoothstep(0.05, 0.4, vLocal.y + (sulco - 0.5) * 0.5))) * 0.8);
      } else {
        c *= mix(1.0, 0.5 + 0.7 * sulco + 0.3 * fino, k); 
        // How the furrows climb, read a centimetre to each side on the bark itself, so it does not change with the zoom.
        if (k > 0.0) sobe = (vec3(ru(vec3((vLocal.x + 0.01) * 26.0, vLocal.y * 5.5, vLocal.z * 26.0)), sulco, ru(vec3(vLocal.x * 26.0, vLocal.y * 5.5, (vLocal.z + 0.01) * 26.0))) - sulco) * 2.0 * k;
        float musgo = smoothstep(0.5, 0.85, ru(vLocal * 4.0 + 2.0) * 0.7 + 0.5 * exp(-max(vLocal.y, 0.0) * 1.7) + 0.12 * step(0.0, -vLocal.z));
        c = mix(c, mix(vec3(0.20, 0.27, 0.08), vec3(0.19), uCinza) * (0.7 + 0.6 * fino), musgo * 0.6 * step(vLocal.y, 2.4));
      }
    }
    return c;
  }
`
const RUGA = 'if (vFolha < 0.5) normal = relevar(normal, dot(sobe, dFdx(vLocal)), dot(sobe, dFdy(vLocal)));'

export function materiaisDePlanta(uniformes) {
  const folha = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide })
  folha.customProgramCacheKey = () => 'flora'
  folha.onBeforeCompile = (s) => {
    parte(s, uniformes)
    s.vertexShader = 'uniform float uCinza; uniform vec3 uSol; varying vec3 vLocal, vChao; varying float vParte;\n' + s.vertexShader
      .replace('#include <color_vertex>', lerCor)
      // Leaves look for shade a little closer to the sun, so a crown shades itself softly instead of in specks.
      .replace('#include <shadowmap_vertex>', 'worldPosition.xyz += uSol * (0.05 + 0.3 * cor.a);\n#include <shadowmap_vertex>')
    s.fragmentShader = 'varying vec4 vCor; varying float vFolha, vParte; varying vec3 vLocal, vChao; uniform vec3 uSol; uniform float uPixel, uCinza; uniform vec4 uOlho; varying vec3 vViewPosition;\n' + RUIDO + RELEVAR + PELE + s.fragmentShader
      .replace('#include <color_fragment>', 'if (uOlho.w > 0.0 && vViewPosition.z < uOlho.z - 0.5 && smoothstep(0.55, 1.5, length(vViewPosition.xy - uOlho.xy) / uOlho.w) < fract(52.98 * fract(dot(gl_FragCoord.xy, vec2(0.0671, 0.00584))))) discard; // leaves in front of the player thin out\nvec3 sobe; float cera; diffuseColor.rgb = pele(vCor.rgb, sobe, cera);')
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
const NUNCA = 1e9
// Where a plant goes in the list of its species, by the passes that can show it: -1 is nowhere.
const LUGAR = [-1, 2, 3, 2, 0, 1, 0, 1]
// The full model and the light one share one geometry, one after the other, so a pass picks its own with a draw range.
function geometria(cheio, leve) {
  const g = new THREE.BufferGeometry(), v = cheio.pos.length / 3
  const junto = (k, T, n, norm) => { const a = new T(cheio[k].length + leve[k].length); a.set(cheio[k]); a.set(leve[k], cheio[k].length); g.setAttribute(k === 'pos' ? 'position' : k === 'nor' ? 'normal' : k, new THREE.BufferAttribute(a, n, norm)) }
  junto('pos', Float32Array, 3); junto('nor', Float32Array, 3); junto('cor', Uint8Array, 4, true); junto('vento', Float32Array, 2); junto('fol', Float32Array, 3)
  const idx = new Uint32Array(cheio.idx.length + leve.idx.length)
  idx.set(cheio.idx)
  leve.idx.forEach((i, n) => (idx[cheio.idx.length + n] = i + v))
  g.setIndex(new THREE.BufferAttribute(idx, 1))
  return g
}

// The plants of one species. The hooks belong to the class, not to each mesh: with a function of its own on every mesh the browser
// can no longer run the loops of Three.js over them at full speed, and the whole frame pays for it.
class Especie extends THREE.InstancedMesh {
  constructor(g, mat, n) { super(g, mat, n); this.cheio = this.leve = null; this.quadro = this.sombra = this.reflexo = n; this.longe = false }
  faixa(trecho, quantas) { this.geometry.setDrawRange(trecho[0], trecho[1]); this.count = quantas }
  onBeforeRender(r, cena, camera) { if (camera.userData.espelho) this.faixa(this.leve, this.reflexo); else this.faixa(this.longe ? this.leve : this.cheio, this.quadro) }
  onBeforeShadow() { this.faixa(this.leve, this.sombra) }
}

export function criarPlantas(lista, mats) {
  // lista: [{ i, sp, v, x, y, z, giro, k, tom, brilho }]
  const grupos = new Map(), onde = new Map(), grupo = new THREE.Group(), malhas = []
  let tirada = -1, distante = false // the share of leaves and the distance the meshes are set for
  for (const p of lista) { const c = `${p.sp}/${p.v}`; (grupos.get(c) ?? grupos.set(c, []).get(c)).push(p) }
  for (const ps of grupos.values()) {
    const m = modelo(ps[0].sp, ps[0].v), leve = modelo(ps[0].sp, ps[0].v, true), g = geometria(m, leve)
    const vida = new THREE.InstancedBufferAttribute(new Float32Array(ps.length * 4), 4)
    g.setAttribute('aVida', vida)
    const malha = new Especie(g, mats.folha, ps.length), M = new THREE.Matrix4(), q = new THREE.Quaternion(), a = new THREE.Vector3(), b = new THREE.Vector3()
    // Everything about each plant, kept apart from what the card gets: that is only the plants each pass can see, in order.
    const todas = ps.map((p) => {
      M.compose(a.set(p.x, p.y ?? 0, p.z), q.setFromAxisAngle(eixoY, p.giro ?? 0), b.setScalar(p.k ?? 1))
      const k = p.k ?? 1, alto = m.alto * k, raio = Math.hypot(m.raio * k, alto / 2) + 0.15
      return { matriz: M.toArray(), vida: [NUNCA, p.tom ?? 0, (p.x * 0.35 - p.z * 0.25) % 6.28, p.brilho ?? 1], x: p.x, y: (p.y ?? 0) + alto / 2, z: p.z, raio, alto: (p.y ?? 0) + alto, largo: m.raio * k, molha: false }
    })
    ps.forEach((p, n) => onde.set(p.i, [malhas.length, n]))
    const F = { malha, todas, ordem: new Uint8Array(ps.length).fill(7), lugar: new Int32Array(ps.length), mudou: true, escrever: false, modelos: [m, leve] }
    malha.cheio = [0, m.idx.length]; malha.leve = [m.idx.length, leve.idx.length]
    malha.customDepthMaterial = mats.sombra
    malha.castShadow = malha.receiveShadow = true
    malha.frustumCulled = false
    malha.renderOrder = 2
    escrever(F)
    malhas.push(F)
    grupo.add(malha)
  }
  // Writes the plants of one species that some pass needs: those only in the river, then in the river and the picture, then only
  // in the picture, then only casting a shadow into view. Each pass draws the stretch it needs from the start, so the picture
  // also draws the few that are only mirrored, which fall outside it.
  function escrever(F) {
    const M = F.malha.instanceMatrix.array, vida = F.malha.geometry.attributes.aVida.array, conta = [0, 0, 0, 0]
    let n = 0
    for (let lugar = 0; lugar < 4; lugar++) F.todas.forEach((p, i) => {
      if (LUGAR[F.ordem[i]] !== lugar) { if (LUGAR[F.ordem[i]] < 0) F.lugar[i] = -1; return }
      M.set(p.matriz, n * 16); vida.set(p.vida, n * 4); F.lugar[i] = n++; conta[lugar]++
    })
    F.malha.reflexo = conta[0] + conta[1]; F.malha.quadro = conta[0] + conta[1] + conta[2]; F.malha.sombra = n
    F.malha.visible = n > 0
    F.malha.instanceMatrix.needsUpdate = true; F.malha.geometry.attributes.aVida.needsUpdate = true
  }
  return {
    grupo,
    nascer(i, quando) {
      const [f, n] = onde.get(i), F = malhas[f], em = F.lugar[n], vida = F.malha.geometry.attributes.aVida
      // A plant that sprouts or goes must be listed again, even with the view standing still.
      if (F.todas[n].vida[0] >= NUNCA !== quando >= NUNCA) F.mudou = true
      F.todas[n].vida[0] = quando
      if (em >= 0) { vida.setX(em, quando); vida.needsUpdate = true }
    },
    // Which plants stand where the river can mirror them.
    margear(recorte) { for (const F of malhas) for (const p of F.todas) p.molha = recorte.molha(p.x, p.z, p.alto, p.largo) },
    // Decides what each pass of this frame draws. Without it, every pass draws every plant.
    recortar(recorte) {
      for (const F of malhas) {
        if (!recorte.mudou && !F.mudou) continue
        F.todas.forEach((p, i) => {
          const bits = p.vida[0] >= NUNCA ? 0 : recorte.passes(p.x, p.y, p.z, p.raio, p.alto, p.molha)
          if (F.ordem[i] !== bits) { F.ordem[i] = bits; F.escrever = true }
        })
        if (F.escrever) { escrever(F); F.escrever = false }
        F.mudou = false
      }
    },
    // A species with nothing to draw in a pass still costs the processor as much as one that has, so it is left out of it whole.
    passar(passe) { for (const { malha } of malhas) malha.visible = (passe === SOMBRA ? malha.sombra : passe === REFLEXO ? malha.reflexo : malha.quadro) > 0 },
    // `parcela` of the leaves is drawn; the rest of the crown is filled by drawing those larger. Seen from far (`pixel` is the
    // size of one on the ground), the fold of a leaf is smaller than a pixel and the light model draws the picture too.
    folhagem(parcela, pixel = 0) {
      const longe = pixel > 0.035
      if (parcela === tirada && longe === distante) return 1 / Math.sqrt(parcela)
      tirada = parcela; distante = longe
      for (const { malha, modelos } of malhas) {
        malha.longe = longe
        for (const [m, faixa] of [[modelos[0], malha.cheio], [modelos[1], malha.leve]]) {
          const f = (m.idx.length - m.tronco) / m.passo, quantas = f > 300 ? Math.round(f * parcela) : Math.ceil(f)
          faixa[1] = Math.min(m.idx.length, m.tronco + quantas * m.passo)
        }
      }
      return 1 / Math.sqrt(parcela)
    },
    liberar() { for (const { malha } of malhas) { malha.geometry.dispose(); malha.dispose() } },
  }
}
