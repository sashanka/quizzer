import { GoogleGenAI, type Schema } from '@google/genai';
import { GEMINI_API_KEY, GEMINI_MODEL } from '../config/secrets';
import { DEFAULT_SYSTEM_PROMPT } from '../config/defaultPrompt';
import { OUTPUT_SCHEMA } from '../config/outputFormat';
import { DECK_SCHEMA } from '../config/deckFormat';
import { DEFAULT_DECK_PROMPT } from '../config/deckPrompt';

export interface Card { front: string; back: string; chapter: string }
export interface Deck { title: string; description?: string; cards: Card[] }

async function generateJson(content: string, instructions: string, task: string, schema: Schema): Promise<unknown> {
  if (!GEMINI_API_KEY) throw new Error('GEMINI_API_KEY is not configured');
  let text: string | undefined;
  try {
    const client = new GoogleGenAI({ apiKey: GEMINI_API_KEY, httpOptions: { timeout: 60_000 } });
    const response = await client.models.generateContent({
      model: GEMINI_MODEL,
      contents: `${instructions}\n\nContent to generate ${task} from:\n${content}`,
      config: { responseMimeType: 'application/json', responseSchema: schema },
    });
    text = response.text;
  } catch {
    throw new Error('Gemini generation failed. Check GEMINI_MODEL, credentials, and provider availability.');
  }
  if (!text?.trim()) throw new Error('Gemini returned no content');
  try {
    return JSON.parse(text.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, ''));
  } catch {
    throw new Error('Gemini returned malformed JSON');
  }
}

// Return parsed output without quiz validation. The route saves it first, so a
// structurally invalid result can be corrected and replayed without another call.
export const generateQuiz = (content: string, customPrompt?: string): Promise<unknown> =>
  generateJson(content, customPrompt || DEFAULT_SYSTEM_PROMPT, 'quiz', OUTPUT_SCHEMA);

export const generateDeck = async (content: string, customPrompt?: string): Promise<Deck> => {
  const raw = await generateJson(content, customPrompt || DEFAULT_DECK_PROMPT, 'flashcards', DECK_SCHEMA);
  const parsed = raw && typeof raw === 'object' && !Array.isArray(raw)
    ? raw as Record<string, unknown> : {};
  const source = Array.isArray(parsed.cards) ? parsed.cards : [];
  const cards: Card[] = source.filter((c): c is Partial<Card> =>
    !!c && typeof c === 'object' && String(c.front || '').trim().length > 0 &&
    String(c.back || '').trim().length > 0,
  ).map(c => ({
    front: String(c.front).trim(), back: String(c.back).trim(),
    chapter: String(c.chapter || '').trim() || 'Cards',
  }));
  if (!cards.length) throw new Error('Gemini returned a deck with no cards. Try a more specific prompt.');
  return {
    title: typeof parsed.title === 'string' && parsed.title ? parsed.title : 'Untitled Deck',
    description: typeof parsed.description === 'string' ? parsed.description : undefined,
    cards,
  };
};
