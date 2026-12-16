# Quiz generation and validation

Both quiz and flashcard generation use the maintained `@google/genai` SDK.
`GEMINI_MODEL` configures the model for both paths and defaults to the existing
`gemini-2.5-flash`. Provider requests have a 60-second HTTP timeout. Empty/blocked,
malformed JSON, and provider failures produce errors without logging raw payloads.

## Recovery comes first

Quiz generation returns parsed JSON without discarding invalid questions.
`POST /api/generate-quiz` saves that exact JSON under `output/` before validation
or any Forms API calls. The response includes the saved filename on success or
on subsequent export/validation failure. A save failure stops export.
Malformed provider text cannot be saved as parsed JSON and fails generation.

Correct the saved JSON and send its filename to `POST /api/create-form-from-json`
to retry without another paid model call. Replay does not overwrite that file.

## Partial validation

`src/domain/quiz.ts` validates quiz structure and inspects every question.
Question type strings are trimmed and matched case-insensitively.

The title and sections must exist; sections must contain question arrays.
Structural problems fail before any Google calls. A question with a blank answer,
unsupported type, invalid choices/key, or duplicate text is skipped, while valid
questions are retained. Empty resulting sections are omitted. If no valid
questions remain, export fails and reports the collected problems.

Both generation and replay responses include `skippedQuestions`: original
zero-based section/question indices, a field path, optional question text and
all reasons for each rejected question. The generation UI displays the report,
including when all questions were rejected. Valid text and exact answer keys
are preserved; caller input and saved JSON are not mutated.

Multiple-choice questions need at least two distinct nonempty options and an
answer that exactly matches one option. Option/question duplicate detection
ignores surrounding whitespace and case. True/false keys must be the strings
`True` or `False`.

Validation does not prove factual accuracy, source coverage or requested counts.
External API failures can still leave partial forms. Replay filename confinement,
upload limits, OAuth setup, and Forms publication state remain separate work.

## Checks

From `server/`:

```sh
npm ci
npm run lint
npm test -- --runInBand
npm run build
```

Tests use synthetic data and mocked providers, including deck generation and
publish behavior; they do not validate live Google access or publish a real site.
