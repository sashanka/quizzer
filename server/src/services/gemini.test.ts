import { generateQuiz } from './gemini';
import { GoogleGenAI } from '@google/genai';
const mockGenerateContent = jest.fn();
jest.mock('../config/secrets', () => ({ GEMINI_API_KEY: 'test-key', GEMINI_MODEL: 'configured-model' }));
jest.mock('@google/genai', () => ({
  GoogleGenAI: jest.fn().mockImplementation(() => ({ models: { generateContent: mockGenerateContent } })),
  Type: { OBJECT: 'OBJECT', STRING: 'STRING', ARRAY: 'ARRAY', BOOLEAN: 'BOOLEAN' },
}));
describe('quiz generation transport', () => {
  beforeEach(() => { mockGenerateContent.mockReset(); jest.mocked(GoogleGenAI).mockClear(); });
  it('uses the configured model, structured output and timeout', async () => {
    mockGenerateContent.mockResolvedValue({ text: '{"title":"Raw quiz"}' });
    await expect(generateQuiz('SOURCE', 'INSTRUCTIONS')).resolves.toEqual({ title: 'Raw quiz' });
    expect(GoogleGenAI).toHaveBeenCalledWith({ apiKey: 'test-key', httpOptions: { timeout: 60_000 } });
    expect(mockGenerateContent).toHaveBeenCalledWith(expect.objectContaining({
      model: 'configured-model', contents: expect.stringContaining('INSTRUCTIONS'),
      config: expect.objectContaining({ responseMimeType: 'application/json' }),
    }));
    expect(mockGenerateContent.mock.calls[0][0].contents).toContain('SOURCE');
  });
  it('returns parsed output before validation so structural errors remain recoverable', async () => {
    mockGenerateContent.mockResolvedValue({ text: '{"sections":[]}' });
    await expect(generateQuiz('source')).resolves.toEqual({ sections: [] });
  });
  it('preserves bad questions in the generated result', async () => {
    const raw = { title: 'Quiz', sections: [{ questions: [{ type: 'MULTIPLE_CHOICE', answer: '' }] }] };
    mockGenerateContent.mockResolvedValue({ text: JSON.stringify(raw) });
    await expect(generateQuiz('source')).resolves.toEqual(raw);
  });
  it.each([undefined, '', '  '])('rejects empty/blocked responses %#', async text => {
    mockGenerateContent.mockResolvedValue({ text });
    await expect(generateQuiz('source')).rejects.toThrow('no content');
  });
  it('rejects malformed JSON and strips an enclosing code fence', async () => {
    mockGenerateContent.mockResolvedValueOnce({ text: '{broken' })
      .mockResolvedValueOnce({ text: '```json\n{"title":"Quiz"}\n```' });
    await expect(generateQuiz('source')).rejects.toThrow('malformed JSON');
    await expect(generateQuiz('source')).resolves.toEqual({ title: 'Quiz' });
  });
  it('returns a safe provider failure message', async () => {
    mockGenerateContent.mockRejectedValue(new Error('PRIVATE_SOURCE_AND_API_KEY'));
    await expect(generateQuiz('source')).rejects.toThrow('Check GEMINI_MODEL');
  });
});
