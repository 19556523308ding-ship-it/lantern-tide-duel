// engine.js — pure rules of Lantern Tide: state, legal plays, dock scoring, the Keeper AI.
// No DOM here: main.js renders what this file decides, so the rules can be tested headless.

import { buildDeck, shuffle, seededRng, fightingSuit, beatsSuit, SUIT_KEYS } from './cards.js';

export const LANES = 3;
export const HAND_SIZE = 5;
export const START_LIFE = 20;
export const LANTERNS_TO_WIN = 9;
export const OIL_PER_ROUND = 4;

export function newMatch(seed = Date.now() % 100000) {
  const rng = seededRng(seed);
  const state = {
    seed, rng,
    round: 0,
    trump: 'tide',
    deck: shuffle(buildDeck(), rng),
    discard: [],
    player: freshDuelist(),
    keeper: freshDuelist(),
    lanes: [emptyLane(), emptyLane(), emptyLane()],
    phase: 'title', // title | play | resolving | over
    turn: 'player',
    redrawUsed: false,
    passes: 0,
    log: [],
    stats: { docksWon: 0, docksLost: 0, bestCombo: 0, damageDealt: 0 },
    winner: null,
  };
  return state;
}

function freshDuelist() {
  return { life: START_LIFE, lanterns: 0, hand: [], oil: OIL_PER_ROUND };
}
function emptyLane() {
  return { player: null, keeper: null };
}

export function drawCards(state, who, count) {
  const drawn = [];
  for (let i = 0; i < count; i++) {
    if (state.deck.length === 0) {
      state.deck = shuffle(state.discard, state.rng);
      state.discard = [];
      if (state.deck.length === 0) break;
    }
    const card = state.deck.pop();
    state[who].hand.push(card);
    drawn.push(card);
  }
  return drawn;
}

export function startRound(state) {
  state.round += 1;
  // Tonight's tide rotates through the three fighting suits; moon borrows it.
  state.trump = ['tide', 'ember', 'leaf'][(state.round - 1) % 3];
  state.lanes = [emptyLane(), emptyLane(), emptyLane()];
  state.redrawUsed = false;
  state.passes = 0;
  state.turn = 'player';
  state.phase = 'play';
  for (const who of ['player', 'keeper']) {
    state[who].oil = OIL_PER_ROUND + (state.round >= 4 ? 1 : 0);
    drawCards(state, who, Math.max(0, HAND_SIZE - state[who].hand.length));
  }
  pushLog(state, `Round ${state.round}: the tide favours ${state.trump}. Oil refilled.`);
  return state;
}

export function pushLog(state, line) {
  state.log.push(line);
  if (state.log.length > 40) state.log.shift();
}

export function canPlay(state, who, card, laneIndex) {
  if (state.phase !== 'play') return 'The docks are not open.';
  if (state.lanes[laneIndex][who]) return 'That dock already holds your card.';
  if (card.cost > state[who].oil) return `Needs ${card.cost} oil — you have ${state[who].oil}.`;
  return null;
}

export function playCard(state, who, handIndex, laneIndex) {
  const card = state[who].hand[handIndex];
  if (!card) return { ok: false, why: 'No such card.' };
  const why = canPlay(state, who, card, laneIndex);
  if (why) return { ok: false, why };
  state[who].hand.splice(handIndex, 1);
  state[who].oil -= card.cost;
  state.lanes[laneIndex][who] = card;
  state.passes = 0;
  let drew = null;
  if (card.suit === 'tide') drew = drawCards(state, who, 1)[0] || null;
  pushLog(state, `${who === 'player' ? 'You play' : 'Keeper plays'} ${card.name} (${card.power}) to dock ${laneIndex + 1}.`);
  return { ok: true, card, drew };
}

export function redrawHand(state) {
  if (state.redrawUsed || state.phase !== 'play') return false;
  if (state.lanes.some((l) => l.player)) return false;
  state.discard.push(...state.player.hand);
  state.player.hand = [];
  drawCards(state, 'player', HAND_SIZE);
  state.redrawUsed = true;
  pushLog(state, 'You shuffle your hand back and draw five fresh cards.');
  return true;
}

// Effective strength of one card in its lane, with every modifier named for the UI.
export function laneStrength(state, laneIndex, who) {
  const card = state.lanes[laneIndex][who];
  if (!card) return { total: 0, parts: [] };
  const foe = who === 'player' ? 'keeper' : 'player';
  const foeCard = state.lanes[laneIndex][foe];
  const parts = [{ label: `power ${card.power}`, value: card.power }];
  let total = card.power;
  const mine = fightingSuit(card, state.trump);
  if (mine === state.trump) { total += 1; parts.push({ label: 'tide suit +1', value: 1 }); }
  if (foeCard && beatsSuit(mine, fightingSuit(foeCard, state.trump))) {
    total += 2; parts.push({ label: 'suit advantage +2', value: 2 });
  }
  if (card.suit === 'ember' && foeCard && card.power < foeCard.power) {
    total += 2; parts.push({ label: 'ember comeback +2', value: 2 });
  }
  // Combo: the same suit in another dock of yours feeds this one.
  const kin = state.lanes.filter((l, i) => i !== laneIndex && l[who] && l[who].suit === card.suit).length;
  if (kin > 0) { total += kin; parts.push({ label: `suit kin +${kin}`, value: kin }); }
  return { total, parts };
}

