# Microopolis — Player's Manual

You are the mayor. Zone land, wire it, water it, connect it — and keep the
budget above water while the calendar rolls forward from 1900.

## 1. The screen

- **Left — Toolbar.** Three quick tools on top (🔍 Inspect, ✋ Pan, 🚜
  Bulldoze), then five category buttons — **Zones, Transport, Utilities,
  Civic, Landmarks** — that open flyout submenus. Below them: **God Mode**
  and the minimap (click it to jump).
- **Top — TopBar.** Funds, date, RCI demand bars, speed controls, zoom, and
  buttons for 📊 Budget, ⚖️ Ordinances, 🤝 Neighbors, 💾 City (save/load/new).
- **Bottom — news ticker.** Milestones, warnings, and the occasional joke.
- **Layer bar.** Data views: Traffic, Underground, Power, Land Value, Height.

## 2. Controls

| Input | Action |
|---|---|
| Left-click | Place selected tool / inspect |
| Click-hold + drag | **Blueprint Mode** — ghost preview, cost at cursor; release to build |
| Right-click / Esc while dragging | Cancel the blueprint |
| Right/middle-drag or ✋ | Pan |
| Mouse wheel / pinch | Zoom |
| 1–9, 0 | Quick tools (inspect, pan, bulldoze, road, wire, pipe, R, C, I, park) |
| L | Cycle data layers |

Blueprint colors: roads/wires/pipes preview green; zones preview in their own
color (R green, C blue, I yellow); **red cells = blocked**; red price = you
can't afford it (never in God Mode).

## 3. Starting out (a working city in six steps)

1. **Power.** Utilities → a Coal or Oil plant (1900 tech), on flat ground.
2. **Roads.** Transport → Road; drag an L or a grid near the plant.
3. **Zones.** Zones → Residential → Light; drag a rectangle beside the road.
   Add Commercial and Industrial the same way. Zones need a road within 2
   tiles **and** power.
4. **Wires.** Utilities → Power Line from the plant to your zones (buildings
   flash ⚡ when unpowered).
5. **Water.** Utilities → Water Pump on a shore tile; then Water Pipe — the
   view flips underground (that's the Z-axis; pipes live below the streets).
   Dry buildings flash 💧 and stop at level 2.
6. **Unpause.** Watch demand, build what the RCI bars ask for, and check the
   Budget window if funds drift down.

## 4. Densities (Zones flyout)

| Tier | Cost/tile | Grows to | Use |
|---|---|---|---|
| Light | §30 | level 2 | suburbs, first districts |
| Medium | §90 | level 4 | the workhorse |
| Dense | §240 | **level 6** | downtown towers — needs water **and** land value ≥ 0.8 |

Land value comes from parks, water, civic coverage, landmarks — and drops near
pollution, garbage, and abandoned buildings.

## 5. The underground (Z-axis)

Selecting **Water Pipe** or **Subway Line** switches to the underground view
automatically; any surface tool switches back. Roads above, pipes and tunnels
below, same tile. Bulldozing while underground clears only underground items.

**Subway how-to (unlocks 1910):** place two 🚉 stations on the surface near
busy roads → Subway Line → drag a tunnel that touches both stations →
release. Linked stations halve road congestion within 5 tiles. Verify with
the Traffic layer.

## 6. Services, garbage, laws, neighbors

- **Civic buildings** (police, fire, school, hospital) stamp coverage in a
  radius — powered only. Coverage raises land value; see it in Inspect.
- **Garbage** grows with population. Build a landfill early; incinerators and
  recycling come later. Overflow slows the whole city and spawns angry news.
- **Ordinances** (⚖️) are city-wide laws with monthly costs or revenue and
  real effects; some unlock by year.
- **Neighbors** (🤝) buy or sell power, water, and garbage capacity — deals
  cost or earn money monthly.

## 7. Decay and abandonment

A building cut off from power or roads decays; if the outage drags on it is
**abandoned**: gray, boarded, tax-free, and toxic to nearby land value.
Restore services while demand is positive and it reoccupies. Inspect shows
the condition in red.

## 8. God Mode 🔓

One click on the toolbar's God Mode button and:

- **everything is free** (no funds check, §0 deducted, previews show §0);
- **every year gate opens** — all plants, waste, civics, transit, ordinances,
  regardless of date;
- **pumps place anywhere**, water or not.

Click again to restore the timeline and prices. It exists precisely for
testing: plop every unit in the catalog and see how it looks, no waiting
until 2050 for fusion.

## 9. Landmarks

The Landmarks flyout holds prestige builds — currently the **Eiffel Tower**
(§45,000, 2×2). It radiates +land value across a 9-tile radius and counts as
an amenity. Put it downtown and watch Dense zones climb.

## 10. Maps and saves

- **New city** (💾 → New): Tiny 32² · Small 64² · Medium 128² · Large 256² ·
  Huge 512² · Colossal 1024². Every map gets an ocean coast, a river from the
  mountains, forests, and 7-level terrain. *Huge and Colossal are experimental
  — month ticks get heavy at that scale.*
- **Save/Load** (💾): export/import a JSON file or use the browser slots.
  Old saves migrate automatically (back to v1 pipes-on-the-surface).

## 11. Reading the map

- Buildings flash **⚡** = no power, **💧** = no water (level-capped).
- Boarded gray husk = abandoned. Cars scale with congestion; pedestrians
  appear on healthy blocks when zoomed in.
- Minimap: gold = landmark, orange = station; the Underground layer shows
  blue supplied pipes, dark dry ones, and gold-tie subway tunnels.

## 12. Custom sprites (modding)

The game bakes its own sprites, but you can replace any building's art
without touching code: put images plus a `manifest.json` in `public/sprites/`
(key patterns are listed in README.md) and reload. Ideal for CC0 packs like
Kenney's isometric buildings.

Have fun, Mayor.
