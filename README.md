# Microopolis

A SimCity 3000–style isometric city builder, written in **React + TypeScript + Vite**. You zone land, wire it for power, pipe in water, manage garbage and civic services, set tax policy and ordinances, trade with neighbor cities, and watch the place grow month by month.

This document explains how the whole thing fits together so you can read, modify, and extend it confidently.

---

## Running it

```bash
npm install
npm run dev      # dev server at http://localhost:5173
npm run build    # type-check (tsc --noEmit) + production build to dist/
npm run preview  # serve the production build
```

Requirements: Node 18+. No backend, no database — everything runs in the browser; saves live in `localStorage` or exported `.json` files.

---

## The one big idea: game state lives *outside* React

This is the most important thing to understand before reading any file.

A city sim updates ~60 times a second and can contain thousands of tiles. Driving that through React state would cause a storm of re-renders. So the design splits cleanly in two:

1. **The game world is a plain mutable object** — `GameStore` (`game/store.ts`) holds a 2-D array of `Tile`s and all city state (funds, year, demand, policies…). The canvas renderer reads this array **directly** every animation frame and draws it. No React involved in the hot path. Mutating a tile is just `tile.lvl++`.

2. **The HUD is React, fed by snapshots.** The top bar, toolbar, panels, and modals subscribe to the store through React's `useSyncExternalStore`. The store exposes an immutable `HudSnapshot` (funds, population, demand, selected tool, active layer…) that is rebuilt **only when something observable changes** and `notify()` is called. So React re-renders when the date ticks over or you pick a tool — not 60 times a second.

The bridge between the two worlds is `game/context.tsx`, which provides `useGameStore()` (the raw store, for calling methods) and `useHud()` (the reactive snapshot, for rendering).

A consequence worth remembering: when the map is rebuilt (new city, load, resize), the store **mutates the existing `map` array in place** (sets `.length`, replaces rows) rather than reassigning it, so the reference the canvas closed over stays valid.

---

## Directory map

```
src/
├── game/                 ← all simulation logic (no React, no DOM except save.ts)
│   ├── types.ts          ← every shared type: Tile, ToolId, ids, HudSnapshot, BudgetReport…
│   ├── constants.ts      ← N (map size), tile geometry, costs, tax/yield/garbage tables, palette
│   ├── rng.ts            ← seeded PRNG (mulberry32) + tile noise
│   ├── grid.ts           ← map creation, the heightmap generator, neighbor/adjacency helpers
│   ├── camera.ts         ← isometric projection (iso↔screen), pan/zoom math
│   ├── power.ts          ← electricity flood-fill (network capacity vs. size)
│   ├── water.ts          ← water flood-fill from pumps through pipes
│   ├── simulation.ts     ← the monthly model: census, demand, growth, services,
│   │                        land value, traffic, waste, budget, simulateMonth()
│   ├── tools.ts          ← applyTool(): pure map mutation for every build/bulldoze action
│   ├── plants.ts         ← registry of power plants (year, cost, capacity, upkeep…)
│   ├── wasteworks.ts     ← registry of waste facilities (landfill/incinerator/recycling)
│   ├── civics.ts         ← registry of civic buildings + service-coverage bit flags
│   ├── ordinances.ts     ← registry of city ordinances + their aggregated effects
│   ├── neighbors.ts      ← registry of neighbor deals (buy/sell power, water, garbage)
│   ├── news.ts           ← the scrolling ticker: flavor text + milestone/alert headlines
│   ├── save.ts           ← serialize/deserialize the city (localStorage + .json files)
│   ├── store.ts          ← GameStore: owns all state, the game loop tick, every action
│   └── context.tsx       ← React provider + useGameStore()/useHud() hooks
│
├── rendering/
│   ├── renderer.ts       ← draws the isometric scene to canvas; also the data-view overlays
│   └── minimap.ts        ← draws the 80×80 minimap from the map
│
├── components/           ← the React HUD
│   ├── GameCanvas.tsx    ← the canvas + ALL input handling + the requestAnimationFrame loop
│   ├── TopBar.tsx        ← funds/pop/date readouts, RCI demand bars, speed, zoom, modal buttons
│   ├── Toolbar.tsx       ← tool palette (defines TOOL_ORDER + the building sections) + minimap
│   ├── LayerBar.tsx      ← the data-view (overlay) switcher
│   ├── Minimap.tsx       ← minimap canvas + click-to-focus
│   ├── InspectPanel.tsx  ← per-tile info when using the Inspect tool
│   ├── BudgetWindow.tsx  ← tax sliders + income/expense breakdown
│   ├── OrdinancesWindow.tsx ← toggle city ordinances
│   ├── NeighborsWindow.tsx  ← toggle neighbor deals
│   ├── SystemMenu.tsx    ← save/load slots, file import/export, new city (+ map size)
│   ├── Modal.tsx, Toast.tsx, Ticker.tsx  ← small shared UI pieces
│   └── ...
│
├── App.tsx               ← lays out TopBar / Toolbar / viewport / Ticker, routes modals
├── main.tsx              ← creates the GameStore, mounts React
└── styles.css            ← all styling (a chunky-bevel retro look)
```

