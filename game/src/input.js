// input.js — the one job of this file is turning keys into game actions.
// It knows nothing about the engine; main.js applies what it returns.

const MOVES = {
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  w: [0, -1],
  s: [0, 1],
  a: [-1, 0],
  d: [1, 0],
  q: [-1, -1],
  z: [-1, 1],
  c: [1, 1],
}; // 'e' is not a step: it eats a ration

/**
 * Translate a keypress into an action. `choiceOpen` means the wolf-lure
 * choice is waiting: A / W / T answer it instead of moving. Returns null
 * for keys the game does not use.
 *
 * Actions: {type:'move',dx,dy} {type:'wait'} {type:'eat'}
 *          {type:'choice',key} {type:'confirm'} {type:'restart'}
 */
export function actionForKey(key, choiceOpen) {
  if (choiceOpen) {
    const lower = key.toLowerCase();
    if (lower === 'a' || lower === 'w' || lower === 't') return { type: 'choice', key: lower };
    return null;
  }
  if (key === 'Enter' || key === ' ') return { type: 'confirm' };
  if (key === 'r' || key === 'R') return { type: 'restart' };
  if (key === '.') return { type: 'wait' };
  if (key === 'e' || key === 'E') return { type: 'eat' };
  const step = MOVES[key];
  if (step) return { type: 'move', dx: step[0], dy: step[1] };
  return null;
}
