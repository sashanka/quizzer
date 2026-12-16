import { generateDeck } from './gemini';

jest.mock('../config/secrets', () => ({
  GEMINI_API_KEY: 'test-key',
  GEMINI_MODEL: 'configured-model',
}));

const generateContent = jest.fn();

jest.mock('@google/genai', () => ({
  GoogleGenAI: jest.fn().mockImplementation(() => ({
    models: { generateContent: (...args: unknown[]) => generateContent(...args) },
  })),
  Type: { OBJECT: 'OBJECT', STRING: 'STRING', ARRAY: 'ARRAY', BOOLEAN: 'BOOLEAN' },
}));

const reply = (text: string) =>
  generateContent.mockResolvedValueOnce({ text });

const DECK = JSON.stringify({
  title: 'Lesson 10',
  cards: [{ front: 'vital', back: 'essential', chapter: 'Lesson 10' }],
});

describe('generateDeck', () => {
  beforeEach(() => generateContent.mockReset());

  it('returns the parsed deck', async () => {
    reply(DECK);
    const deck = await generateDeck('source text');
    expect(deck.title).toBe('Lesson 10');
    expect(deck.cards).toHaveLength(1);
    expect(deck.cards[0]).toEqual({ front: 'vital', back: 'essential', chapter: 'Lesson 10' });
  });

  it('strips markdown code fences before parsing', async () => {
    reply('```json\n' + DECK + '\n```');
    await expect(generateDeck('source text')).resolves.toMatchObject({ title: 'Lesson 10' });
  });

  it('sends the caller prompt and the source content to Gemini', async () => {
    reply(DECK);
    await generateDeck('THE SOURCE TEXT', 'MY CUSTOM PROMPT');
    const sent = generateContent.mock.calls[0][0].contents;
    expect(generateContent.mock.calls[0][0].model).toBe('configured-model');
    expect(generateContent.mock.calls[0][0].config.responseSchema.properties.cards).toBeDefined();
    expect(sent).toContain('MY CUSTOM PROMPT');
    expect(sent).toContain('THE SOURCE TEXT');
  });

  it('rejects a deck with no cards rather than returning it', async () => {
    reply(JSON.stringify({ title: 'Empty', cards: [] }));
    await expect(generateDeck('source text')).rejects.toThrow(/no cards/i);
  });

  it('drops cards missing a front or back', async () => {
    reply(JSON.stringify({
      title: 'Partial',
      cards: [
        { front: 'good', back: 'card' },
        { front: '', back: 'no front' },
        { front: 'no back', back: '   ' },
      ],
    }));
    const deck = await generateDeck('source text');
    expect(deck.cards).toHaveLength(1);
    expect(deck.cards[0].front).toBe('good');
  });
});
