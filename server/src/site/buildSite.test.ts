import { cardId, deckFromJson } from './buildSite';

describe('site build', () => {
  it('gives the same card the same id across regenerations', () => {
    expect(cardId('What is humidity?')).toBe(cardId('What is humidity?'));
  });

  it('gives different cards different ids', () => {
    expect(cardId('What is humidity?')).not.toBe(cardId('What is a barometer?'));
  });

  it('drops cards with an empty side', () => {
    const deck = deckFromJson(
      { title: 'T', cards: [{ front: 'a', back: 'b', chapter: 'c' }, { front: '', back: 'x' }] },
      'deck.json'
    );
    expect(deck?.cards).toHaveLength(1);
  });

  it('returns null for a deck with nothing usable', () => {
    expect(deckFromJson({ title: 'T', cards: [] }, 'deck.json')).toBeNull();
    expect(deckFromJson({}, 'deck.json')).toBeNull();
  });

  it('defaults a missing chapter rather than showing a blank label', () => {
    const deck = deckFromJson({ title: 'T', cards: [{ front: 'a', back: 'b' }] }, 'deck.json');
    expect(deck?.cards[0].chapter).toBe('Cards');
  });

  it('derives the deck id from the filename', () => {
    const deck = deckFromJson({ title: 'T', cards: [{ front: 'a', back: 'b' }] }, 'lesson_10.json');
    expect(deck?.id).toBe('lesson_10');
  });
});
