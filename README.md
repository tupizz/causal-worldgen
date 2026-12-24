# causal-worldgen

A from-scratch procedural world where every river, road, house and person is there for a reason the engine can state.

![The same piece of land as each cause is added: relief, water, climate, roads, houses, plants](docs/media/layers.gif)

It holds an endless world, a game where you build a village, a village that assembles itself, a bench of plants and a set of ruined towers.
No texture or model file is loaded: every shape and material is computed in the browser.
The only runtime dependency is [Three.js](https://threejs.org), and the engine that decides the world does not use even that.
For now the pages and the engine's explanations are in Portuguese.

![A village beside its river: stone bridges, a water mill, a church on the square and fields around](docs/media/world-village.webp)

## Quick start

You need [Node.js](https://nodejs.org) (tested with 26).

```sh
npm ci
npm run build
```

The build writes one self-contained HTML file per page into the project folder.
Open any of them with a double click:

| File | Page |
| --- | --- |
| `mundo.html` | endless world |
| `construtor.html` | builder game |
| `vila.html` | a whole village |
| `bancada.html` | plant bench |
| `torres-em-ruinas.html` | ruined towers |

`node ferramentas/build.mjs vila.html construtor.html` rebuilds only the pages you name.
The code of `mundo.html` and `construtor.html` travels compressed inside the page, which unpacks itself (`ferramentas/abrir-pacote.js`), to keep the files small enough to publish.
To compress another page, set `comprimir: true` on it in `ferramentas/build.mjs`.
The build stops if a page would carry the path of your home folder.

## Endless world

`mundo.html` shows a world with no edge.
Everything has a cause, always in the same order: relief, water, climate, villages, roads, houses, plants, residents.
Touch any point to read why it is there.

`#m=7` at the end of the address always opens the same world.
`&agua=80&serra=30&mata=50&gente=60` move the dials: water, mountains, forest and people.

![The card that opens when a house is touched, listing why it faces that road and what it is built of](docs/media/world-why.webp)

### The engine

`engine/` draws nothing, so it can serve another game.
It needs `gerador/` beside it and no other dependency.

```js
import { criarEngine } from './engine/engine.js'
const mundo = criarEngine({ semente: 7, ajustes: { agua: 0.6 } })
mundo.solo(0, 0)      // height of the ground, in metres
mundo.porque(0, 0)    // what is there and why
mundo.vilas(0, 0, 300).map(mundo.planta)   // villages nearby and their lots
```

Code comments are in English and identifiers are in Portuguese.

| File | What it does |
| --- | --- |
| `engine/nucleo.js` | random numbers by place, and layers computed only when somebody asks |
| `engine/terra.js` | relief, rivers, lakes, climate, rock |
| `engine/povo.js` | villages, roads, bridges, lots |
| `engine/mato.js` | plants |
| `engine/gente.js` | each resident's day |
| `engine/andar.js` | where people can walk |
| `engine/obra.js` | the stages of a building site |
| `engine/crescer.js` | the village that grows |
| `engine/porque.js` | the explanations |
| `engine/construir.js` | the pieces of each building |
| `engine/regras.js` | what a village may have, where each thing likes to be and why |

To teach the engine something new, add an entry to `engine/regras.js`.
Each entry has a name, the kind of place to look at, how many a village wants, the lot size, a score for a free spot and the reasons in words; the header of that file describes every field.
Give the same name a shape in `engine/construir.js` for it to be drawn.

### How the page draws it

- `mundo/` is the page. The heavy work runs in separate workers (`oficina.js`), so the screen does not freeze.
- Far view: `mundo/retratos.js` photographs each finished building from the camera's angle and shows the picture instead of the model, keeping the distance of each point so trees still pass in front and behind.
- `mundo/ar.js` says where there is cloud, lays its shadow on the ground and adds the haze of the distance, all growing as the camera rises.
- Clouds: `mundo/nuvens.js` draws the volume into a small picture before the world and lays it over as the last object of the scene.
  **Keep that order**: switching render target after the main picture costs several times more on the graphics card.
  Near the middle of the view the clouds shrink into flecks, so the village stays in sight.
- Ground: `cena/solo.js` computes seven materials (grass, clover, earth, sand, mud, stone, leaves) and `mundo/terreno.js` picks and mixes the three strongest at each point.
- Water: `mundo/aguas.js` gives colour by depth, current, sun glints and foam only where there is a cause (pillar, wheel, pier, rock, beach).
  `mundo/reflexo.js` draws houses and trees upside down, only from near and only when the view changes.

### Residents and building sites

- Each resident has a home, a trade and a day: they go out, work with the gesture of their trade, fetch and carry things, stop to talk and rest. Touch one to read what they are doing and why.
- The village grows into lots that the seed and `regras.js` reserve, up to six per village.
  Residents fetch wood, stone, clay, sand and thatch from where they exist, carry them to the site and build in 15 stages, from the marked lot to the cleared site.
  A finished house gets its residents before the next one starts.
- Touch a building site to see the stage, what is missing, what is in the heaps and who works there.
- Days and building sites follow from the seed and the world's clock, so the same address gives the same result.
  Only the elapsed time is saved, on your device; if the browser refuses, the page starts from the beginning.
- Drawing is in `mundo/moradores.js` and `mundo/canteiros.js`, and the bodies in `jogo/bonecos.js`.
- Each resident's looks come from the seed: body, age, skin, face, hair, beard, clothes and accessories, and nobody in a village comes out as a copy.
- The planted foot stays on the ground, the body leans when speeding up and on slopes, and each walks their own way.
- At work the tool touches the piece, the rock, the trunk or the garden row, and benches (anvil, table, trestle) appear only where the world has no such object.
- The body lives in `jogo/gente/`: `aparencia.js` (who they are), `roupa.js` and `cabeca.js` (the mesh), `gestos.js` (what the hands do), `passo.js` (the feet) and `animar.js` (the skeleton of each frame).

![Residents walking while a house goes up](docs/media/village-life.gif)

## Village

`vila.html` assembles a whole village: church, two mills, bridge, square, houses, gardens and a ruined tower.
The `Cinza` button takes the colour away and `Colorir` brings it back.

- The generator is `gerador/vila.js` (plan and relief), `gerador/obras.js` (buildings), `gerador/oficios.js` (the work of each house), `gerador/flora.js` (29 plant species) and `gerador/materiais.js` (colours).
- The drawing is `cena/mundo.js`, which joins `chao.js` (earth, grass and pebbles), `materia.js` (stone, tile, wood, thatch, glass), `plantas-vivas.js`, `agua.js` and `fumaca.js`, plus `nuvem.js` for whoever asks for cloud shadows.
- No ready-made image is used: every texture is computed.
- `bancada.html` shows each plant up close.

![A village assembling itself piece by piece](docs/media/village-build.gif)

## Builder game

In `construtor.html` you walk around the map, sites rise as you come near, neighbours help for 20 seconds and hired builders stay for good.
Cloud shadows pass over the village; the game camera sits below the clouds, so they are not seen.

![Buildings rising as the builder walks between them](docs/media/builder.gif)

### On a phone

- Drag your thumb anywhere to walk: the stick is born where the finger lands, so it serves either hand, upright or sideways.
  Tap a place or a site to go there, and use two fingers to zoom.
- The arrow with a site's name shows where the next one is; tap it to go.
- Grey, sound and new village sit behind the menu button, and dropping a village you have started asks for a second tap.
- The game is saved on the device (on a computer too). If the browser does not allow it, the game lives in memory only.
- How touch can fail is listed in `ferramentas/FALHAS-TOQUE.md`.

### Parts

- `jogo/simulacao.js` and `jogo/mapa.js` are the rules (pace, coins, paths) and do not depend on Three.js. The numbers to tune are in `REGRAS`.
- `jogo/toque.js` is what fingers do, and `jogo/tela.js` is the marker, the flying coins, the ring and the vibration.
- `jogo/jogo.js` draws, `jogo/bonecos.js` are residents and builders (jointed bodies with clothes, face, hair, tool and load of each trade, adults, old people and children) and `jogo/canteiro.js` are the heaps of material, which shrink as the building rises.

## Ruined towers

`torres-em-ruinas.html` builds towers piece by piece.
Drag to turn, space pauses, `n` makes another tower, the arrows move between six ready ones, and `?semente=777` in the address always opens the same tower.
`gerador/` is the recipe, without Three.js, and `cena/` is light, shadow, water, camera and screen.

## Tools

The browser tools need Google Chrome, and the videos need `ffmpeg`.
Build the pages first.
The browser tests start Chrome with the Metal backend, so they have only been run on macOS.

### Checks without a browser

```sh
node ferramentas/conferir.mjs            # floating or out-of-order pieces in 306 towers
node ferramentas/conferir-vila.mjs 32    # geometry of many villages
node ferramentas/conferir-jogo.mjs 32    # whole games played without a screen, rules checked at every step
node ferramentas/conferir-mundo.mjs 12 500   # 12 worlds from seed 500: rivers, bridges, roads, houses, residents, numbers in the explanations
```

### Tests in the browser

```sh
node ferramentas/testar-pagina.mjs   # the tower page, used as a person would
node ferramentas/testar-vila.mjs     # the village page (also: uso, fluidez)
node ferramentas/testar-jogo.mjs     # the game with real keyboard, mouse and touch (also: uso, toque, fluidez)
node ferramentas/testar-mundo.mjs    # the world page, also at phone sizes
node ferramentas/testar-gente.mjs    # variety, faces, planted feet, gaze, building work, cloth, walking, gestures, slopes
```

`testar-mundo.mjs` takes names to run one part: `longe` (far view), `chao` (ground), `agua` (water), `nuvens` (clouds), `desempenho` (budgets), `construtor` (cloud shadows in the game), `fluidez` (frame rate), `obra` (watches a whole house go up) and `semGuardar` (with storage refused).
`testar-gente.mjs` takes the name of one group too.
`PAGINA=/path/old.html node ferramentas/testar-jogo.mjs` measures another version of the game with the same steps.
Ways each thing can fail are listed in `ferramentas/FALHAS-GENTE.md`, `ferramentas/FALHAS-OBRA.md` and `ferramentas/FALHAS-TOQUE.md`.

### Measuring

```sh
node ferramentas/medir-mundo.mjs before.html mundo.html
node ferramentas/medir-jogo.mjs
```

- `medir-mundo.mjs` compares two versions of the world page scene by scene, in alternating rounds, on the graphics card and with the processor slowed 4x (`--rodadas`, `--cenas longe`, `--partes`).
  `before.html` is a copy of `mundo.html` you kept from before your change.
  Always compare this way, because a single timing varies a lot on a busy machine.
- `medir-jogo.mjs` measures the game's frame on a weak phone (processor 4x slower) at the start, halfway and with the village finished.
  With `--partes` it says where the time goes, and with another page before the name it compares the two.
  The time is almost all draw calls, so merge whatever repeats into one mesh (see `jogo/estacas.js`).
- `ferramentas/orcamento.mjs` says what each part of the world and a frame of the game may cost, and `testar-mundo.mjs desempenho` fails whoever goes past it.

### Pictures and videos

```sh
node ferramentas/fotos-vila.mjs      # photos of the finished villages
node ferramentas/video-jogo.mjs 3    # records a game
npm run video                        # records the six towers
node ferramentas/fotos-docs.mjs      # the pictures in docs/media
```

## Limits

- Phones are only tested as Chrome emulations of their size and touch, never on a real device.
- Safari and Firefox are not tested.

## Credit

The project was inspired by a [video by @neilsonks](https://x.com/neilsonks/status/2135529394915426592) of ruined towers assembling piece by piece.
It is inspiration only: no code or art came from it.
