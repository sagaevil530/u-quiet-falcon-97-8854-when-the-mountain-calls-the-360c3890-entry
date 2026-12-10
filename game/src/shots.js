// shots.js — the screenshot scenes behind ?shot=cover|choice|return|end.
// Each one plays the real game forward from a fresh world for a fixed goal,
// steered by a breadth-first autopilot that walks the real rules (it picks
// up gear, takes cold damage, fights what blocks it), so every frame is what
// a short game really looks like, and the same seed always gives the same
// frame. Nothing here fakes a state: the scenes are real runs.

import { COLS, ROWS, inBounds, regionOf, walkable } from './world.js';
import { eatRation, movePlayer, resolveChoice } from './engine.js';

const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
const MAX_STEPS = 900;

/** Can the autopilot stand on this tile? Traps and foes are avoided, and so
 * is any tile two or more foes could strike from — the pilot never walks
 * into the middle of a pack. */
function steppable(state, x, y) {
  if (!inBounds(x, y)) return false;
  if (!walkable(state.world, x, y, state.gear.rope)) return false;
  const tile = state.world.grid[y][x];
  if (tile === '^') return false;
  if (state.world.enemies.some((e) => e.x === x && e.y === y && e.hp > 0)) return false;
  const beside = state.world.enemies.filter(
    (e) => e.hp > 0 && Math.abs(e.x - x) + Math.abs(e.y - y) === 1,
  ).length;
  return beside < 2;
}

/** Can the autopilot enter this tile at all? Like steppable, but a tile
 * beside a pack is still enterable — the goal tile itself is always
 * enterable, even beside a pack, so the pilot fights its way onto it rather
 * than routing around forever. A wall is never enterable. */
function enterable(state, x, y) {
  if (!inBounds(x, y)) return false;
  if (!walkable(state.world, x, y, state.gear.rope)) return false;
  const tile = state.world.grid[y][x];
  if (tile === '^') return false;
  if (state.world.enemies.some((e) => e.x === x && e.y === y && e.hp > 0)) return false;
  return true;
}

/** Step away from the nearest foe: the tile farthest from every live foe. */
function fleeStep(state) {
  const p = state.player;
  let best = null;
  let bestScore = -1;
  for (const [dx, dy] of DIRS) {
    const nx = p.x + dx;
    const ny = p.y + dy;
    if (!steppable(state, nx, ny)) continue;
    let nearest = 99;
    for (const e of state.world.enemies) {
      if (e.hp <= 0) continue;
      nearest = Math.min(nearest, Math.abs(e.x - nx) + Math.abs(e.y - ny));
    }
    if (nearest > bestScore) {
      bestScore = nearest;
      best = [nx, ny];
    }
  }
  return best;
}

/** Breadth-first path from the player to the nearest tile passing `goal`. */
function findPath(state, goal) {
  const start = `${state.player.x},${state.player.y}`;
  const prev = new Map([[start, null]]);
  const queue = [[state.player.x, state.player.y]];
  while (queue.length > 0) {
    const [x, y] = queue.shift();
    if (goal(x, y)) {
      const path = [];
      let cur = `${x},${y}`;
      while (cur !== start) {
        const [cx, cy] = cur.split(',').map(Number);
        path.unshift([cx, cy]);
        cur = prev.get(cur);
      }
      return path;
    }
    for (const [dx, dy] of DIRS) {
      const nx = x + dx;
      const ny = y + dy;
      const k = `${nx},${ny}`;
      if (prev.has(k)) continue;
      // The goal tile itself is always enterable, even beside a pack: the
      // pilot fights its way onto it rather than routing around forever.
      // But a goal is never a wall: a region's border wall shares the
      // region's number, and the pilot must go through a gate, not the rock.
      if (!steppable(state, nx, ny) && !(goal(nx, ny) && enterable(state, nx, ny))) continue;
      prev.set(k, `${x},${y}`);
      queue.push([nx, ny]);
    }
  }
  return null;
}

/**
 * Walk to the nearest tile passing `goal`, re-planning after every step
 * (foes move, so the way changes). Resolves any wolf choice with `choiceKey`.
 * Returns true when the player arrives, false when the way is shut or the
 * run ends.
 */
