// engine.js — the turn rules of When the Mountain Calls: one keyboard turn
// at a time. It owns the adventurer, the foes, the gear, the quest's progress,
// the dangers that gear gates, the wolf-lure choice, and the pass changing on
// the way back. It knows nothing about the DOM; render.js draws its state.

import { buildWorld, changeRegion, inBounds, regionOf, walkable } from './world.js';
import { hashSeed } from './random.js';
import { FALSE_NOTE, GEAR, PERILS, QUESTS, REGIONS } from './regions.js';

const QUEST_IDS = ['relic', 'curse', 'beast'];
const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

function dist(ax, ay, bx, by) {
  return Math.abs(ax - bx) + Math.abs(ay - by);
}

/** The quest a seed sets: the hash of the seed picks one of the three. */
export function questForSeed(seedText) {
  return QUEST_IDS[hashSeed(String(seedText)) % QUEST_IDS.length];
}

/** Start a fresh run on `seedText`. */
export function createGame(seedText) {
  const questId = questForSeed(seedText);
  const world = buildWorld(seedText, questId);
  const state = {
    seed: String(seedText),
    quest: QUESTS[questId],
    world,
    player: { x: world.start.x, y: world.start.y, hp: 24, maxHp: 24 },
    gear: { torch: 0, cloak: false, rope: false, sword: false, rations: 0 },
    hasRelic: false,
    stonesBroken: 0,
    turns: 0,
    maxRegion: 0,
    returning: false,
    objectiveDone: false,
    over: false,
    won: false,
    outcome: '',
    choice: null, // {wolfId} while the wolf-lure choice is open
    slain: 0,
    banner: '',
    log: [],
  };
  say(state, `Seed ${state.seed}. Quest: ${state.quest.title}.`);
  say(state, `CLUE (true): ${state.quest.clue}`);
  say(state, 'Region 1 — Trailhead. Find the carved stone’s truth and climb.');
  return state;
}

/** Append a line to the run's log (kept short). */
export function say(state, text) {
  state.log.push(text);
  if (state.log.length > 40) state.log.splice(0, state.log.length - 40);
}

export function regionName(state, region) {
  return REGIONS[region].name;
}

export function playerRegion(state) {
  return regionOf(state.player.x, state.player.y);
}

/** How far the adventurer can see from here. */
export function sightRadius(state) {
  if (playerRegion(state) === 4) return state.gear.torch > 0 ? 8 : 2;
  return 99;
}

export function playerDamage(state) {
  return 3 + (state.gear.sword ? 2 : 0);
}

function enemyAt(state, x, y) {
  return state.world.enemies.find((e) => e.x === x && e.y === y && e.hp > 0) ?? null;
}

function stoneAt(state, x, y) {
  return state.world.stones.find((s) => s.x === x && s.y === y && !s.broken) ?? null;
}

function itemAt(state, x, y) {
  return state.world.items.get(`${x},${y}`) ?? null;
}

function removeDead(state) {
  const before = state.world.enemies.length;
  state.world.enemies = state.world.enemies.filter((e) => e.hp > 0);
  state.slain += before - state.world.enemies.length;
}

/** The player steps onto a tile: pick up what lies there, feel the cold. */
function arrive(state, x, y) {
  const world = state.world;
  const tile = world.grid[y][x];
  if (tile === '^') {
    state.player.hp -= 4;
    say(state, 'Spike trap! The points bite — 4 wounds.');
  }
  const item = itemAt(state, x, y);
  if (item) {
    world.items.delete(`${x},${y}`);
    takeItem(state, item);
  }
  if (tile === 'S' && state.quest.id === 'curse' && state.stonesBroken >= 3) {
    finishRun(state, true, 'The shrine drinks the light. The curse breaks like ice in spring — the pass is free.');
    return;
  }
  const region = regionOf(x, y);
  if (region > state.maxRegion) {
    state.maxRegion = region;
    say(state, `Region ${region + 1} — ${REGIONS[region].name}. ${REGIONS[region].flavor}`);
  }
}

