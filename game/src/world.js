// world.js — grows one seeded mountain pass: nine regions in a 3x3 grid, cut
// by mountain walls with gates between them, then filled with terrain, traps,
// gear, foes and the seed's one quest. It also owns the pass changing behind
// you: when a visited region is entered again on the way back, a gate
// collapses, a new one opens, and rockfall litters the floor.

import { createRandom } from './random.js';
import { REGIONS } from './regions.js';

export const COLS = 78;
export const ROWS = 27;
export const REGION_W = 26;
export const REGION_H = 9;

/** Region index (0-8) for a tile. */
export function regionOf(x, y) {
  return Math.floor(y / REGION_H) * 3 + Math.floor(x / REGION_W);
}

/** A floor tile the pass can hold: '.' ground, '"' grass, 'Y' pine (blocks). */
const FLOOR = '.';

function key(x, y) {
  return `${x},${y}`;
}

/**
 * Build a fresh world for `seedText`. Returns the world object the engine
 * plays on: grid (2D char array), items (Map key -> kind), enemies (array),
 * stones (curse-stones), shrine, relic/beast placement, and the quest.
 */
export function buildWorld(seedText, questId) {
  const rng = createRandom(seedText);
  const grid = [];
  for (let y = 0; y < ROWS; y += 1) {
    grid.push(new Array(COLS).fill(FLOOR));
  }

  // Border mountains.
  for (let x = 0; x < COLS; x += 1) {
    grid[0][x] = '#';
    grid[ROWS - 1][x] = '#';
  }
  for (let y = 0; y < ROWS; y += 1) {
    grid[y][0] = '#';
    grid[y][COLS - 1] = '#';
  }

  // Inner walls between regions, with two gates cut in each wall segment.
  const gates = []; // {x, y, vertical} — every gate, for the pass-change.
  const wallXs = [REGION_W, REGION_W * 2];
  const wallYs = [REGION_H, REGION_H * 2];
  for (const wx of wallXs) {
    for (let y = 1; y < ROWS - 1; y += 1) grid[y][wx] = '#';
  }
  for (const wy of wallYs) {
    for (let x = 1; x < COLS - 1; x += 1) grid[wy][x] = '#';
  }
  // Vertical wall gates: two per wall, one in each 9-row band.
  for (const wx of wallXs) {
    for (let band = 0; band < 3; band += 1) {
      const y = band * REGION_H + 2 + rng.int(REGION_H - 4);
      grid[y][wx] = '+';
      gates.push({ x: wx, y, vertical: true });
    }
  }
  // Horizontal wall gates: two per wall, one in each 26-col band.
  for (const wy of wallYs) {
    for (let band = 0; band < 3; band += 1) {
      const x = band * REGION_W + 4 + rng.int(REGION_W - 8);
      grid[wy][x] = '+';
      gates.push({ x, y: wy, vertical: false });
    }
  }

  const items = new Map(); // "x,y" -> kind: torch, cloak, rope, sword, ration, relic, note
  const enemies = []; // {id, kind, x, y, hp, maxHp, dmg, range, dazed}
  const stones = []; // curse-stones: {x, y, broken}
  let nextEnemyId = 1;

  const emptySpots = (region, count, avoid) => {
    const spots = [];
    const rx = (region % 3) * REGION_W;
    const ry = Math.floor(region / 3) * REGION_H;
    let guard = 0;
    while (spots.length < count && guard < 400) {
      guard += 1;
      const x = rx + 2 + rng.int(REGION_W - 4);
      const y = ry + 2 + rng.int(REGION_H - 4);
      if (grid[y][x] !== FLOOR) continue;
      if (avoid && avoid(x, y)) continue;
      if (spots.some((s) => s.x === x && s.y === y)) continue;
      spots.push({ x, y });
    }
    return spots;
  };

  // Scatter pines and grass by region flavour.
  for (let region = 0; region < 9; region += 1) {
    const rx = (region % 3) * REGION_W;
    const ry = Math.floor(region / 3) * REGION_H;
    const pines = region === 1 ? 14 : region === 0 ? 8 : rng.int(6);
    for (let i = 0; i < pines; i += 1) {
      const x = rx + 1 + rng.int(REGION_W - 2);
      const y = ry + 1 + rng.int(REGION_H - 2);
      if (grid[y][x] === FLOOR) grid[y][x] = 'Y';
    }
    const grass = region === 0 ? 22 : region === 1 ? 16 : rng.int(10);
    for (let i = 0; i < grass; i += 1) {
      const x = rx + 1 + rng.int(REGION_W - 2);
      const y = ry + 1 + rng.int(REGION_H - 2);
      if (grid[y][x] === FLOOR) grid[y][x] = '"';
    }
  }

  // A stream winds through the Trailhead and Pinewood.
  for (let x = 6; x < 20; x += 1) {
    const y = 5 + Math.round(Math.sin(x / 4) * 1.5);
    if (grid[y][x] === FLOOR || grid[y][x] === '"') grid[y][x] = '~';
  }

  // The Chasm Cut (region 6, index 5): a band of black water across the
  // region, crossed only by one rope bridge.
  const chasmY = 2 * REGION_H + 4;
  for (let x = 2 * REGION_W + 1; x < COLS - 1; x += 1) {
    if (grid[chasmY][x] === FLOOR || grid[chasmY][x] === '"') grid[chasmY][x] = '~';
  }
  const bridgeX = 2 * REGION_W + 6 + rng.int(REGION_W - 12);
  grid[chasmY][bridgeX] = '=';
  const bridge = { x: bridgeX, y: chasmY };

  // Spike traps: Wolf Hollow is thick with them, a few elsewhere.
  const trapSpots = [...emptySpots(2, 5), ...emptySpots(5, 2), ...emptySpots(7, 1)];
  for (const s of trapSpots) grid[s.y][s.x] = '^';

  // The ambush: one wolf denned beside a trap in Wolf Hollow, so an ordinary
  // encounter there always offers the lure-the-wolf choice. Find a trap and
  // put the wolf on open ground right beside it.
  let den = null;
  let denTrap = null;
  outer: for (let y = 1; y < REGION_H - 1; y += 1) {
    for (let x = 2 * REGION_W + 1; x < 3 * REGION_W - 1; x += 1) {
      if (grid[y][x] !== '^') continue;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        if (grid[y + dy] && grid[y + dy][x + dx] === FLOOR) {
          denTrap = { x, y };
          den = { x: x + dx, y: y + dy };
          break outer;
        }
      }
    }
  }
  if (!den) {
    // No trap had open ground beside it (should not happen): carve the pair.
    den = { x: 2 * REGION_W + 8, y: 5 };
    denTrap = { x: den.x + 1, y: den.y };
    grid[den.y][den.x] = FLOOR;
    grid[denTrap.y][denTrap.x] = '^';
  }

  const addEnemy = (kind, x, y) => {
    const stats = {
      w: { hp: 8, dmg: 2, range: 4 },
      b: { hp: 4, dmg: 1, range: 4 },
      T: { hp: 14, dmg: 3, range: 6 },
      B: { hp: 22, dmg: 3, range: 6 },
    }[kind];
    const enemy = { id: nextEnemyId, kind, x, y, hp: stats.hp, maxHp: stats.hp, dmg: stats.dmg, range: stats.range, dazed: false, denned: false };
    nextEnemyId += 1;
    enemies.push(enemy);
    return enemy;
  };

  // Foes, by region.
  const denWolf = addEnemy('w', den.x, den.y);
  denWolf.denned = true; // the ambush wolf holds its ground by the trap
  const denFree = (x, y) => (x === den.x && y === den.y) || (x === denTrap.x && y === denTrap.y);
  for (const s of emptySpots(2, 2, denFree)) addEnemy('w', s.x, s.y);
  for (const s of emptySpots(4, 3)) addEnemy('b', s.x, s.y);
  for (const s of emptySpots(5, 1)) addEnemy('w', s.x, s.y);
  for (const s of emptySpots(3, 1)) addEnemy('w', s.x, s.y);
  for (const s of emptySpots(6, 1)) addEnemy('b', s.x, s.y);
  for (const s of emptySpots(7, 1)) addEnemy('T', s.x, s.y);
  for (const s of emptySpots(7, 1)) addEnemy('w', s.x, s.y);
  if (questId === 'beast') {
    const s = emptySpots(8, 1)[0];
    addEnemy('B', s.x, s.y);
  } else {
    for (const s of emptySpots(8, 1)) addEnemy('T', s.x, s.y);
  }
  for (const s of emptySpots(8, 1)) addEnemy('w', s.x, s.y);

  // Gear, placed ahead of the danger it opens.
  const placeItem = (kind, region) => {
    const s = emptySpots(region, 1)[0];
    if (s) items.set(key(s.x, s.y), kind);
    return s;
  };
  placeItem('torch', 1);
  placeItem('cloak', 2);
  placeItem('rope', 4);
  placeItem('sword', 6);
  placeItem('ration', 1);
  placeItem('ration', 4);
  placeItem('ration', 5);
  placeItem('ration', 7);
  placeItem('ration', 8);
  placeItem('note', 2); // the false note, lying in Wolf Hollow

  // The shrine stands in Pinewood (region 2) for the curse quest.
  const shrineSpot = emptySpots(1, 1)[0];
  const shrine = { x: shrineSpot.x, y: shrineSpot.y };
  grid[shrine.y][shrine.x] = 'S';

  // Quest pieces.
  let relic = null;
  if (questId === 'relic') {
    const s = emptySpots(8, 1)[0];
    items.set(key(s.x, s.y), 'relic');
    relic = { x: s.x, y: s.y };
  }
  if (questId === 'curse') {
    for (const region of [4, 6, 8]) {
      const s = emptySpots(region, 1)[0];
      stones.push({ x: s.x, y: s.y, broken: false });
      grid[s.y][s.x] = 'o';
    }
  }

  // The adventurer starts at the Trailhead, by the carved stone.
  const start = { x: 3, y: 3 };
  if (grid[start.y][start.x] !== FLOOR) grid[start.y][start.x] = FLOOR;

  return {
    seedText, questId, rng, grid, items, enemies, stones, shrine, relic, bridge,
    gates, start, changed: new Set(), passChanged: false, denTrap,
  };
}