A rule of thumb: **`game/` never imports from `components/` or `rendering/`.** Logic flows one way. The renderer reads game state; React reads snapshots; nothing reaches back into the simulation except through `GameStore` methods.

---

## The data model: one `Tile`

Every cell of the map is a `Tile` (see `types.ts`). The whole game is essentially functions over a grid of these:

| Field | Meaning |
|---|---|
| `t` | tile type: `grass`, `tree`, `water`, `road`, `wire`, `pipe`, `pump`, `park`, `plant`, `waste`, `civic`, or a zone `R`/`C`/`I` |
| `lvl` | zone density 0–4. **Reused** as landfill fill % (0–100) on landfill tiles |
| `powered` | is this tile currently energized? (set by `recomputePower`) |
| `watered` | does this tile have water? (set by `recomputeWater`) |
| `noise` | stable per-tile random, used for visual variation |
| `origin` | for 2×2 buildings, the `{ox,oy}` of the building's corner tile (all 4 tiles share it) |
| `plantId` / `wasteId` / `civicId` | which building this is, when `t` is `plant`/`waste`/`civic` |
| `value` | land value 0–1 (zones), recomputed monthly |
| `services` | bitmask of service coverage (police/fire/health/education) |
| `height` | terrain elevation 0–1, generated from the map seed (static) |
| `traffic` | road congestion 0–1, recomputed from nearby activity |

All multi-tile buildings (every power plant, waste facility, and civic building) are **2×2**, which is why one set of placement/bulldoze/draw code handles them all — they only differ by the registry entry behind their id.

---

## The simulation, end to end

### The loop

`GameCanvas` runs a `requestAnimationFrame` loop. Each frame it:

1. calls `store.tick(now)` — which advances the simulation **only** when enough real time has passed for the current speed (`SPEED_MS` in `constants.ts`); paused = never.
2. calls `drawScene(...)` — repaints the canvas from the current map.

So drawing is continuous (smooth water shimmer, blinking icons) but the *simulation* only steps on a monthly cadence.

### One simulated month (`simulateMonth` in `simulation.ts`)

Order matters; each step reads what the previous wrote:

