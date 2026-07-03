# Microopolis

A SimCity 3000–inspired isometric city builder that runs entirely in the browser.
React 18 + TypeScript + Vite. No backend, no assets — every building is drawn
procedurally on a `<canvas>` at 60 fps.

Current version: **v20**. Companion manual: [GUIDANCE.md](./GUIDANCE.md).

## Quick start

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # type-checks (strict) then bundles to dist/
```

Node 18+. No environment variables.

## Architecture

The core design rule: **the game world lives outside React.**

- `GameStore` (`src/game/store.ts`) is a mutable class owning a 2-D `Tile[][]`.
  The canvas reads it directly every animation frame — zero React re-renders
  during simulation or panning.
- The React HUD subscribes via `useSyncExternalStore` to an immutable
  `HudSnapshot` rebuilt only when `notify()` fires (a placement, a month tick,
  a tool change).
- `src/game/context.tsx` bridges the two: `useGameStore()` (raw mutable ref)
  and `useHud()` (reactive snapshot).
- Map rebuilds mutate the existing array in place so the canvas's reference
  never goes stale.
- `game/` never imports from `components/` or `rendering/`.

### Source layout

| Path | Responsibility |
|---|---|
| `src/game/types.ts` | All shared types: `Tile`, `TileType`, `UnderType`, `ToolId`, `HudSnapshot`, … |
| `src/game/constants.ts` | Costs, maintenance, map sizes, density tiers, elevation scale, palette |
| `src/game/grid.ts` | Map generation (mountains, ocean, river, forests), neighbor queries, elevation quantizer |
| `src/game/simulation.ts` | Monthly tick: census, demand, land value/services, zone growth & abandonment, waste, traffic, budget |
| `src/game/power.ts` / `water.ts` | Network flood-fills for electricity and water |
| `src/game/transit.ts` | Subway networks: connected stations + road-traffic relief |
| `src/game/plants.ts`, `wasteworks.ts`, `civics.ts`, `landmarks.ts`, `ordinances.ts`, `neighbors.ts` | Data registries (cost, year, radius, effects) |
| `src/game/tools.ts` | `applyTool` — every placement rule in one pure function |
| `src/game/save.ts` | Versioned save codec (currently v5) with migrations |
| `src/game/store.ts` | The mutable `GameStore`, tick loop, news, god mode |
| `src/rendering/renderer.ts` | The painter: terrain relief, all buildings, cars/pedestrians, blueprint ghosts, data overlays, underground view |
| `src/rendering/minimap.ts` | Minimap raster |
| `src/components/` | React HUD: Toolbar (flyout menus), TopBar, windows (Budget, Ordinances, Neighbors, System), InspectPanel, GameCanvas (input) |

## Feature history (implementation notes)

- **v1 — React port.** Modular rewrite of a single-file HTML prototype: zones
  (RCI), demand, power network, roads, news ticker, minimap, inspect, pan/zoom.
- **v2 — Budget, taxes, water, save/load.** Adjustable per-zone tax, budget
  window, pipe+pump water network gating growth, versioned JSON saves
  (file + localStorage).
- **v3 — Drag-to-build.** Bresenham stroke painting with per-stroke recompute.
- **v4 — Auto-tiled roads & pipes.** Connection-aware drawing.
- **v5 — Plant registry + epochs.** 8 power plants unlocked by year.
- **v6 — Map sizes.** Mutable `N` with in-place map rebuild.
- **v7 — Garbage.** Landfill/incinerator/recycling; overflowing trash slows growth.
- **v8 — Civics + land value.** Police/fire/school/hospital coverage stamps;
  land value drives desirability and caps development.
- **v9 — Ordinances.** City-wide policies with monthly costs and effects.
- **v10 — Neighbor deals.** Buy/sell power, water, garbage capacity.
- **v11 — Layers & heightmap.** Data overlays (traffic, power, land value,
  underground) + terrain elevation data.
- **v12 — Blueprint Mode.** SC3K-style drag preview: ghost tiles (green/red
  validity), running cost, commit on release, right-click/Esc cancel. L-shaped
  road/wire/pipe paths, rectangular zoning.
- **v13 — The Z-axis update.** Every tile has a surface **and** an underground
  slot (`Tile.under`): roads and pipes coexist at one (x,y). Pipe/subway tools
  auto-switch to the underground view. Subway lines + surface stations relieve
  road traffic (`transit.ts`). Epochs start in 1900. Save v4 migrates old
  surface pipes underground.
- **v14 — Terrain & visual overhaul.** Ridged-noise mountain ranges (7
  elevation levels, rock/snow tints, cliff faces, elevation-aware picking),
  ocean coastline + meandering river carved to the sea, continuous-asphalt
  roads with sidewalks, catenary power lines, redesigned civic buildings,
  ordinances window with toggle switches.
- **v15 — Unit art pass + God Mode.** Distinct fire/school/police architecture,
  volumetric SC3K pipes, real waterworks pump, smooth landfill; God Mode
  unlock toggle.
- **v16 — Flyout menus, densities, life, decay, landmarks.** SC3K category
  toolbar with flyout submenus; light/medium/dense zoning (level caps 2/4/6);
  animated cars + pedestrians; abandonment (boarded husks, no tax, blight,
  reoccupation); Eiffel Tower landmark with prestige radius. Save v5.
- **v20 — The look update.** Sprite bake system (see above) replacing live
  vector building draws; hospital redesigned as a stepped medical campus
  (tower + setback wing + entrance pavilion, curtain-wall glazing, rooftop
  plant, ambulance); terrain upgraded from 7 to **50 elevation levels**
  (SC3K-scale smooth relief, altitude-graded grass → scrub → rock → snow);
  professional water: depth-graded color, drifting specular shimmer, sun
  glints, and double-wash surf foam along every coastline.
- **v19 — God Mode store guards.** Year checks lived in both the toolbar and
  the store setters; god mode now bypasses all of them.
- **v18 — Toolbar text-rendering fix.** The v16 flyout rewrite authored its
  emoji as `\uXXXX` escapes, which are literal text in JSX — category buttons
  showed raw escape codes. All escapes converted to real characters; release
  checks now grep the source for escape literals so this class of bug cannot
  ship again.
- **v17 — Regression fix + God Mode overhaul + giant maps + docs.**
  Fixed flyouts being clipped by a toolbar `overflow` rule; God Mode now
  builds **free**, ignores every year gate, and lets pumps go anywhere;
  map sizes Tiny 32 → Colossal 1024; README + GUIDANCE shipped with the game.

## Sprite system (v20)

Buildings are no longer drawn as live vectors. `src/rendering/sprites.ts`
implements the SC3K approach in-browser: each building variant is painted
**once** at 3× resolution onto an offscreen canvas, grounded with a radial
ambient-occlusion shadow, given a film-grain texture pass, cached, and then
blitted with `drawImage` every frame. Scaling the 3× canvas down produces the
soft anti-aliased "pre-rendered model" look — and it's *faster* than before,
since per-frame work drops from hundreds of path fills to one image blit per
building.

**External art override:** drop a sprite pack into `public/sprites/` with a
`manifest.json` mapping sprite keys to images —
`{ "civ:hospital:1": { "src": "hospital.png", "w": 78, "h": 106, "ax": 39, "ay": 90 } }`
— and those images replace the built-in art at runtime (no rebuild). Key
patterns: `z:{R|C|I}:{density}:{level}:{powered}:{watered}:{variant}:{abandoned}:{flash}`,
`z0:{R|C|I}`, `civ:{police|fire|school|hospital}:{powered}`, `plant:{id}`,
`waste:{id}:{fill0-10}`, `pump:{dir}:{watered}`, `station`, `lm:eiffel`.
This is the drop-in point for a CC0 pack such as Kenney's isometric buildings.

## Performance notes

Rendering culls to the viewport, so drawing scales with your screen, not the
map. The monthly simulation, minimap, and map generation are O(N²): Tiny→Large
(256) stay snappy; **Huge (512) and Colossal (1024) are experimental** — a
Colossal map holds ~1M tiles, so month ticks and the minimap will stutter on
most machines. Typed-array tiles and incremental simulation are the known next
steps if giant maps become the norm.

## Known limitations

- Terrain relief is quantized (7 levels), not smooth slopes.
- Subway relief is a station-radius effect; there is no per-trip routing.
- One landmark so far (Eiffel Tower) — the registry accepts more in one entry.

## Testing

`npm run build` runs `tsc --noEmit` (strict, no unused locals/params) before
bundling. Simulation logic is exercised with headless `tsx` scripts during
development (network flood-fills, save round-trips, density caps,
abandonment, migrations).
