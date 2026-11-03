# Connectly frontend

The web client for [Connectly](https://github.com/OmarBaatti/connectly-backend): a map where people meet through their
country, region and shared interests. React, TypeScript and Vite. See [docs/PLAN.md](docs/PLAN.md) for the design
decisions and the phases.

## Run it

You need Node 24 or newer and the backend running on `http://localhost:8080` (see the backend README).

```bash
npm install
npm run dev
```

Open <http://localhost:5173>. The dev server (and `npm run preview`, usually on port 4173) forwards `/api`, `/graphql`
and `/uploads` to the backend and drops the browser's `Origin` header on the way, so the backend's strict CORS list
never gets in the way, whatever port the page is on. A frontend served from another address in production would need
that address in the backend's `CORS_ALLOWED_ORIGINS` setting.

| Command | What it does |
|---|---|
| `npm run dev` | Development server with hot reload |
| `npm run build` | Type-check and production build in `dist/` |
| `npm test` | Component and unit tests (Vitest, Testing Library) |
| `npm run lint` | Lint (oxlint) |
| `npm run api:types` | Regenerate `src/api/schema.d.ts` from the running backend's OpenAPI description |

Set `VITE_API_URL` to point the app at a backend on another address (for a production build).

## Structure

```
src/
  api/      typed REST client (generated schema, auth header, error shape)
  auth/     session store (token and user) and the login and register calls
  components/  shared pieces (header, avatar, buttons, form field, auth card)
  map/      map view and the map style (blue palette, borders, 3D buildings)
  pages/    one file per screen; settings/ holds one file per settings tab
  theme/    dark and light theme
```

## Notes

- **Sessions.** The access token (15 minutes) lives only in memory. The long-lived part is a refresh token in an
  `HttpOnly` cookie that scripts cannot read. When a request is refused for an expired token the client refreshes once
  (shared between simultaneous requests) and repeats it, and on a page load it logs a returning visitor back in. The
  only thing kept in `localStorage` is a flag saying this browser had a login. This needs the page and the API on one
  origin, which the dev and preview proxies provide.
- **Map tiles** come from OpenFreeMap (no key needed). They are recoloured in `src/map/style.ts`.
- **The map needs a visible browser window.** MapLibre loads tiles from animation frames, which browsers pause for
  hidden windows.