1. **`recomputePower`** — flood-fill from every power plant across power-conducting tiles (roads, wires, zones, parks, civics, plants). A connected network is powered **all-or-nothing**: it lights up only if its tile count ≤ the summed capacity of its plants (× ordinance bonus + neighbor-bought capacity).
2. **`recomputeWater`** — same idea, flooding from pumps (which must touch water) through pipes; then zones near a watered pipe are marked watered.
3. **`computeServices`** — stamp each *powered* civic building's coverage radius into tile `services` bits, then compute each zone's **land value** from: a base, nearby parks/water, road access, the services covering it, minus nearby pollution (industry, power plants, dirty waste), plus citywide ordinance adjustments.
4. **`computeTraffic`** — set each road's `traffic` from the density of developed zones around it (a heatmap proxy, not a routing sim).
5. **`takeCensus`** — total population, jobs, plant count.
6. **`computeDemand`** — the RCI demand values, from the balance of population vs. jobs vs. housing, shifted by tax rates and ordinance demand bonuses.
7. **`processWaste`** — sum garbage generated by zones, subtract recycling, route it to incinerators (unlimited) then landfills (which **fill up**), and report whether disposal capacity covered it.
8. **`developZones`** — the growth engine. A zone grows toward higher density when it has power + road access + positive demand, with the chance scaled by land value; **caps** are set by land value *and* water (no water → stuck at low density). Lack of services, water, garbage overflow, or negative demand make it shrink.
9. **`computeBudget`** — income from taxes (per zone type and rate) minus upkeep (roads, wires, pipes, parks, pumps, and per-building maintenance for plants/waste/civics), plus ordinance costs and neighbor-deal money. The net is applied to the treasury.

### Live recompute vs. the monthly step

When you **place or bulldoze** something (or load a city), the store calls a lighter `recomputeUtilities()` — power, water, services, traffic — so the inspect panel and overlays are immediately correct without waiting for the next month. The full `simulateMonth` (which also grows zones and moves money) only runs on the timed tick.

---

## Subsystems in a bit more depth

**Zones (R/C/I) and demand.** Residential makes people, commercial and industrial make jobs. Demand is the feedback loop: too few jobs suppresses residential demand, too few people suppresses commercial demand, and so on. The RCI bars in the top bar visualize it. Taxes and ordinances nudge demand up or down.

**Power and water** are two independent utility networks built on the same flood-fill pattern (`power.ts`, `water.ts`). The key concept is **network capacity vs. network size** — overbuild your grid past what your plants/pumps support and the *whole* connected network browns out. Ordinances (conservation) and neighbor deals (buy power/water) raise effective capacity.

**Waste** (`wasteworks.ts` + `processWaste`). Zones produce garbage scaled by density (industry dirtiest). You dispose of it with landfills (cheap, but they accumulate and eventually read **FULL**), incinerators (constant capacity, never fill), and recycling centers (cut garbage at the source). Overflow chokes growth.

**Civic services & land value** (`civics.ts` + `computeServices`). Police, fire, school, and hospital each project a coverage **radius** (only while powered). Coverage and amenities raise land value; pollution lowers it; land value gates how high zones can grow. This is the main lever for building *nice* high-density districts.

**Epochs / year gating.** The clock starts in the year 2000. Many buildings and policies have an availability `year` and stay locked (shown with 🔒 and the year) until then; a news headline fires when one unlocks. Power plants in particular follow the SimCity-3000 unlock timeline — coal/oil/gas/wind/solar/nuclear from the start, microwave (2020) and fusion (2050) later.

**Budget & ordinances & neighbor deals** are three policy layers, all visible as lines in the Budget window:
- **Tax** sliders (per R/C/I) trade income against demand.
- **Ordinances** (`ordinances.ts`) are citywide toggles with population-scaled monthly cost and effects on demand, capacity, garbage, land value, or pollution. Gambling is the trade-off one: income, but it lowers land value.
- **Neighbor deals** (`neighbors.ts`) are fixed-term agreements to buy/sell power and water capacity or import/export garbage — money in exchange for a capacity or load change that applies instantly (sell too much power and you really will brown out).

**Map layers (data views).** The overlay bar (or the **L** key) switches the canvas into a flat data view: **Traffic** (congestion heatmap), **Underground** (the water network), **Terrain** (the elevation heightmap), **Power**, and **Land Value**. These read the corresponding tile fields and recolor the map; buildings are hidden for clarity.

