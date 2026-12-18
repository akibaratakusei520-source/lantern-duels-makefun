// render.js — draws the title, the table, and the win/loss screens as DOM.
// Cards are big, colour- and shape-coded by suit, with value, cost and role
// readable at thumbnail size; the last suit played is shown centre-table so
// the strong/weak decision is always visible.

import { SUITS } from './cards.js';
import { MAX_LIFE, preview, canPlay } from './rules.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export function suitChip(suitId) {
  const s = SUITS[suitId];
  return `<span class="chip" style="--c:${s.color}">${s.glyph} ${s.name}</span>`;
}

export function cardHtml(state, who, card, opts = {}) {
  const s = SUITS[card.suit];
  const fx = preview(state, who, card);
  const playable = opts.faceUp && canPlay(state, who, card);
  const rel = fx.rel === 'strong' ? '<div class="rel strong">STRONG +3</div>'
    : fx.rel === 'weak' ? '<div class="rel weak">weak −2</div>' : '';
  const fxLine = [
    fx.damage ? `DMG ${fx.damage}` : '',
    fx.shield ? `SHLD ${fx.shield}` : '',
    fx.heal ? `HEAL ${fx.heal}` : '',
    fx.draw ? `DRAW ${fx.draw}` : '',
  ].filter(Boolean).join(' · ');
  if (!opts.faceUp) {
    return `<div class="card back" title="Keeper's card">
      <div class="back-glyph">✦</div><div class="back-name">LANTERN<br>DUELS</div></div>`;
  }
  return `<button class="card ${playable ? 'playable' : 'dim'} ${opts.selected ? 'selected' : ''}"
      style="--c:${s.color};--d:${s.dark}" data-uid="${card.uid}"
      aria-label="${esc(card.value)} of ${s.name}, cost ${card.cost}">
    <div class="card-top"><span class="value">${card.value}</span><span class="glyph">${s.glyph}</span></div>
    <div class="card-art">${s.glyph}</div>
    <div class="card-name">${card.title ? esc(card.title) + ' of ' : ''}${s.name}</div>
    <div class="card-fx">${fxLine}</div>
    ${rel}
    <div class="cost" title="lantern cost">${'🏮'.repeat(card.cost)}<span>${card.cost}</span></div>
  </button>`;
}

function duelistBar(state, who) {
  const me = state[who];
  const pct = Math.max(0, Math.round((me.life / MAX_LIFE) * 100));
  const lanterns = '🏮'.repeat(me.lanterns) + '<span class="spent">' + '🏮'.repeat(Math.max(0, me.maxLanterns - me.lanterns)) + '</span>';
  return `<div class="bar ${state.active === who && state.phase === 'battle' ? 'active' : ''}">
    <div class="bar-name">${who === 'you' ? '🧑 You' : '🏮 The Lantern Keeper'}</div>
    <div class="life"><div class="life-fill" style="width:${pct}%"></div>
      <span>♥ ${me.life} / ${MAX_LIFE}</span></div>
    <div class="bar-stat">🛡 shield ${me.shield}</div>
    <div class="bar-stat lanterns">${lanterns} ${me.lanterns}/${me.maxLanterns}</div>
    <div class="bar-stat">▦ hand ${me.hand.length}</div>
  </div>`;
}

export function renderTitle(app) {
  app.innerHTML = `<section class="screen title-screen">
    <div class="title-lanterns">🏮 ✦ 🏮</div>
    <h1>LANTERN<br>DUELS</h1>
    <p class="tagline">A card duel of four lights against the Lantern Keeper.</p>
    <div class="suit-row">${Object.values(SUITS).map((s) =>
      `<div class="suit-card" style="--c:${s.color}"><div class="suit-glyph">${s.glyph}</div>
       <b>${s.name}</b><small>${s.role}</small>
       <small>${s.beats ? 'beats ' + SUITS[s.beats].name : 'beats everything'}</small></div>`).join('')}
    </div>
    <p class="how">Play cards with 🏮 lanterns. A suit that <b>beats the last suit played</b>
      hits <b class="strong-text">STRONG (+3)</b>; one that loses to it is weak (−2).
      Two of a suit in a turn draw a card, three heal 4. First to dim the other's
      ♥ 30 life to zero wins. Keys <b>1–8</b> play, <b>Space</b> ends turn.</p>
    <button id="start" class="big-btn">▶ &nbsp;Light the lanterns — start duel</button>
  </section>`;
}

export function renderBattle(app, state, ui) {
  const last = state.lastSuit
    ? `<div class="last-suit">last played ${suitChip(state.lastSuit)}<small>${
        Object.values(SUITS).find((s) => s.beats === state.lastSuit)?.name || 'Star'} is STRONG now</small></div>`
    : '<div class="last-suit">no card played yet<small>any suit opens even</small></div>';
  const combo = Object.entries(state.combo).filter(([, n]) => n > 0)
    .map(([suit, n]) => `${SUITS[suit].glyph}×${n}`).join(' ');
  app.innerHTML = `<section class="screen battle">
    ${duelistBar(state, 'foe')}
    <div class="hand foe-hand">${state.foe.hand.map((c) => cardHtml(state, 'foe', c, {})).join('')}</div>
    <div class="table-mid">
      <div class="pile">▦ deck<br><b>${state.deck.length}</b></div>
      ${last}
      <div class="round">round <b>${state.turn}</b>${combo ? `<br><small>combo ${combo}</small>` : ''}</div>
      <div class="log">${state.log.slice(-4).map((l) => `<div>${esc(l)}</div>`).join('')}</div>
    </div>
    <div class="hand your-hand">${state.you.hand.map((c, i) =>
      `<div class="slot">${cardHtml(state, 'you', c, { faceUp: true, selected: ui.selected === c.uid })}
       <div class="key-hint">${i + 1}</div></div>`).join('')}</div>
    ${duelistBar(state, 'you')}
    <div class="controls">
      <span class="turn-note">${state.active === 'you' ? 'Your move — click a glowing card, or press 1–8.' : 'The Keeper is thinking…'}</span>
      <button id="end-turn" class="big-btn" ${state.active !== 'you' ? 'disabled' : ''}>End turn ⏎</button>
      <button id="restart" class="ghost-btn">↻ new duel</button>
    </div>
  </section>`;
}

export function renderOver(app, state) {
  const won = state.winner === 'you';
  app.innerHTML = `<section class="screen over ${won ? 'won' : 'lost'}">
    <div class="over-art">${won ? '🏆🏮✦' : '🌑🏮'}</div>
    <h1>${won ? 'YOU WIN!' : 'YOU LOSE'}</h1>
    <p class="tagline">${won
      ? 'The Keeper bows — every lantern on the table burns your colour.'
      : 'Your lanterns gutter out. The Keeper keeps the table… this time.'}</p>
    <div class="final-score">
      <div>🧑 You<br><b>♥ ${state.you.life}</b></div>
      <div class="vs">vs</div>
      <div>🏮 Keeper<br><b>♥ ${state.foe.life}</b></div>
      <div>rounds<br><b>${state.turn}</b></div>
    </div>
    <div class="log over-log">${state.log.slice(-5).map((l) => `<div>${esc(l)}</div>`).join('')}</div>
    <button id="again" class="big-btn">▶ &nbsp;Duel again</button>
  </section>`;
}
