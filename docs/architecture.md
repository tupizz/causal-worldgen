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

The heavy work runs in web workers, so the screen does not stop while land is being computed.
They also paint the textures of the ground and of the walls while the page opens.
Where a viewer forbids workers, the page does the same work itself in small bites.

```mermaid
sequenceDiagram
  participant P as page (mundo.js)
  participant W as workers (oficina.js)
  participant E as engine
  P->>W: terrain square (level, i, j)
  W->>E: ground, water, climate, lots, plants
  E-->>W: numbers
  W-->>P: typed arrays, transferred
  P->>W: building (lot id)
  W-->>P: meshes of its pieces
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

`ferramentas/site.mjs` builds the pages again and lays them out in `dist/` for the website, next to the home page in `site/`.