---

## Interaction & controls

- **Build:** pick a tool, then click — or **click-drag to paint** lines of road/wire/pipe/zones (interpolated so fast drags leave no gaps; one utility recompute per stroke).
- **Inspect** tool: click any tile for details (power, water, land value, coverage, plant output, landfill fill, …).
- **Pan:** the Pan tool, or right/middle-drag, or arrow keys. **Zoom:** mouse wheel, the +/− buttons, or +/− keys. Pinch to zoom on touch.
- **Hotkeys:** `1`–`9` and `0` select the first ten tools; **space** pauses; **L** cycles map layers.

---

## Save format

`save.ts` owns persistence. A save is a compact JSON object (`SaveData`, `SAVE_VERSION = 3`):

- `size` and `seed` — so the map rebuilds at the right dimensions and the terrain/heightmap regenerates **identically** (terrain isn't stored tile-by-tile; it's deterministic from the seed).
- `cells` — every tile's type as an integer code (`TYPE_CODES` index).
- `levels` — every tile's `lvl` (also carries landfill fill).
- `origins` — for each multi-tile/origin tile, `[index, ox, oy, buildId?]`, where `buildId` is the plant/waste/civic id.
- `funds`, `month`, `year`, `tax`, plus active `ordinances` and `deals` as id lists.

**Loading** sets the map size, rebuilds terrain from the seed, then overwrites tile types/levels/origins; building ids are restored from the `origins` entries; ordinances/deals are reconstructed from their lists.

**Backward compatibility:** `TYPE_CODES` is only ever appended to, so older codes stay valid. Saves predating a field (e.g. no `size`, `seed`, or `deals`) fall back sensibly — size is inferred from the cell count, seed defaults, deals/ordinances default off.

You can save to named browser slots, or **export/import a `.json` file** from the City menu.

---

## Extending it (the registries)

Most content is **data-driven**, so adding things rarely needs new logic:

- **A new power plant** → one entry in `plants.ts` (id added to the `PlantId` union in `types.ts`, plus `PLANT_ORDER`). It automatically appears in the toolbar, gates by year, sums into network capacity, bills upkeep, and saves/loads.
- **A new waste facility / civic building** → same pattern in `wasteworks.ts` / `civics.ts`.
- **A new ordinance** → one entry in `ordinances.ts` with its effect fields; it's aggregated and applied generically.
- **A new neighbor deal** → one entry in `neighbors.ts`.
- **Rebalancing** → numbers live in `constants.ts` (costs, tax/yield/garbage tables, speeds) and in each registry.

When you add to an `id` union, also add the literal to the matching `*_ORDER` array (that's what the UI iterates) and to `TYPE_CODES` in `save.ts` if it's a new tile *type*.

---

## How it's verified

There's no test runner wired in, but the build itself is a strong gate (`tsc --noEmit` with `strict`, `noUnusedLocals`, `noUnusedParameters`). During development each subsystem was checked by bundling the pure `game/` logic with esbuild and asserting behavior in Node (e.g. "wind alone browns out a 148-tile grid; wind + coal powers it"; "a landfill fills to 100% then stops accepting"; "a saved city reloads with terrain and buildings intact"). Because the simulation has no DOM dependencies, you can do the same: import from `game/`, drive a `GameStore`, and assert on the map.

---

## Known limitations / good next steps

- **No subway / transit system.** The Underground view shows the water network; a real subway would be a new transport layer (its own tile types, lines, and ridership).
- **The heightmap is a data overlay, not 3-D terrain.** Tiles carry elevation and the Terrain view colors by it, but the isometric ground is still drawn flat. Raising tiles by elevation (and re-sorting the painter for slopes) is a larger renderer change.
- **Traffic is a heatmap proxy,** not pathfinding. Real traffic would route trips from homes to jobs along the road graph.

None of these are blocked by the architecture — they slot into the same tile model and monthly-simulation pattern as everything else.
