import express from 'express';
import request from 'supertest';

const listDecks = jest.fn();
const buildSite = jest.fn();
const git = jest.fn();

jest.mock('./services/gemini', () => ({ generateQuiz: jest.fn(), generateDeck: jest.fn() }));
jest.mock('./services/googleForms', () => ({ createGoogleForm: jest.fn() }));
jest.mock('./services/decks', () => ({
  listDecks: (...a: unknown[]) => listDecks(...a),
  buildSite: (...a: unknown[]) => buildSite(...a),
  git: (...a: unknown[]) => git(...a),
}));

import router from './routes';

const app = express();
app.use(express.json());
app.use('/api', router);

describe('GET /api/decks', () => {
  beforeEach(() => listDecks.mockReset());

  it('lists the decks that have been generated', async () => {
    listDecks.mockReturnValue([
      { id: 'a', title: 'England', cards: [{ front: 'q', back: 'a', chapter: 'c', id: 'x' }] },
    ]);
    const res = await request(app).get('/api/decks');
    expect(res.status).toBe(200);
    expect(res.body.decks).toHaveLength(1);
    expect(res.body.decks[0].title).toBe('England');
  });

  it('returns an empty list rather than erroring when none exist', async () => {
    listDecks.mockReturnValue([]);
    const res = await request(app).get('/api/decks');
    expect(res.status).toBe(200);
    expect(res.body.decks).toEqual([]);
  });
});

describe('POST /api/publish', () => {
  beforeEach(() => {
    buildSite.mockReset(); git.mockReset();
    buildSite.mockReturnValue({ decks: 2, cards: 38 });
  });

  const gitReturns = (map: Record<string, string>) =>
    git.mockImplementation((args: string[]) => {
      const key = args.join(' ');
      if (key.startsWith('diff --cached')) {
        // git diff --cached --quiet implies --exit-code: it exits non-zero
        // (throws here) when there ARE staged changes, zero when there are none.
        if (map.changed === 'no') return '';
        throw new Error('staged changes present');
      }
      return map[key] ?? '';
    });

  it('builds, commits only docs, and pushes the current branch', async () => {
    gitReturns({ 'rev-parse --abbrev-ref HEAD': 'main' });
    const res = await request(app).post('/api/publish');

    expect(res.status).toBe(200);
    expect(buildSite).toHaveBeenCalled();
    const calls = git.mock.calls.map((c) => (c[0] as string[]).join(' '));
    expect(calls).toContain('add docs');
    expect(calls.some((c) => c.startsWith('commit'))).toBe(true);
    expect(calls).toContain('push origin main');
    // Never stage anything beyond the published site.
    expect(calls.some((c) => c === 'add -A' || c === 'add .')).toBe(false);
  });

  it('reports the site as live only when published from main', async () => {
    gitReturns({ 'rev-parse --abbrev-ref HEAD': 'main' });
    const live = await request(app).post('/api/publish');
    expect(live.body.live).toBe(true);
    expect(live.body.url).toContain('github.io');

    git.mockReset();
    gitReturns({ 'rev-parse --abbrev-ref HEAD': 'feat/something' });
    const notLive = await request(app).post('/api/publish');
    expect(notLive.body.live).toBe(false);
    expect(notLive.body.branch).toBe('feat/something');
  });

  it('still pushes when the build produced no change, so an earlier commit can go live', async () => {
    gitReturns({ 'rev-parse --abbrev-ref HEAD': 'main', changed: 'no' });
    const res = await request(app).post('/api/publish');
    expect(res.status).toBe(200);
    expect(res.body.committed).toBe(false);
    expect(git.mock.calls.map((c) => (c[0] as string[]).join(' '))).toContain('push origin main');
  });

  it('surfaces a push failure instead of claiming success', async () => {
    git.mockImplementation((args: string[]) => {
      if ((args as string[])[0] === 'push') throw new Error('rejected: non-fast-forward');
      if ((args as string[]).join(' ').startsWith('rev-parse')) return 'main';
      return '';
    });
    const res = await request(app).post('/api/publish');
    expect(res.status).toBe(500);
    expect(res.body.error).toMatch(/non-fast-forward/);
  });
});
