import fs from 'fs';
import path from 'path';
import os from 'os';
import { pendingDecks, publishedDecks, markPublished } from './publishState';

const write = (dir: string, name: string, deck: unknown) =>
  fs.writeFileSync(path.join(dir, name), JSON.stringify(deck));

const CARD = { front: 'q', back: 'a', chapter: 'c' };

describe('publish state', () => {
  let dir: string;

  beforeEach(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'decks-'));
    write(dir, 'new.json', { title: 'Unreviewed', cards: [CARD] });
    write(dir, 'live.json', { title: 'Already Live', cards: [CARD], publishedAt: '2026-12-01T00:00:00Z' });
  });

  afterEach(() => fs.rmSync(dir, { recursive: true, force: true }));

  it('treats a deck with no publishedAt as pending', () => {
    expect(pendingDecks(dir).map((d) => d.title)).toEqual(['Unreviewed']);
  });

  it('treats a deck with publishedAt as published', () => {
    expect(publishedDecks(dir).map((d) => d.title)).toEqual(['Already Live']);
  });

  it('moves a deck from pending to published when marked', () => {
    const id = pendingDecks(dir)[0].id;
    markPublished(dir, id);

    expect(pendingDecks(dir)).toHaveLength(0);
    expect(publishedDecks(dir).map((d) => d.title).sort()).toEqual(['Already Live', 'Unreviewed']);
  });

  it('records when the deck was published, without touching its cards', () => {
    const id = pendingDecks(dir)[0].id;
    markPublished(dir, id);

    const saved = JSON.parse(fs.readFileSync(path.join(dir, 'new.json'), 'utf-8'));
    expect(saved.publishedAt).toMatch(/^\d{4}-\d{2}-\d{2}T/);
    expect(saved.cards).toEqual([CARD]);
    expect(saved.title).toBe('Unreviewed');
  });

  it('leaves an already published deck untouched when marked again', () => {
    markPublished(dir, 'live');
    const saved = JSON.parse(fs.readFileSync(path.join(dir, 'live.json'), 'utf-8'));
    expect(saved.publishedAt).toBe('2026-12-01T00:00:00Z');
  });

  it('refuses an unknown deck id rather than failing silently', () => {
    expect(() => markPublished(dir, 'does-not-exist')).toThrow(/not found/i);
  });

  it('rejects a deck id that tries to escape the decks directory', () => {
    expect(() => markPublished(dir, '../../etc/passwd')).toThrow(/invalid/i);
  });
});
