# Architecture and data handling

This describes current `main`, not a production architecture or implemented
roadmap safeguards.

## Request flow

1. React uploads a document and instructions to `POST /api/generate-quiz`.
2. Multer writes the upload under `uploads/`, relative to the server's working
   directory. Start the server from `server/`.
3. The route extracts PDF text or reads UTF-8 text, then deletes the upload on the
   successful parsing path.
4. Gemini receives the extracted source and instructions. The response is parsed
   as JSON.
5. The route writes quiz JSON under `output/` and calls the Forms service.
6. The service creates a form, enables quiz settings, adds graded items, and
   returns the responder URL.

`GET /api/config` supplies default instructions. The `/api/auth/google` routes
bootstrap OAuth credentials. `GET /health` reports process health; it does not
verify credentials or upstream services.

## Trust and storage boundaries

| Boundary | Data | Current behavior |
| --- | --- | --- |
| Browser to Express | Document and instructions | No application authentication or explicit upload limits |
| Express to Gemini | Extracted text and instructions | Operator API key; model chosen in source |
| Express to Forms | Generated assessment and answer key | Shared operator credentials; no per-user isolation |
| Express to disk | Upload and quiz JSON | Upload deleted after successful parsing; output retained |
| Express to logs | Generated output, errors, OAuth setup token | Content/secret redaction not implemented |

The code does not send the original file directly to Forms. The generated
assessment can reproduce source content. Google service data handling is
separate from local retention.

## Failure behavior and coupling

Extraction, generation, storage, and export happen in one HTTP request. There is
no durable job state, deduplication, or general recovery mechanism on `main`.
Repeating a request can incur another model call and create another form.

The model schema guides generation; JSON parsing is not runtime or semantic
validation. Forms export skips some invalid questions. Later API failures can
leave a partially created form. Current `main` can also return a placeholder URL
on failure.

[PR #1](https://github.com/sashanka/quizzer/pull/1) proposes failure surfacing,
JSON replay, flashcards, and a model change. Check its final state before
modifying the same flow.

## Development

Client and server have separate manifests and lockfiles. Jest mocks the external
services; no routine browser test suite exists. Schemas have TypeScript and JSON
representations; future validation should define one authoritative contract.

See [ROADMAP.md](ROADMAP.md) for proposed improvements and acceptance criteria.
