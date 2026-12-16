import { GoogleGenerativeAI } from '@google/generative-ai';
import { GEMINI_API_KEY } from '../config/secrets';
import { DEFAULT_SYSTEM_PROMPT } from '../config/defaultPrompt';
import { OUTPUT_SCHEMA } from '../config/outputFormat';
import { DECK_SCHEMA } from '../config/deckFormat';
import { DEFAULT_DECK_PROMPT } from '../config/deckPrompt';

// Initialize Gemini
const genAI = new GoogleGenerativeAI(GEMINI_API_KEY || '');
const model = genAI.getGenerativeModel({
  model: 'gemini-2.5-flash',
  generationConfig: {
    responseMimeType: 'application/json',
    responseSchema: OUTPUT_SCHEMA,
  }
});

const deckModel = genAI.getGenerativeModel({
  model: 'gemini-2.5-flash',
  generationConfig: {
    responseMimeType: 'application/json',
    responseSchema: DECK_SCHEMA,
  }
});

export interface Card {
  front: string;
  back: string;
  chapter: string;
}

export interface Deck {
  title: string;
  description?: string;
  cards: Card[];
}

export const generateDeck = async (content: string, customPrompt?: string): Promise<Deck> => {
  if (!GEMINI_API_KEY) {
    throw new Error('GEMINI_API_KEY is not configured');
  }

  const prompt = `
${customPrompt || DEFAULT_DECK_PROMPT}

Content to generate flashcards from:
${content}
`;

  let parsed;
  try {
    const result = await deckModel.generateContent(prompt);
    const text = (await result.response).text();
    parsed = JSON.parse(cleanJsonString(text));
  } catch (error) {
    console.error('Error generating deck:', error);
    throw new Error('Failed to generate flashcards with Gemini');
  }

  // A card with an empty side is unusable - it would show a blank face and
  // there is nothing to self-grade against. Drop those rather than ship them.
  const cards: Card[] = (parsed?.cards || []).filter(
    (c: Partial<Card>) => c && String(c.front || '').trim() && String(c.back || '').trim()
  ).map((c: Partial<Card>) => ({
    front: String(c.front).trim(),
    back: String(c.back).trim(),
    chapter: String(c.chapter || '').trim() || 'Cards',
  }));

  if (cards.length === 0) {
    throw new Error('Gemini returned a deck with no cards. Try a more specific prompt.');
  }

  return { title: parsed.title || 'Untitled Deck', description: parsed.description, cards };
};

export const generateQuiz = async (content: string, customPrompt?: string) => {
  if (!GEMINI_API_KEY) {
    throw new Error('GEMINI_API_KEY is not configured');
  }

  const prompt = `
${customPrompt || DEFAULT_SYSTEM_PROMPT}

Content to generate quiz from:
${content}
`;

  try {
    const result = await model.generateContent(prompt);
    const response = await result.response;
    const text = response.text();

    console.log('Gemini raw response:', text);

    // Clean the text before parsing
    const cleanedText = cleanJsonString(text);
    console.log('Gemini cleaned response:', cleanedText.substring(0, 200) + '...');

    try {
      return JSON.parse(cleanedText);
    } catch (parseError) {
      console.error('JSON Parse Error:', parseError);
      console.error('Failed Text Content:', text);
      throw new Error('Received invalid JSON from Gemini');
    }

  } catch (error) {
    console.error('Error generating quiz:', error);
    throw new Error('Failed to generate quiz with Gemini');
  }
};

function cleanJsonString(text: string): string {
  // Remove markdown code blocks
  const cleaned = text.replace(/```json/g, '').replace(/```/g, '');
  // Remove potentially harmful leading/trailing whitespace
  return cleaned.trim();
}
