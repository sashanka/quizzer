# Contributing to Quizzer

Help make the existing workflow dependable through fixes, tests, documentation,
and usability improvements. The project is experimental.

## Before starting

Search existing issues and **open pull requests** to avoid duplicate effort.
Discuss substantial features, new dependencies, and architectural changes in a
focused proposal before implementation. Small fixes can start with a PR.

Exclude credentials, refresh tokens, private documents, and sensitive service
logs from public issues and commits. Follow [SECURITY.md](SECURITY.md) for
security reports.

## Setup

Use a supported Node.js LTS compatible with Vite 7 (minimum Node 22.12).
Fork and clone the project, then run from the repository root:

```sh
npm --prefix server ci
npm --prefix client ci
```

The [README](README.md) explains local startup and Google configuration.
Existing unit tests and builds need no Google credentials. Real generation and
form creation require credentials and may incur charges. There is no
credential-free interactive demo.

## Changes

- Create a topic branch from current upstream `main`.
- Keep unrelated features, dependency upgrades, and formatting out of fixes.
- Follow surrounding TypeScript style. Validate untrusted data at runtime.
- For behavior changes, add regression tests for the observed failure or intended
  behavior. Mock Google services in routine tests.
- Use synthetic or clearly redistributable fixtures, never private API recordings.
- Document configuration and update `.env.example` without real values.
- Update package manifests and npm lockfiles together for dependency changes.

## Verification and self-review

Run from the repository root:

```sh
npm --prefix server run lint
npm --prefix server test -- --runInBand
npm --prefix server run build
npm --prefix client run lint
npm --prefix client run build
git diff --check
```

There is currently no client test suite. Do not claim browser-flow coverage from
the server mocks.

**Review the final diff before opening the PR.** Check error handling, input
validation, credential handling, temporary-file cleanup, and interaction with
active PRs. Report checks actually run and their results; identify unrun checks
or known baseline failures explicitly. Documentation-only changes need content,
link, and whitespace review; paid API calls are unnecessary.

## Pull requests and discussion

Describe the concrete problem and resulting behavior, relevant regression tests,
and remaining limitations. Link related issues/PRs and identify dependencies on
unmerged work. Include sanitized screenshots for UI changes when useful.

Keep discussion respectful and focused on the work. Maintainers may request
smaller scope, tests, or revisions. No response-time commitment is published.

## License

Submit only work you have the right to contribute. Contributions are proposed
under the repository's [MIT license](LICENSE). Identify third-party material and
preserve applicable notices. Discuss additional licensing requirements with the
maintainer before introducing them.
