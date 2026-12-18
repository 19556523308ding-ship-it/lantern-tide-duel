// render.js — turns engine state into the harbour table: cards, docks, lanterns, overlays.
// Cards are DOM (crisp text at any size) with a painted suit scene inside each one.

import { SUITS, suitOf } from './cards.js';
import { laneStrength, keeperIntent, LANTERNS_TO_WIN, START_LIFE } from './engine.js';

const $ = (sel) => document.querySelector(sel);

export function cardElement(card, { small = false, selected = false, playable = true, faceDown = false, index = -1 } = {}) {
  const suit = suitOf(card);
  const el = document.createElement('button');
  el.type = 'button';
  el.className = `card suit-${card.suit}${small ? ' card-small' : ''}${selected ? ' selected' : ''}${playable ? '' : ' unplayable'}${faceDown ? ' face-down' : ''}`;
  el.style.setProperty('--suit', suit.color);
  el.style.setProperty('--suit-deep', suit.deep);
  if (index >= 0) el.dataset.index = String(index);
  el.setAttribute('aria-label', faceDown ? 'Keeper card, face down' : `${card.name}, ${suit.label}, power ${card.power}, cost ${card.cost} oil. ${card.gift}`);
  if (faceDown) {
    el.innerHTML = `<span class="card-back-mark">◆</span><span class="card-back-word">LANTERN<br>TIDE</span>`;
    return el;
  }
  el.innerHTML = `
    <span class="card-top"><b class="card-power">${card.power}</b><span class="card-suit-glyph">${suit.glyph}</span></span>
    <span class="card-art art-${suit.shape}" aria-hidden="true"><i></i><i></i><i></i></span>
    <span class="card-name">${card.name}</span>
    <span class="card-suit-label">${suit.label.toUpperCase()}</span>
    <span class="card-gift">${card.gift}</span>
    <span class="card-cost" title="Oil cost">${'◆'.repeat(card.cost)}<small>${card.cost} oil</small></span>
    ${index >= 0 && !small ? `<span class="card-key">${index + 1}</span>` : ''}`;
  return el;
}

function lanternPips(count) {
  let html = '';
  for (let i = 0; i < LANTERNS_TO_WIN; i++) {
    html += `<span class="pip${i < count ? ' lit' : ''}">◆</span>`;
  }
  return html + `<b class="pip-count">${count}/${LANTERNS_TO_WIN} lanterns</b>`;
}

function oilPips(oil) {
  return '◆'.repeat(Math.max(0, oil)) + '◇'.repeat(Math.max(0, 5 - oil));
}

export function renderAll(state, ui) {
  $('#round-pill').textContent = `Round ${Math.max(1, state.round)} · First to ${LANTERNS_TO_WIN} lanterns or 0 life`;
  const trump = SUITS[state.trump];
  $('#trump-pill').innerHTML = `Tonight's tide: <b style="color:${trump.color}">${trump.glyph} ${trump.label} +1</b> · ☾ Moon is wild`;
  $('#keeper-life').textContent = state.keeper.life;
  $('#player-life').textContent = state.player.life;
  $('#keeper-life-fill').style.width = `${(state.keeper.life / START_LIFE) * 100}%`;
  $('#player-life-fill').style.width = `${(state.player.life / START_LIFE) * 100}%`;
  $('#keeper-lanterns').innerHTML = lanternPips(state.keeper.lanterns);
  $('#player-lanterns').innerHTML = lanternPips(state.player.lanterns);
  $('#keeper-oil').textContent = oilPips(state.keeper.oil);
  $('#player-oil').textContent = oilPips(state.player.oil);
  $('#keeper-intent').textContent = state.phase === 'play' ? keeperIntent(state) : 'The Keeper bows.';
  $('#deck-count').textContent = `Deck ${state.deck.length} · Discard ${state.discard.length}`;

  const keeperHand = $('#keeper-hand');
  keeperHand.replaceChildren(...state.keeper.hand.map((card, i) =>
    cardElement(card, { small: true, index: i })));

  const playerHand = $('#player-hand');
  playerHand.replaceChildren(...state.player.hand.map((card, i) =>
    cardElement(card, {
      index: i,
      selected: ui.selected === i,
      playable: state.phase === 'play' && card.cost <= state.player.oil,
    })));

  document.querySelectorAll('.dock').forEach((dock, lane) => {
    const p = laneStrength(state, lane, 'player');
    const k = laneStrength(state, lane, 'keeper');
    const keeperSlot = dock.querySelector('.slot-keeper');
    const playerSlot = dock.querySelector('.slot-player');
    keeperSlot.replaceChildren(...(state.lanes[lane].keeper
      ? [cardElement(state.lanes[lane].keeper, { small: true })]
      : [emptySlot('Keeper plays here')]));
    playerSlot.replaceChildren(...(state.lanes[lane].player
      ? [cardElement(state.lanes[lane].player, { small: true })]
      : [emptySlot(ui.selected !== null ? 'Click to play here' : 'Your card here')]));
    dock.classList.toggle('targetable', ui.selected !== null && !state.lanes[lane].player && state.phase === 'play');
    dock.classList.toggle('leading-player', p.total > k.total && (p.total || k.total));
    dock.classList.toggle('leading-keeper', k.total > p.total && (p.total || k.total));
    dock.querySelector('.dock-score').textContent =
      (state.lanes[lane].player || state.lanes[lane].keeper) ? `${k.total} — ${p.total}` : '';
    const notes = [];
    if (state.lanes[lane].player) notes.push(`You: ${p.parts.map((x) => x.label).join(', ')}`);
    if (state.lanes[lane].keeper) notes.push(`Keeper: ${k.parts.map((x) => x.label).join(', ')}`);
    dock.querySelector('.dock-note').textContent = notes.join(' · ');
  });

  $('#log').innerHTML = state.log.slice(-3).map((l) => `<div>${l}</div>`).join('');
  $('#prompt').textContent = ui.prompt;
  $('#redraw-btn').disabled = state.phase !== 'play' || state.redrawUsed || state.lanes.some((l) => l.player);
  $('#pass-btn').disabled = state.phase !== 'play' || ui.busy;
  $('#resolve-btn').disabled = state.phase !== 'play' || ui.busy || !ui.canResolve;
  $('#resolve-btn').textContent = ui.canResolve ? 'Light the docks ▸' : 'Fill the docks first';
}

