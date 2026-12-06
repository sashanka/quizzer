import { generateQuiz } from './gemini';
import { GoogleGenerativeAI } from '@google/generative-ai';

jest.mock('../config/secrets', () => ({ GEMINI_API_KEY: 'test-key' }));

jest.mock('@google/generative-ai', () => ({
  GoogleGenerativeAI: jest.fn().mockImplementation(() => ({
    getGenerativeModel: jest.fn().mockReturnValue({
      generateContent: jest.fn(),
    }),
  })),
  SchemaType: { OBJECT: 'OBJECT', STRING: 'STRING', ARRAY: 'ARRAY', BOOLEAN: 'BOOLEAN' },
}));

const validQuiz = {
  title: 'Synthetic Quiz',
  sections: [{
    questions: [{
      type: 'multiple_choice', question: 'Choose A.', options: ['A', 'B'], answer: 'A',
    }],
  }],
};

function generateContentMock() {
  const client = jest.mocked(GoogleGenerativeAI).mock.results[0].value;
  return client.getGenerativeModel.mock.results[0].value.generateContent as jest.Mock;
}

describe('Gemini Service', () => {
  beforeEach(() => {
    generateContentMock().mockReset();
  });

  it('returns a validated quiz', async () => {
    generateContentMock().mockResolvedValue({
      response: { text: () => JSON.stringify(validQuiz) },
    });
    expect(await generateQuiz('synthetic content')).toEqual(validQuiz);
  });

  it('rejects parseable JSON that does not describe a complete quiz', async () => {
    generateContentMock().mockResolvedValue({
      response: { text: () => '{"title":"Incomplete"}' },
    });
    await expect(generateQuiz('synthetic content')).rejects.toThrow('Invalid quiz: sections');
  });

  it('rejects an answer key that does not match the choices', async () => {
    generateContentMock().mockResolvedValue({
      response: { text: () => JSON.stringify({
        ...validQuiz,
        sections: [{ questions: [{
          type: 'multiple_choice', question: 'Choose A.', options: ['A', 'B'], answer: 'C',
        }] }],
      }) },
    });
    await expect(generateQuiz('synthetic content')).rejects.toThrow('sections[0].questions[0].answer');
  });

  it('rejects malformed JSON', async () => {
    generateContentMock().mockResolvedValue({ response: { text: () => '{broken' } });
    await expect(generateQuiz('synthetic content')).rejects.toThrow();
  });
});
