import path from 'path';
import { execFileSync } from 'child_process';
import { loadDecks, build, SiteDeck } from '../site/buildSite';

const DECKS_DIR = path.join('output', 'decks');
const REPO_ROOT = path.join(__dirname, '..', '..', '..');

export const listDecks = (): SiteDeck[] => loadDecks(DECKS_DIR);

export const buildSite = (): { decks: number; cards: number } => build();

/**
 * Runs one git command from the repo root. Arguments are passed as an array,
 * never interpolated into a shell string, so a deck title can never become
 * part of a command.
 */
export const git = (args: string[]): string =>
  execFileSync('git', args, { cwd: REPO_ROOT, encoding: 'utf-8' }).toString();