function emptySlot(label) {
  const el = document.createElement('div');
  el.className = 'empty-slot';
  el.textContent = label;
  return el;
}

export function showBanner(text, kind = '') {
  const banner = $('#banner');
  banner.textContent = text;
  banner.className = `show ${kind}`;
  clearTimeout(showBanner.timer);
  showBanner.timer = setTimeout(() => { banner.className = ''; }, 2600);
}

const FAN = [
  { suit: 'tide', power: 6, cost: 3, name: 'Salt Road', gift: 'Draw 1 when played' },
  { suit: 'ember', power: 7, cost: 3, name: 'Ash Phoenix', gift: '+2 if losing its dock' },
  { suit: 'moon', power: 8, cost: 4, name: 'The Ninth Lantern', gift: 'Wild: counts as tide suit' },
  { suit: 'leaf', power: 5, cost: 2, name: 'Green Stair', gift: 'Heal 1 if it wins' },
  { suit: 'tide', power: 4, cost: 2, name: 'Harbour Bell', gift: 'Draw 1 when played' },
];

export function titleOverlay() {
  return `
  <div class="panel title-panel">
    <div class="title-kicker">A DUEL OF NINE LANTERNS</div>
    <h1>Lantern<br><span>Tide</span></h1>
    <p class="title-sub">Out-read the Keeper across three docks. Win a dock, light a lantern.<br>
    First to <b>9 lanterns</b> — or leave the other side at <b>0 life</b>.</p>
    <div class="title-fan">${FAN.map((c, i) => `<div class="fan-slot" style="--tilt:${(i - 2) * 7}deg;--lift:${Math.abs(i - 2) * -10}px" data-fan="${i}"></div>`).join('')}</div>
    <div class="suit-legend">
      <span><b style="color:#2fb7c9">≋ Tide</b> beats Ember · draws</span>
      <span><b style="color:#ff7a3c">▲ Ember</b> beats Leaf · comeback</span>
      <span><b style="color:#63c96b">❧ Leaf</b> beats Tide · heals</span>
      <span><b style="color:#c9a7ff">☾ Moon</b> wild tide suit</span>
    </div>
    <button id="start-btn" class="big-primary" type="button">▶ &nbsp;Light the first lantern</button>
    <div class="title-keys">Mouse or keys <kbd>1–5</kbd> pick a card · <kbd>Q</kbd><kbd>W</kbd><kbd>E</kbd> choose a dock · <kbd>Space</kbd> pass</div>
  </div>`;
}

export function mountTitleFan() {
  document.querySelectorAll('[data-fan]').forEach((slot) => {
    slot.appendChild(cardElement(FAN[Number(slot.dataset.fan)], {}));
  });
}

export function helpOverlay() {
  return `
  <div class="panel help-panel">
    <h2>How the harbour duel works</h2>
    <ol>
      <li><b>Each round</b> you and the Keeper hold 5 cards and 4 oil (5 from round 4). The Keeper's hand is face-up: read it, bait it, counter it.</li>
      <li><b>Play</b> a card to one of three docks, paying its oil. The Keeper answers after every card you play — its intent line tells you what it is watching.</li>
      <li><b>Suit triangle:</b> ≋ Tide beats ▲ Ember, ▲ Ember beats ❧ Leaf, ❧ Leaf beats ≋ Tide (+2). Tonight's tide suit gets +1, and ☾ Moon counts as that suit.</li>
      <li><b>Gifts:</b> Tide draws a card, Ember gains +2 when losing its dock, Leaf heals you 1 when it wins. Same-suit cards in your other docks add +1 each (suit kin).</li>
      <li><b>Light the docks:</b> the higher total wins the dock and a lantern. Losing a dock costs life equal to the margin (max 4). Sweep all three docks for a bonus lantern.</li>
      <li><b>Win</b> by lighting 9 lanterns or reducing the Keeper to 0 life. One free redraw per round, before you play.</li>
    </ol>
    <button id="close-help" class="big-primary" type="button">Back to the docks</button>
  </div>`;
}

export function endOverlay(state) {
  const won = state.winner === 'player';
  return `
  <div class="panel end-panel ${won ? 'won' : 'lost'}">
    <div class="end-mark">${won ? '◆◆◆' : '◇◇◇'}</div>
    <h2>${won ? 'The harbour is lit!' : 'The tide takes the light…'}</h2>
    <p>${won
      ? `You lit <b>${state.player.lanterns} lanterns</b> and the Keeper bows across the water.`
      : `The Keeper lit <b>${state.keeper.lanterns} lanterns</b>. The docks go dark — this time.`}</p>
    <div class="end-stats">
      <div><b>${state.round}</b><span>rounds</span></div>
      <div><b>${state.stats.docksWon}–${state.stats.docksLost}</b><span>docks won–lost</span></div>
      <div><b>${state.stats.damageDealt}</b><span>damage dealt</span></div>
      <div><b>${state.player.life} / ${state.keeper.life}</b><span>life left</span></div>
    </div>
    <button id="again-btn" class="big-primary" type="button">↻ &nbsp;Duel again</button>
  </div>`;
}
