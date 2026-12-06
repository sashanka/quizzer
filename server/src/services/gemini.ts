import { GoogleGenAI } from '@google/genai';
import { GEMINI_API_KEY, GEMINI_MODEL } from '../config/secrets';
import { DEFAULT_SYSTEM_PROMPT } from '../config/defaultPrompt';
import { OUTPUT_SCHEMA } from '../config/outputFormat';
import { parseQuiz } from '../domain/quiz';

export const generateQuiz = async (content: string, customPrompt?: string) => {
  if (!GEMINI_API_KEY) throw new Error('GEMINI_API_KEY is not configured');

  const prompt = `${customPrompt || DEFAULT_SYSTEM_PROMPT}

Content to generate quiz from:
${content}`;

  let text: string | undefined;
  try {
    const client = new GoogleGenAI({
      apiKey: GEMINI_API_KEY,
      httpOptions: { timeout: 60_000 },
    });
    const response = await client.models.generateContent({
      model: GEMINI_MODEL,
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
        responseSchema: OUTPUT_SCHEMA,
      },
    });
    text = response.text;
  } catch {
    // Provider errors can include request data or credentials. Return a bounded,
    // operator-actionable message rather than logging the provider object.
    throw new Error('Gemini generation failed. Check GEMINI_MODEL, credentials, and provider availability.');
  }

  if (!text?.trim()) throw new Error('Gemini returned no quiz content');

  let parsed: unknown;
  try {
    const cleaned = text.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
    parsed = JSON.parse(cleaned);
  } catch {
    throw new Error('Gemini returned malformed quiz JSON');
  }
  return parseQuiz(parsed);
};
