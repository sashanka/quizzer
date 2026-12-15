import { DEFAULT_SYSTEM_PROMPT } from './defaultPrompt';
import { DEFAULT_DECK_PROMPT } from './deckPrompt';

describe('default prompts', () => {
  // A default is a starting point for any upload. Naming one book's chapters
  // means every new quiz begins by describing material the user is not using.
  it.each([
    ['quiz', DEFAULT_SYSTEM_PROMPT],
    ['deck', DEFAULT_DECK_PROMPT],
  ])('%s default names no specific source material', (_name, prompt) => {
    expect(prompt).not.toMatch(/African kingdoms|Part 2|Chapters 1 through \d/i);
  });

  it.each([
    ['quiz', DEFAULT_SYSTEM_PROMPT],
    ['deck', DEFAULT_DECK_PROMPT],
  ])('%s default is non-empty and instructs from the uploaded material', (_name, prompt) => {
    expect(prompt.trim().length).toBeGreaterThan(200);
    expect(prompt).toMatch(/uploaded material/i);
  });

  it('quiz default keeps the guardrails that keep generated JSON usable', () => {
    expect(DEFAULT_SYSTEM_PROMPT).toMatch(/EXACT, case-sensitive string match/);
    expect(DEFAULT_SYSTEM_PROMPT).toMatch(/duplicated within the same question/i);
    expect(DEFAULT_SYSTEM_PROMPT).toMatch(/own section/i);
    expect(DEFAULT_SYSTEM_PROMPT).toMatch(/Do not hallucinate/i);
  });

  it('deck default still forbids answer choices on a card', () => {
    expect(DEFAULT_DECK_PROMPT).toMatch(/[Nn]ever offer answer choices/);
  });
});
