// The village as a few meshes: every piece is born on its own, and every material is drawn by formula (grain, joints, moss, damp).
import * as THREE from 'three'
import { pintar } from '../gerador/materiais.js'
import { criarPlantas, materiaisDePlanta } from './plantas-vivas.js'
import { ESPECIES } from '../gerador/flora.js'
import { lambertCom, PANO, PANO_AO_SOL } from './luz-que-entra.js'
import { RUIDO, MIUDO, OCUPA } from './glsl.js'
import { PELES, PELE } from './pele.js'
import { EM_VOLTA, LUZES, LUZ_DA_HORA } from './dia.js'
import { gravar, espalhar } from './gravar.js'
import { criarMalhaEmPe } from './empe.js'

const LARG = 256, NUNCA = 1e9

// --- birth: a small texture says when each piece was laid and where it was thrown from ---
const NASCER = /* glsl */ `
  attribute float peca;
  uniform float uRelogio; uniform highp sampler2D uPecas;
  vec3 nascer(vec3 p) {
    int i = int(peca + 0.5);
    ivec2 q = ivec2(i % ${LARG}, (i / ${LARG}) * 2);
    vec4 de = texelFetch(uPecas, q, 0), para = texelFetch(uPecas, q + ivec2(0, 1), 0);
    float t = (uRelogio - de.x) / para.w;
    if (t <= 0.0) return para.xyz; // every corner in one point: nothing is drawn
    if (t >= 1.0) return p;
    float longe = distance(de.yzw, para.xyz), voa = step(0.01, longe), e = 1.0 - pow(1.0 - t, 3.0);
    vec3 c = mix(de.yzw, para.xyz, mix(e, smoothstep(0.0, 1.0, t), 0.5));
    c.y += voa * sin(3.14159 * t) * min(1.4, 0.12 * longe);
    return c + (p - para.xyz) * (mix(0.45 * voa, 1.0, e) + sin(3.14159 * t) * 0.1);
  }
`
export const MATERIA = LUZ_DA_HORA + /* glsl */ `
  varying vec3 vCor, vFio, vRep, vMundo, vQ; varying float vMat, vMusgo; flat varying vec3 vMeia; flat varying vec2 vSorte; // place inside the solid (-1..1), its half sizes, two lots drawn for it
  uniform float uCinza, uTempo; uniform vec3 uSol;
  // Of the three distances to the sides of a solid, which one is in the middle: the side of the nearest edge.
  vec3 daQuina(vec3 e) { const vec3 X = vec3(1.0, 0.0, 0.0), Y = vec3(0.0, 1.0, 0.0), Z = vec3(0.0, 0.0, 1.0); return e.x < e.y ? (e.y < e.z ? Y : e.x < e.z ? Z : X) : (e.x < e.z ? X : e.y < e.z ? Z : Y); }
  // Mortar lies deeper than the bricks: the climb of a wall at the place \`q\` of a brick, from its joints.
  vec3 rebaixo(vec2 q, vec3 N) { vec2 d = vec2(1.0 - smoothstep(0.03, 0.11, min(q.x, 1.0 - q.x)), 1.0 - smoothstep(0.06, 0.24, min(q.y, 1.0 - q.y))) * sign(0.5 - q) * 0.5; return abs(N.x) > abs(N.z) ? vec3(0.0, d.y, d.x) : vec3(d.x, d.y, 0.0); }
  // The colour of a point. \`sobe\` is the climb of its relief along the grain and \`sobeR\` along the building.
  vec3 materia(vec3 N, out vec3 sobe, out vec3 sobeR, out float brilho, out float verniz) {
    vec3 c = vCor; int m = int(vMat + 0.5); sobe = vec3(0.0); sobeR = vec3(0.0); brilho = 0.0; verniz = 0.0;
    vec3 fx = dFdx(vFio), fy = dFdy(vFio), ln = normalize(cross(fx, fy)); // the face, seen along the grain
    // Distance to the nearest edge of the solid, in metres: the second smallest distance to the sides of its box.
    vec3 e = (1.0 - abs(vQ)) * vMeia; float menor = min(e.x, min(e.y, e.z)), maior = max(e.x, max(e.y, e.z)), quina = e.x + e.y + e.z - menor - maior;
    float r1 = vSorte.x, r2 = vSorte.y;
    vec3 tres = escalas(vRep * 0.55); float chao = max(vMundo.y, 0.0), grande = manchas(tres), pedra = 0.0, gasta = 0.0; // broad patches of weather, about two metres, one and a hand wide
    if (m == 0 || m == 1 || m == 10) {
      vec2 g = pele(m != 10 && r2 < 0.6 ? ${PELE.talhada} : ${PELE.pedra}, r1 > 0.5 ? vFio : vFio.xzy, r1 > 0.5 ? fx : fx.xzy, r1 > 0.5 ? fy : fy.xzy, r1 > 0.5 ? ln : ln.xzy, 1.0, sobe); if (r1 <= 0.5) sobe = sobe.xzy; float a = g.y, b = g.x; // half of them turned, so no two chisels slant alike
      c *= mix(vec3(0.93, 0.96, 1.02), vec3(1.06, 1.0, 0.92), tres.y) * (0.62 + 0.24 * a + 0.52 * b) * (0.88 + 0.24 * grande); pedra = 1.0;
      if (m != 10) {
        // Every block has its own shade, and one in twelve comes from a rustier bed of the quarry.
        c *= (0.84 + 0.30 * r1) * mix(vec3(0.95, 0.98, 1.05), vec3(1.06, 1.0, 0.91), r2); c = mix(c, c * vec3(1.12, 0.86, 0.66), step(0.92, fract(r1 * 7.3 + r2 * 3.1)) * 0.75);
        float k = nit(16.0);
        if (r2 >= 0.45 && k > 0.0) c *= 1.0 - 0.34 * (1.0 - smoothstep(0.0, 0.016, abs(ru(vFio * vec3(1.1, 4.2, 1.1) + 3.0 + a * 0.12) - 0.5))) * smoothstep(0.52, 0.66, ru(vFio * 2.6 + 17.0)) * k; // veins
        // Worn, paler arrises with small chips.
        gasta = 1.0 - smoothstep(0.004, 0.045, quina + (a - 0.5) * 0.045 + (b - 0.5) * 0.02);
        c = mix(c, c * 1.25 + 0.025, gasta * 0.65 * nit(12.0));
        if (m == 1) { c = mix(c, vec3(0.47, 0.40, 0.29) * (0.8 + 0.3 * b), (1.0 - smoothstep(0.0, 0.06, quina + (a - 0.5) * 0.06)) * 0.5); c *= 1.0 + 0.12 * smoothstep(0.05, 0.2, quina); verniz = 0.10; }
      }
    } else if (m == 2) {
      vec2 g = pele(${PELE.pedra}, vFio, fx, fy, ln, 0.6, sobe); float a = mix(g.x, g.y, 0.5);
      c *= (0.8 + 0.4 * a) * mix(vec3(0.94, 0.98, 1.06), vec3(1.08, 1.0, 0.94), r2) * (0.78 + 0.42 * r1) * (0.86 + 0.28 * grande);
      float lasca = 1.0 - smoothstep(0.002, 0.018, quina + (a - 0.5) * 0.02); gasta = lasca * 0.7; c = mix(c, c * 1.35 + 0.02, lasca * 0.6 * nit(20.0)); verniz = 0.16 + 0.14 * r2;
      if (vMusgo > 0.0) c = mix(c, vec3(0.60, 0.58, 0.36), smoothstep(0.55, 0.95, tres.z * 0.7 + fino(vRep * 19.0, 19.0) * 0.42) * vMusgo * 0.6);
    } else if (m == 3) {
      vec2 g = pele(${PELE.barro}, vFio, fx, fy, ln, 1.0, sobe); float a = g.y;
      // Hand-made tiles leave the kiln in every shade from straw to burnt brown.
      c = mix(c, vec3(dot(c, vec3(0.4, 0.5, 0.1))) * vec3(1.35, 1.0, 0.74), 0.30);
      c *= mix(vec3(0.66, 0.58, 0.56), vec3(1.22, 1.16, 1.02), smoothstep(0.0, 1.0, r1)); c = mix(c, c * vec3(1.02, 1.22, 1.32), step(0.80, r2) * 0.55); c = mix(c, c * vec3(0.55, 0.50, 0.52), step(r2, 0.09) * 0.7);
      c *= (0.60 + 0.24 * a + 0.34 * g.x) * (0.82 + 0.36 * grande);
      // Soot and rain gather at the lower lip and in the valleys between the tiles.
      c *= 1.0 - 0.30 * smoothstep(0.55, 1.0, abs(vQ.y) * step(vMeia.y, 0.2)) * (0.6 + 0.6 * a);
      float beico = 1.0 - smoothstep(0.004, 0.02, quina + (a - 0.5) * 0.02); gasta = beico * 0.7; c = mix(c, c * 1.22 + 0.012, beico * 0.5 * nit(18.0));
      float liquen = vMusgo > 0.0 ? smoothstep(0.62, 0.78, tres.z * 0.62 + fino(vRep * 17.0, 17.0) * 0.40) * vMusgo : 0.0; c = mix(c, vec3(0.52, 0.49, 0.33), liquen * 0.55); verniz = 0.13 * (1.0 - liquen);
    } else if (m == 4) {
      vec2 g = pele(${PELE.palha}, vFio, fx, fy, ln, 1.0, sobe); float a = g.x, b = g.x;
      c *= (0.52 + 0.62 * a + 0.34 * b) * (0.80 + 0.36 * r1); c = mix(c, vec3(dot(c, vec3(0.34, 0.5, 0.16))) * vec3(1.02, 0.98, 0.88), 0.25 + 0.5 * grande * r2);
      c *= 1.0 - 0.35 * smoothstep(0.86, 1.0, abs(vQ.x)) * (1.0 - a);
    } else if (m == 5) {
      float topo = smoothstep(0.7, 0.9, abs(ln.x));
      // Knots: the grain flows around them.
      float vao = vFio.x * 1.15, cel = floor(vao), noX = cel + 0.5 + (sorte(vec3(cel, r1 * 91.0, 2.0)) - 0.5) * 0.5, larg = vMeia.y > vMeia.z ? vMeia.y : vMeia.z, cy = vMeia.y > vMeia.z ? vQ.y : vQ.z, noY = (sorte(vec3(cel, r2 * 77.0, 5.0)) - 0.5) * 1.1;
      vec2 dn = vec2((vao - noX) / 1.15, (cy - noY) * larg); float dist = length(dn * vec2(0.55, 1.0)), tem = step(0.52, sorte(vec3(cel, r1 * 13.0, 9.0))) * step(0.035, larg) * (1.0 - topo), no = tem * (1.0 - smoothstep(0.010, 0.026, dist)), volta = tem * exp(-dist * 26.0) * 0.05 * sign(dn.y);
      vec2 g = pele(${PELE.madeira}, vFio + vec3(0.0, volta, volta), fx, fy, ln, 1.0 - topo, sobe); float a = g.y, b = g.x, racha = smoothstep(0.24, 0.08, g.x) * 0.7;
      c *= (0.80 + 0.36 * r1) * mix(vec3(1.05, 0.98, 0.90), vec3(0.96, 1.0, 1.04), r2);
      vec3 lado = c * (0.50 + 0.36 * a + 0.64 * b) * (0.88 + 0.24 * grande) * (1.0 - 0.5 * racha);
      lado = mix(lado, c * vec3(0.42, 0.34, 0.28) * (0.8 + 0.4 * sin(dist * 700.0)), no * 0.85 * nit(24.0));
      float lisa = 1.0 - smoothstep(0.003, 0.022, quina + (a - 0.5) * 0.02); gasta = lisa * 0.8 * (1.0 - topo); lado = mix(lado, c * 1.32 + 0.02, lisa * 0.45 * nit(16.0));
      // Two nail heads near each end of a board.
      float prego = step(vMeia.x, 1.6) * step(0.2, vMeia.x) * step(0.045, larg) * step(menor, 0.012) * (1.0 - smoothstep(0.007, 0.010, length(vec2(e.x - 0.055, (abs(cy) - 0.5) * larg)))) * nit(38.0);
      lado = mix(lado, vec3(0.055, 0.05, 0.05), prego * 0.9);
      vec3 ponta = c * 1.16 * (0.88 + 0.16 * sin(length(vFio.yz) * 95.0) * nit(15.0));
      c = mix(lado, ponta, topo); c = mix(c, vec3(dot(c, vec3(0.33))) * vec3(1.06, 1.04, 1.0), 0.18 + 0.22 * max(N.y, 0.0));
    } else if (m == 6) {
      vec3 rx = dFdx(vRep), ry = dFdy(vRep); vec2 g = pele(${PELE.reboco}, vRep + r1 * 7.0, rx, ry, N, 1.0, sobeR); float a = g.y, escorre = ru(vec3(vRep.x * 6.5, vRep.y * 0.6, vRep.z * 6.5));
      c *= 0.83 + 0.20 * grande + 0.05 * a + 0.09 * g.x; c = mix(c, c * vec3(0.95, 0.90, 0.80), smoothstep(0.5, 0.75, ru(vRep * 0.9 + 50.0)) * 0.5); c *= 1.0 - 0.13 * smoothstep(0.55, 0.9, escorre);
      c *= 1.0 - 0.26 * (1.0 - smoothstep(0.0, 0.012, abs(ru(vRep * vec3(1.9, 1.1, 1.9) + a * 0.1) - 0.5))) * nit(20.0) * smoothstep(0.55, 0.7, ru(vRep * 1.4 + 29.0));
      pedra = 0.35;
      // Where the plaster has come off, the brick behind it shows.
      float falta = ru(vRep * 1.25 + r1 * 40.0) * 0.72 + fino(vRep * 9.0, 9.0) * 0.20 + 0.14 * (1.0 - smoothstep(0.0, 0.16, quina)), caiu = smoothstep(0.705, 0.72, falta), beira = smoothstep(0.66, 0.705, falta) * (1.0 - caiu);
      float fila = floor(vMundo.y / 0.085), u = (abs(N.x) > abs(N.z) ? vRep.z : vRep.x) + mod(fila, 2.0) * 0.11; vec2 q = vec2(fract(u / 0.22), fract(vMundo.y / 0.085));
      float junta = max(1.0 - smoothstep(0.0, 0.08, min(q.x, 1.0 - q.x)), 1.0 - smoothstep(0.0, 0.16, min(q.y, 1.0 - q.y)));
      sobeR = mix(sobeR, rebaixo(q, N) * nit(12.0), caiu);
      vec3 tij = mix(vec3(0.47, 0.20, 0.12) * (0.72 + 0.5 * sorte(vec3(floor(u / 0.22), fila, 3.0))) * (0.8 + 0.3 * a), vec3(0.55, 0.48, 0.39), junta * nit(12.0) * 0.85);
      c = mix(c * (1.0 - 0.10 * beira), tij, caiu);
    } else if (m == 7) {
      // Cloth: a coarse weave, soft folds and a little dirt.
      vec2 g = pele(${PELE.pano}, vFio, fx, fy, ln, 1.0, sobe); c *= 0.66 + 0.26 * g.y + 0.36 * g.x; c = mix(c, c * vec3(0.72, 0.66, 0.56), smoothstep(0.52, 0.72, grande) * 0.35);
    }
    else if (m == 8) { vec2 g = pele(${PELE.barro}, vFio, fx, fy, ln, 0.7, sobe); c *= 0.76 + 0.22 * g.x + 0.08 * g.y + 0.18 * grande; }
    else if (m == 9) { vec2 g = pele(${PELE.pedra}, vFio, fx, fy, ln, 0.5, sobe); c *= 0.75 + 0.5 * g.x; c = mix(c, vec3(0.20, 0.09, 0.05), smoothstep(0.55, 0.8, ru(vRep * 7.0)) * 0.45); c = mix(c, c * 2.1 + 0.03, (1.0 - smoothstep(0.002, 0.010, quina)) * 0.6); verniz = 0.9; }
    else if (m == 14) {
      // Leaded panes: every little diamond leans its own way and catches a different piece of sky.
      float u = abs(N.x) > abs(N.z) ? vRep.z : vRep.x; vec2 q = vec2(u + vMundo.y * 0.72, u - vMundo.y * 0.72) / 0.105, cel = floor(q), f = abs(fract(q) - 0.5); float s1 = sorte(vec3(cel, 4.0)), chumbo = smoothstep(0.40, 0.45, max(f.x, f.y)) * nit(9.0);
      c = mix(vec3(0.035, 0.055, 0.075), vec3(0.36, 0.48, 0.58), clamp(0.10 + 0.55 * s1 * s1 + 0.25 * ru(vec3(u * 3.0, vMundo.y * 4.0, 2.0)), 0.0, 1.0)); c = mix(c, vec3(0.05, 0.05, 0.055), chumbo * 0.8); verniz = 0.8 * (1.0 - chumbo); brilho = 0.12;
      // A lamp or a fire behind the pane, brighter low down where the light stands. Which hours it burns come with the glass (mundo/montar.js).
      float luz = aceso(vSorte) * (1.0 - chumbo * 0.85); c = mix(c, vec3(1.0, 0.42, 0.09) * (0.75 + 0.5 * s1), luz); brilho = mix(brilho, 1.3, luz);
    }
    else if (m == 12) { c *= 0.75 + 0.7 * ru(vRep * 14.0 + vec3(0.0, uTempo * 0.9, 0.0)); brilho = 0.85; }
    else if (m == 13) {
      float fila = floor(vMundo.y / 0.085), u = (abs(N.x) > abs(N.z) ? vRep.z : vRep.x) + mod(fila, 2.0) * 0.11, k = nit(12.0);
      vec2 q = vec2(fract(u / 0.22), fract(vMundo.y / 0.085)); float junta = max(1.0 - smoothstep(0.0, 0.08, min(q.x, 1.0 - q.x)), 1.0 - smoothstep(0.0, 0.16, min(q.y, 1.0 - q.y)));
      c *= 0.8 + 0.4 * sorte(vec3(floor(u / 0.22), fila, 3.0)); c = mix(c, vec3(0.56, 0.49, 0.40), junta * k * 0.8) * (0.88 + 0.24 * grande); sobeR = rebaixo(q, N) * k; pedra = 0.5;
    }
    // Damp foot of the walls, then moss: it likes shade, flat tops and wet ground.
    if (m <= 6 || m == 10 || m == 13) {
      float molhado = clamp(exp(-chao * 2.3) * (0.55 + 0.8 * tres.y), 0.0, 1.0);
      if (m != 1) c *= mix(vec3(1.0), vec3(0.62, 0.61, 0.56), molhado * 0.75); verniz = max(verniz, molhado * pedra * 0.22);
      float musgo = vMusgo * smoothstep(0.62, 0.9, tres.y * 0.55 + tres.z * 0.28 + max(N.y, 0.0) * 0.26 + molhado * 0.3 - max(dot(N, uSol), 0.0) * 0.1);
      musgo *= m == 5 || m == 6 ? 0.35 : m == 4 ? 0.5 : 1.0;
      if (musgo > 0.0) c = mix(c, vec3(0.235, 0.29, 0.10) * (0.7 + 0.8 * fino(vRep * 26.0, 26.0)), musgo * 0.8); sobe *= 1.0 - 0.6 * musgo;
    }
    // A worn edge is round: the surface falls away towards it.
    sobe -= daQuina(e) * sign(vQ) * gasta * 0.42 * nit(14.0);
    return mix(c, vec3(0.545, 0.565, 0.56) * (0.12 + 1.45 * dot(vCor, vec3(0.3, 0.6, 0.1))), uCinza);
  }
`
function materiais(uni) {
  const base = (s) => {
    Object.assign(s.uniforms, uni, LUZES)
    s.vertexShader = NASCER + s.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = nascer(position);')
  }
  const solido = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide, shadowSide: THREE.DoubleSide })
  solido.customProgramCacheKey = () => 'materia'
  solido.onBeforeCompile = (s) => {
    base(s)
    s.vertexShader = 'uniform vec3 uSol; attribute vec4 cor; attribute vec3 fio; attribute vec4 dentro, meia; varying vec3 vCor, vFio, vRep, vMundo, vQ; varying float vMat, vMusgo; flat varying vec3 vMeia; flat varying vec2 vSorte;\n' + s.vertexShader.replace('#include <shadowmap_vertex>', PANO_AO_SOL).replace('#include <color_vertex>', `
      float etiqueta = floor(cor.a * 255.0 + 0.5); vMat = mod(etiqueta, 16.0); vMusgo = floor(etiqueta / 16.0) / 15.0;
      vQ = dentro.xyz; vMeia = meia.xyz * 1.275; vSorte = vec2(dentro.w * 0.5 + 0.5, meia.w); vCor = pow(cor.rgb, vec3(2.2)); vFio = fio; vRep = position; vMundo = (modelMatrix * vec4(nascer(position), 1.0)).xyz;`)
    s.fragmentShader = RUIDO + MIUDO + OCUPA + EM_VOLTA + PELES + MATERIA + s.fragmentShader
      .replace('#include <lights_lambert_pars_fragment>', lambertCom(`float dNL = dot( geometryNormal, directLight.direction ); vec3 dotNL = vec3(saturate(dNL)); if (abs(vMat - 7.0) < 0.5) dotNL += ${PANO};`))
      .replace('#include <color_fragment>', '')
      .replace('#include <normal_fragment_maps>', `
        vec3 nMundo = inverseTransformDirection(normal, viewMatrix); vec3 sobe, sobeR; float brilho, verniz;
        diffuseColor.rgb = materia(nMundo, sobe, sobeR, brilho, verniz);
        normal = relevarReta(normal, dFdx(vRep), dot(sobe, dFdx(vFio)) + dot(sobeR, dFdx(vRep)), dot(sobe, dFdy(vFio)) + dot(sobeR, dFdy(vRep)));`)
      .replace('#include <emissivemap_fragment>', '')
      .replace('#include <aomap_fragment>', `
        float ab = aberto(vMundo, nMundo); reflectedLight.indirectDiffuse *= emVolta(ab, vMundo.y) * rodape(vMundo.y, nMundo.y);
        totalEmissiveRadiance += diffuseColor.rgb * brilho;
        if (verniz > 0.0) { vec3 meioDia = normalize((viewMatrix * vec4(uSol, 0.0)).xyz + vec3(0.0, 0.0, 1.0)); float claro = dot(reflectedLight.directDiffuse, vec3(0.33)) / max(0.02, dot(diffuseColor.rgb, vec3(0.33))); totalEmissiveRadiance += vec3(1.0, 0.95, 0.86) * claro * verniz * pow(max(dot(normal, meioDia), 0.0), 26.0) * 0.55 * (1.0 - uCinza); }`)
  }
  const sombra = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide })
  sombra.customProgramCacheKey = () => 'materia-sombra'
  sombra.onBeforeCompile = base
  return { solido, sombraSolida: sombra, ...materiaisDePlanta(uni) }
}

