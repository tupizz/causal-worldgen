# causal-worldgen

A from-scratch procedural world where every river, road, house and person is there for a reason the engine can state.

![The same piece of land as each cause is added: relief, water, climate, roads, houses, plants](docs/media/layers.gif)

**Live demo:** <https://causal-worldgen.vercel.app>

| Page | What it is |
| --- | --- |
| [Endless world][world] | Pan, zoom and turn over land with no edge. Touch anything to read why it is there. |
| [Builder game][builder] | Raise a village piece by piece, with neighbours and hired builders. |
| [Village][village] | A whole village assembling itself from thousands of pieces and plants. |
| [Plant bench][plants] | Each of the 29 plant species up close. |

The website opens these four pages; the repository also builds a page of ruined towers (`torres-em-ruinas.html`).
For now the pages and the engine's explanations are in Portuguese.

No texture or model file is loaded: every shape and every material is computed in the browser.
The only runtime dependency is [Three.js](https://threejs.org), and the engine that decides the world does not use even that.

![A village beside its river: stone bridges, a water mill, a church on the square and fields around](docs/media/world-village.webp)

## How it works

The engine takes one seed and four dials (water, mountains, forest, people) and answers questions about any point of an endless plane.
Nothing is generated ahead of time.
A layer is computed the first time somebody asks about a place, and the same place always gets the same answer, in any order.

```mermaid
flowchart LR
  seed[seed + 4 dials] --> relief --> water --> climate --> villages --> roads --> lots --> plants --> people
```

1. **Seed.** Every number comes from a hash of the seed and the place, never from a running random generator.
2. **Relief.** Noise at several sizes makes sea, plains, hills and ridges.
3. **Water.** Rain collects on a coarse grid and runs to the lowest neighbour. Hollows fill into lakes that spill over their lowest pass, so every river ends in a lake or the sea.
4. **Climate.** Wind from the west brings rain, ridges keep it on one side, and ground near water is wetter.
5. **Villages.** A site is chosen for water close by but above the floods, flat ground and soil that grows something.
6. **Roads.** Two villages are joined unless a third one stands between them. The path goes around hills and crosses rivers only where a bridge fits.
7. **Lots.** [Rules](engine/regras.js) place the well, mill, church, houses and fields where each one likes to be, and keep the reason.
8. **Plants.** Forest follows moisture and height, stops at roads and walls, and is cleared around villages.
9. **People.** Each resident has a home, a trade and a day, and together they build the next house.

## Ask why

`mundo.porque(x, z)` answers from the same numbers that put the thing there.
These are real answers from world 7, in the Portuguese the engine speaks today:

```js
import { criarEngine } from './engine/engine.js'
const mundo = criarEngine({ semente: 7 })
mundo.porque(-529, 56)
// { nome: 'Moinho d’água',
//   razoes: ['A roda precisa de correnteza, e aqui o Rio do Salgueiro junta a chuva de 3 hectares.',
//            'Fica a 53 m da praça, o trecho bom mais perto das casas.'] }
```

| Where | Answer | In English |
| --- | --- | --- |
| Water mill | A roda precisa de correnteza, e aqui o Rio do Salgueiro junta a chuva de 3 hectares. | The wheel needs a current, and here the Willow River gathers the rain of 3 hectares. |
| Smithy | Fica na estrada para Vale do Ferreiro, a 25 m da praça: perto dos cavalos e longe do resto, porque a forja solta faísca. | It is on the road to Vale do Ferreiro, 25 m from the square: near the horses and away from the rest, because a forge throws sparks. |
| Thatched cottage | O telhado é de palha: sobra do trigo colhido a 18 m. | The roof is thatch, left over from the wheat harvested 18 m away. |
| Stone bridge | São 6,7 m de água: madeira não aguentaria, por isso é de pedra, em dois arcos. | There are 6.7 m of water: timber would not hold, so it is stone, on two arches. |

![The card that opens when a house is touched, listing why it faces that road and what it is built of](docs/media/world-why.webp)

## Quick start

You need [Node.js](https://nodejs.org) (tested with 26).

```sh
npm ci
npm run build
```

`npm run build` writes five self-contained HTML files in the project folder.
Open `mundo.html` (endless world), `construtor.html` (builder game), `vila.html` (village), `bancada.html` (plants) or `torres-em-ruinas.html` (ruined towers) with a double click.

The [architecture](docs/architecture.md) page explains the build.
The browser tests and tools need Google Chrome, and the videos need `ffmpeg`.

To build the website:

```sh
npm run build:site
npm run serve
```

`serve` shows `dist/` at <http://localhost:4173>.

## Use the engine in your own project

The folders `engine/` and `gerador/` are plain JavaScript modules with no dependencies and no drawing code.
Copy both and import the engine:

```js
import { criarEngine } from './engine/engine.js'

const mundo = criarEngine({ semente: 7, ajustes: { agua: 0.6 } })
mundo.solo(0, 0)                // height of the ground, in metres
mundo.ler(0, 0)                 // water, road, lot, climate and rock at that point
mundo.porque(0, 0)              // what is there and why
for (const v of mundo.vilas(0, 0, 300)) mundo.planta(v).lotes   // villages nearby and their lots
mundo.mato.arvores(0, 0, 64)    // trees of a 64 m square
mundo.gente(mundo.vilas(0, 0, 700)[0])   // who lives in a village and how their day goes
```

Code identifiers are in Portuguese.
The [glossary](docs/glossary.md) translates the ones you will meet.

## Project map

| Path | What is inside |
| --- | --- |
| `engine/` | The world: terrain, water, villages, roads, lots, plants, people, explanations. No Three.js. |
| `gerador/` | Recipes for buildings, towers and plants as lists of pieces. No Three.js. |
| `mundo/` | The endless world page: workers, ground, water, clouds, far-view pictures. |
| `jogo/` | The builder game and the animated people. |
| `cena/` | Lighting and materials shared by the village, tower and plant pages. |
| `ferramentas/` | Build, checks, browser tests, measurements and the picture script. |
| `site/` | The website's home page. |

## Documentation

- [Architecture](docs/architecture.md)
- [The engine and its rules](docs/engine.md), with a worked example of teaching it something new
- [Rendering](docs/rendering.md)
- [The living village](docs/living-village.md)
- [The builder game](docs/builder-game.md)
- [Performance](docs/performance.md)
- [Testing](docs/testing.md)
- [Glossary](docs/glossary.md)
- [How it was built](docs/history.md)

## Test

```sh
npm run check            # the checks that need no browser
npm run test:browser     # plays the pages in Google Chrome
```

See [testing](docs/testing.md) for what each one covers.

## Limits

- Phones are tested only as Chrome emulations of their size and touch, never on a real device.
- Safari and Firefox are not tested.
- The browser tests use Chrome with the Metal graphics backend, so they were run on macOS only.
- The pages, buttons and explanations are in Portuguese.
  Code comments are in English and identifiers are in Portuguese.
- The world is flat ground seen from above at a fixed angle: there is no first-person view and nothing underground.
- What the builder game saves and how far a village has grown stay in your browser's storage.

## Credit

The project was inspired by a [video by @neilsonks](https://x.com/neilsonks/status/2135529394915426592) of ruined towers assembling piece by piece.
It is inspiration only: no code or art came from it.

## License

No license has been chosen yet, so all rights are reserved for now.

<!-- The address of the website. ferramentas/site.mjs holds the same one for the sharing tags. -->
[world]: https://causal-worldgen.vercel.app/world
[builder]: https://causal-worldgen.vercel.app/builder
[village]: https://causal-worldgen.vercel.app/village
[plants]: https://causal-worldgen.vercel.app/plants
