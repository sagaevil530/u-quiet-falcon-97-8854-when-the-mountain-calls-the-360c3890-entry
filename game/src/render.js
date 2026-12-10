// render.js — the one job of this file is drawing: the ASCII map with its
// colours, the HUD panel (seed, region, quest, clue, gear), the message log,
// the wolf-lure choice box, and the title and end screens. It reads the
// engine's state and writes the DOM; it never changes the state.

import { COLS, ROWS, regionOf } from './world.js';
import { GEAR, REGIONS } from './regions.js';
import { playerRegion, runSummary, sightRadius } from './engine.js';

const TILE_COLORS = {
  '#': '#5b6472',
  '.': '#39415a',
  '"': '#4d7c4d',
  Y: '#2f9e44',
  '~': '#3b82f6',
  '=': '#d97706',
  '^': '#f59e0b',
  '%': '#f97316',
  X: '#f97316',
  '+': '#a78bfa',
  S: '#e9d5ff',
  o: '#c084fc',
};

const ITEM_GLYPHS = {
  torch: '!',
  cloak: 'c',
  rope: 'r',
  sword: 's',
  ration: 'f',
  relic: '*',
  note: '?',
};

const ITEM_COLORS = {
  '!': '#fbbf24',
  c: '#38bdf8',
  r: '#a3e635',
  s: '#e2e8f0',
  f: '#fb923c',
  '*': '#facc15',
  '?': '#d7dce6',
};

const ENEMY_COLORS = { w: '#f87171', b: '#c084fc', T: '#ef4444', B: '#dc2626' };

function esc(text) {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;');
}

