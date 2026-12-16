describe('Gemini model configuration', () => {
  const previous = process.env.GEMINI_MODEL;
  jest.mock('dotenv', () => ({ config: jest.fn() }));
  afterEach(() => {
    if (previous === undefined) delete process.env.GEMINI_MODEL;
    else process.env.GEMINI_MODEL = previous;
    jest.resetModules();
  });
  it('preserves gemini-2.5-flash as the default', () => {
    delete process.env.GEMINI_MODEL;
    jest.isolateModules(() => expect(jest.requireActual('./secrets').GEMINI_MODEL).toBe('gemini-2.5-flash'));
  });
  it('uses a configured model without surrounding whitespace', () => {
    process.env.GEMINI_MODEL = ' my-model ';
    jest.isolateModules(() => expect(jest.requireActual('./secrets').GEMINI_MODEL).toBe('my-model'));
  });
});
