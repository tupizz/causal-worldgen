// Buildings from the compact numbers of the workers, with the same materials as the village page.
import * as THREE from 'three'
import { MATERIA } from '../cena/materia.js'
import { RUIDO } from '../cena/glsl.js'
import { ESC, ESC_FIO } from './montar.js'

// Pieces fall into place in the order somebody would lay them.
const CAIR = /* glsl */ `
  attribute vec4 fio; uniform float uNasce;
  vec3 cair(vec3 p) { if (uNasce >= 1.0) return p; float t = clamp((uNasce * 1.35 - fio.w * 1.0) / 0.35, 0.0, 1.0), e = 1.0 - pow(1.0 - t, 3.0); return t <= 0.0 ? vec3(0.0) : p + vec3(0.0, (1.0 - e) * UM * 1.5, 0.0); }
`
export function materiaisDePredio(uni) {
  const criar = (esboco, uNasce) => {
    const base = (s) => {
      Object.assign(s.uniforms, uni, { uNasce })
      s.vertexShader = CAIR.replace('UM', esboco ? '1.0' : ESC.toFixed(1)) + s.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = cair(position);')
    }
    const solido = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide, shadowSide: THREE.DoubleSide })
    solido.customProgramCacheKey = () => `mundo-predio-${esboco}`
    solido.onBeforeCompile = (s) => {
      base(s)
      s.vertexShader = 'attribute vec4 cor, dentro, meia; attribute float aberto; varying float vAberto; varying vec3 vN; varying vec3 vCor, vFio, vRep, vMundo, vQ; varying float vMat, vMusgo; flat varying vec3 vMeia; flat varying vec2 vSorte;\n' + s.vertexShader.replace('#include <color_vertex>', `
        float etiqueta = floor(cor.a * 255.0 + 0.5); vMat = mod(etiqueta, 16.0); vMusgo = floor(etiqueta / 16.0) / 15.0; vAberto = aberto; vN = normal;
        vQ = dentro.xyz; vMeia = meia.xyz * 1.275; vSorte = vec2(dentro.w * 0.5 + 0.5, meia.w); vCor = pow(cor.rgb, vec3(2.2)); vFio = fio.xyz * ${(32767 / ESC_FIO).toFixed(5)}; vRep = position ${esboco ? '' : `/ ${ESC.toFixed(1)}`}; vMundo = ${esboco ? 'vec3(vRep.x, 3.0, vRep.z)' : 'vRep'};`)
      s.fragmentShader = 'varying float vAberto; varying vec3 vN;\n' + RUIDO + MATERIA + s.fragmentShader
        .replace('#include <color_fragment>', '')
        .replace('#include <normal_fragment_maps>', `
          float alt, brilho, verniz; diffuseColor.rgb = materia(normalize(vN), alt, brilho, verniz);
          { vec3 px = dFdx(vViewPosition), py = dFdy(vViewPosition); vec3 r1 = cross(py, normal), r2 = cross(normal, px); float det = dot(px, r1);
            vec3 g = sign(det) * (dFdx(alt) * r1 + dFdy(alt) * r2); normal = normalize(abs(det) * normal + g * 0.8); }`)
        .replace('#include <emissivemap_fragment>', '')
        .replace('#include <aomap_fragment>', `
          reflectedLight.indirectDiffuse *= vAberto * mix(0.8, 1.0, smoothstep(0.0, 0.7, vMundo.y)); reflectedLight.directDiffuse *= mix(1.0, vAberto, 0.3);
          totalEmissiveRadiance += diffuseColor.rgb * brilho;
          if (verniz > 0.0) { vec3 meioDia = normalize((viewMatrix * vec4(uSol, 0.0)).xyz + vec3(0.0, 0.0, 1.0)); float claro = dot(reflectedLight.directDiffuse, vec3(0.33)) / max(0.02, dot(diffuseColor.rgb, vec3(0.33))); totalEmissiveRadiance += vec3(1.0, 0.95, 0.86) * claro * verniz * pow(max(dot(normal, meioDia), 0.0), 26.0) * 0.55; }`)
    }
    const sombra = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide })
    sombra.customProgramCacheKey = () => `mundo-predio-sombra-${esboco}`
    sombra.onBeforeCompile = base
    return { solido, sombra, uNasce }
  }
  return { pronto: criar(false, { value: 1 }), esboco: criar(true, uni.uCasas), nascendo: () => criar(false, { value: 0 }) }
}

function geometria(p, esboco) {
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', esboco ? new THREE.BufferAttribute(p.pos, 3) : new THREE.BufferAttribute(p.pos, 4))
  const n = new THREE.InterleavedBuffer(p.nor, 4)
  g.setAttribute('normal', new THREE.InterleavedBufferAttribute(n, 3, 0, true))
  g.setAttribute('aberto', new THREE.InterleavedBufferAttribute(n, 1, 3, true))
  for (const k of ['cor', 'dentro', 'meia', 'fio']) g.setAttribute(k, new THREE.BufferAttribute(p[k], 4, true))
  g.setIndex(new THREE.BufferAttribute(p.idx, 1))
  return g
}
export function malhaDePredio(partes, mats, t) {
  const grupo = new THREE.Group(), rodas = [], malhas = []
  for (const p of partes) {
    const g = geometria(p), m = new THREE.Mesh(g, mats.pronto.solido)
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), p.raio * ESC + 1500)
    m.customDepthMaterial = mats.pronto.sombra
    m.castShadow = m.receiveShadow = true
    m.scale.setScalar(1 / ESC)
    if (p.gira) { m.position.set(...p.gira.centro); rodas.push({ m, eixo: new THREE.Vector3(...p.gira.direcao), vel: p.gira.vel }) }
    malhas.push(m)
    grupo.add(m)
  }
  grupo.position.set(t.x, t.y, t.z)
  grupo.rotation.y = t.giro
  let vez = null
  return {
    grupo, rodas,
    vestir(k) { if (k === vez) return; vez = k; for (const m of malhas) { m.material = k.solido; m.customDepthMaterial = k.sombra } },
    liberar() { malhas.forEach((m) => m.geometry.dispose()) },
  }
}
export function malhaDeEsbocos(e, mats) {
  const g = geometria(e, true), m = new THREE.Mesh(g, mats.esboco.solido)
  g.computeBoundingSphere()
  m.customDepthMaterial = mats.esboco.sombra
  m.castShadow = m.receiveShadow = true
  return m
}
