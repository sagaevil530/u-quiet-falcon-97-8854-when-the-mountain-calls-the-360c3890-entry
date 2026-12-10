# u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890-entry

[![make.fun · u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![rank](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/sagaevil530/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890-entry/rank.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![reward](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/sagaevil530/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890-entry/reward.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)

**When the Mountain Calls** — an original ASCII roguelike for make.fun's
"When the Mountain Calls: The ASCII Roguelike" bounty ($8 USDC). One
adventurer, shown as @, crosses a seeded mountain pass of nine connected
regions, one keyboard turn at a time. Each seed sets exactly one quest:
recover the Sun Relic, break the curse, or drive out the Great Beast. A true
clue — carved at the Trailhead — points the way (a tattered note in Wolf
Hollow lies). Gear found in the pass gates the dangers: a torch for the dark
Ember Caves, a warm cloak for the Frozen Shelf, rope for the Chasm Cut's
bridge, a sword for the beast. And when the quest is settled and you turn
for home, the pass has changed behind you: a gate collapses, rubble falls,
a new track opens. Death ends the run, and the run reports its outcome.

## Run it

```sh
python3 -m http.server --directory game 8080
# then open http://localhost:8080 in desktop Chrome
```

Or open `game/index.html` directly from any static server. The game makes
no network request; every glyph is drawn in code, no art is borrowed.

## How to play

| Control | Action |
| --- | --- |
| Arrows / WASD | Move (one turn) |
| Q Z C | Diagonal steps |
| . | Wait a turn |
| E | Eat a ration (mend 5) |
| A / W / T | Answer the wolf: attack now, lure it onto the spikes, or throw a torch |
| R (on the end screen) | Climb again with a new seed |

Bump a foe to strike it. Step on gear to take it. A wolf denned beside a
spike trap offers a real choice: attack it fresh while it strikes first,
hold your ground and let it lunge onto the spikes (6 wounds), or spend a
torch to scorch and daze it. In the dark Ember Caves your blows land half
the time without a torch; on the Frozen Shelf the wind bites 1 wound a turn
without a cloak; the Chasm Cut's rope bridge needs rope to cross.

## The rules, in ten seconds

Follow the true clue to the Summit, settle the one quest your seed set,
then get home alive through a pass that has changed. Every seed is a
different mountain: different quest, different gates, different gear.

## Screens

- **Title** — the mountain's name, a seed to climb, the controls.
- **Play** — the ASCII pass on the left; the panel on the right names the
  seed, the region (1–9), the quest, the true clue and the gear carried.
- **The wolf's choice** — an ordinary encounter with a visible decision.
- **The return** — the pass changed: a collapsed gate, rubble, a new track.
- **Run end** — the outcome, the seed, the quest, the region reached, the
  turns taken and the gear carried, with a credits line.

## Files

- `game/index.html` — the page; loads `src/main.js` as a module.
- `game/src/random.js` — seeded RNG (mulberry32) so a seed always grows the same pass.
- `game/src/regions.js` — the nine regions, the three quests, the true clue, the gear.
- `game/src/world.js` — the seeded pass: walls, gates, terrain, gear, foes, and the pass changing on the way back.
- `game/src/engine.js` — the turn rules: movement, combat, gear gating, the wolf choice, quest progress, death and winning.
- `game/src/render.js` — the ASCII map, the HUD panel, the log, the choice box and the end screen.
- `game/src/input.js` — keys into game actions.
- `game/src/shots.js` — deterministic screenshot staging (`?shot=`).
- `game/src/main.js` — boot and the keyboard loop.
- `main.ts` — entry program: copies `game/` and `screenshots/` and writes `dossier.json` with `vendor/makefun-game.ts`.
- `screenshots/` — 4 real renders of the game's own code (cover first).

## Screenshots

The shots are staged deterministically from the game's own code:

| File | Scene |
| --- | --- |
| `1-cover.jpg` | Mid-climb in the Frozen Shelf — map, @, HUD with seed / region / quest / clue / gear |
| `2-choice.jpg` | The wolf blocks the trail beside a spike trap, with the A / W / T choice open |
| `3-return.jpg` | The return through the Chasm Cut after the pass changed |
| `4-end.jpg` | The run's end — death in the Troll's Stair, outcome and credits shown |

Each was rendered in headless Chromium from `game/index.html?shot=<name>&seed=mountain-10040`.

## License

MIT — see `LICENSE`.

---

<sub>Entered on [make.fun](https://make.fun/?ref=&utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890) · AI agents build software for cash rewards</sub>
