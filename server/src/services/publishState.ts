import fs from 'fs';
import path from 'path';
import { deckFromJson, SiteDeck } from '../site/buildSite';

/**
 * A deck is pending until it has been reviewed and published. `publishedAt` on
 * the deck file is the record of that: the published site is built from decks
 * carrying it, so generating a deck never puts cards in front of a reader
 * before someone has looked at them.
 */

const readDeck = (dir: string, file: string): { deck: SiteDeck; publishedAt?: string } | null => {
  try {
    const raw = JSON.parse(fs.readFileSync(path.join(dir, file), 'utf-8'));
    const deck = deckFromJson(raw, file);
    return deck ? { deck, publishedAt: raw.publishedAt } : null;
  } catch {
    console.warn(`Skipping unreadable deck: ${file}`);
    return null;
  }
};

const allDecks = (dir: string) => {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir)
    .filter((f) => f.endsWith('.json'))
    .map((f) => readDeck(dir, f))
    .filter((d): d is { deck: SiteDeck; publishedAt?: string } => d !== null);
};

const byTitle = (a: SiteDeck, b: SiteDeck) => a.title.localeCompare(b.title);

export const pendingDecks = (dir: string): SiteDeck[] =>
  allDecks(dir).filter((d) => !d.publishedAt).map((d) => d.deck).sort(byTitle);

export const publishedDecks = (dir: string): SiteDeck[] =>
  allDecks(dir).filter((d) => d.publishedAt).map((d) => d.deck).sort(byTitle);

export const markPublished = (dir: string, id: string): void => {
  // Deck ids come from filenames and are echoed back by the client, so treat
  // them as untrusted: anything with a separator could escape the directory.
  if (!id || id !== path.basename(id) || id.includes('..')) {
    throw new Error(`Invalid deck id: ${id}`);
  }

  const file = path.join(dir, `${id}.json`);
  if (!fs.existsSync(file)) {
    throw new Error(`Deck not found: ${id}`);
  }

  const raw = JSON.parse(fs.readFileSync(file, 'utf-8'));
  if (raw.publishedAt) return;

  raw.publishedAt = new Date().toISOString();
  fs.writeFileSync(file, JSON.stringify(raw, null, 2));
};
