// A stage with the lights of the endless world, to look at the people up close. Built on the fly by `palco.mjs`; never published.
import * as THREE from 'three'
import { criarBonecos, vestir } from '../jogo/bonecos.js'
import { vestirGrupo } from '../jogo/gente/aparencia.js'
import { SOL, ELEVACAO } from '../cena/luz.js'
import { texturaDeRuido } from '../cena/texturas.js'

const L = 1600, A = 1000
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true })
renderer.setSize(L, A); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; document.body.append(renderer.domElement); document.body.style.margin = 0
const cena = new THREE.Scene(), camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 400)
cena.background = new THREE.Color(0xa5b473)
const uni = { uTempo: { value: 0 }, uPixel: { value: 0.003 }, uSol: { value: SOL }, uRuido: { value: texturaDeRuido() }, uCinza: { value: 0 } }
const sol = new THREE.DirectionalLight(0xfff0d9, Math.PI * 0.92), apoio = new THREE.DirectionalLight(0xdfeaf7, Math.PI * 0.1)
sol.castShadow = true; sol.shadow.mapSize.setScalar(2048); sol.position.copy(SOL).multiplyScalar(40); apoio.position.set(1, 0.35, 0.6)
Object.assign(sol.shadow.camera, { left: -12, right: 12, top: 12, bottom: -12, near: 1, far: 100 }); sol.shadow.bias = -0.00012; sol.shadow.normalBias = 0.012
const chao = new THREE.Mesh(new THREE.PlaneGeometry(80, 80, 160, 160).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0xa5b473 }))
chao.receiveShadow = true
cena.add(sol, sol.target, apoio, new THREE.HemisphereLight(0xdce9f6, 0xc2b698, Math.PI * 0.4), chao)
const bonecos = criarBonecos(uni); cena.add(bonecos.grupo)

let gente = [], relevo = () => 0
window.palco = {
  bonecos, vestir, vestirGrupo, uni,
  // `alt`: half the height of the view in metres, as in the world.
  olhar({ x = 0, y = 0.8, z = 0, alt = 2, giro = Math.PI / 4, eleva = ELEVACAO }) {
    const W = (alt * L) / A
    Object.assign(camera, { left: -W, right: W, top: alt, bottom: -alt })
    camera.position.set(x + Math.sin(giro) * Math.cos(eleva) * 100, y + Math.sin(eleva) * 100, z + Math.cos(giro) * Math.cos(eleva) * 100); camera.lookAt(x, y, z); camera.updateProjectionMatrix()
    uni.uPixel.value = (2 * alt) / A
  },
  // Ground that rises with x, in metres per metre.
  ladeira(k) { relevo = (x) => k * x; const p = chao.geometry.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, relevo(p.getX(i))); p.needsUpdate = true; chao.geometry.computeVertexNormals() },
  por(lista) { gente = lista },
  quadro(t, festa) { uni.uTempo.value = t; bonecos.posar(gente, t, relevo, festa); renderer.render(cena, camera) },
  gente: () => gente,
}
document.documentElement.dataset.pronto = '1'
