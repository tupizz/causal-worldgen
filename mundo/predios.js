// Buildings from the compact numbers of the workers, with the same materials as the village page.
import * as THREE from 'three'
import { Firme } from './firme.js'
import { MATERIA } from '../cena/materia.js'
import { RUIDO, MIUDO } from '../cena/glsl.js'
import { PELES } from '../cena/pele.js'
import { EM_VOLTA, LUZES, agora } from '../cena/dia.js'
import { trechoDoSol } from '../cena/sol.js'
import { ESC, ESC_FIO, PASSO, JANELA, volta, onde } from './montar.js'
import { lambertCom, sombraOnde, PANO, PANO_AO_SOL } from '../cena/luz-que-entra.js'
import { AR } from './ar.js'

// Pieces fall into place in the order somebody would lay them.
const CAIR = /* glsl */ `
  attribute vec4 fio; uniform float uNasce;
  vec3 cair(vec3 p) { if (uNasce >= 1.0) return p; float t = clamp((uNasce * 1.35 - fio.w * 1.0) / 0.35, 0.0, 1.0), e = 1.0 - pow(1.0 - t, 3.0); return t <= 0.0 ? vec3(0.0) : p + vec3(0.0, (1.0 - e) * UM * 1.5, 0.0); }
`
// A sketch gives way to the real thing: 0 draws it, 1 keeps only its shadow (a portrait stands there), 2 leaves nothing (the building itself does).
const LUGARES = 64
const CEDER = /* glsl */ `
  attribute vec4 fio; uniform float uNasce; uniform highp sampler2D uCede;
  vec3 cair(vec3 p) { int q = int(fio.w * 32767.0 + 0.5); return texelFetch(uCede, ivec2(q % 64, q / 64), 0).r * 255.0 > LIMITE ? vec3(0.0) : vec3(p.x, p.y * uNasce, p.z); }
`
// While nothing throws a shadow, at dusk and dawn, the light comes from the whole glowing side of the sky. Kept as sharp as sunlight it
// would pick out the ends of single stones on a wall it only grazes, next to others almost black: the shadow that hides them is gone.
// So it fades over the turn of a face. What looks straight at the sun, or well away from it, keeps the light it had.
const ROCAR = lambertCom(`
  float dNL = dot( geometryNormal, directLight.direction ), meio = 0.8 * (1.0 - uFirme); vec3 dotNL = vec3(abs(dNL) < meio ? (dNL + meio) * (dNL + meio) / (4.0 * meio) : saturate(dNL));
  if (abs(vMat - 7.0) < 0.5) dotNL += ${PANO};`)
