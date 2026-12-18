// main.js — input, turn flow, the Keeper's animated turn, and shot modes.
// ?shot=title|battle|win|loss renders a fixed, readable state for screenshots;
// normal play is click / keys 1–8 to play a card, Space or Enter to end turn.

import { newDuel, playCard, endTurn, foeChoose } from './rules.js';
import { makeCard } from './cards.js';
import { renderTitle, renderBattle, renderOver } from './render.js';
import { ensureAudio, playSuit, fanfare, click } from './audio.js';

const app = document.getElementById('app');
const ui = { selected: null };
let state = newDuel();
let busy = false;

function show() {
  if (state.phase === 'title') renderTitle(app);
  else if (state.phase === 'over') renderOver(app, state);
  else renderBattle(app, state, ui);
  wire();
}

function startDuel() {
  ensureAudio();
  click();
  state = newDuel();
  state.phase = 'battle';
  state.log = ['The Keeper lights four lanterns. Your move.'];
  busy = false;
  show();
}

function afterPlay(result) {
  if (!result) return;
  playSuit(result.card.suit, result.fx.rel === 'strong');
  ui.selected = result.card.uid;
  show();
  ui.selected = null;
  if (state.phase === 'over') fanfare(state.winner === 'you');
}

function playerPlay(uid) {
  if (busy || state.active !== 'you' || state.phase !== 'battle') return;
  ensureAudio();
  afterPlay(playCard(state, 'you', uid));
}

function playerEndTurn() {
  if (busy || state.active !== 'you' || state.phase !== 'battle') return;
  ensureAudio();
  click();
  endTurn(state);
  show();
  busy = true;
  const step = () => {
    if (state.phase !== 'battle') { busy = false; show(); return; }
    const card = foeChoose(state);
    if (card) {
      afterPlay(playCard(state, 'foe', card.uid));
      if (state.phase === 'battle') setTimeout(step, 850);
      else busy = false;
    } else {
      endTurn(state);
      busy = false;
      show();
    }
  };
  setTimeout(step, 700);
}

function wire() {
  const start = document.getElementById('start');
  if (start) start.addEventListener('click', startDuel);
  const again = document.getElementById('again');
  if (again) again.addEventListener('click', startDuel);
  const end = document.getElementById('end-turn');
  if (end) end.addEventListener('click', playerEndTurn);
  const restart = document.getElementById('restart');
  if (restart) restart.addEventListener('click', startDuel);
  app.querySelectorAll('.your-hand .card.playable').forEach((el) => {
    el.addEventListener('click', () => playerPlay(Number(el.dataset.uid)));
  });
}

document.addEventListener('keydown', (event) => {
  if (state.phase === 'title' || state.phase === 'over') {
    if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); startDuel(); }
    return;
  }
  if (event.key >= '1' && event.key <= '8') {
    const card = state.you.hand[Number(event.key) - 1];
    if (card) playerPlay(card.uid);
  } else if (event.key === ' ' || event.key === 'Enter') {
    event.preventDefault();
    playerEndTurn();
  }
});

// Fixed states for the entry screenshots: real game code, seeded hands.
function shotState(kind) {
  const s = newDuel(20261218);
  if (kind === 'title') return s;
  s.phase = 'battle';
  s.turn = 4;
  s.you.life = 22; s.you.shield = 5; s.you.lanterns = 4; s.you.maxLanterns = 5;
  s.foe.life = 17; s.foe.shield = 3; s.foe.lanterns = 2; s.foe.maxLanterns = 5;
  s.you.hand = [
    makeCard('ember', 9), makeCard('tide', 7), makeCard('leaf', 8),
    makeCard('star', 10, 'Keeper'), makeCard('ember', 5), makeCard('leaf', 12, 'Warden'),
  ];
  s.foe.hand = s.foe.hand.slice(0, 5);
  s.lastSuit = 'leaf';
  s.combo = { ember: 1 };
  s.log = [
    "Keeper played 6 ◆ Leaf — heal 3, draw 1.",
    'You played 8 ▲ Ember STRONG! — 11 damage (3 warded).',
    '— Your turn (round 4) —',
  ];
  if (kind === 'win') {
    s.phase = 'over'; s.winner = 'you'; s.foe.life = 0; s.you.life = 14; s.turn = 9;
    s.log.push('You played 12 ★ Star STRONG! — 15 damage.', 'The Keeper\'s last lantern goes out.');
  }
  if (kind === 'loss') {
    s.phase = 'over'; s.winner = 'foe'; s.you.life = 0; s.foe.life = 11; s.turn = 10;
    s.log.push("Keeper played 12 ▲ Ember STRONG! — 15 damage.", 'Your last lantern gutters out.');
  }
  return s;
}

const shot = new URLSearchParams(location.search).get('shot');
if (shot) {
  document.body.classList.add('no-anim');
  state = shotState(shot);
  show();
} else {
  show();
}