function takeItem(state, kind) {
  const g = state.gear;
  if (kind === 'torch') {
    g.torch += 2;
    say(state, `Picked up torches (+2). Light for the dark places.`);
  } else if (kind === 'cloak') {
    g.cloak = true;
    say(state, 'Picked up the Warm Cloak. The Frozen Shelf cannot bite through it now.');
  } else if (kind === 'rope') {
    g.rope = true;
    say(state, 'Picked up Rope. The bridge over the Chasm Cut will hold you now.');
  } else if (kind === 'sword') {
    g.sword = true;
    say(state, `Picked up the Iron Sword. Your blows strike harder (+2 damage).`);
  } else if (kind === 'ration') {
    g.rations += 1;
    say(state, 'Picked up a Ration. Press E to eat and mend 5 wounds.');
  } else if (kind === 'relic') {
    state.hasRelic = true;
    state.objectiveDone = true;
    state.returning = true;
    say(state, 'The Sun Relic is yours — it is warm as a coal. Now carry it home to the Trailhead.');
    say(state, 'The mountain stirs behind you. The way back will not be the way in.');
  } else if (kind === 'note') {
    say(state, FALSE_NOTE);
  }
}

/** Strike a foe. Returns true when the foe dies. */
function strike(state, foe, damage, how) {
  foe.hp -= damage;
  const names = { w: 'the wolf', b: 'the bat', T: 'the troll', B: 'the Great Beast' };
  if (foe.hp <= 0) {
    say(state, `${how} ${names[foe.kind]} for ${damage} — it falls.`);
    if (foe.kind === 'B') {
      state.objectiveDone = true;
      state.returning = true;
      say(state, 'The Great Beast is dead. Carry the news home to the Trailhead.');
      say(state, 'The mountain stirs behind you. The way back will not be the way in.');
    }
    removeDead(state);
    return true;
  }
  say(state, `${how} ${names[foe.kind]} for ${damage} (${foe.hp} left).`);
  return false;
}

function attackFoe(state, foe) {
  foe.denned = false; // once struck, the ambush wolf fights free of its den
  let damage = playerDamage(state);
  if (playerRegion(state) === 4 && state.gear.torch === 0) {
    if (state.world.rng.next() < 0.5) {
      say(state, 'You swing at the dark and miss — the Caves swallow your blow.');
      return;
    }
  }
  strike(state, foe, damage, 'You strike');
}

/** Smash a curse-stone by bumping it. */
function smashStone(state, stone) {
  stone.broken = true;
  state.world.grid[stone.y][stone.x] = '.';
  state.stonesBroken += 1;
  if (state.stonesBroken >= 3) {
    state.objectiveDone = true;
    state.returning = true;
    say(state, 'The third stone shatters — the curse loosens its grip. Speak the word at the Pinewood shrine.');
    say(state, 'The mountain stirs behind you. The way back will not be the way in.');
  } else {
    say(state, `You smash a curse-stone (${state.stonesBroken} of 3 broken).`);
  }
}

/**
 * After the player moves: a wolf denned beside a spike trap offers the run's
 * real choice. The game pauses for A / W / T.
 */
function maybeOfferChoice(state) {
  if (state.choice || state.over) return;
  const p = state.player;
  for (const foe of state.world.enemies) {
    if (foe.kind !== 'w' || foe.hp <= 0) continue;
    if (dist(p.x, p.y, foe.x, foe.y) !== 1) continue;
    const trapNear = DIRS.some(([dx, dy]) => {
      for (let step = 1; step <= 2; step += 1) {
        const tx = foe.x + dx * step;
        const ty = foe.y + dy * step;
        if (inBounds(tx, ty) && state.world.grid[ty][tx] === '^') return true;
      }
      return false;
    });
    if (!trapNear) continue;
    state.choice = { wolfId: foe.id };
    say(state, 'A wolf blocks the trail — and a spike trap lies beside it. Choose: [A]ttack now, [W]ait and lure it onto the spikes, [T]hrow a torch.');
    return;
  }
}

/** Resolve the open wolf choice. A / W / T. Consumes one turn. */
export function resolveChoice(state, key) {
  if (!state.choice) return false;
  const wolf = state.world.enemies.find((e) => e.id === state.choice.wolfId);
  if (!wolf || wolf.hp <= 0) {
    state.choice = null;
    return false;
  }
  wolf.denned = false;
  const p = state.player;
  if (key === 'a') {
    say(state, 'You meet the wolf head-on — it strikes first.');
    hurtPlayer(state, wolf.dmg, 'The wolf tears at you');
    wolf.acted = true;
  } else if (key === 'w') {
    say(state, 'You hold your ground and let it come to you...');
    stepEnemyToward(state, wolf, true);
    if (wolf.hp > 0 && state.world.grid[wolf.y][wolf.x] === '^') {
      wolf.hp -= 6;
      say(state, 'The wolf lunges onto the spike trap — 6 wounds!');
      if (wolf.hp <= 0) {
        say(state, 'The trap finishes the wolf.');
        removeDead(state);
      }
    }
    wolf.acted = true;
  } else if (key === 't') {
    if (state.gear.torch <= 0) {
      say(state, 'You have no torch to throw.');
      return false;
    }
    state.gear.torch -= 1;
    wolf.hp -= 4;
    wolf.dazed = true;
    say(state, 'You hurl a burning torch — the wolf reels, scorched (4 wounds, dazed).');
    if (wolf.hp <= 0) {
      say(state, 'The burning wolf falls.');
      removeDead(state);
    }
    wolf.acted = true;
  } else {
    return false;
  }
  state.choice = null;
  enemyPhase(state);
  if (!state.over) endTurn(state);
  return true;
}

