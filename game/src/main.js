// main.js — wiring: input (mouse + keyboard), turn flow, Keeper replies, shot staging.
// Rules live in engine.js, drawing in render.js, sound in audio.js.

import {
  newMatch, startRound, playCard, redrawHand, keeperMove, resolveRound,
  roundReadyToResolve, pushLog,
} from './engine.js';
import { renderAll, showBanner, titleOverlay, mountTitleFan, helpOverlay, endOverlay } from './render.js';
import { sfx, setMuted, isMuted } from './audio.js';
import { makeCard } from './cards.js';

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed')) || (Date.now() % 100000);
let state = newMatch(seed);
const ui = { selected: null, busy: false, prompt: 'Pick a card, then a dock.', canResolve: false };

const overlay = document.querySelector('#overlay');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

function refresh() {
  ui.canResolve = state.phase === 'play' && roundReadyToResolve(state);
  renderAll(state, ui);
}

function openOverlay(html) {
  overlay.innerHTML = html;
  overlay.classList.add('open');
}
function closeOverlay() {
  overlay.classList.remove('open');
  overlay.innerHTML = '';
}

function showTitle() {
  state.phase = 'title';
  openOverlay(titleOverlay());
  mountTitleFan();
  document.querySelector('#start-btn').addEventListener('click', () => { sfx.unlock(); beginMatch(); });
  refresh();
}

function beginMatch() {
  const keepSeed = state.seed;
  state = newMatch(keepSeed + Math.floor(Math.random() * 997));
  closeOverlay();
  startRound(state);
  ui.selected = null;
  ui.prompt = 'Your move: pick a card, then a dock. The Keeper answers each play.';
  showBanner(`Round 1 — ${state.trump} tide`);
  sfx.deal();
  refresh();
}

async function keeperTurn() {
  ui.busy = true;
  ui.prompt = 'The Keeper studies your docks…';
  refresh();
  await wait(650);
  const move = keeperMove(state);
  if (move) {
    const result = playCard(state, 'keeper', move.handIndex, move.lane);
    if (result.ok) {
      sfx.keeperPlay();
      ui.prompt = `Keeper plays ${result.card.name} to dock ${move.lane + 1}. Your move.`;
    }
  } else {
    state.passes += 1;
    pushLog(state, 'The Keeper passes, keeping its oil.');
    ui.prompt = 'The Keeper passes. Your move — or light the docks.';
  }
  ui.busy = false;
  if (roundReadyToResolve(state)) ui.prompt = 'The docks are set. Light them!';
  refresh();
}

async function playerPlay(lane) {
  if (ui.busy || state.phase !== 'play' || ui.selected === null) return;
  const result = playCard(state, 'player', ui.selected, lane);
  if (!result.ok) {
    sfx.denied();
    showBanner(result.why, 'bad');
    return;
  }
  sfx.play();
  ui.selected = null;
  if (result.drew) ui.prompt = `Tide gift: you draw ${result.drew.name}.`;
  refresh();
  if (roundReadyToResolve(state) && state.lanes.every((l) => l.keeper)) {
    ui.prompt = 'The docks are set. Light them!';
    refresh();
    return;
  }
  await keeperTurn();
}

