# Architecture

The code is split in two halves that only meet through data.
One half decides what the world is, and never imports Three.js.
The other half draws it.

```mermaid
flowchart TB
  subgraph decide[Decides, no drawing]
    engine[engine/<br>world, villages, people]
    gerador[gerador/<br>recipes: pieces of buildings and plants]
    rules[jogo/simulacao.js + mapa.js<br>rules of the game]
  end
  subgraph draw[Draws, Three.js]
    mundo[mundo/<br>endless world page]
    jogo[jogo/<br>builder game page and people]
    cena[cena/<br>light, materials, village, towers, bench]
  end
  engine --> gerador
  mundo --> engine
  mundo --> cena
  jogo --> rules
  jogo --> gerador
  jogo --> cena
  cena --> gerador
```

## The endless world page

Web workers find the starting village and paint textures while the page sets up WebGL.
The first plan travels with each worker’s first terrain tile so adjacent tiles can reuse the same roads and plots.
Where a viewer forbids workers, the page does the work itself in small steps.
The [startup walkthrough](startup.md) explains how the queue balances terrain, buildings and people.

```mermaid
sequenceDiagram
  participant P as page (mundo.js)
  participant W as workers (oficina.js)
  participant E as engine
  P->>W: choose starting village from seed and dials
  W-->>P: centre and starting plan
  P->>W: terrain square (level, i, j) with plan on first use
  W->>E: ground, water, climate, lots, plants
  E-->>W: numbers
  W-->>P: typed arrays, transferred
  par Buildings
    P->>W: building (lot id)
    W-->>P: meshes of its pieces
  and Village life on larger pools
    P->>W: village and current time
    W-->>P: schedules and initial desktop meshes
  end
  P->>W: touch (a line of sight)
  W->>E: porque(x, z, hora)
  E-->>P: name, reasons, outline
```

Each worker holds its own engine.
They agree because every answer depends only on the seed, the dials and the place.

## Layers

The engine cuts the plane into square cells.
A layer computes a cell the first time somebody asks for it and may read other layers, never itself.
A circle of questions stops with an error that names who asked (`engine/nucleo.js`).

```mermaid
flowchart TB
  nodes[water nodes] --> fall --> flow --> river[river stretches] --> carved[carved ground]
  sites --> links --> roads
  roads --> streets --> plan[village plan] --> near[lots nearby] --> ground[final ground]
  carved --> sites
```

Forgetting a cell is always safe, because computing it again gives the same result.
That is what keeps memory bounded on a world with no edge.

## Build

`ferramentas/build.mjs` uses esbuild to turn each page into one HTML file that opens from disk.
`node ferramentas/build.mjs vila.html construtor.html` rebuilds only the pages you name.
The world and the builder pages carry their code compressed and unpack it in the browser (`ferramentas/abrir-pacote.js`), to keep the files small enough to publish.
To compress another page, set `comprimir: true` on it in `ferramentas/build.mjs`.
The build stops if a page would carry the path of your home folder.

[`ferramentas/site.mjs`](../ferramentas/site.mjs) builds the four live demos and puts them in `dist/` alongside [the home page](../site/index.html) and [the interactive guide](../site/how-it-works.html).
It inlines [the language of the reading pages](../site/idioma.js) in both and copies the selected pictures from `docs/media/`.
The guide uses captures of world 7, so readers can compare layers without starting WebGL.
Its layer link passes the seed, layer and chosen language to the live renderer.

## Language

[`cena/idioma.js`](../cena/idioma.js) picks the language for every page and runs its PT/EN button.
The address comes first, then the choice saved in the browser, then English.
Switching opens the page again, because the engine and its workers write their sentences in one language.
Each page hands over what it shows with `aoTrocar` and reads it back from `trazido`.
That state travels in the browser's history entry, so a game in progress survives even where storage is refused.
