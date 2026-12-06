import { parseQuiz, QuizValidationError } from '../domain/quiz';
import { GoogleGenerativeAI } from '@google/generative-ai';
import { GEMINI_API_KEY } from '../config/secrets';
import { DEFAULT_SYSTEM_PROMPT } from '../config/defaultPrompt';
import { OUTPUT_SCHEMA } from '../config/outputFormat';

// Initialize Gemini
const genAI = new GoogleGenerativeAI(GEMINI_API_KEY || '');
const model = genAI.getGenerativeModel({
  model: 'gemini-2.5-flash',
  generationConfig: {
    responseMimeType: 'application/json',
    responseSchema: OUTPUT_SCHEMA,
  }
});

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

    // Clean the text before parsing
    const cleanedText = cleanJsonString(text);

    let parsed: unknown;
    try {
      parsed = JSON.parse(cleanedText);
    } catch {
      throw new Error('Received invalid JSON from Gemini');
    }
    return parseQuiz(parsed);

  } catch (error) {
    if (error instanceof QuizValidationError) throw error;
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
