import path from 'path';
import { execFileSync } from 'child_process';
import { build, SiteDeck } from '../site/buildSite';
import { pendingDecks, publishedDecks, markPublished } from './publishState';

const DECKS_DIR = path.join('output', 'decks');
const REPO_ROOT = path.join(__dirname, '..', '..', '..');

/** Decks awaiting review - what the preview tab shows. */
export const listDecks = (): SiteDeck[] => pendingDecks(DECKS_DIR);

/** Marks one reviewed deck as published. */
export const publishDeck = (id: string): void => markPublished(DECKS_DIR, id);

/** Renders only published decks, so the live page matches what was approved. */
export const buildSite = (): { decks: number; cards: number } =>
  build(DECKS_DIR, path.join('..', 'docs'), publishedDecks);

/**
 * Runs one git command from the repo root. Arguments are passed as an array,
 * never interpolated into a shell string, so a deck title can never become
 * part of a command.
 */
export const git = (args: string[]): string =>
  execFileSync('git', args, { cwd: REPO_ROOT, encoding: 'utf-8' }).toString();
