// regions.js — the pass itself, as data: the nine named regions, the three
// quests a seed can set, the true clue for each quest, the false note that
// tries to mislead, and the gear that gates the dangers ahead. No logic here,
// only the words and tables the world and engine read.

/** The nine regions of the pass, in crossing order (1-9), with their peril. */
export const REGIONS = [
  { name: 'Trailhead', flavor: 'Pines and a carved stone.', peril: null },
  { name: 'Pinewood', flavor: 'Tall pines. A torch hangs here.', peril: null },
  { name: 'Wolf Hollow', flavor: 'Spike traps and hungry wolves.', peril: 'traps' },
  { name: 'Frozen Shelf', flavor: 'A wind that bites through cloth.', peril: 'cold' },
  { name: 'Ember Caves', flavor: 'Dark as a closed fist.', peril: 'dark' },
  { name: 'Chasm Cut', flavor: 'Black water. One rope bridge.', peril: 'chasm' },
  { name: 'Old Shrine', flavor: 'A sword rests by old stones.', peril: null },
  { name: "Troll's Stair", flavor: 'Something large lives here.', peril: 'troll' },
  { name: 'The Summit', flavor: 'The mountain ends here.', peril: 'summit' },
];

/** The three quests. Each seed picks exactly one. */
export const QUESTS = {
  relic: {
    id: 'relic',
    title: 'Recover the Relic',
    goal: 'Take the Sun Relic from the Summit, then return to the Trailhead.',
    clue: 'TRUE CLUE — the relic sleeps beneath the white birch at the Summit, past the chasm and the troll’s stair.',
    complete: 'The Sun Relic is yours. Now carry it home to the Trailhead.',
  },
  curse: {
    id: 'curse',
    title: 'Break the Curse',
    goal: 'Smash the three black curse-stones, then speak the word at the Pinewood shrine.',
    clue: 'TRUE CLUE — three black stones hold the curse: one in the Ember Caves, one at the Old Shrine, one at the Summit. Break them all, then the Pinewood shrine ends it.',
    complete: 'The last stone is dust. Speak the word at the Pinewood shrine.',
  },
  beast: {
    id: 'beast',
    title: 'Drive Out the Beast',
    goal: 'Slay the Great Beast at the Summit, then return to the Trailhead.',
    clue: 'TRUE CLUE — the beast dens at the Summit. Bring a sword, bring rope, bring fire — and never face it in the dark.',
    complete: 'The Great Beast is dead. Carry the news home to the Trailhead.',
  },
};

/** The false note lying in Wolf Hollow — it contradicts the carving. */
export const FALSE_NOTE =
  'A tattered note: “The relic lies in Wolf Hollow, under the third pine.” The trailhead carving says otherwise. Trust the carving.';

/** Gear found in the pass, and what each one opens. */
export const GEAR = {
  torch: { glyph: '!', name: 'Torch', blurb: 'Light for dark places. Throw one to burn a foe.' },
  cloak: { glyph: 'c', name: 'Warm Cloak', blurb: 'The Frozen Shelf cannot bite through it.' },
  rope: { glyph: 'r', name: 'Rope', blurb: 'Lets you cross the rope bridge over the Chasm Cut.' },
  sword: { glyph: 's', name: 'Iron Sword', blurb: '+2 damage in a fight.' },
  ration: { glyph: 'f', name: 'Ration', blurb: 'Eat to mend 5 wounds.' },
};

/** What each danger costs a traveller who faces it unprepared. */
export const PERILS = {
  cold: 'The wind bites through you — 1 wound a turn. You need a warm cloak.',
  dark: 'Dark as a closed fist — you can barely see, and your blows land half the time.',
  chasm: 'The rope bridge sways over black water — you need rope to cross.',
};
