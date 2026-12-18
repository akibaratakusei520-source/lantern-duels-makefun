// cards.js — the four lantern suits, the deck, and what each suit does.
// Ember beats Leaf, Leaf beats Tide, Tide beats Ember; Star is wild and
// always counts as "strong" for the bonus, but Star cards cost more lanterns.

export const SUITS = {
  ember: { id: 'ember', name: 'Ember', glyph: '▲', color: '#ff7a45', dark: '#8a2f12', beats: 'leaf', role: 'Strike: raw damage' },
  tide:  { id: 'tide',  name: 'Tide',  glyph: '●', color: '#3fb6d9', dark: '#14586e', beats: 'ember', role: 'Ward: gain shield' },
  leaf:  { id: 'leaf',  name: 'Leaf',  glyph: '◆', color: '#7ac74f', dark: '#2f5c1a', beats: 'tide', role: 'Mend: heal + draw' },
  star:  { id: 'star',  name: 'Star',  glyph: '★', color: '#ffd94d', dark: '#7a5b00', beats: null, role: 'Wild: always strong' },
};

export const SUIT_IDS = Object.keys(SUITS);

// One deck: values 2..9 in every suit, plus a few heavy court cards.
export function buildDeck() {
  const deck = [];
  for (const suit of SUIT_IDS) {
    for (let value = 2; value <= 9; value++) deck.push(makeCard(suit, value));
    deck.push(makeCard(suit, 10, 'Keeper'));
    deck.push(makeCard(suit, 12, 'Warden'));
  }
  return deck;
}

let serial = 0;
export function makeCard(suit, value, title = '') {
  const cost = suit === 'star' ? Math.ceil(value / 3) + 1 : Math.ceil(value / 3);
  return { uid: ++serial, suit, value, title, cost };
}

// Deterministic shuffle when a seed is given (screenshots, tests), else random.
export function shuffle(deck, seed = 0) {
  let s = seed || Math.floor(Math.random() * 2 ** 31);
  const rand = () => { s = (s * 1103515245 + 12345) % 2 ** 31; return s / 2 ** 31; };
  const out = [...deck];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

// 'strong' | 'weak' | 'even' — how `card` fares against the last suit played.
export function matchup(card, lastSuit) {
  if (!lastSuit) return 'even';
  if (card.suit === 'star') return 'strong';
  if (SUITS[card.suit].beats === lastSuit) return 'strong';
  if (SUITS[lastSuit].beats === card.suit) return 'weak';
  return 'even';
}

export function cardLabel(card) {
  const suit = SUITS[card.suit];
  return `${card.title ? card.title + ' ' : ''}${card.value} of ${suit.name}`;
}
