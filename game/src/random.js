// random.js — the one job of this file is seeded randomness: a small, fast,
// deterministic generator (mulberry32) fed by a string hash, so a seed always
// grows the same mountain pass. Nothing here touches the DOM or the game.

/** Turn any short string into an unsigned 32-bit seed. */
export function hashSeed(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** A mulberry32 generator: next() returns a float in [0, 1). */
export function createRandom(seedText) {
  let a = hashSeed(String(seedText));
  return {
    next() {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    },
    /** Integer in [0, n). */
    int(n) {
      return Math.floor(this.next() * n);
    },
    /** Pick one element of an array. */
    pick(list) {
      return list[this.int(list.length)];
    },
    /** Fisher-Yates shuffle, in place, returning the same array. */
    shuffle(list) {
      for (let i = list.length - 1; i > 0; i -= 1) {
        const j = this.int(i + 1);
        [list[i], list[j]] = [list[j], list[i]];
      }
      return list;
    },
  };
}
