/**
 * Renders every deck in output/decks into one self-contained page in docs/,
 * which GitHub Pages serves. The page carries its decks inline so it needs no
 * backend - which is what makes the link safe to hand out: the API keys stay
 * on this machine and the published page can only ever teach.
 */
import fs from 'fs';
import path from 'path';
import { INTERVALS, MAX_BOX } from '../services/scheduler';
import { renderPage } from './pageTemplate';

export interface SiteCard { front: string; back: string; chapter: string; id: string }
export interface SiteDeck { id: string; title: string; description?: string; cards: SiteCard[] }

/** Stable per-card id so progress survives a deck being regenerated or reordered. */
export const cardId = (front: string): string => {
  let h = 5381;
  for (let i = 0; i < front.length; i++) h = ((h << 5) + h + front.charCodeAt(i)) >>> 0;
  return h.toString(36);
};

export const deckFromJson = (raw: unknown, filename: string): SiteDeck | null => {
  const d = raw as { title?: string; description?: string; cards?: unknown[] };
  const cards = (d?.cards || [])
    .map((c) => c as { front?: string; back?: string; chapter?: string })
    .filter((c) => c && String(c.front || '').trim() && String(c.back || '').trim())
    .map((c) => ({
      front: String(c.front).trim(),
      back: String(c.back).trim(),
      chapter: String(c.chapter || '').trim() || 'Cards',
      id: cardId(String(c.front).trim()),
    }));

  if (cards.length === 0) return null;

  return {
    id: filename.replace(/\.json$/, ''),
    title: d.title || 'Untitled Deck',
    description: d.description,
    cards,
  };
};

export const loadDecks = (dir: string): SiteDeck[] => {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir)
    .filter((f) => f.endsWith('.json'))
    .map((f) => {
      try {
        return deckFromJson(JSON.parse(fs.readFileSync(path.join(dir, f), 'utf-8')), f);
      } catch {
        console.warn(`Skipping unreadable deck: ${f}`);
        return null;
      }
    })
    .filter((d): d is SiteDeck => d !== null)
    .sort((a, b) => a.title.localeCompare(b.title));
};

export const build = (
  decksDir = path.join('output', 'decks'),
  outDir = path.join('..', 'docs'),
  // Which decks reach the page is the caller's decision: the server passes
  // published decks only, so an unreviewed deck is never rendered for a reader.
  loader: (dir: string) => SiteDeck[] = loadDecks
) => {
  const decks = loader(decksDir);
  if (decks.length === 0) {
    throw new Error(`No published decks found in ${decksDir}. Publish one first.`);
  }

  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, 'index.html'), renderPage(decks, INTERVALS, MAX_BOX));
  // Stops GitHub Pages running the output through Jekyll.
  fs.writeFileSync(path.join(outDir, '.nojekyll'), '');

  const cards = decks.reduce((n, d) => n + d.cards.length, 0);
  console.log(`Built ${decks.length} deck(s), ${cards} cards -> ${path.join(outDir, 'index.html')}`);
  return { decks: decks.length, cards };
};

if (require.main === module) {
  try {
    build();
  } catch (e) {
    console.error(e instanceof Error ? e.message : e);
    process.exit(1);
  }
}
