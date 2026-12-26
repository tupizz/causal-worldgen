# Getting from an empty page to a working village

[Explore the six layers](https://causal-worldgen.vercel.app/how-it-works) · [Open the measured world](https://causal-worldgen.vercel.app/world?lang=pt&m=1) · [Compare the code](https://github.com/tupizz/causal-worldgen/compare/d4445fd...1025aa2)

A visitor can steer the camera while the browser is still making houses, trees and people.
A fast first picture means little if turning the camera then freezes the village.
We measured both the wait for the village and the gaps between frames during those first few seconds.

## What changed

1. **Start independent work together.**
   In [mundo.js](../mundo/mundo.js) the first workers find a starting village and paint the ground and building textures while the main thread sets up WebGL.
   On larger screens with `KHR_parallel_shader_compile`, Three.js starts compiling programs for terrain, buildings, water, reflections, shadows and people before their first use.
   This includes the contact shadows under feet that used to hold up a first close view.
2. **Plan the village once.**
   The worker that found the square already knows the nearby roads and plots.
   [oficiais.js](../mundo/oficiais.js) sends a copy of this starting plan with each other worker’s first terrain request for that world.
   The workers can still answer a question about a distant place from the seed and settings alone.
   A change of world invalidates the old plan.
3. **Reuse geometry.**
   Several views of a plant differ only in angle.
   Grouping [the model requests](../mundo/fichas.js) by species and variant gives 86 jobs for 114 orientations.
   The renderer can turn the same geometry instead of asking another worker to grow it again.
4. **Give visible ground priority.**
   The scheduler sends the terrain tiles in view first.
   With more than four workers, it can then start the residents’ schedules alongside the building jobs.
   Smaller pools leave those schedules until the pending terrain and building requests have gone out.
5. **Prepare bodies before the first crowd.**
   On desktop the starting village worker builds the near and middle meshes of active residents in [oficina.js](../mundo/oficina.js).
   It transfers the underlying buffers to the page.
   The page still picks the pose, tool and load for the current moment, so a villager can change tasks while the camera moves.
   The clock resumes from the saved village time.

The worker pool uses half the logical processors reported by the browser, rounded down, with a minimum of one and a maximum of six.
If the shorter side of the window is below 600 CSS pixels, the cap is four and the page skips advance body preparation.
If workers cannot start, the browser processes the jobs locally in small steps.
[Open the local fallback](https://causal-worldgen.vercel.app/world?m=1&sozinho) to try that path.

## What we measured

We compared [the earlier build](https://github.com/tupizz/causal-worldgen/commit/d4445fd) with [the optimized build](https://github.com/tupizz/causal-worldgen/commit/1025aa2), published unchanged in [dedba7e](https://github.com/tupizz/causal-worldgen/commit/dedba7e).
Both ran from a local HTTP server in Brave with Metal on one Apple M5 Max.
This isolates much of the browser work from download time over the internet.

The main comparison used world 1 in Portuguese, the opening camera at 40 m, a 1920 × 1200 window at 2× pixel density and six workers available to the new build.
We alternated which build went first.
A first visit used a fresh browser context and received HTTP 200.
A return visit reused the cache and received HTTP 304.
A fresh context can still benefit from system graphics caches.

| Visits | Pairs | Usable view, before → after | First villager, before → after | Gaps over 50 ms, before → after |
| --- | ---: | ---: | ---: | ---: |
| First visit | 22 | 1.96 → 1.77 s | 4.84 → 3.38 s | 67 → 10 |
| Return | 22 | 1.92 → 1.80 s | 4.84 → 3.58 s | 54 → 6 |
| Both | 44 | 1.94 → 1.78 s | 4.84 → 3.53 s | 121 → 16 |

Times are medians for each version, starting at navigation.
Gap counts are totals across visits, counting intervals that began in the first four seconds.
The number of gaps above 100 ms fell from 32 to 2.
The usable view came earlier in 32 of 44 pairs and the first villager in all 44.

### Reading the measurements

[Download the startup observations](startup.csv).
Each pair has a `before` and an `after` row with the same scenario, pair number and visit type.
For the table above, use only `early` (14 pairs), `fixed` (10), `keyboard` (10) and `resident` (10).

- `view_ms` uses the next frame after at least 12 visible terrain tiles, eight visible building meshes and 200 ms since the first building appeared.
- `resident_ms` uses the next frame after a visible resident mesh has geometry to draw.
- `turn_ms` starts at navigation. The test sends E when the view is usable and looks for a change in both camera angle and camera matrix.
- `over_50ms` and `over_100ms` count gaps between consecutive frame starts. A gap above 100 ms also counts above 50 ms.
- `zoom_p95_ms` and `zoom_max_ms` describe frame intervals in the 1.6 seconds after zoom starts.

The early series starts zooming about 950 ms after the first usable view.
The fixed series starts at 5.3 seconds from navigation.
The keyboard series uses browser keyboard and wheel events.
The resident series waits until 1.2 seconds after residents arrive.
The file also includes two separate sensitivity checks, `three-workers` and `cpu-throttled`.
Those change the reported processor count or emulate a slower processor at a smaller resolution.
They run on the same Mac.

To recompute the main table from the repository root, run this with Python 3.

```sh
python3 - <<'PY'
import csv
from statistics import median

with open("docs/startup.csv") as source:
    rows = [r for r in csv.DictReader(source)
            if r["scenario"] in {"early", "fixed", "keyboard", "resident"}]
for visit in ("first", "return", "both"):
    for version in ("before", "after"):
        group = [r for r in rows if r["version"] == version
                 and (visit == "both" or r["visit"] == visit)]
        times = [median(float(r[key]) for r in group) / 1000
                 for key in ("view_ms", "resident_ms")]
        print(visit, version, len(group), *[f"{t:.2f}s" for t in times],
              sum(int(r["over_50ms"]) for r in group))
PY
```

## Where it still costs time

A frame callback is an estimate of when a picture can appear.
The browser can still have a frame waiting for presentation.
We therefore ran [ten separate pairs with browser presentation markers](presentation.csv), five first visits and five returns.

- From navigation, the first turn appeared earlier in nine pairs, with a median paired gain of about 140 ms.
- From pressing E, the turn took longer in eight pairs, with a median paired increase of about 13 ms.
  The earlier start of the village can conceal this extra wait.
- During zoom on return visits in the resident series, the median of the per-visit 95th percentiles rose from 21.5 to 27.0 ms.
  Under heavy load even the direction of the startup gain can change.
- Preparing the starting residents transferred about 7.4 to 7.9 MB in the two worlds inspected.
  At the end of one desktop route, JavaScript memory rose from 209 to 216 MB while estimated graphics memory stayed at 527 MB.

The comparison kept the same world rules and detail settings.
Checks covered 52 villages with 1280 residents and 636 comparisons of resident geometry, including weights, colours and faces.
The checks found matching geometry.
Small shadow differences can still appear between captures.
Phone emulation gave mixed timings, and this comparison did not measure speed on a physical phone.

For steady movement and the cost of a single frame, see [performance budgets](performance.md).
For the checks that cover the live controls and the generated world, see [testing](testing.md).