/** Is (x, y) inside the map at all? */
export function inBounds(x, y) {
  return x >= 0 && x < COLS && y >= 0 && y < ROWS;
}

/** Can a creature stand on this tile? `withRope` opens the rope bridge. */
export function walkable(world, x, y, withRope) {
  if (!inBounds(x, y)) return false;
  const t = world.grid[y][x];
  if (t === '#' || t === 'Y' || t === '~' || t === '%' || t === 'X') return false;
  if (t === '=' && !withRope) return false;
  if (t === 'o') return false; // curse-stones are smashed, not stepped on
  return true;
}

/**
 * Change one visited region behind the traveller: collapse one of its gates
 * (never the last open one on that wall), open a fresh gate beside it, and
 * drop rockfall on open floor. Connectivity is kept: a gate is only closed
 * while another gate on the same wall stays open, and rubble only lands on a
 * tile whose four neighbours are all walkable, so no corridor is ever cut.
 */
export function changeRegion(world, region, avoidSpots = []) {
  if (world.changed.has(region)) return [];
  world.changed.add(region);
  world.passChanged = true;
  const changes = [];
  const rx = (region % 3) * REGION_W;
  const ry = Math.floor(region / 3) * REGION_H;
  const avoided = (x, y) => avoidSpots.some((s) => s.x === x && s.y === y);

  // Collapse one gate of this region, opening a new one in the same wall.
  const regionGates = world.gates.filter((g) => {
    if (g.vertical) return g.x === rx || g.x === rx + REGION_W;
    return g.y === ry || g.y === ry + REGION_H;
  });
  const openGates = regionGates.filter((g) => world.grid[g.y][g.x] === '+');
  if (openGates.length >= 2) {
    const doomed = openGates[world.rng.int(openGates.length)];
    world.grid[doomed.y][doomed.x] = 'X';
    changes.push({ x: doomed.x, y: doomed.y, kind: 'collapsed' });
    // A goat-track opens beside it, in the same wall.
    const offsets = [1, -1, 2, -2, 3, -3];
    for (const off of offsets) {
      const nx = doomed.vertical ? doomed.x : doomed.x + off;
      const ny = doomed.vertical ? doomed.y + off : doomed.y;
      if (world.grid[ny] && world.grid[ny][nx] === '#') {
        world.grid[ny][nx] = '+';
        world.gates.push({ x: nx, y: ny, vertical: doomed.vertical });
        changes.push({ x: nx, y: ny, kind: 'newgate' });
        break;
      }
    }
  }

  // Rockfall: up to four rubble tiles on wide-open floor.
  let placed = 0;
  let guard = 0;
  while (placed < 4 && guard < 200) {
    guard += 1;
    const x = rx + 2 + world.rng.int(REGION_W - 4);
    const y = ry + 2 + world.rng.int(REGION_H - 4);
    if (world.grid[y][x] !== FLOOR && world.grid[y][x] !== '"') continue;
    if (avoided(x, y)) continue;
    const neighbours = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    if (!neighbours.every(([dx, dy]) => walkable(world, x + dx, y + dy, true))) continue;
    if (world.items.has(key(x, y))) continue;
    if (world.enemies.some((e) => e.x === x && e.y === y)) continue;
    world.grid[y][x] = '%';
    changes.push({ x, y, kind: 'rubble' });
    placed += 1;
  }
  return changes;
}
