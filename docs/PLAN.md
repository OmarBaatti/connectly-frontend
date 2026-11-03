# Connectly frontend: plan

Vite + React + TypeScript. This repository is the client for the Connectly backend (Spring Boot, separate repository).
The backend is the one handed in for the exam; this client is the base of the product to be launched later.

## Decisions

| Area | Decision |
|---|---|
| Look | Dark first, then light. Light blue, translucent "glass" panels. Not a Skool look: only the map idea and the pin clustering are borrowed. |
| Language | English only (strings kept in one place so a translation is possible later). |
| Devices | Desktop first, then mobile (map plus bottom sheets). |
| Stack | React, TypeScript, Tailwind CSS 4 (shadcn/ui components added as needed), TanStack Query, React Router, Zustand for small client state. |
| Map | MapLibre GL with OpenFreeMap vector tiles (no key, 3D buildings when zoomed in). Globe projection is built into MapLibre, so it comes as a toggle later. |
| API | REST with typed models generated from the backend's OpenAPI description. GraphQL only for the global search box. |
| Sessions | Short access token plus refresh token (backend addition). |
| Realtime | WebSocket for chat and online status (backend addition). Polling is the fallback while that is not built. |
| Messages | Plain Unicode text with a timestamp; emojis supported. Replies, images and links come later. |
| Tests | Component tests (Vitest and Testing Library) and three end-to-end flows. |

## Screens and behaviour

- **Map (home).** Countries are shaded subtly and highlighted on hover. When the map is zoomed into a country its regions appear outlined, with a hover highlight. Pins are merged into a cluster bubble ("128") that splits as you zoom in; individual users show their avatar. Your own pin is highlighted. Buildings appear in 3D at high zoom.
- **Zone clicks.** Click a country: the country chat opens in the right drawer. Click a region: that region's chat. Clicking another region while a region chat is open moves to the new region's chat. Clicking the same zone again toggles country and region. A country without regions always opens the country chat. The ocean is not clickable (or opens the global chat; to be decided when we see it).
- **Right drawer (chat).** One chat at a time, like the clan chat and global chat in Clash of Clans. A button always brings you to the global chat.
- **Subjects menu (top right).** A round button. Clicking it expands a vertical column of circles underneath, each with an icon and the subject's name, like a radial menu laid out in a straight line. Default icons are provided; admins can upload one when creating a subject.
- **People panel (left).** Searchable list of users with filters: name, near me, in this zone, friends, online. A setting controls whether you appear in it. Clicking a person flies to their pin when their location is public.
- **Region statistics.** Users who only share their region have no pin. They are counted in the region panel (people, messages, and so on) instead.
- **Rest of the app.** Login and register with a short privacy explanation, direct messages, friends and requests, notifications, global search, own statistics, moderator console (reports, mute, ban), admin console (roles, subjects with icons), settings (profile, security, location and privacy, appearance, account export and deletion).

## Phases

Each phase ends with the app working, tests passing and a commit. The backend is extended only when a screen needs it.

**Done:** F0 (project, theme, login and register, map), F1 (refresh-token sessions, settings with profile, photo,
password, appearance, account and credits) and F2 (country and region zones with hover, click rules and breadcrumb) F4 (people on the map, location settings and a first-run dialog), F5 (the people panel with search and
filters, profile cards, online status and the two visibility switches) and F6 (the subjects menu: a round button
at the top right that opens a column of icon circles; admins manage subjects and their icons in Settings), F7 (a bell in the
top bar with a count of unread messages and waiting friend requests, opening an inbox panel with conversations,
friends and requests; a Message button on profile cards; private chats reuse the chat components and mark themselves
read when opened; the bell and lists are polled every 8 to 30 seconds until F10), F8 (a Stats panel with three tabs: the selected chat's messages per day over 7, 30 or 90 days and, for a country, its community size; the biggest countries, most active chats and people; and your own numbers; it needed no backend change because the stats endpoints already existed) F9 (a /moderation console for moderators and admins: the report queue with resolve, dismiss and delete, people search with mute, ban and unban, admins also change roles, mutes and bans lists, and overviews; a header link shows the open-report count; no backend change) F10 (a live WebSocket connection while logged in: new messages, private messages, friend requests and read marks arrive in about 100 ms instead of on the next poll; the app tells the server which chat is open, reconnects with a growing pause, and polling slows to a minute while the socket is up and returns to normal speed if it drops; online status still comes from polling the people list) F11 (Settings > Account: download all your data as one JSON file, and delete the account after typing the password again, with an explanation for admins who cannot; on phones the panels become sheets at the bottom, one at a time, and the top bar shrinks to icons) a redesign (solid panels docked to the sides of the map instead of floating glass windows: people, inbox and statistics on the left, the chat on the right, a solid top bar; glass only on small map controls; no thick rings on pins; the subjects menu can no longer cover the chat; a Back to the map and close button on Settings and Moderation; sheets on phones), interests (Settings > Interests, shown on profiles), combinable people filters (country, region, distance in km, interests, friends, online), pins grouped in the browser from one answer (no waiting on pan and zoom, refreshed at most every 15 seconds when the map moves), and replies in chats (a Reply action, a quote above the answer that jumps to the original) and F3 (the
chat drawer: messages, load older, post, edit, delete, reactions, report, and a Global chat button). F3 needed no
backend change: instead of an `after` parameter the newest page is fetched every 4 seconds and merged, which also
brings in edits, deletions and reactions that `after` would miss. WebSocket replaces the polling in F10. The map was also calmed: roads only from zoom 10, our own country and
region borders in both themes, glass controls, collapsed credit. The top bar is a placeholder that grows in F2 to F5
(global chat button, people search, subjects menu).

| Phase | Frontend | Backend additions |
|---|---|---|
| F0 | Project, theme, app shell, typed API client, login and register, empty map with buildings | CORS already allows 5173; none needed |
| F1 | Session handling (refresh), profile and avatar, settings skeleton | Refresh tokens |
| F2 | Zones on the map (countries, regions), hover and click, breadcrumb | Zones endpoint: countries and regions with their room ids; polygons from Natural Earth; region list aligned with Natural Earth |
| F3 | Chat drawer: messages, load older, post, edit, delete, reactions, report | None (polling the newest page); the WebSocket comes in F10 |
| F4 | Pins and clusters, your pin, location settings and onboarding | Map endpoint: users inside the visible area grouped by zoom |
| F5 | People list with search and filters, profile cards, online status | Public user directory; "show me in the list" setting; presence |
| F6 | Subjects menu | Subject icon (default icons plus upload) |
| F7 | Direct messages, friends, notifications | Unread and notification summary |
| F8 | Statistics views, region statistics | None expected |
| F9 | Moderator and admin consoles | None expected |
| F10 | Realtime over WebSocket, presence | Spring WebSocket with JWT on connect |
| F11 | Account export and deletion, mobile layout, polish | Account deletion and export |
| Later | Globe mode, light theme polish, replies and images in messages | |