function walkTo(state, goal, choiceKey = 'w') {
  for (let step = 0; step < MAX_STEPS; step += 1) {
    if (state.over) return false;
    if (goal(state.player.x, state.player.y)) return true;
    if (state.choice) {
      resolveChoice(state, choiceKey);
      continue;
    }
    if (state.player.hp <= 12 && state.gear.rations > 0) eatRation(state);
    const adjacent = state.world.enemies.filter(
      (e) => e.hp > 0 && Math.abs(e.x - state.player.x) + Math.abs(e.y - state.player.y) === 1,
    );
    if (adjacent.length > 0) {
      const hurt = state.player.hp <= 10;
      const big = adjacent.some((e) => (e.kind === 'T' || e.kind === 'B') && state.player.hp < 18);
      if (hurt || big) {
        // Hurt or outmatched: step away. Foes move one tile a turn, so a
        // clean step back breaks contact and buys a turn.
        const step = fleeStep(state);
        if (step) {
          movePlayer(state, step[0] - state.player.x, step[1] - state.player.y);
          continue;
        }
      }
      // Otherwise clear the way: strike the weakest foe beside the player.
      adjacent.sort((a, b) => a.hp - b.hp);
      const foe = adjacent[0];
      movePlayer(state, Math.sign(foe.x - state.player.x), Math.sign(foe.y - state.player.y));
      continue;
    }
    const path = findPath(state, goal);
    if (!path || path.length === 0) return false;
    const [nx, ny] = path[0];
    const before = `${state.player.x},${state.player.y}`;
    const turnsBefore = state.turns;
    movePlayer(state, nx - state.player.x, ny - state.player.y);
    if (state.over) return false;
    if (state.choice) continue;
    // A step that moves nothing and spends no turn means the way ahead is
    // shut (a wall the search mistook for the goal): stop instead of
    // spinning on the same tile.
    if (before === `${state.player.x},${state.player.y}` && state.turns === turnsBefore) return false;
    // If the step did not move the player (a foe blocked the way and was
    // struck instead), the loop re-plans from where the player stands.
    if (before === `${state.player.x},${state.player.y}` && path.length > 1) {
      // The way ahead is held by a foe: keep striking it until it falls.
      const foe = state.world.enemies.find((e) => e.x === nx && e.y === ny);
      if (!foe) return false;
    }
  }
  return goal(state.player.x, state.player.y);
}

/** The tile where an item of `kind` lies, or null. */
function itemTile(state, kind) {
  for (const [k, v] of state.world.items) {
    if (v === kind) {
      const [x, y] = k.split(',').map(Number);
      return { x, y };
    }
  }
  return null;
}

function goToItem(state, kind) {
  const tile = itemTile(state, kind);
  if (!tile) return false;
  return walkTo(state, (x, y) => x === tile.x && y === tile.y);
}

function goToRegion(state, region) {
  return walkTo(state, (x, y) => regionOf(x, y) === region);
}

/** The cover: geared up, deep in the Frozen Shelf, a wolf in sight. */
function stageCover(state) {
  goToItem(state, 'torch');
  goToItem(state, 'cloak');
  goToRegion(state, 3);
  return { screen: state.over ? 'over' : 'play' };
}

/** The choice: face to face with a wolf denned by a spike trap. */
function stageChoice(state) {
  goToItem(state, 'torch');
  // A live wolf with a trap within two tiles of it: that is the choice.
  const nearTrap = (wolf) => {
    for (let dy = -2; dy <= 2; dy += 1) {
      for (let dx = -2; dx <= 2; dx += 1) {
        const x = wolf.x + dx;
        const y = wolf.y + dy;
        if (inBounds(x, y) && state.world.grid[y][x] === '^') return true;
      }
    }
    return false;
  };
  const wolf = state.world.enemies.find((e) => e.kind === 'w' && e.hp > 0 && nearTrap(e));
  if (!wolf) return { screen: state.over ? 'over' : 'play' };
  walkTo(state, (x, y) => {
    const d = Math.abs(x - wolf.x) + Math.abs(y - wolf.y);
    return d === 1 && state.world.grid[y][x] !== '^';
  });
  // If the walk stopped one step short (a foe in the way), try again.
  if (!state.choice && wolf.hp > 0) {
    walkTo(state, (x, y) => Math.abs(x - wolf.x) + Math.abs(y - wolf.y) === 1);
  }
  return { screen: state.over ? 'over' : 'play' };
}

