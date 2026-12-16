import express from 'express';
import request from 'supertest';
import fs from 'fs';
import path from 'path';
import os from 'os';

const generateDeck = jest.fn();
jest.mock('./services/gemini', () => ({
  generateDeck: (...a: unknown[]) => generateDeck(...a),
  generateQuiz: jest.fn(),
}));
jest.mock('./services/googleForms', () => ({ createGoogleForm: jest.fn() }));

import router from './routes';

const app = express();
app.use(express.json());
app.use('/api', router);

const DECK = {
  title: 'Lesson 10 Vocabulary',
  cards: [{ front: 'vital', back: 'essential', chapter: 'Lesson 10' }],
};

const txt = path.join(os.tmpdir(), 'deck-source.txt');

describe('POST /api/generate-deck', () => {
  beforeAll(() => fs.writeFileSync(txt, 'some source material'));
  beforeEach(() => generateDeck.mockReset());

  it('generates a deck from an uploaded file', async () => {
    generateDeck.mockResolvedValue(DECK);
    const res = await request(app)
      .post('/api/generate-deck')
      .field('prompt', 'make cards')
      .attach('file', txt);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.deck.cards).toHaveLength(1);
    expect(generateDeck).toHaveBeenCalledWith('some source material', 'make cards');
    fs.unlinkSync(path.join('output', 'decks', res.body.filename));
  });

  it('saves the deck to disk and reports the filename', async () => {
    generateDeck.mockResolvedValue(DECK);
    const res = await request(app).post('/api/generate-deck').attach('file', txt);

    expect(res.body.filename).toMatch(/^lesson_10_vocabulary_.*\.json$/);
    const saved = path.join('output', 'decks', res.body.filename);
    expect(fs.existsSync(saved)).toBe(true);
    expect(JSON.parse(fs.readFileSync(saved, 'utf-8')).cards).toHaveLength(1);
    fs.unlinkSync(saved);
  });

  it('rejects a request with no file', async () => {
    const res = await request(app).post('/api/generate-deck');
    expect(res.status).toBe(400);
    expect(generateDeck).not.toHaveBeenCalled();
  });

  it('surfaces the generation failure message to the client', async () => {
    generateDeck.mockRejectedValue(new Error('Gemini returned a deck with no cards.'));
    const res = await request(app).post('/api/generate-deck').attach('file', txt);
    expect(res.status).toBe(500);
    expect(res.body.error).toMatch(/no cards/i);
  });
});
