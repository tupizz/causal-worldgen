import { iniciar } from './palco.js'
import { gerarTorre, receitaAleatoria, amostras, TORRES, TIPOS } from '../gerador/torre.js'
iniciar({
  prontas: TORRES, gerar: gerarTorre, aleatoria: receitaAleatoria, amostras, tipos: TIPOS, alcance: 11,
  ritmos: { calmo: { montar: 150, total: 330 }, original: { montar: 40, total: 75 } }, // the second one was measured in neilson's video, at 60 fps
})
