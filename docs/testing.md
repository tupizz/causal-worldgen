# Testing

There are two kinds of check.
Those that need no browser play the engine, the recipes and the rules of the game.
Those that need one use the pages the way a person does, in Google Chrome.

```mermaid
flowchart LR
  subgraph no[No browser]
    c1[towers] --- c2[villages] --- c3[builder games] --- c4[endless worlds]
  end
  subgraph yes[Google Chrome]
    t1[world page] --- t2[builder] --- t3[village] --- t4[towers] --- t5[people]
  end
  build[build] --> yes
```

## Without a browser

```sh
npm run check
```

It runs these six, which also work on their own.
Their results are printed in Portuguese, where `falhas` means failures and a line that starts with `FALHA` is one:

| Command | What it checks |
| --- | --- |
| `node ferramentas/conferir.mjs` | 306 towers: nothing floats or appears before its support, and the same seed gives the same tower. |
| `node ferramentas/conferir-vila.mjs 32` | Village geometry from the pieces alone, without the planner's own rules. |
| `node ferramentas/conferir-jogo.mjs 32` | Whole games played by a robot: every site reachable, nobody through walls, coins add up, a saved game comes back the same. |
| `node ferramentas/conferir-mundo.mjs 12 500` | 12 worlds from seed 500, and five where a resident once walked on water or through a wall: rivers, bridges, roads, houses, residents over whole days and nights, where and when there is mist, what gives dust, and the numbers quoted in explanations. |
| `node ferramentas/conferir-roupa.mjs 48` | Measures how far clothing layers intersect across trades and poses. Also checks selected movements at three levels of detail, scarf knots, seated aprons and ponytails. |
| `node ferramentas/conferir-lingua.mjs` | The engine in Portuguese and English: the same world from the same seed, and no Portuguese in the English sentences. |

## In the browser

Build first with `npm run build`. Google Chrome must be installed.

```sh
npm run test:browser
```

| Command | What it does |
| --- | --- |
| `node ferramentas/testar-mundo.mjs` | Uses the endless world, also at phone sizes. Names such as `uso`, `longe`, `chao`, `agua`, `nuvens` run only that part. |
| `node ferramentas/testar-jogo.mjs` | Plays with keyboard, mouse and real touch events at phone and tablet sizes. |
| `node ferramentas/testar-vila.mjs` | Uses the village page. |
| `node ferramentas/testar-pagina.mjs` | Uses the tower page. |
| `node ferramentas/testar-sombra.mjs` | Reads the edges of shadows on the picture, at 1, 2 and 3 points per pixel: ropes without gaps, no grain under trees, no flicker when the view moves. The world is read at dawn, at eleven and in the late afternoon. |
| `node ferramentas/testar-materia.mjs` | Checks that contact shade darkens without touching the light of the sun. Give it an older page and it also compares how much each one sparkles as the view slides. Then it moves the clock: clear air at midday, mist at half past six that does not hide the village, the answer that explains it, and dust that shows and settles. |
| `node ferramentas/testar-gente.mjs` | Measures the residents where the page puts them: variety, faces, feet, hands, tools. |
| `node ferramentas/testar-lingua.mjs` | Uses the website in English and looks for Portuguese on screen, including what each page shows before its code runs. Then it checks that Portuguese is there where it should be. Run `npm run build` and `npm run build:site` first. |

For just the home page, guide and language handoff, run `node ferramentas/testar-lingua.mjs home guide portuguese` after both builds.
It follows the guide link in both languages, decodes six captures, checks the world and layer in the destination, switches the square through four hours and keeps the reader’s section when switching languages.
It also opens world 7 and clicks the mill to compare the village name, catchment area and distance from the square with the guide.
`node ferramentas/testar-lingua.mjs markup` reads the pages with scripts turned off, which takes a few seconds.

The language button has its own parts, which run with the others or by name:

| Part | What it checks |
| --- | --- |
| `button` | On all six pages, in both languages and at four screen sizes: the button is visible, a finger has 44 px on it, and it covers no other control. |
| `remember` | A choice made on any page is spoken on all of them, an address with `?lang=` wins without erasing it, and going back shows the new language. |
| `keepworld` | The switch keeps the world, place, zoom, turn, clock, layer, open settings and the rest of the address. |
| `keepbuilder` | A switch with sites half built keeps the pieces, coins, hired builders and position, in a village the address does not name. |
| `keepvillage`, `keepplants` | The same village at the same point of its assembly, and the same plant. |
| `blocked` | With storage refused, every page opens in English, the switch works and the builder keeps its game. |

The guide pictures come from `node ferramentas/fotos-docs.mjs guia` for the layers and `node ferramentas/fotos-docs.mjs horas` for the clock.
Both use seed 7 and require Chrome and ffmpeg.

Run `node ferramentas/testar-marcador-webkit.mjs` separately with Playwright WebKit installed or set `WEBKIT_EXECUTABLE_PATH` to a compatible executable.
It taps the next building marker and waits for progress on that specific site.
It writes the resulting screen to `fotos/marcador-webkit.png`.

To judge people by eye, `node ferramentas/fotos-gente.mjs scenes.json folder [root of the sources]` photographs chosen people up close.
Give it the root of an older copy and the same scenes come out for that version, ready to lay side by side.

Scenarios that have a list of ways to fail are written from it: [people](../ferramentas/FALHAS-GENTE.md), [building sites](../ferramentas/FALHAS-OBRA.md) and [touch](../ferramentas/FALHAS-TOQUE.md), [matter and air](../ferramentas/FALHAS-MATERIA.md).

Frame-rate checks are sensitive to whatever else the machine is doing.
Run at most two groups of browser tests at a time.

The world test also takes `dia` (one whole day: opens by day, no jump in the light, blue water, lamps going out, few people out at night, houses that answer for the hour), `obra` (watches a whole house go up), `semGuardar` (storage refused), `construtor` (cloud shadows in the game), `desempenho` (budgets) and `fluidez` (frame rate).
`testar-gente.mjs` takes one group by name: `variedade`, `caras`, `piso`, `olhar`, `obra`, `pano`, `andar`, `gestos` or `ladeira`.
The game and village tests take `uso` and `fluidez`, the game test also `toque`, and `PAGINA=/path/old.html node ferramentas/testar-jogo.mjs` runs the same steps against another version.

## Pictures and videos

Videos need `ffmpeg`.

```sh
node ferramentas/fotos-vila.mjs      # photos of the finished villages
node ferramentas/video-jogo.mjs 3    # records a game
npm run video                        # records the six towers
node ferramentas/fotos-docs.mjs      # the pictures in docs/media
node ferramentas/fotos-materia.mjs page.html folder   # one build of the world: near, village and far, at four hours
node ferramentas/fotos-paginas.mjs pages folder       # the village, the game and the plants of one build
```

The package has a script for each tool: `docs:pictures`, `photos:village`, `video:towers`, `video:game`, `measure:world` and `measure:game`, run with `npm run`.

## Coverage limits

- The automated phone tests emulate screen size and touch input. Measuring heat and battery use requires a physical device.
- The WebKit marker check covers one interaction. There is no full Safari or Firefox suite.
- The main browser tests use Chrome on macOS with Metal. The [startup study](startup.md) uses Brave on the same platform.

GitHub Actions builds the pages and the website and runs `npm run check` on every push.
The browser tests run separately.
