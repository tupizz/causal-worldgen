# The engine and its rules

`engine/` answers questions about an endless world.
It draws nothing and has no dependencies.

## Entry points

| Call | Answer |
| --- | --- |
| `criarEngine({ semente, ajustes, regras, lingua })` | A world. `ajustes` are `agua`, `serra`, `mata` and `gente` (water, mountains, forest, people), each from 0 to 1. `lingua` is `'pt'` (default) or `'en'` and changes only the words. |
| `mundo.solo(x, z)` | Height of the ground in metres. Below 0 is sea. |
| `mundo.ler(x, z)` | Height, water, road, lot, climate and rock at a point. |
| `mundo.porque(x, z, hora)` | `{ nome, onde, razoes, forma }`: what is there, in which village, why, and its outline. With an hour, also the mist lying there at that hour. |
| `mundo.vilas(x, z, radius)` | Villages around a point. |
| `mundo.planta(village)` | Its plan: `lotes` (what stands), `futuros` (houses still to be built), paths and roads. |
| `mundo.mato.arvores(x, z, side)` | Trees and boulders of a square. |
| `mundo.gente(village)` | Residents and the segments of their day and night. |

## Files

| File | What it does |
| --- | --- |
| `engine/engine.js` | the entry point |
| `engine/nucleo.js` | random numbers by place, and layers computed only when somebody asks |
| `engine/terra.js` | relief, rivers, lakes, climate, rock |
| `engine/povo.js` | villages, roads, bridges, lots |
| `engine/mato.js` | plants |
| `engine/gente.js` | each resident's day |
| `engine/hora.js` | how long a day is, and the hour a clock shows |
| `engine/noite.js` | when each house sleeps, and who has a reason to be awake |
| `engine/andar.js` | where people can walk |
| `engine/obra.js` | the stages of a building site |
| `engine/crescer.js` | the village that grows |
| `engine/porque.js` | the explanations |
| `engine/construir.js` | the pieces of each building |
| `engine/regras.js` | what a village may have, where each thing likes to be and why |

In the world page, `#m=7` at the end of the address always opens the same world, and `&agua=80&serra=30&mata=50&gente=60` move the dials.

## Determinism

Every draw comes from `misturar(seed, i, j)`, a hash of the seed and a cell.
Each kind of decision has its own channel, so asking for one thing never changes another.
Two engines with the same seed answer the same, whatever the order of the questions; `ferramentas/conferir-mundo.mjs` checks this.

## Order of causes

```mermaid
flowchart TD
  noise[noise: land and sea, hills, ridges] --> rain[rain runs to the lowest neighbour]
  rain --> lakes[hollows fill and spill over the lowest pass]
  lakes --> beds[rivers carve their beds]
  beds --> climate[climate: west wind, rain shadow, wet banks]
  climate --> sites[village sites: water near, flat, fertile]
  sites --> roads[roads that avoid slopes; bridges where they fit]
  roads --> lots[rules place lots]
  lots --> forest[forest where climate allows and people did not clear]
```

## The rules of a village

`engine/regras.js` is a list.
Each entry says what a village may have, where it likes to be and why, and the order of the list is the order in which things claim ground.
Today it holds the well, market stall, water mill, church, house, windmill, pier, field, haystack and signpost.

| Field | Meaning |
| --- | --- |
| `nome` | what it is |
| `ancora` | which places to look at: `praça` (square), `rua` (street), `entorno` (around), `alto` (high ground), `campo` (fields), `margem` (river bank), `beira` (still water) |
| `quantos` | how many this village wants |
| `tamanho` | length and depth of the lot |
| `nota` | how good a free spot is; `NaN` refuses it |
| `porque` | the reasons, with numbers measured there |

Optional fields set what the lot tolerates (`folga`, `rua`, `desnivel`, `seco`, `molhado`), which way it faces (`vira`) and details decided once the spot is chosen (`planejar`, `depois`).

## Teaching it something new

Here the engine learns that a village with an orchard keeps beehives beside it.

```js
{
  nome: 'colmeias', ancora: 'campo', folga: 0.35, rua: 0.7, desnivel: 1.2,
  quantos: (v, c) => (c.lotes.some((t) => t.cultura === 'pomar') ? 1 : 0),
  tamanho: () => [2, 1.4],
  nota: (t, c) => { const p = perto(c, t, (o) => o.cultura === 'pomar'); return p && p[0] < 30 ? 1 - p[0] * 0.05 : NaN },
  planejar(t, c) { t.nome = c.diz('Colmeias', 'Beehives') },
  porque: (t, c) => { const d = metros(perto(c, t, (o) => o.cultura === 'pomar')[0]); return [c.diz(`As abelhas precisam de flor: o pomar fica a ${d}.`, `Bees need flowers, and the orchard is ${d} away.`)] },
},
```

Add it at the end of `REGRAS`, so the orchard already exists when the hives look for a place.
`perto` and `metros` are helpers already available in that file.
Every name and sentence is written in both languages with `c.diz(portuguese, english)`.

To draw it, give the same name a shape in `engine/construir.js` (an entry in `PERTO`) and a height in `ALTURA`:

```js
colmeias: (o) => { for (const x of [-0.65, 0, 0.65]) o.por('viga', 1, [mover(bloco(0.45, 0.55, 0.45), [x, 0.3, 0]), mover(bloco(0.55, 0.08, 0.55), [x, 0.62, 0])], 0.42) },
```

We ran exactly this on world 7.
Of the 29 villages within 900 m of the origin, 26 placed hives.
At the Vila do Moinho they went between the orchard and the kitchen garden, and touching them answered "Bees need flowers, and the orchard is 9 m away":

![Three hives between an orchard and a kitchen garden, with the card that explains them](media/teach-hives.webp)

The example is not part of the engine; the change was undone after the run.
A shape for the far view (`LONGE`) was left out, so the hives would not show from high up.

To try a rule without editing any file, pass your own list:

```js
import { criarEngine } from './engine/engine.js'
import { REGRAS } from './engine/regras.js'
const mundo = criarEngine({ semente: 7, regras: [...REGRAS, myRule] })
```