export function materiaisDePredio(uni) {
  const cede = new THREE.DataTexture(new Uint8Array(LUGARES * 512), LUGARES, 512, THREE.RedFormat, THREE.UnsignedByteType), vagas = Array.from({ length: 512 }, (_, i) => 511 - i)
  cede.needsUpdate = true
  const criar = (esboco, uNasce) => {
    const base = (sombra) => (s) => {
      Object.assign(s.uniforms, uni, LUZES, { uNasce, uCede: { value: cede } })
      s.vertexShader = (esboco ? CEDER.replace('LIMITE', sombra ? '1.5' : '0.5') : CAIR.replace('UM', ESC.toFixed(1))) + s.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = cair(position);')
    }
    const solido = new THREE.MeshLambertMaterial({ shadowSide: THREE.DoubleSide })
    solido.customProgramCacheKey = () => `mundo-predio-${esboco}`
    solido.onBeforeCompile = (s) => {
      base(false)(s)
      s.vertexShader = 'uniform vec3 uSol; attribute vec4 cor, dentro, meia; attribute float aberto; varying float vAberto; varying vec3 vN; varying vec3 vCor, vFio, vRep, vMundo, vQ; varying float vMat, vMusgo; varying vec3 vNoMundo; flat varying vec3 vMeia; flat varying vec2 vSorte;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvNoMundo = (modelMatrix * vec4(transformed, 1.0)).xyz;').replace('#include <shadowmap_vertex>', PANO_AO_SOL).replace('#include <color_vertex>', `
        float etiqueta = floor(cor.a * 255.0 + 0.5); vMat = mod(etiqueta, 16.0); vMusgo = floor(etiqueta / 16.0) / 15.0; vAberto = aberto; vN = normal;
        vQ = dentro.xyz; vMeia = meia.xyz * 1.275; vSorte = vec2(dentro.w * 0.5 + 0.5, meia.w); vCor = pow(cor.rgb, vec3(2.2)); vFio = fio.xyz * ${(32767 / ESC_FIO).toFixed(5)}; vRep = position ${esboco ? '' : `/ ${ESC.toFixed(1)}`}; vMundo = ${esboco ? 'vec3(vRep.x, 3.0, vRep.z)' : 'vRep'};${esboco ? '' : ' vRep.xz += fract(modelMatrix[3].xz * vec2(0.0731, 0.0517)) * 40.0; // two houses of one plan do not weather alike'}`)
      s.fragmentShader = 'varying float vAberto; varying vec3 vN, vNoMundo; uniform float uFirme;\n' + RUIDO + MIUDO + AR + EM_VOLTA + PELES + MATERIA + s.fragmentShader
        .replace('#include <lights_lambert_pars_fragment>', ROCAR)
        .replace('#include <lights_fragment_begin>', sombraOnde('lado > - 0.8 * ( 1.0 - uFirme ) || abs( vMat - 7.0 ) < 0.5'))
        .replace('#include <color_fragment>', '')
        .replace('#include <normal_fragment_maps>', `
          vec3 sobe, sobeR; float brilho, verniz; diffuseColor.rgb = materia(normalize(vN), sobe, sobeR, brilho, verniz);${esboco ? ' diffuseColor.rgb *= vMat > 1.5 && vMat < 4.5 ? vec3(0.62, 0.52, 0.50) : vec3(0.82);' : ''} // a flat roof is brighter than one of tiles, each with its own shade
          normal = relevarReta(normal, dFdx(vRep), dot(sobe, dFdx(vFio)) + dot(sobeR, dFdx(vRep)), dot(sobe, dFdy(vFio)) + dot(sobeR, dFdy(vRep)));`)
        .replace('#include <emissivemap_fragment>', '')
        .replace('#include <aomap_fragment>', `
          reflectedLight.indirectDiffuse *= emVolta(vAberto, vMundo.y) * rodape(vMundo.y, vN.y); reflectedLight.directDiffuse *= nuvem(vNoMundo.xz);
          totalEmissiveRadiance += diffuseColor.rgb * brilho;
          if (verniz > 0.0) { vec3 meioDia = normalize((viewMatrix * vec4(uSol, 0.0)).xyz + vec3(0.0, 0.0, 1.0)); float claro = dot(reflectedLight.directDiffuse, vec3(0.33)) / max(0.02, dot(diffuseColor.rgb, vec3(0.33))); totalEmissiveRadiance += vec3(1.0, 0.95, 0.86) * claro * verniz * pow(max(dot(normal, meioDia), 0.0), 26.0) * 0.55; }`)
        .replace('#include <opaque_fragment>', '#include <opaque_fragment>\ngl_FragColor.rgb = comAr(gl_FragColor.rgb, vNoMundo);')
    }
    const sombra = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide })
    sombra.customProgramCacheKey = () => `mundo-predio-sombra-${esboco}`
    sombra.onBeforeCompile = base(true)
    return { solido, sombra, uNasce }
  }
  return {
    pronto: criar(false, { value: 1 }), esboco: criar(true, uni.uCasas), nascendo: () => criar(false, { value: 0 }),
    // One row of the table for each square of land that has sketches.
    reservar: () => vagas.pop() ?? 0, soltar(fila) { cede.image.data.fill(0, fila * LUGARES, (fila + 1) * LUGARES); vagas.push(fila); cede.needsUpdate = true },
    ceder(fila, i, v) { const k = fila * LUGARES + i; if (cede.image.data[k] === v) return false; cede.image.data[k] = v; cede.needsUpdate = true; return true },
  }
}