async function doResolve() {
  if (state.phase !== 'play' || ui.busy) return;
  ui.busy = true;
  state.phase = 'resolving';
  refresh();
  const outcome = resolveRound(state);
  for (const r of outcome.results) {
    await wait(520);
    if (r.winner === 'player') { sfx.lantern(r.lane); showBanner(`Dock ${r.lane + 1} is yours ◆ ${r.player.total}–${r.keeper.total}`); }
    else if (r.winner === 'keeper') { sfx.hurt(); showBanner(`Keeper takes dock ${r.lane + 1} · ${r.keeper.total}–${r.player.total}`, 'bad'); }
    else showBanner(`Dock ${r.lane + 1} is tied ${r.player.total}–${r.keeper.total}`);
    refresh();
  }
  await wait(700);
  if (outcome.sweep === 'player') { sfx.sweep(); showBanner('SWEEP! All three docks — bonus lantern ◆'); await wait(900); }
  if (outcome.sweep === 'keeper') { showBanner('The Keeper sweeps the harbour…', 'bad'); await wait(900); }
  ui.busy = false;
  if (state.winner) {
    if (state.winner === 'player') sfx.win(); else sfx.lose();
    openOverlay(endOverlay(state));
    document.querySelector('#again-btn').addEventListener('click', beginMatch);
    refresh();
    return;
  }
  startRound(state);
  ui.selected = null;
  ui.prompt = `Round ${state.round}: ${state.trump} tide (+1). Your move.`;
  showBanner(`Round ${state.round} — ${state.trump} tide`);
  sfx.deal();
  refresh();
}

// ---- input ----
document.querySelector('#player-hand').addEventListener('click', (event) => {
  const el = event.target.closest('.card');
  if (!el || ui.busy || state.phase !== 'play') return;
  const index = Number(el.dataset.index);
  const card = state.player.hand[index];
  if (card.cost > state.player.oil) {
    sfx.denied();
    showBanner(`${card.name} needs ${card.cost} oil — you have ${state.player.oil}.`, 'bad');
    return;
  }
  ui.selected = ui.selected === index ? null : index;
  sfx.select();
  ui.prompt = ui.selected === null
    ? 'Pick a card, then a dock.'
    : `${card.name} (${card.power} ${card.suit}) — now click a glowing dock, or press Q / W / E.`;
  refresh();
});

document.querySelectorAll('.dock').forEach((dock) => {
  dock.addEventListener('click', () => playerPlay(Number(dock.dataset.lane)));
});

document.querySelector('#pass-btn').addEventListener('click', async () => {
  if (ui.busy || state.phase !== 'play') return;
  state.passes += 1;
  pushLog(state, 'You pass.');
  ui.selected = null;
  refresh();
  if (roundReadyToResolve(state)) { ui.prompt = 'Both sides are set. Light the docks!'; refresh(); return; }
  await keeperTurn();
});

document.querySelector('#redraw-btn').addEventListener('click', () => {
  if (redrawHand(state)) {
    sfx.deal();
    ui.selected = null;
    ui.prompt = 'Fresh hand drawn. Pick a card, then a dock.';
  } else {
    sfx.denied();
    showBanner('Redraw is once per round, before you play.', 'bad');
  }
  refresh();
});

document.querySelector('#resolve-btn').addEventListener('click', doResolve);
document.querySelector('#new-btn').addEventListener('click', () => { sfx.unlock(); beginMatch(); });
document.querySelector('#help-btn').addEventListener('click', () => {
  openOverlay(helpOverlay());
  document.querySelector('#close-help').addEventListener('click', () => {
    if (state.phase === 'title') showTitle(); else closeOverlay();
  });
});
document.querySelector('#sound-btn').addEventListener('click', (event) => {
  const muted = setMuted(!isMuted());
  event.target.textContent = muted ? '♪ Sound off' : '♪ Sound on';
  if (!muted) sfx.select();
});

window.addEventListener('keydown', (event) => {
  const key = event.key.toLowerCase();
  if (overlay.classList.contains('open')) {
    if (key === 'enter') document.querySelector('#start-btn, #again-btn, #close-help')?.click();
    return;
  }
  if (key >= '1' && key <= '5') {
    document.querySelectorAll('#player-hand .card')[Number(key) - 1]?.click();
  } else if (key === 'q') playerPlay(0);
  else if (key === 'w') playerPlay(1);
  else if (key === 'e') playerPlay(2);
  else if (key === ' ') { event.preventDefault(); document.querySelector('#pass-btn').click(); }
  else if (key === 'r') document.querySelector('#redraw-btn').click();
  else if (key === 'enter' && ui.canResolve) doResolve();
  else if (key === 'h') document.querySelector('#help-btn').click();
  else if (key === 'm') document.querySelector('#sound-btn').click();
});

