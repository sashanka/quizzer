# Production-readiness roadmap

Unchecked items are proposed work, not completed or validated capabilities.
Inspect active PRs before starting an overlapping change.

## 1. Reliable integrations

- [ ] Coordinate with [PR #1](https://github.com/sashanka/quizzer/pull/1):
      failure surfacing, flashcards, JSON replay, and a model-ID change.
- [ ] Migrate to the maintained Gemini SDK and configurable supported model.
- [ ] Validate quiz structure, question types, option uniqueness, and answer keys
      before any form creation; report rejected output explicitly.
- [ ] Handle form publication and responder access explicitly.
- [ ] Verify success/failure with mocks and separately with live APIs using
      synthetic content and operator-owned credentials.

Acceptance: success identifies a real completed form; invalid output and failed
provider calls produce actionable failures.

## 2. Safe local operation

- [ ] Upgrade vulnerable dependencies and audit both lockfiles.
- [ ] Limit files, extracted text, prompts, concurrency, and request duration.
- [ ] Guarantee upload cleanup on failures; define output retention.
- [ ] Remove token/content logging and secure OAuth setup with state validation.
- [ ] If replay lands, constrain filenames/filesystem access, validate loaded
      quizzes, and cover traversal and symlink cases.

Acceptance: malformed input fails predictably, temporary files are cleaned up,
and routine logs disclose neither credentials nor source content.

## 3. Repeatable verification

- [ ] CI: locked installs, lint, tests, builds, and supported Node versions.
- [ ] API failure-path tests and a credential-free browser test flow.
- [ ] Dependency update automation and a confirmed private reporting route.
- [ ] Maintainer-configured required checks and reviews.

Acceptance: a clean checkout reproduces documented checks without Google
credentials, and PRs show meaningful automated results.

## 4. Assessment quality and participation

- [ ] General-purpose generation settings replacing curriculum-specific defaults.
- [ ] Preview/edit questions and answers before export or publication.
- [ ] Evaluate fidelity, accuracy, duplicates, and coverage using redistributable
      fixtures when prompts or models change.
- [ ] Accessible labels, keyboard interaction, and announced status/errors.
- [ ] Credential-free demo, screenshots, and representative examples.
- [ ] Maintainer confirmation of copyright holder to complete the MIT notice.
- [ ] Community conduct policy with a confirmed enforcement contact.

Acceptance: educators can inspect/correct assessments; new contributors can
understand and verify focused changes.

## 5. Supported self-hosted release

- [ ] Configurable API routing and deployment documentation.
- [ ] Compiled server startup with production dependencies.
- [ ] Startup configuration validation, timeouts, and graceful shutdown.
- [ ] Redacted structured logs and documented health/readiness behavior.
- [ ] Recovery guidance for partial form creation and duplicate submissions.
- [ ] Consistent versions and a tagged release with tested installation,
      release notes, upgrade guidance, and known limitations.

Acceptance: an operator can deploy and run a documented release within its stated
limits. A package version alone does not establish readiness.

## Later: shared hosting

Per-user authorization/token isolation, ownership checks, secure sessions,
quotas/spending controls, and job isolation/recovery are separate requirements.
Adding a container does not supply these safeguards.