export function resolveRound(state) {
  const results = [];
  let playerLanterns = 0;
  let keeperLanterns = 0;
  for (let i = 0; i < LANES; i++) {
    const p = laneStrength(state, i, 'player');
    const k = laneStrength(state, i, 'keeper');
    let winner = 'tie';
    if (p.total > k.total) winner = 'player';
    if (k.total > p.total) winner = 'keeper';
    const margin = Math.abs(p.total - k.total);
    if (winner === 'player') playerLanterns += 1;
    if (winner === 'keeper') keeperLanterns += 1;
    results.push({ lane: i, player: p, keeper: k, winner, margin });
  }
  // Sweeping all three docks is the combo the whole harbour talks about.
  const sweep = playerLanterns === 3 ? 'player' : keeperLanterns === 3 ? 'keeper' : null;
  if (sweep) {
    if (sweep === 'player') playerLanterns += 1; else keeperLanterns += 1;
    state.stats.bestCombo = Math.max(state.stats.bestCombo, 3);
  }
  state.player.lanterns += playerLanterns;
  state.keeper.lanterns += keeperLanterns;
  state.stats.docksWon += results.filter((r) => r.winner === 'player').length;
  state.stats.docksLost += results.filter((r) => r.winner === 'keeper').length;
  // Life damage: each lost dock costs half its margin (rounded up, capped at 3),
  // so lanterns usually decide the duel and one bad round never ends it alone.
  let toKeeper = 0;
  let toPlayer = 0;
  for (const r of results) {
    if (r.winner === 'player') toKeeper += Math.min(3, Math.ceil(r.margin / 2));
    if (r.winner === 'keeper') toPlayer += Math.min(3, Math.ceil(r.margin / 2));
  }
  // Leaf gift: a winning leaf card mends its bearer.
  let healed = 0;
  for (let i = 0; i < LANES; i++) {
    const c = state.lanes[i].player;
    if (c && c.suit === 'leaf' && results[i].winner === 'player') healed += 1;
  }
  state.keeper.life = Math.max(0, state.keeper.life - toKeeper);
  state.player.life = Math.min(START_LIFE, Math.max(0, state.player.life - toPlayer) + healed);
  state.stats.damageDealt += toKeeper;
  for (const lane of state.lanes) {
    if (lane.player) state.discard.push(lane.player);
    if (lane.keeper) state.discard.push(lane.keeper);
  }
  pushLog(state, `Docks lit — you +${playerLanterns} lanterns, Keeper +${keeperLanterns}. Damage ${toKeeper} dealt, ${toPlayer} taken${healed ? `, healed ${healed}` : ''}.`);
  if (state.player.lanterns >= LANTERNS_TO_WIN || state.keeper.life <= 0) state.winner = 'player';
  else if (state.keeper.lanterns >= LANTERNS_TO_WIN || state.player.life <= 0) state.winner = 'keeper';
  if (state.winner) state.phase = 'over';
  return { results, playerLanterns, keeperLanterns, toKeeper, toPlayer, healed, sweep };
}

export function roundReadyToResolve(state) {
  const playerFull = state.lanes.every((l) => l.player);
  const keeperFull = state.lanes.every((l) => l.keeper);
  const playerStuck = !state.player.hand.some((c) => c.cost <= state.player.oil) || playerFull;
  return (playerFull && keeperFull) || state.passes >= 2 || (playerStuck && keeperFull);
}

// ---- The Keeper: readable, counterable, not random. ----
// It scores every legal play by dock swing, suit counter and oil thrift, then
// tells the player what it is watching, so its next move can be read and baited.
export function keeperIntent(state) {
  const open = state.lanes.map((l, i) => (l.keeper ? null : i)).filter((i) => i !== null);
  if (!open.length) return 'Keeper has filled every dock.';
  const threats = open
    .map((i) => state.lanes[i].player)
    .filter(Boolean)
    .sort((a, b) => b.power - a.power);
  if (threats.length) {
    const t = threats[0];
    const counter = SUIT_KEYS.find((s) => beatsSuit(s, fightingSuit(t, state.trump)));
    return `Keeper eyes your ${t.name} — ${counter} would counter it.`;
  }
  return `Keeper waits, saving oil for a ${state.trump} card.`;
}

export function keeperMove(state) {
  let best = null;
  state.keeper.hand.forEach((card, handIndex) => {
    for (let lane = 0; lane < LANES; lane++) {
      if (canPlay(state, 'keeper', card, lane)) continue;
      let score = card.power * 2 - card.cost;
      const foe = state.lanes[lane].player;
      if (foe) {
        const mine = fightingSuit(card, state.trump);
        if (beatsSuit(mine, fightingSuit(foe, state.trump))) score += 5;
        if (card.power > foe.power) score += 4 + (card.power - foe.power);
        if (card.power === foe.power) score += 1;
        if (card.power < foe.power - 2) score -= 6; // don't feed a lost dock
      } else {
        score += 2; // claiming an empty dock pressures the player
      }
      if (fightingSuit(card, state.trump) === state.trump) score += 2;
      const kin = state.lanes.filter((l) => l.keeper && l.keeper.suit === card.suit).length;
      score += kin * 2;
      if (card.suit === 'tide') score += 1;
      // Late in the round, unspent oil is wasted: spend it.
      const openLanes = state.lanes.filter((l) => !l.keeper).length;
      if (openLanes === 1) score += card.cost;
      score += state.rng() * 0.6; // a little harbour weather, never the decision itself
      if (!best || score > best.score) best = { handIndex, lane, score, card };
    }
  });
  // The Keeper passes rather than throw a strong card into a dock it cannot take,
  // unless passing would end the round while it is behind on lanterns.
  if (best && best.score < 1 && state.keeper.lanterns >= state.player.lanterns) return null;
  return best;
}
