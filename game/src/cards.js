// cards.js — the Lantern Tide deck: four original suits, named cards, costs and gifts.
// A card is { id, suit, power, cost, name, gift }. Power wins docks; cost is paid in oil.

export const SUITS = {
  tide:  { key: 'tide',  label: 'Tide',  glyph: '≋', shape: 'wave',  color: '#2fb7c9', deep: '#0d5d73', beats: 'ember', gift: 'Draw 1 when played' },
  ember: { key: 'ember', label: 'Ember', glyph: '▲', shape: 'flame', color: '#ff7a3c', deep: '#8a2f12', beats: 'leaf',  gift: '+2 if losing its dock' },
  leaf:  { key: 'leaf',  label: 'Leaf',  glyph: '❧', shape: 'leaf',  color: '#63c96b', deep: '#1f6b35', beats: 'tide',  gift: 'Heal 1 if it wins' },
  moon:  { key: 'moon',  label: 'Moon',  glyph: '☾', shape: 'moon',  color: '#c9a7ff', deep: '#4b2a86', beats: null,    gift: 'Wild: counts as tide suit' },
};

export const SUIT_KEYS = Object.keys(SUITS);

// One name per (suit, power band): the harbour keeps its own small mythology.
const NAMES = {
  tide:  ['Puddle Sprite', 'Low Water', 'Harbour Bell', 'Undertow', 'Glass Wave', 'Salt Road', 'Ninth Breaker'],
  ember: ['Cinder Moth', 'Coal Sprite', 'Lantern Wick', 'Forge Breath', 'Spark Hound', 'Ash Phoenix', 'Sun in a Bucket'],
  leaf:  ['Seedling', 'Fern Shade', 'Orchard Gate', 'Root Singer', 'Green Stair', 'Old Fig Tree', 'First Forest'],
  moon:  ['Pale Coin', 'Sleepy Star', 'Mirror Pond', 'Night Postman', 'Silver Stair', 'Dream Ferryman', 'The Ninth Lantern'],
};

// power 2..8, cost grows slower than power so big cards are a real oil decision.
const LADDER = [
  { power: 2, cost: 1 }, { power: 3, cost: 1 }, { power: 4, cost: 2 },
  { power: 5, cost: 2 }, { power: 6, cost: 3 }, { power: 7, cost: 3 },
  { power: 8, cost: 4 },
];

export function makeCard(suit, step, copy) {
  const rung = LADDER[step];
  return {
    id: `${suit}-${step}-${copy}`,
    suit,
    power: rung.power,
    cost: rung.cost,
    name: NAMES[suit][step],
    gift: SUITS[suit].gift,
  };
}

// 4 suits x 7 rungs, the two cheapest rungs doubled: 36 cards, cheap cards plentiful.
export function buildDeck() {
  const deck = [];
  for (const suit of SUIT_KEYS) {
    LADDER.forEach((_, step) => {
      deck.push(makeCard(suit, step, 0));
      if (step < 2) deck.push(makeCard(suit, step, 1));
    });
  }
  return deck;
}

export function shuffle(deck, rng) {
  const out = deck.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

// Seeded rng so screenshot staging and tests are reproducible; live play seeds from time.
export function seededRng(seed) {
  let s = (seed >>> 0) || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function suitOf(card) {
  return SUITS[card.suit];
}

// The suit a card fights as: moon is wild and borrows tonight's tide suit.
export function fightingSuit(card, trump) {
  return card.suit === 'moon' ? trump : card.suit;
}

export function beatsSuit(a, b) {
  return SUITS[a] && SUITS[a].beats === b;
}