// --- what is already built, as a coarse 3D map ---
const CEL = 0.27, NX = 160, NY = 40, NZ = 152, ORIGEM = [-NX * CEL / 2, -0.2, -NZ * CEL / 2]
function criarOcupacao(uni) {
  const dados = new Uint8Array(NX * NY * NZ), soma = new Float32Array(NX * NY * NZ), tex = new THREE.Data3DTexture(dados, NX, NY, NZ)
  tex.format = THREE.RedFormat
  tex.minFilter = THREE.LinearMipmapLinearFilter
  tex.magFilter = THREE.LinearFilter
  tex.generateMipmaps = true
  tex.unpackAlignment = 1
  uni.uOcupa = { value: tex }
  uni.uOrigem = { value: new THREE.Vector3(...ORIGEM) }
  uni.uTamanho = { value: new THREE.Vector3(NX * CEL, NY * CEL, NZ * CEL) }
  let mudou = true, antes = -9
  return {
    tex,
    limpar() { dados.fill(0); soma.fill(0); mudou = true },
    celula: (x, y, z) => { const i = Math.floor((x - ORIGEM[0]) / CEL), j = Math.floor((y - ORIGEM[1]) / CEL), k = Math.floor((z - ORIGEM[2]) / CEL); return i < 0 || j < 0 || k < 0 || i >= NX || j >= NY || k >= NZ ? -1 : i + NX * (j + NY * k) },
    encher(lista) { for (let i = 0; i < lista.length; i += 2) { const c = lista[i]; dados[c] = Math.min(255, (soma[c] += lista[i + 1]) * 255) } mudou = true },
    // Uploading a million cells is cheap once in a while, not on every frame.
    enviar(agora, ja) { if (mudou && (ja || agora - antes > 0.35 || agora < antes)) { tex.needsUpdate = true; mudou = false; antes = agora } },
  }
}

