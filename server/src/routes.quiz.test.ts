import express from 'express';
import request from 'supertest';
import fs from 'fs';
import path from 'path';
import { google } from 'googleapis';
import { saveQuizOutput } from './services/quizOutput';
const mockGenerateQuiz = jest.fn();
jest.mock('./services/gemini', () => ({
  generateQuiz: (...args: unknown[]) => mockGenerateQuiz(...args), generateDeck: jest.fn(),
}));
jest.mock('googleapis', () => ({
  google: {
    auth: { GoogleAuth: jest.fn(), OAuth2: jest.fn() },
    forms: jest.fn().mockReturnValue({ forms: {
      create: jest.fn().mockResolvedValue({ data: { formId: 'form-id', responderUri: 'https://example.test/form' } }),
      batchUpdate: jest.fn().mockResolvedValue({}),
    } }),
  },
}));
import router from './routes';
const app = express();
app.use(express.json());
app.use('/api', router);
const forms = () => jest.mocked(google.forms).mock.results[0].value.forms as {
  create: jest.Mock; batchUpdate: jest.Mock;
};
const partial = { title: 'Review fixture', sections: [{ questions: [
  { type: 'MULTIPLE_CHOICE', question: 'Good?', options: ['A', 'B'], answer: 'A' },
  { type: 'short_answer', question: 'Bad?', answer: '' },
] }] };
const saved: string[] = [];
beforeEach(() => {
  mockGenerateQuiz.mockReset(); forms().create.mockClear(); forms().batchUpdate.mockClear();
});
afterEach(() => {
  jest.restoreAllMocks();
  for (const file of saved.splice(0)) if (fs.existsSync(file)) fs.unlinkSync(file);
});
describe('quiz generation and replay', () => {
  it('saves original JSON before export and returns skipped-question reasons', async () => {
    mockGenerateQuiz.mockResolvedValue(partial);
    forms().create.mockImplementationOnce(async () => {
      const file = fs.readdirSync('output').find(f => f.startsWith('review_fixture_'));
      expect(file).toBeDefined();
      expect(JSON.parse(fs.readFileSync(path.join('output', file!), 'utf8'))).toEqual(partial);
      return { data: { formId: 'form-id', responderUri: 'https://example.test/form' } };
    });
    const res = await request(app).post('/api/generate-quiz')
      .attach('file', Buffer.from('synthetic source'), 'source.txt');
    expect(res.status).toBe(200);
    saved.push(path.join('output', res.body.filename));
    expect(res.body.formUrl).toBe('https://example.test/form');
    expect(res.body.skippedQuestions[0]).toMatchObject({ sectionIndex: 0, questionIndex: 1 });
    expect(res.body.skippedQuestions[0].reasons).toContain('answer must be a nonempty string');
  });
  it.each([{ sections: [] }, {
    title: 'Invalid fixture', sections: [{ questions: [{ type: 'short_answer', question: 'Q?', answer: '' }] }],
  }])('saves structurally invalid/all-invalid output and makes no Google calls %#', async raw => {
    mockGenerateQuiz.mockResolvedValue(raw);
    const res = await request(app).post('/api/generate-quiz')
      .attach('file', Buffer.from('synthetic source'), 'source.txt');
    expect(res.status).toBe(400);
    saved.push(path.join('output', res.body.filename));
    expect(JSON.parse(fs.readFileSync(path.join('output', res.body.filename), 'utf8'))).toEqual(raw);
    expect(forms().create).not.toHaveBeenCalled();
    expect(forms().batchUpdate).not.toHaveBeenCalled();
  });
  it('does not create a form when saving fails', async () => {
    mockGenerateQuiz.mockResolvedValue(partial);
    jest.spyOn(fs, 'writeFileSync').mockImplementationOnce(() => { throw new Error('disk full'); });
    const res = await request(app).post('/api/generate-quiz')
      .attach('file', Buffer.from('synthetic source'), 'source.txt');
    expect(res.status).toBe(500);
    expect(res.body.error).toContain('disk full');
    expect(forms().create).not.toHaveBeenCalled();
  });
  it('reports the same skipped questions during replay without a model call', async () => {
    const filename = saveQuizOutput(partial);
    saved.push(path.join('output', filename));
    const res = await request(app).post('/api/create-form-from-json').send({ filename });
    expect(res.status).toBe(200);
    expect(res.body.filename).toBe(filename);
    expect(res.body.skippedQuestions).toHaveLength(1);
    expect(mockGenerateQuiz).not.toHaveBeenCalled();
    expect(JSON.parse(fs.readFileSync(path.join('output', filename), 'utf8'))).toEqual(partial);
  });
});