/** One step of a foe toward the player; `lured` lets it step onto a trap. */
function stepEnemyToward(state, foe, lured) {
  const p = state.player;
  if (lured) {
    // Lured, the foe lunges recklessly: a spike trap beside it is stepped on.
    for (const [sx, sy] of DIRS) {
      const nx = foe.x + sx;
      const ny = foe.y + sy;
      if (nx === p.x && ny === p.y) continue;
      if (!inBounds(nx, ny)) continue;
      if (state.world.grid[ny][nx] === '^' && !enemyAt(state, nx, ny)) {
        foe.x = nx;
        foe.y = ny;
        return;
      }
    }
  }
  const options = [];
  const dx = Math.sign(p.x - foe.x);
  const dy = Math.sign(p.y - foe.y);
  const trySteps = [];
  if (Math.abs(p.x - foe.x) >= Math.abs(p.y - foe.y)) {
    trySteps.push([dx, 0], [0, dy], [-dx, 0], [0, -dy]);
  } else {
    trySteps.push([0, dy], [dx, 0], [0, -dy], [-dx, 0]);
  }
  for (const [sx, sy] of trySteps) {
    if (sx === 0 && sy === 0) continue;
    const nx = foe.x + sx;
    const ny = foe.y + sy;
    if (!walkable(state.world, nx, ny, true)) continue;
    if (enemyAt(state, nx, ny)) continue;
    if (nx === p.x && ny === p.y) continue;
    const tile = state.world.grid[ny][nx];
    if (tile === '^' && !lured) continue;
    options.push([nx, ny]);
    break;
  }
  if (options.length > 0) {
    [foe.x, foe.y] = options[0];
  }
}

function hurtPlayer(state, damage, how) {
  state.player.hp -= damage;
  say(state, `${how} — ${damage} wounds (${Math.max(0, state.player.hp)} HP left).`);
  if (state.player.hp <= 0) {
    finishRun(state, false, `Slain in Region ${playerRegion(state) + 1} — ${REGIONS[playerRegion(state)].name} — on turn ${state.turns}. The mountain keeps its secret.`);
  }
}

/** Every foe takes its turn after the player does. */
function enemyPhase(state) {
  for (const foe of [...state.world.enemies]) {
    if (foe.hp <= 0) continue;
    if (foe.dazed) {
      foe.dazed = false;
      continue;
    }
    if (foe.acted) {
      foe.acted = false;
      continue;
    }
    const p = state.player;
    if (dist(p.x, p.y, foe.x, foe.y) === 1) {
      const names = { w: 'The wolf', b: 'The bat', T: 'The troll', B: 'The Great Beast' };
      hurtPlayer(state, foe.dmg, `${names[foe.kind]} strikes`);
      if (state.over) return;
      continue;
    }
    if (foe.denned) continue; // the ambush wolf holds its ground by the trap
    if (dist(p.x, p.y, foe.x, foe.y) <= foe.range) {
      if (foe.kind === 'b') {
        // Bats flutter at random.
        const [sx, sy] = DIRS[state.world.rng.int(DIRS.length)];
        const nx = foe.x + sx;
        const ny = foe.y + sy;
        if (walkable(state.world, nx, ny, true) && !enemyAt(state, nx, ny) && !(nx === p.x && ny === p.y)) {
          foe.x = nx;
          foe.y = ny;
        }
      } else {
        stepEnemyToward(state, foe, false);
      }
      if (state.world.grid[foe.y][foe.x] === '^') {
        foe.hp -= 6;
        say(state, `A ${foe.kind === 'w' ? 'wolf' : foe.kind === 'T' ? 'troll' : 'beast'} blunders onto a spike trap — 6 wounds!`);
        if (foe.hp <= 0) {
          say(state, 'The trap finishes it.');
          removeDead(state);
        }
      }
    }
  }
}