export function createRenderer() {
  const mapEl = document.getElementById('map');
  const hudEl = document.getElementById('hud');
  const logEl = document.getElementById('log');
  const bannerEl = document.getElementById('banner');
  const choiceEl = document.getElementById('choice');
  const overlayEl = document.getElementById('overlay');

  /** What the eye sees on one tile: [glyph, colour, bold]. */
  function cellAt(state, x, y) {
    const world = state.world;
    const p = state.player;
    const seen = Math.abs(x - p.x) + Math.abs(y - p.y) <= sightRadius(state);
    if (!seen) return [' ', '#0b0e13', false];
    const foe = world.enemies.find((e) => e.x === x && e.y === y && e.hp > 0);
    if (foe) return [foe.kind, ENEMY_COLORS[foe.kind], foe.kind === 'T' || foe.kind === 'B'];
    if (p.x === x && p.y === y) return ['@', '#fde047', true];
    const item = world.items.get(`${x},${y}`);
    if (item) {
      const glyph = ITEM_GLYPHS[item];
      return [glyph, ITEM_COLORS[glyph], item === 'relic'];
    }
    const tile = world.grid[y][x];
    return [tile, TILE_COLORS[tile] ?? '#d7dce6', tile === '*' || tile === 'S'];
  }

  function drawMap(state) {
    const rows = [];
    for (let y = 0; y < ROWS; y += 1) {
      let html = '';
      let runColor = null;
      let runBold = null;
      let runText = '';
      const flush = () => {
        if (runText.length === 0) return;
        const weight = runBold ? 'font-weight:700;' : '';
        html += `<span style="color:${runColor};${weight}">${esc(runText)}</span>`;
        runText = '';
      };
      for (let x = 0; x < COLS; x += 1) {
        const [glyph, color, bold] = cellAt(state, x, y);
        if (color !== runColor || bold !== runBold) {
          flush();
          runColor = color;
          runBold = bold;
        }
        runText += glyph;
      }
      flush();
      rows.push(html);
    }
    mapEl.innerHTML = rows.join('\n');
  }

  function gearLines(state) {
    const g = state.gear;
    const lines = [];
    if (g.torch > 0) lines.push(`<b style="color:#fbbf24">!</b> Torch x${g.torch} — light, and a burning throw`);
    if (g.cloak) lines.push(`<b style="color:#38bdf8">c</b> Warm Cloak — the cold cannot bite`);
    if (g.rope) lines.push(`<b style="color:#a3e635">r</b> Rope — the Chasm bridge will hold you`);
    if (g.sword) lines.push(`<b style="color:#e2e8f0">s</b> Iron Sword — +2 damage`);
    if (g.rations > 0) lines.push(`<b style="color:#fb923c">f</b> Ration x${g.rations} — press E, mend 5`);
    if (state.hasRelic) lines.push(`<b style="color:#facc15">*</b> Sun Relic — carry it home`);
    if (lines.length === 0) return '<span class="dim">Nothing yet — the pass provides.</span>';
    return lines.join('<br>');
  }

  function dangerLine(state) {
    const region = playerRegion(state);
    if (region === 3 && !state.gear.cloak) return '<span class="warn">COLD WIND — 1 wound a turn without a cloak.</span>';
    if (region === 4 && state.gear.torch === 0) return '<span class="warn">DARK — you see 2 tiles; your blows land half the time.</span>';
    if (region === 4) return '<span class="ok">Torchlight holds the dark back.</span>';
    if (region === 5 && !state.gear.rope) return '<span class="warn">CHASM — the rope bridge needs rope to cross.</span>';
    if (region === 2) return '<span class="dim">Wolves den here. Watch the spike traps.</span>';
    return '';
  }

  function drawHud(state) {
    const region = playerRegion(state);
    const hp = state.player.hp;
    const hpPct = Math.max(0, Math.min(100, (hp / state.player.maxHp) * 100));
    const hpClass = hpPct > 50 ? 'ok' : hpPct > 25 ? 'warn' : 'bad';
    hudEl.innerHTML = `
      <section><h2>SEED</h2><div>${esc(state.seed)}</div></section>
      <section><h2>REGION</h2><div><b>${region + 1} / 9 — ${REGIONS[region].name}</b><br><span class="dim">${REGIONS[region].flavor}</span></div></section>
      <section><h2>QUEST</h2><div><b>${esc(state.quest.title)}</b><br>${esc(state.quest.goal)}</div></section>
      <section><h2>CLUE</h2><div class="clue">${esc(state.quest.clue)}</div></section>
      <section><h2>GEAR</h2><div>${gearLines(state)}</div></section>
      <section><h2>ADVENTURER</h2><div>HP <span class="${hpClass}"><b>${Math.max(0, hp)} / ${state.player.maxHp}</b></span>
        <span class="hpbar"><span style="width:${hpPct}%"></span></span><br>
        Turns <b>${state.turns}</b> &nbsp;·&nbsp; Foes slain: <b>${state.slain}</b></div></section>
      <section><h2>THE PASS</h2><div>${state.world.passChanged
        ? '<span class="warn"><b>CHANGED</b> — the way back is not the way in.</span>'
        : '<span class="dim">Unchanged — so far.</span>'}${dangerLine(state) ? `<br>${dangerLine(state)}` : ''}</div></section>
      <section><h2>LEGEND</h2><div class="legend">@ you &nbsp; w wolf &nbsp; b bat &nbsp; T troll &nbsp; B beast<br>
        ^ spike trap &nbsp; ~ water &nbsp; = rope bridge &nbsp; + gate<br>
        Y pine &nbsp; # mountain &nbsp; % rubble &nbsp; X collapsed gate<br>
        ! torch &nbsp; c cloak &nbsp; r rope &nbsp; s sword &nbsp; f ration<br>
        * relic &nbsp; o curse-stone &nbsp; S shrine &nbsp; ? tattered note</div></section>`;
  }

  function drawLog(state) {
    const lines = state.log.slice(-3);
    logEl.innerHTML = lines.map((line) => `<div>${esc(line)}</div>`).join('');
  }

  function drawChoice(state) {
    if (!state.choice) {
      choiceEl.style.display = 'none';
      choiceEl.innerHTML = '';
      return;
    }
    const hasTorch = state.gear.torch > 0;
    choiceEl.style.display = 'block';
    choiceEl.innerHTML = `
      <b>THE WOLF BLOCKS THE TRAIL</b> — a spike trap lies beside it. Choose now:
      <div class="choice-opt"><b>[A]</b> Attack now — the wolf is fresh, and it strikes first.</div>
      <div class="choice-opt"><b>[W]</b> Wait — lure it onto the spikes (6 wounds), then fight it hurt.</div>
      <div class="choice-opt${hasTorch ? '' : ' dim'}"><b>[T]</b> Throw a torch — 4 fire wounds, it reels, dazed${hasTorch ? ' (costs 1 torch).' : ' — you carry no torch.'}</div>`;
  }

  function drawBanner(state) {
    if (state.banner && state.world.passChanged) {
      bannerEl.style.display = 'block';
      bannerEl.textContent = '⚠ THE PASS HAS CHANGED — the old way is gone ⚠';
    } else {
      bannerEl.style.display = 'none';
    }
  }

  function drawOverlay(state, screen) {
    if (screen === 'title') {
      overlayEl.style.display = 'flex';
      overlayEl.innerHTML = `
        <div class="panel">
          <h1>WHEN THE<br>MOUNTAIN CALLS</h1>
          <p class="tagline">An original ASCII roguelike — nine regions, one quest, one @.</p>
          <p>Cross the seeded pass. One seed sets one quest: recover the relic,
          break the curse, or drive out the beast. Gear found in the pass opens
          the way — and the pass changes behind you.</p>
          <label>Seed <input id="seedInput" value="${esc(state.seed)}" maxlength="24"></label>
          <button id="startBtn">Begin the climb</button>
          <p class="dim">Arrows / WASD to move · . wait · E eat a ration · A / W / T answer the wolf<br>
          Bump a foe to strike it. Step on gear to take it. Death ends the run.</p>
        </div>`;
      return;
    }
    if (screen === 'over') {
      const s = runSummary(state);
      overlayEl.style.display = 'flex';
      overlayEl.innerHTML = `
        <div class="panel">
          <h1 class="${state.won ? 'win' : 'lose'}">${state.won ? 'QUEST COMPLETE' : 'THE MOUNTAIN CLAIMS YOU'}</h1>
          <p class="outcome">${esc(state.outcome)}</p>
          <table class="summary">
            <tr><td>Seed</td><td>${esc(s.seed)}</td></tr>
            <tr><td>Quest</td><td>${esc(s.quest)}</td></tr>
            <tr><td>Reached</td><td>Region ${esc(s.region)}</td></tr>
            <tr><td>Turns</td><td>${s.turns}</td></tr>
            <tr><td>Gear carried</td><td>${esc(s.gear)}</td></tr>
            <tr><td>Health</td><td>${esc(s.hp)}</td></tr>
          </table>
          <p class="dim">Press R to climb again with a new seed.</p>
          <p class="credits">WHEN THE MOUNTAIN CALLS — an original ASCII roguelike. No borrowed art, no borrowed code; every glyph drawn in code. Built for make.fun.</p>
        </div>`;
      return;
    }
    overlayEl.style.display = 'none';
    overlayEl.innerHTML = '';
  }

  /** Paint everything for this frame. `screen`: title | play | over. */
  function draw(state, screen) {
    drawMap(state);
    drawHud(state);
    drawLog(state);
    drawChoice(state);
    drawBanner(state);
    drawOverlay(state, screen);
    document.getElementById('regionNow').textContent = `Region ${playerRegion(state) + 1} / 9`;
  }

  return { draw };
}
