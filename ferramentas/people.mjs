// The people that the crossing meter looks at.
import { vestir } from '../jogo/gente/aparencia.js'
import { writeFileSync } from 'node:fs'
const OF = ['padeiro','ferreiro','carpinteiro','pescador','taberneiro','oleiro','tecela','lavrador','apicultora','pedreiro','lenhador','morador'], todos = []
for (let id = 1; id <= 60; id++) for (const oficio of OF) for (const fem of [true, false]) for (const idade of oficio === 'morador' ? ['adulto','idoso','crianca'] : ['adulto','idoso']) { const p = { id, tipo: 'vizinho', oficio, fem, idade }; p.roupa = vestir(p); todos.push(p) }
writeFileSync(new URL('./povo.json', import.meta.url), JSON.stringify(todos))
