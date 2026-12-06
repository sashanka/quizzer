# Quizzer client

React/TypeScript UI built with Vite and Tailwind CSS.
Follow the [root quickstart](../README.md) for server and Google configuration.

From this directory:

```sh
npm ci
npm run dev
```

Open `http://localhost:5173`. The quiz component currently calls
`http://localhost:3000/api` directly, so the backend must run locally.
Vite also defines a development-only `/api` proxy. Configurable production API
routing is still a roadmap item.

```sh
npm run lint
npm run build
```

The build checks TypeScript before generating `dist/`. `npm run preview` is a
local preview, not a production server. No client test command exists yet.

See [CONTRIBUTING.md](../CONTRIBUTING.md) before opening a PR.
