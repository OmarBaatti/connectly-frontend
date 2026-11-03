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
| `npm run zones -- --backend <path>` | Rebuild the country and region shapes in `public/zones/` and the backend's region list (see below) |

Set `VITE_API_URL` to point the app at a backend on another address (for a production build).

## Structure

```
src/
  api/      typed REST client (generated schema, auth header, error shape)
  auth/     session store (token and user) and the login and register calls
  components/  shared pieces (header, avatar, buttons, form field, auth card)
  chat/     the chat drawer: messages, composer, reactions, polling and merging
  pins/     people on the map: grouping in the browser (supercluster), photos, your own pin
  subjects/ the subjects menu and icons (fixtures/ holds the real API response)
  staff/    the moderation console (/moderation): reports, people, mutes and bans, overview (fixtures/ holds real API responses)
  interests/ the user's own interests (Settings > Interests)
  layout/   phone layout: when the screen is narrow, which sheet gives way to which
  account/  the download of the user's own data (fixtures/ holds a real export)
  live/     the WebSocket client: reconnection, which chat is open, what each notice refreshes
  stats/    the statistics panel: bar chart, tiles and rankings (fixtures/ holds real API responses)
  social/   the bell and inbox panel: private conversations, friends, friend requests (fixtures/ holds real API responses)
  people/   the people panel: search, filters, profile cards, online dots (fixtures/ holds real API responses used by tests)
  location/ privacy modes, choosing a place, the first-run dialog
  map/      map view and the map style (blue palette, borders, 3D buildings)
  zones/    country and region zones: shapes, hover, click rules, breadcrumb
  pages/    one file per screen; settings/ holds one file per settings tab
  theme/    dark and light theme
scripts/    build-zones.mjs, which makes the map shapes and the matching backend region list
public/zones/   the generated shapes
```

## Map zones

The shapes in `public/zones/` (about 4 MB: one file of countries, one file per country for its regions, loaded when you
zoom into it) are built by `scripts/build-zones.mjs` from Natural Earth (public domain) and GeoNames (CC BY 4.0). The
same script writes the backend's `seed/regions.json`, so every drawn region has a chat room: regions are linked to
polygons by a code, first through the GeoNames code, then by name, then by position (the cities that fall inside).
For each country the script tries three ways of cutting Natural Earth and keeps the one that matches the backend's
regions; a country where none matches (Kenya, for instance) stays one zone. See the comment at the top of the script
and the backend's `docs/DESIGN.md`. Run it again only to change the data or the level of detail; it downloads the
sources into `.cache/` once.

**Clicking:** the first click in a country opens its chat. A click on a region of that country opens the region's
chat, moves between regions, and a second click on the same region goes back to the country. The ocean does nothing.

## Chat

The drawer on the right shows the chat of whatever is selected on the map (a country, a region, or the Global chat
button in the top bar). Messages are plain Unicode text up to 2,000 characters, shown exactly as typed (never as
markup). You can edit and delete your own messages, moderators and admins can delete anyone's, and you can react or
report someone else's. The newest page is fetched every 4 seconds and merged into what is shown (`chat/merge.ts`), so
new messages, edits, deletions and reactions all arrive the same way; older messages load on request and the view
keeps your place. A mute, a rate limit or any other refusal is shown under the box in words, with times in your own
time zone. Live push (WebSocket) replaces the polling in a later phase.

## People on the map and location

The map shows who is around: a photo for one person, a counted bubble for several close together (click it to zoom
in), and your own highlighted pin. The server groups the people for the visible area and zoom, so the browser only
gets a few hundred pins whatever the number of users (`pins/`). Only people who chose "Show me on the map" appear, at
a point moved 5 to 10 km from where they are; nobody's real position is ever sent.

Where you are is set in Settings, Location (`location/`): choose one of three modes, then give a position from the
browser or by clicking the map. A new user sees the same choice once in a dialog on the map and can skip it, which
leaves them anonymous. The server allows a position to change once a day and says so when it refuses.

## People

The People button opens a panel on the left: a list you can search by name and filter (All, Near me, In the selected
country or region, Friends, Online), with a green dot for people who are online, and a card for each person with a way to
send a friend request and to show them on the map. A pin on the map opens the same card. Two switches in Settings,
Location decide whether you appear in the list and whether others see you online.

`people/fixtures/` holds responses captured from the real backend. Tests replay them because a hand-written test answer
leaves out the `null` fields the server really sends; that is how a crash on a null distance once got past the tests.

## Subjects

The round button at the top right opens a column of circles, one per subject, each with its icon and name; choosing one
opens that subject's chat in the drawer (the drawer sits beside the column). A subject's icon is an uploaded image, else
its default emoji, else its first letter. Admins get a Subjects tab in Settings to create subjects (name, description,
emoji, optional image in one step), edit them, replace or remove the image, and delete them.

## Notes

- **Sessions.** The access token (15 minutes) lives only in memory. The long-lived part is a refresh token in an
  `HttpOnly` cookie that scripts cannot read. When a request is refused for an expired token the client refreshes once
  (shared between simultaneous requests) and repeats it, and on every page load it logs a returning visitor back in
  from the cookie. The page stores nothing about the login itself, so it is found again on any address of the same site
  (the dev server on 5173, the preview on 4173) and after site data is cleared, as long as the cookie lives (30 days).
  This needs the page and the API on one origin, which the dev and preview proxies provide.
- **Map tiles** come from OpenFreeMap (no key needed). They are recoloured in `src/map/style.ts`.
- **The map needs a visible browser window.** MapLibre loads tiles from animation frames, which browsers pause for
  hidden windows.
