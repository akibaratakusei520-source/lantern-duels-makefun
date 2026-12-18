// rules.js — duel state, playing a card, combos, and the opponent's brain.
// Both duelists start at 30 life. Each turn you gain lanterns (energy, cap 6),
// draw a card, and may play any cards you can afford, then end your turn.
// Playing a suit that beats the previous suit is STRONG (+3 power);
// playing into a suit that beats yours is WEAK (−2). Same-suit plays in one
// turn build a combo: the 2nd card of a suit draws a card, the 3rd heals 4.

import { buildDeck, shuffle, matchup, SUITS } from './cards.js';

export const MAX_LIFE = 30;
export const HAND_LIMIT = 8;

export function newDuel(seed = 0) {
  const deck = shuffle(buildDeck(), seed);
  const state = {
    deck, discard: [], turn: 1, phase: 'title', lastSuit: null,
    log: [], winner: null, combo: {}, playedThisTurn: 0,
    you: duelist('You'), foe: duelist('The Lantern Keeper'),
    active: 'you',
  };
  draw(state, 'you', 5);
  draw(state, 'foe', 5);
  return state;
}

function duelist(name) {
  return { name, life: MAX_LIFE, shield: 0, lanterns: 3, maxLanterns: 3, hand: [] };
}

export function draw(state, who, count) {
  const me = state[who];
  for (let i = 0; i < count; i++) {
    if (state.deck.length === 0) {
      state.deck = shuffle(state.discard);
      state.discard = [];
      if (state.deck.length === 0) return;
    }
    if (me.hand.length < HAND_LIMIT) me.hand.push(state.deck.pop());
  }
}

// What a card would do right now, without playing it (for previews + AI).
export function preview(state, who, card) {
  const rel = matchup(card, state.lastSuit);
  const power = Math.max(1, card.value + (rel === 'strong' ? 3 : rel === 'weak' ? -2 : 0));
  const effect = { damage: 0, shield: 0, heal: 0, draw: 0, rel, power };
  if (card.suit === 'ember') effect.damage = power;
  else if (card.suit === 'tide') { effect.shield = power; effect.damage = Math.floor(power / 3); }
  else if (card.suit === 'leaf') { effect.heal = Math.ceil(power / 2); effect.draw = 1; effect.damage = Math.floor(power / 3); }
  else { effect.damage = power; effect.shield = 2; effect.draw = 1; } // star
  const comboCount = (state.combo[card.suit] || 0) + 1;
  if (comboCount === 2) effect.draw += 1;
  if (comboCount === 3) effect.heal += 4;
  return effect;
}

export function canPlay(state, who, card) {
  return state.phase === 'battle' && state.active === who && card.cost <= state[who].lanterns;
}

export function playCard(state, who, uid) {
  const me = state[who];
  const foe = state[who === 'you' ? 'foe' : 'you'];
  const index = me.hand.findIndex((c) => c.uid === uid);
  if (index < 0) return null;
  const card = me.hand[index];
  if (!canPlay(state, who, card)) return null;
  const fx = preview(state, who, card);
  me.hand.splice(index, 1);
  me.lanterns -= card.cost;
  state.combo[card.suit] = (state.combo[card.suit] || 0) + 1;
  state.playedThisTurn++;
  state.lastSuit = card.suit;
  state.discard.push(card);

  const blocked = Math.min(foe.shield, fx.damage);
  foe.shield -= blocked;
  foe.life -= fx.damage - blocked;
  me.shield = Math.min(20, me.shield + fx.shield);
  me.life = Math.min(MAX_LIFE, me.life + fx.heal);
  if (fx.draw) draw(state, who, fx.draw);

  const bits = [];
  if (fx.damage) bits.push(`${fx.damage} damage${blocked ? ` (${blocked} warded)` : ''}`);
  if (fx.shield) bits.push(`+${fx.shield} shield`);
  if (fx.heal) bits.push(`heal ${fx.heal}`);
  if (fx.draw) bits.push(`draw ${fx.draw}`);
  const tag = fx.rel === 'strong' ? ' STRONG!' : fx.rel === 'weak' ? ' (weak)' : '';
  log(state, `${me.name} played ${card.value} ${SUITS[card.suit].glyph} ${SUITS[card.suit].name}${tag} — ${bits.join(', ')}.`);

  if (foe.life <= 0) { foe.life = 0; state.winner = who; state.phase = 'over'; }
  return { card, fx };
}

export function endTurn(state) {
  if (state.phase !== 'battle') return;
  const next = state.active === 'you' ? 'foe' : 'you';
  state.active = next;
  state.combo = {};
  state.playedThisTurn = 0;
  const me = state[next];
  me.maxLanterns = Math.min(6, me.maxLanterns + (next === 'you' ? 1 : 0));
  me.lanterns = me.maxLanterns;
  draw(state, next, 1);
  if (next === 'you') state.turn++;
  log(state, `— ${me.name === 'You' ? 'Your' : "Keeper's"} turn (round ${state.turn}) —`);
}

function log(state, line) {
  state.log.push(line);
  if (state.log.length > 40) state.log.shift();
}

// The Keeper reads the table: finish if possible, ward when hurt, prefer
// strong matchups and same-suit combos, save Star Warden for a strong slot.
export function foeChoose(state) {
  const foe = state.foe;
  let best = null;
  for (const card of foe.hand) {
    if (!canPlay(state, 'foe', card)) continue;
    const fx = preview(state, 'foe', card);
    let score = fx.damage * 2 + fx.shield + fx.heal * 1.6 + fx.draw * 2 - card.cost;
    if (fx.rel === 'strong') score += 4;
    if (fx.rel === 'weak') score -= 3;
    if (state.you.life <= fx.damage - state.you.shield) score += 100; // lethal
    if (foe.life <= 10 && fx.shield + fx.heal > 0) score += 5; // survival
    if (card.suit === 'star' && card.value >= 12 && fx.rel !== 'strong' && state.you.life > 12) score -= 6;
    if (!best || score > best.score) best = { card, score };
  }
  return best && best.score > 0 ? best.card : null;
}
