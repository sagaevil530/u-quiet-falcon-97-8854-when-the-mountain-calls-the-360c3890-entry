// main.js — boot and the one loop: read the seed from the address bar,
// stage a screenshot scene when ?shot= is given, otherwise run the game on
// keyboard turns. Each keypress is one turn; after every action the renderer
// paints what is there.
//
// ?seed=N fixes the mountain. ?shot=cover|choice|return|end (with &seed=N)
// stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.

import { createGame, eatRation, movePlayer, resolveChoice, waitTurn } from './engine.js';
import { createRenderer } from './render.js';
import { actionForKey } from './input.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = params.get('seed');
const defaultSeed = `mountain-${Math.floor(Math.random() * 90000) + 10000}`;
const seed = seedParam && seedParam.length > 0 ? seedParam : defaultSeed;

let state = createGame(seed);
let screen = 'title';
const renderer = createRenderer();

function redraw() {
  renderer.draw(state, screen);
  if (state.over) screen = 'over';
}

function beginRun(seedText) {
  state = createGame(seedText);
  screen = 'play';
  redraw();
}

function applyAction(action) {
  if (!action) return;
  if (screen === 'title') {
    if (action.type === 'confirm') {
      const input = document.getElementById('seedInput');
      beginRun(input && input.value.trim() ? input.value.trim() : state.seed);
    }
    return;
  }
  if (screen === 'over') {
    if (action.type === 'restart') beginRun(`mountain-${Math.floor(Math.random() * 90000) + 10000}`);
    return;
  }
  if (action.type === 'move') movePlayer(state, action.dx, action.dy);
  else if (action.type === 'wait') waitTurn(state);
  else if (action.type === 'eat') eatRation(state);
  else if (action.type === 'choice') resolveChoice(state, action.key);
  if (state.over) screen = 'over';
  redraw();
}

function runShot(name) {
  const staged = stageShot(name, state);
  screen = staged.screen;
  let painted = 0;
  function paint() {
    renderer.draw(state, screen);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  document.addEventListener('keydown', (event) => {
    const tag = event.target && event.target.tagName;
    if (tag === 'INPUT') {
      if (event.key === 'Enter') {
        event.preventDefault();
        beginRun(event.target.value.trim() || state.seed);
      }
      return;
    }
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(event.key)) event.preventDefault();
    applyAction(actionForKey(event.key, Boolean(state.choice)));
  });
  document.getElementById('overlay').addEventListener('click', (event) => {
    if (event.target && event.target.id === 'startBtn') {
      const input = document.getElementById('seedInput');
      beginRun(input && input.value.trim() ? input.value.trim() : state.seed);
    }
  });
  redraw();
}

if (shot) runShot(shot);
else runGame();