/** Strike the foe beside the player until one of us falls. */
function fightAdjacent(state, foe, choiceKey = 'w') {
  for (let hit = 0; hit < 40 && !state.over; hit += 1) {
    if (state.choice) {
      resolveChoice(state, choiceKey);
      continue;
    }
    const live = state.world.enemies.find((e) => e.id === foe.id);
    if (!live) return true;
    if (Math.abs(live.x - state.player.x) + Math.abs(live.y - state.player.y) !== 1) return false;
    if (state.player.hp <= 12 && state.gear.rations > 0) eatRation(state);
    movePlayer(state, Math.sign(live.x - state.player.x), Math.sign(live.y - state.player.y));
  }
  return !state.world.enemies.some((e) => e.id === foe.id);
}

/** The return: the quest settled, back through a pass that has changed. */
function stageReturn(state) {
  goToItem(state, 'torch');
  goToItem(state, 'cloak');
  goToItem(state, 'ration');
  goToItem(state, 'rope');
  goToItem(state, 'sword');
  if (state.quest.id === 'relic') {
    const relic = itemTile(state, 'relic');
    if (relic) walkTo(state, (x, y) => x === relic.x && y === relic.y);
  } else if (state.quest.id === 'beast') {
    const beast = state.world.enemies.find((e) => e.kind === 'B');
    if (beast) {
      walkTo(state, (x, y) => Math.abs(x - beast.x) + Math.abs(y - beast.y) === 1);
      if (!state.over) fightAdjacent(state, beast);
    }
  } else {
    // Curse: smash each stone in turn.
    for (const stone of [...state.world.stones]) {
      if (state.over) break;
      walkTo(state, (x, y) => Math.abs(x - stone.x) + Math.abs(y - stone.y) === 1);
      if (state.over) break;
      if (!stone.broken) movePlayer(state, Math.sign(stone.x - state.player.x), Math.sign(stone.y - state.player.y));
    }
  }
  if (!state.objectiveDone) return { screen: state.over ? 'over' : 'play' };
  // Walk home; stop in the Chasm Cut, whose gates and floor the return changed.
  goToRegion(state, 5);
  return { screen: state.over ? 'over' : 'play' };
}

/** The end: a run that fights every wolf it meets until the mountain wins. */
function stageEnd(state) {
  for (let round = 0; round < 12 && !state.over; round += 1) {
    const foe = [...state.world.enemies]
      .filter((e) => e.hp > 0)
      .sort((a, b) => {
        const da = Math.abs(a.x - state.player.x) + Math.abs(a.y - state.player.y);
        const db = Math.abs(b.x - state.player.x) + Math.abs(b.y - state.player.y);
        return da - db;
      })[0];
    if (!foe) break;
    walkTo(state, (x, y) => Math.abs(x - foe.x) + Math.abs(y - foe.y) === 1, 'a');
    if (state.over) break;
    // Strike the foe until one of us falls.
    for (let hit = 0; hit < 30 && !state.over; hit += 1) {
      if (state.choice) {
        resolveChoice(state, 'a');
        continue;
      }
      const live = state.world.enemies.find((e) => e.id === foe.id);
      if (!live) break;
      const dx = Math.sign(live.x - state.player.x);
      const dy = Math.sign(live.y - state.player.y);
      if (Math.abs(live.x - state.player.x) + Math.abs(live.y - state.player.y) !== 1) break;
      movePlayer(state, dx, dy);
    }
  }
  return { screen: state.over ? 'over' : 'play' };
}

/**
 * Stage the named scene on a fresh state. Unknown names stage the cover.
 * Returns the screen to draw over it.
 */
export function stageShot(name, state) {
  if (name === 'choice') return stageChoice(state);
  if (name === 'return') return stageReturn(state);
  if (name === 'end') return stageEnd(state);
  return stageCover(state);
}
