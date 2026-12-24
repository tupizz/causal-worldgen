# Performance

## Budgets

`ferramentas/orcamento.mjs` says what each part of the world may cost, seen at 1440x900 at double density on world 2.
Triangles (in thousands) and draw calls are the same on every machine.

| Part | Near the village | From afar |
| --- | --- | --- |
| Terrain | 290 k, 10 calls | 540 k, 20 calls |
| Water | 32 k, 8 | 28 k, 14 |
| Plants | 42 k, 46 | 40 k, 40 |
| Buildings | 620 k, 46 | 75 k, 20 |
| People | 60 k, 70 | 3 k, 6 |
| Clouds | 2 k, 4 | 2 k, 4 |
| Shadows | 520 k, 125 | 80 k, 40 |
| **Total** | **1550 k, 290** | **760 k, 125** |

The builder game has its own budget for a phone-sized screen at three moments of a game, with these ceilings per frame:

| Moment | Draw calls | Triangles |
| --- | --- | --- |
| Start | 130 | 600 k |
| Halfway | 300 | 2000 k |
| Finished | 300 | 2000 k |

## Time is counted against fixed work

Milliseconds move with whatever else the machine is doing, so they are never compared directly.
Each frame is counted in units of a fixed piece of work measured in the same page, over several short rounds.

```mermaid
flowchart LR
  a[draw a fixed load] --> b[draw the frame] --> c[frame time / load time] --> d{under the ceiling?}
```

## How to measure

```sh
node ferramentas/build.mjs
node ferramentas/testar-mundo.mjs desempenho
node ferramentas/medir-mundo.mjs before.html mundo.html
node ferramentas/medir-jogo.mjs
```

`before.html` is a copy of `mundo.html` that you kept from before your change.
`medir-mundo.mjs` alternates between the two pages scene by scene, so a busy machine weighs on both alike.
`--rodadas` sets the number of rounds, `--cenas longe` picks scenes and `--partes` splits the time by part.
It measures the graphics card and a processor slowed four times.

`medir-jogo.mjs` measures the game's frame on a weak phone at the start, halfway and with the village finished.
With `--partes` it says where the time goes, and with another page before the name it compares the two.
`testar-mundo.mjs desempenho` fails whatever goes over budget.

## What was learned

- Draw the ground after what stands on it, or covered pixels are painted for nothing.
- Draw only the faces of a building that the camera or the sun can see.
- Redraw shadows only when something moved; people and wheels get theirs every other frame.
- A finished building seen from afar can be a picture: two triangles in place of every tile.
- Switching render target after the main picture was several times more expensive than drawing clouds before it.
- In the game, almost all processor time went into draw calls, so things that repeat are merged into one mesh (see `jogo/estacas.js`).
- When a machine is slow, the world page draws fewer pixels.
- In the village and the game, give the shadow map, the reflection and the picture only what each can see (`cena/recorte.js`). At the start of a game that took a phone frame from 5.9 million triangles to under half a million. Deciding it costs some processor time, about 15% more with the village finished.
- Shadows, reflections and far views can use a light model of a plant. It takes the same random numbers as the full one, so both have the same shape.
- Whatever adds a piece or a plant has to mark its list as changed. Otherwise it only shows up once the view moves.
- Asking whether a shader compiled (`renderer.debug.checkShaderErrors`) stops the page for hundreds of milliseconds, so only the test pages (`?captura`) ask.
- Order the faces of buildings in the workers (`mundo/montar.js`), where it does not hold up the page.

The measurements were made on an Apple M5 Max.
No real phone was measured: phone figures come from Chrome emulating the screen with the processor slowed four times.