export function criarMundoDePecas(pecas, uni) {
  const linhas = Math.ceil(pecas.length / LARG) * 2, dados = new Float32Array(LARG * linhas * 4), textura = new THREE.DataTexture(dados, LARG, linhas, THREE.RGBAFormat, THREE.FloatType)
  uni.uPecas = { value: textura }
  const ocupa = criarOcupacao(uni), lugar = (i) => [((i % LARG) + Math.floor(i / LARG) * 2 * LARG) * 4, ((i % LARG) + (Math.floor(i / LARG) * 2 + 1) * LARG) * 4]
  const conta = new Map([[null, 0]]), plantas = [], centros = [], enche = []
  for (const p of pecas) if (p.solidos) { const g = p.gira ?? null; let n = conta.get(g) ?? 0; for (const f of p.solidos) for (const q of f) n += (q.length - 2) * 3; conta.set(g, n) }
  const alvos = new Map([...conta].map(([g, n]) => [g, { n: 0, idx: [], pos: new Float32Array(n * 3), nor: new Int8Array(n * 4), cor: new Uint8Array(n * 4), fio: new Float32Array(n * 3), dentro: new Int8Array(n * 4), meia: new Uint8Array(n * 4), ids: new Float32Array(n), pecas: [] }]))
  // The standing pieces are drawn as each pass needs them, so their triangles are kept by piece, with the solid each came from.
  const solidos = pecas.map(() => null)
  let quantos = 0
  pecas.forEach((p, i) => {
    let centro, cheia = []
    if (p.flora) {
      const f = p.flora
      plantas.push({ i, ...f })
      centro = [f.x, f.y ?? 0, f.z]
      // Crowns dim the light around them a little, even where they cast no hard shadow.
      const r = { bordo: [1.2, 2.4], carvalho: [1.35, 2.6], betula: [0.8, 2.5], salgueiro: [1.2, 2.1], cipreste: [0.42, 2], pinheiro: [0.75, 2], macieira: [0.65, 1.25], moita: [0.45, 0.35], roseira: [0.45, 0.35] }[f.sp]
      if (r) { const R = r[0] * f.k, cy = centro[1] + r[1] * f.k; for (let x = -R; x <= R; x += CEL) for (let y = -R; y <= R; y += CEL) for (let z = -R; z <= R; z += CEL) if (x * x + y * y + z * z < R * R) { const c = ocupa.celula(centro[0] + x, cy + y, centro[2] + z); if (c >= 0) cheia.push(c, 0.2) } }
    } else {
      const alvo = alvos.get(p.gira ?? null), g = p.gira?.centro ?? [0, 0, 0], min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity], comeco = alvo.n, etiqueta = Math.round((p.musgo ?? 0.4) * 15) * 16
      if (p.gira) alvo.pecas.push(i)
      for (const f of p.solidos) {
        const cor = pintar(p, f), de = alvo.idx.length, o = gravar(alvo, f, cor, etiqueta + cor[3], p.liso, i, g, quantos++)
        if (p.gira) continue
        ;(solidos[i] ??= []).push([de, alvo.idx.length, f])
        espalhar(o, CEL, ocupa.celula, cheia)
      }
      for (let k = comeco * 3; k < alvo.n * 3; k++) { const e = k % 3, v = alvo.pos[k]; if (v < min[e]) min[e] = v; if (v > max[e]) max[e] = v }
      centro = min.map((v, k) => (v + max[k]) / 2)
    }
    centros.push(centro)
    enche.push(cheia)
    const [a, b] = lugar(i)
    dados.set([NUNCA, ...centro], a)
    dados.set([...centro, 1], b)
  })
  textura.needsUpdate = true

  const mat = materiais(uni), grupo = new THREE.Group(), floresta = criarPlantas(plantas, mat)
  grupo.add(floresta.grupo)
  let emPe = null
  const malhas = [...alvos].map(([gira, d]) => {
    const g = new THREE.BufferGeometry(), atributo = (nome, dados, tam, norm) => g.setAttribute(nome, new THREE.BufferAttribute(dados.slice(0, d.n * tam), tam, norm))
    atributo('position', d.pos, 3); atributo('normal', d.nor, 4, true); atributo('cor', d.cor, 4, true); atributo('fio', d.fio, 3)
    atributo('dentro', d.dentro, 4, true); atributo('meia', d.meia, 4, true); atributo('peca', d.ids, 1)
    if (gira) g.setIndex(new THREE.BufferAttribute(Uint32Array.from(d.idx), 1))
    const m = new THREE.Mesh(g, mat.solido)
    m.customDepthMaterial = mat.sombraSolida
    m.castShadow = m.receiveShadow = true
    m.frustumCulled = false
    if (gira) m.position.set(...gira.centro)
    else emPe = criarMalhaEmPe(m, d, solidos)
    grupo.add(m)
    return { m, gira, pecas: d.pecas, ang: 0, peso: 0, eixo: gira && new THREE.Vector3(...gira.direcao) }
  })
  const rodas = malhas.filter((r) => r.gira)
  let margeado = false
  return {
    grupo, centros, ocupa, rodas,
    triangulos: [...conta.values()].reduce((a, b) => a + b, 0) / 3,
    nascer(i, quando, de) {
      const p = pecas[i], c = centros[i], [a, b] = lugar(i)
      ocupa.encher(enche[i])
      if (p.flora) return floresta.nascer(i, quando)
      if (!p.gira) emPe.nascer(i)
      // Turning parts appear on their axle, the rest flies from the builder's hands.
      const origem = p.gira ? c : de ?? [c[0], c[1] + 1.6, c[2]]
      dados.set([quando, ...origem], a)
      dados[b + 3] = 0.36 + Math.hypot(origem[0] - c[0], origem[1] - c[1], origem[2] - c[2]) * 0.035
      textura.needsUpdate = true
    },
    // Back to the empty ground.
    esquecer() {
      for (let i = 0; i < pecas.length; i++) dados[lugar(i)[0]] = NUNCA
      textura.needsUpdate = true
      emPe?.esquecer()
      ocupa.limpar()
      plantas.forEach((p) => floresta.nascer(p.i, NUNCA))
    },
    // Enough points to frame the whole village from any side.
    pontos() {
      // Sampled corner by corner of the triangles, not of the vertices they share, so the frame does not depend on the sharing.
      const r = [], fixo = alvos.get(null), cantos = fixo?.idx.length ?? 0, passo = Math.max(3, Math.ceil(cantos / 24000) * 3)
      for (let c = 0; c < cantos; c += passo) { const v = fixo.idx[c] * 3; r.push(fixo.pos[v], fixo.pos[v + 1], fixo.pos[v + 2]) }
      for (const p of plantas) { const [, , alto] = ESPECIES[p.sp]; r.push(p.x, 0, p.z, p.x, (p.y ?? 0) + alto * p.k, p.z) }
      for (const { gira, m } of rodas) { const q = m.geometry.attributes.position.array, idx = m.geometry.index.array; for (let c = 0; c < idx.length; c += 30) { const v = idx[c] * 3; r.push(q[v] + gira.centro[0], q[v + 1] + gira.centro[1], q[v + 2] + gira.centro[2]) } }
      return r
    },
    folhagem: floresta.folhagem,
    // Leaves out of each pass what it cannot see, from the next picture on.
    recortar(recorte) {
      if (!margeado) { margeado = true; floresta.margear(recorte) }
      floresta.recortar(recorte)
      emPe?.recortar(recorte)
    },
    // Told before each pass of a frame picks what it draws.
    passar: floresta.passar,
    // Wheels and sails only start once every part of them is up.
    girar(dt, completa) {
      for (const r of rodas) {
        r.peso += ((completa(r.pecas) ? 1 : 0) - r.peso) * Math.min(1, dt * 0.8)
        r.ang += dt * r.gira.vel * r.peso
        r.m.quaternion.setFromAxisAngle(r.eixo, r.ang)
      }
    },
    apontar(t) { for (const r of rodas) r.m.quaternion.setFromAxisAngle(r.eixo, t * r.gira.vel) },
    liberar() { floresta.liberar(); malhas.forEach(({ m }) => m.geometry.dispose()); Object.values(mat).forEach((m) => m.dispose()); textura.dispose(); ocupa.tex.dispose() },
  }
}