// ---- harbour sky: stars, a low moon, lantern reflections on water ----
(function paintSky() {
  const canvas = document.querySelector('#sky');
  const ctx = canvas.getContext('2d');
  const stars = Array.from({ length: 150 }, () => ({
    x: Math.random(), y: Math.random() * 0.55, r: Math.random() * 1.6 + 0.4, p: Math.random() * 6.28,
  }));
  function frame(t) {
    canvas.width = innerWidth;
    canvas.height = innerHeight;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    for (const s of stars) {
      ctx.globalAlpha = 0.35 + 0.4 * Math.abs(Math.sin(t / 1600 + s.p));
      ctx.fillStyle = '#ffeec4';
      ctx.beginPath();
      ctx.arc(s.x * canvas.width, s.y * canvas.height, s.r, 0, 6.29);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    const mx = canvas.width * 0.86;
    const my = canvas.height * 0.13;
    ctx.fillStyle = '#fdf6df';
    ctx.beginPath(); ctx.arc(mx, my, 34, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#0d3549';
    ctx.beginPath(); ctx.arc(mx + 15, my - 7, 30, 0, 6.29); ctx.fill();
    for (let i = 0; i < 26; i++) {
      const y = canvas.height * (0.9 + i * 0.004);
      const w = 30 + i * 7 + Math.sin(t / 700 + i) * 14;
      ctx.globalAlpha = 0.16 - i * 0.004;
      ctx.fillStyle = '#e8b34b';
      ctx.fillRect(mx - w / 2, y, w, 2);
    }
    ctx.globalAlpha = 1;
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();

// ---- screenshot staging: ?shot=title|table|win|loss renders a real, playable state ----
function stageShot(kind) {
  if (kind === 'title') { showTitle(); return; }
  startRound(state);
  state.round = 3;
  state.trump = 'ember';
  state.player.life = 14;
  state.keeper.life = 11;
  state.player.lanterns = 5;
  state.keeper.lanterns = 4;
  state.player.hand = [
    makeCard('moon', 5, 9), makeCard('leaf', 3, 9), makeCard('tide', 4, 9),
    makeCard('ember', 2, 9), makeCard('leaf', 6, 9),
  ];
  state.keeper.hand = [
    makeCard('ember', 4, 8), makeCard('tide', 3, 8), makeCard('moon', 2, 8), makeCard('leaf', 5, 8),
  ];
  state.lanes[0].player = makeCard('ember', 4, 7);
  state.lanes[1].keeper = makeCard('tide', 5, 7);
  state.lanes[2].player = makeCard('leaf', 2, 7);
  state.lanes[2].keeper = makeCard('ember', 3, 7);
  state.player.oil = 3;
  state.keeper.oil = 2;
  state.log = [
    'Round 3: the tide favours ember. Oil refilled.',
    'Keeper plays Salt Road (7) to dock 2, claiming the moon dock.',
    'You play Spark Hound (6) to dock 1 — ember tide makes it 7.',
  ];
  ui.selected = 0;
  ui.prompt = 'Dream Ferryman (7 moon, wild ember) — click a glowing dock, or press Q / W / E.';
  if (kind === 'win' || kind === 'loss') {
    state.phase = 'over';
    state.winner = kind === 'win' ? 'player' : 'keeper';
    state.player.lanterns = kind === 'win' ? 9 : 6;
    state.keeper.lanterns = kind === 'win' ? 6 : 9;
    state.round = 6;
    state.stats = kind === 'win'
      ? { docksWon: 11, docksLost: 7, bestCombo: 3, damageDealt: 17 }
      : { docksWon: 7, docksLost: 11, bestCombo: 0, damageDealt: 9 };
    refresh();
    openOverlay(endOverlay(state));
    document.querySelector('#again-btn').addEventListener('click', beginMatch);
    return;
  }
  refresh();
}

const shot = params.get('shot');
if (shot) stageShot(shot);
else showTitle();