// The hooks belong to the class: a function of its own on every mesh slows down the loops of Three.js for all of them.
class Predio extends THREE.Mesh {
  constructor(g, mat, faces, giro) { super(g, mat); this.faces = faces; this.giro = giro; this.crescendo = false; this.enxuta = false; this.novas = 0 }
  onBeforeRender(r, c, camera) {
    const g = this.geometry
    if (!this.faces) return
    // The new list reached the graphics card when it was first drawn: it is not read again.
    if (this.novas) { if (this.novas === 2) { g.index.array = null; this.novas = 0 } else this.novas = 2 }
    // Seen from below the water other faces show, and so they do while a building that lost its hidden ones grows again: draw them all.
    if ((this.crescendo && this.enxuta) || camera.userData.espelho) return g.setDrawRange(0, this.faces.todas)
    const { inicio } = this.faces, e = camera.matrixWorld.elements, az = Math.atan2(e[8], e[10]) - this.giro, a = Math.floor((az - JANELA) / PASSO), b = Math.floor((az + JANELA) / PASSO), s = volta(a), de = inicio[onde(s)]
    g.setDrawRange(de, inicio[onde(s + b - a) + 1] - de)
  }
  onBeforeShadow() {
    if (!this.faces) return
    if (this.crescendo && this.enxuta) this.geometry.setDrawRange(0, this.faces.todas)
    else { const [de, ate] = this.faces.sol[trechoDoSol(agora.hora)]; this.geometry.setDrawRange(de, ate - de) }
  }
  // A shorter list of the same faces takes the place of the first one, in the room it already has on the graphics card.
  enxugar({ idx, faces }) {
    const lista = this.geometry.index, inteira = new idx.constructor(lista.count)
    inteira.set(idx); lista.array = inteira; lista.needsUpdate = true; this.faces = faces; this.enxuta = true; this.novas = 1
  }
}

function geometria(p, esboco) {
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', esboco ? new THREE.BufferAttribute(p.pos, 3) : new THREE.BufferAttribute(p.pos, 4))
  const n = new THREE.InterleavedBuffer(p.nor, 4)
  g.setAttribute('normal', new THREE.InterleavedBufferAttribute(n, 3, 0, true))
  g.setAttribute('aberto', new THREE.InterleavedBufferAttribute(n, 1, 3, true))
  for (const k of ['cor', 'dentro', 'meia', 'fio']) g.setAttribute(k, new THREE.BufferAttribute(p[k], 4, true))
  // Once on the graphics card the list is not read again.
  g.setIndex(new THREE.BufferAttribute(p.idx, 1).onUpload(function () { this.array = null }))
  return g
}
export function malhaDePredio(partes, mats, t) {
  const grupo = new Firme(), rodas = [], malhas = [], fixas = []
  for (const p of partes) {
    const g = geometria(p), m = new Predio(g, mats.pronto.solido, p.faces, t.giro)
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), p.raio * ESC + 1500)
    m.customDepthMaterial = mats.pronto.sombra
    m.castShadow = m.receiveShadow = true
    m.scale.setScalar(1 / ESC)
    if (p.gira) { m.position.set(...p.gira.centro); rodas.push({ m, eixo: new THREE.Vector3(...p.gira.direcao), vel: p.gira.vel }); grupo.moveis.push(m) }
    else fixas.push(m)
    malhas.push(m)
    grupo.add(m)
  }
  grupo.position.set(t.x, t.y, t.z)
  grupo.rotation.y = t.giro
  let vez = null, modo = 'inteiro'
  return {
    grupo, rodas, fixas,
    // `inteiro`: all of it. `rodas`: only what turns, over a portrait of the rest. `retrato`: the rest, for the portrait.
    modo(k) {
      if (k === modo) return
      modo = k
      for (const m of grupo.children) m.visible = k === 'inteiro' || (k === 'rodas') === rodas.some((r) => r.m === m)
      for (const { m } of rodas) m.castShadow = m.receiveShadow = k === 'inteiro'
    },
    vestir(k) { if (k === vez) return; vez = k; for (const m of malhas) { m.material = k.solido; m.customDepthMaterial = k.sombra; m.crescendo = k !== mats.pronto } },
    enxugar(partes) { partes.forEach((p, i) => p && malhas[i].enxugar(p)) },
    liberar() { malhas.forEach((m) => m.geometry.dispose()) },
  }
}
export function malhaDeEsbocos(e, mats, fila) {
  for (let i = 3; i < e.fio.length; i += 4) e.fio[i] += fila * LUGARES
  const g = geometria(e, true), m = new THREE.Mesh(g, mats.esboco.solido)
  g.computeBoundingSphere()
  m.customDepthMaterial = mats.esboco.sombra
  m.castShadow = m.receiveShadow = true
  return m
}