/** The Frozen Shelf bites the uncloaked; the pass changes behind the returning. */
function endTurn(state) {
  if (state.over) return;
  state.turns += 1;
  const region = playerRegion(state);
  if (region === 3 && !state.gear.cloak && !state.over) {
    say(state, PERILS.cold);
    hurtPlayer(state, 1, 'The cold bites');
    if (state.over) return;
  }
  if (state.returning && region < state.maxRegion && !state.world.changed.has(region) && !state.over) {
    const changes = changeRegion(state.world, region, [{ x: state.player.x, y: state.player.y }]);
    if (changes.length > 0) {
      state.banner = 'THE PASS HAS CHANGED';
      say(state, 'THE PASS HAS CHANGED — the old way is gone. A gate has collapsed, rubble litters the floor, a new track opens.');
    }
  }
  if (!state.over) {
    if (state.quest.id !== 'curse' && state.objectiveDone && region === 0) {
      finishRun(state, true, state.quest.id === 'relic'
        ? `The Sun Relic comes home to the Trailhead on turn ${state.turns}. The mountain lets you go — this time.`
        : `The Great Beast is dead, and the Trailhead hears of it on turn ${state.turns}. The pass is safe — this season.`);
    }
  }
}

/** End the run, won or lost, with the outcome written out. */
function finishRun(state, won, outcome) {
  state.over = true;
  state.won = won;
  state.outcome = outcome;
  say(state, won ? 'QUEST COMPLETE.' : 'THE MOUNTAIN CLAIMS YOU.');
  say(state, outcome);
}

/** Try to move the adventurer one tile. A bump attacks, a stone smashes. */
export function movePlayer(state, dx, dy) {
  if (state.over || state.choice) return false;
  const p = state.player;
  const nx = p.x + dx;
  const ny = p.y + dy;
  if (!inBounds(nx, ny)) return false;
  const foe = enemyAt(state, nx, ny);
  if (foe) {
    attackFoe(state, foe);
    enemyPhase(state);
    if (!state.over) endTurn(state);
    return true;
  }
  const stone = stoneAt(state, nx, ny);
  if (stone) {
    smashStone(state, stone);
    enemyPhase(state);
    if (!state.over) endTurn(state);
    return true;
  }
  const tile = state.world.grid[ny][nx];
  if (tile === '=' && !state.gear.rope) {
    say(state, PERILS.chasm);
    return false;
  }
  if (!walkable(state.world, nx, ny, state.gear.rope)) return false;
  p.x = nx;
  p.y = ny;
  arrive(state, nx, ny);
  if (state.over) return true;
  maybeOfferChoice(state);
  if (!state.choice) {
    enemyPhase(state);
    if (!state.over) endTurn(state);
  }
  return true;
}

/** Stand still for one turn. */
export function waitTurn(state) {
  if (state.over || state.choice) return false;
  enemyPhase(state);
  if (!state.over) endTurn(state);
  return true;
}

/** Eat a ration: mend 5 wounds, costs one turn. */
export function eatRation(state) {
  if (state.over || state.choice) return false;
  if (state.gear.rations <= 0) {
    say(state, 'You carry no rations.');
    return false;
  }
  if (state.player.hp >= state.player.maxHp) {
    say(state, 'You are unhurt — save the ration.');
    return false;
  }
  state.gear.rations -= 1;
  state.player.hp = Math.min(state.player.maxHp, state.player.hp + 5);
  say(state, `You eat a ration and mend 5 wounds (${state.player.hp} HP).`);
  enemyPhase(state);
  if (!state.over) endTurn(state);
  return true;
}

/** One-line summary of the run for the end screen. */
export function runSummary(state) {
  const gear = [];
  if (state.gear.torch > 0) gear.push(`${state.gear.torch} torch${state.gear.torch > 1 ? 'es' : ''}`);
  if (state.gear.cloak) gear.push('Warm Cloak');
  if (state.gear.rope) gear.push('Rope');
  if (state.gear.sword) gear.push('Iron Sword');
  if (state.gear.rations > 0) gear.push(`${state.gear.rations} ration${state.gear.rations > 1 ? 's' : ''}`);
  if (state.hasRelic) gear.push('Sun Relic');
  return {
    seed: state.seed,
    quest: state.quest.title,
    region: `${playerRegion(state) + 1} — ${REGIONS[playerRegion(state)].name}`,
    turns: state.turns,
    gear: gear.length > 0 ? gear.join(', ') : 'nothing but a stout heart',
    hp: `${Math.max(0, state.player.hp)}/${state.player.maxHp}`,
  };
}
