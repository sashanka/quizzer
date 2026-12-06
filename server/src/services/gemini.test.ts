import { generateQuiz } from './gemini';
import { GoogleGenAI } from '@google/genai';

const mockGenerateContent = jest.fn();

jest.mock('../config/secrets', () => ({
  GEMINI_API_KEY: 'test-key',
  GEMINI_MODEL: 'configured-test-model',
}));

jest.mock('@google/genai', () => ({
  GoogleGenAI: jest.fn().mockImplementation(() => ({
    models: { generateContent: mockGenerateContent },
  })),
  Type: { OBJECT: 'OBJECT', STRING: 'STRING', ARRAY: 'ARRAY', BOOLEAN: 'BOOLEAN' },
}));

const validQuiz = {
  title: 'Synthetic Quiz',
  sections: [{
    questions: [{
      type: 'multiple_choice', question: 'Choose A.', options: ['A', 'B'], answer: 'A',
    }],
  }],
};

describe('Gemini Service', () => {
  beforeEach(() => {
    mockGenerateContent.mockReset();
    jest.mocked(GoogleGenAI).mockClear();
  });

  it('uses the configured model, structured output, and a bounded request timeout', async () => {
    mockGenerateContent.mockResolvedValue({ text: JSON.stringify(validQuiz) });
    expect(await generateQuiz('synthetic content', 'Custom instructions')).toEqual(validQuiz);
    expect(GoogleGenAI).toHaveBeenCalledWith({
      apiKey: 'test-key', httpOptions: { timeout: 60_000 },
    });
    expect(mockGenerateContent).toHaveBeenCalledWith(expect.objectContaining({
      model: 'configured-test-model',
      contents: expect.stringContaining('Custom instructions'),
      config: expect.objectContaining({ responseMimeType: 'application/json' }),
    }));
  });

  it('rejects parseable but incomplete quizzes', async () => {
    mockGenerateContent.mockResolvedValue({ text: '{"title":"Incomplete"}' });
    await expect(generateQuiz('synthetic content')).rejects.toThrow('Invalid quiz: sections');
  });

  it('rejects invalid answer keys', async () => {
    mockGenerateContent.mockResolvedValue({ text: JSON.stringify({
      ...validQuiz, sections: [{ questions: [{
        type: 'multiple_choice', question: 'Choose A.', options: ['A', 'B'], answer: 'C',
      }] }],
    }) });
    await expect(generateQuiz('synthetic content')).rejects.toThrow('sections[0].questions[0].answer');
  });

  it('rejects malformed JSON', async () => {
    mockGenerateContent.mockResolvedValue({ text: '{broken' });
    await expect(generateQuiz('synthetic content')).rejects.toThrow('malformed quiz JSON');
  });

  it.each([undefined, '', '   '])('rejects empty or blocked responses %#', async text => {
    mockGenerateContent.mockResolvedValue({ text });
    await expect(generateQuiz('synthetic content')).rejects.toThrow('no quiz content');
  });

  it('does not include provider request details in errors', async () => {
    mockGenerateContent.mockRejectedValue(new Error('PRIVATE_SOURCE_AND_API_KEY'));
    await expect(generateQuiz('synthetic content')).rejects.toThrow('Check GEMINI_MODEL');
    await expect(generateQuiz('synthetic content')).rejects.not.toThrow('PRIVATE_SOURCE_AND_API_KEY');
  });

  it('accepts a single enclosing JSON code fence', async () => {
    mockGenerateContent.mockResolvedValue({ text: '```json\n' + JSON.stringify(validQuiz) + '\n```' });
    expect(await generateQuiz('synthetic content')).toEqual(validQuiz);
  });
});
