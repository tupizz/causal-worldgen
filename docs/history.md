# How it was built

This is the order of the commits.
The first one brought what had been made before the repository existed.

```mermaid
timeline
  title From a tower to a living world
  Start : ruined towers, village, builder game and endless world engine
  Living village : reserved lots, building stages, far-view pictures, residents with days
  Phones : real touch, saved games, packed pages, budgets
  People : skinned bodies, faces, clothes, planted feet, tools that reach the work
  Land and sky : ground materials, clear water and reflections, volume clouds
  Cost : frame times weighed against fixed work, lighter builder game
  Day and night : a day that passes, lit windows, residents who sleep
  Light and air : material relief, contact shadows, mist and dust
  Details : layered clothing in motion and touch markers
  Startup : shared plans, early graphics setup and prepared residents
```

1. **Foundation.** Ruined towers that assemble piece by piece, a village, a builder game and a first endless world engine arrived together.
2. **Villages that grow.** A list of how growth could fail was written first. Then the engine reserved the next lots, planned a house as real stages with scaffold, and gave residents a day in which they build.
3. **Seeing from afar.** Buildings became pictures at a distance, with air and forest light.
4. **The builder on a phone.** Real touch in tests, saved games, a button beside the builder and pages compressed to stay small.
5. **People.** The villagers were rebuilt on a skeleton with a skinned body, own faces, layered clothes and planted feet, after writing down how movement and variety could fail. Many fixes followed: skirts, sleeves, brows, tools that meet the work.
6. **Ground, water, clouds.** Seven ground materials that meet by their relief, water with depth, foam that has a cause, reflections, and clouds whose shadows cross the land, including in the builder game.
7. **Measured cost.** Triangle and draw-call budgets for every part of the world, frame times counted against a fixed load, and merged meshes in the game.
8. **Day and night.** The sun moves, lamps are lit and go out, and residents have a night, which most of them spend asleep. The day ended up six minutes long.
9. **Light and air.** Surface relief catches the light, and contact shadows anchor objects to the ground.
   Moisture and time control low mist, while dry ground gives off dust under moving feet.
   [Rivers kept their light blue](https://github.com/tupizz/causal-worldgen/commit/07e29ac) in the early haze.
10. **Clothing and controls.** [Closer views](https://github.com/tupizz/causal-worldgen/commit/9717377) exposed sharp ponytails and aprons that needed to fold around a seated person’s knees.
    The [builder marker](https://github.com/tupizz/causal-worldgen/commit/a622a6f) learned to handle a touch that ends on the marker itself.
    [Moving shoulders](https://github.com/tupizz/causal-worldgen/commit/d4445fd) then gained separate folds for shawls and towels.
11. **Desktop startup.** The browser now starts workers during WebGL setup, shares the starting plan and prepares resident meshes before their first appearance.
    [The measurements](startup.md) separate early frame gaps from the delay after pressing a key.
12. **A walk through the rules.** [The guide](https://causal-worldgen.vercel.app/how-it-works) follows the mill at Fonte das Hortas from terrain to finished village.
    Each layer opens the same seed in the live world.

`git log --reverse --oneline` shows every step.
