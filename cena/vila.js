import { iniciar } from './palco.js'
import { amostras } from '../gerador/torre.js'
import { gerarVila, vilaAleatoria, amostrasVila, VILAS, TIPOS_VILA } from '../gerador/vila.js'
iniciar({
  prontas: VILAS, gerar: gerarVila, aleatoria: vilaAleatoria, amostras: () => amostrasVila(amostras()), tipos: TIPOS_VILA, alcance: 27, ciclo: false, colorida: true,
  ritmos: { calmo: { montar: 540, total: 900 } },
})
