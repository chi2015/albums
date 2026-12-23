# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

- `npm start` — run the CRA dev server at http://localhost:3000. **It talks to the production API** (see Backend), so adding, editing, importing or deleting albums there changes the live catalog.
- `npm run build` — production bundle into `build/`.
- `npm test` — Jest in CRA watch mode; `CI=true npm test` runs once. The only specs so far are for the CSV parser ([src/utils/albumsCsv.test.js](src/utils/albumsCsv.test.js)).

`react-scripts` 3.2 uses webpack 4, which fails on Node 17+ unless `NODE_OPTIONS=--openssl-legacy-provider` is set. Node 16 works as is.

There is no lint script; CRA runs the `react-app` ESLint config during `start`/`build`. `CI=true npm run build` turns warnings into errors and currently fails on an unused import in `AlbumsTable.js`.

## Architecture

### Frontend (React 16, Create React App)

- Entry [src/index.js](src/index.js) renders a single `<Layout/>` — there is no router.
- [src/components/Layout/Layout.js](src/components/Layout/Layout.js) is the application's state container. It owns `year`, `month`, the `albums` list, the selected row, the open state of both drawers and the error `Modal`.
- **Refresh mechanism:** the list-loading effect fetches whenever `loading` is true, and a separate effect sets `loading` when `year` or `month` change. After a change to the catalog, `reload(date)` either moves the filter to `date` (which triggers the load) or sets `loading` directly. A response that arrives after the date has changed is ignored.
- Children are coordinated through callback props from `Layout`:
  - [Header](src/components/Layout/Header.js) has the date filter, **Import CSV** and **Add album**.
  - [Content](src/components/Layout/Content.js) switches between the loading, empty and [AlbumsTable](src/components/AlbumsTable/AlbumsTable.js) states. The table does search, sorting, pagination and column hiding on the client; clicking a row opens it for editing.
  - [AlbumDrawer](src/components/AlbumDrawer/AlbumDrawer.js) handles add, edit (`mode` prop) and delete, and calls `onSaved` on success.
  - [ImportDrawer](src/components/ImportDrawer/ImportDrawer.js) handles CSV import and calls `onImported` with a date that shows all imported albums, or `null` if they span several years.
- Shared UI lives in [src/components/common/](src/components/common/). `Drawer.js` holds the styled building blocks used by both drawers.

### Styling

Styling is **glamorous** (CSS-in-JS). Take colors, type, radii, shadows, breakpoints and z-indexes from [src/styles/tokens.js](src/styles/tokens.js) instead of hard-coding them. Global resets are installed by [src/styles/global.js](src/styles/global.js) through `glamor`. Fonts are loaded from Google Fonts in [public/index.html](public/index.html).

glamorous 4 forwards DOM refs through `innerRef`, not `ref`. `TextField` and `IconButton` wrap this and accept a normal `ref`.

### CSV import

- [src/utils/albumsCsv.js](src/utils/albumsCsv.js) parses and validates. Columns are positional: artist, title, year, month, copyright, itunes_link (the last two are optional). A cover column from the old format is ignored if the header names it. The header row is optional, and the delimiter (`,`, `;` or tab) is detected.
- [src/utils/importAlbum.js](src/utils/importAlbum.js) adds one album.
- Albums are sent one at a time, because each request opens its own database connection on the server.
- A request with no usable answer is marked `unknown` and is not offered for retry, since the album may have been added. The server has no duplicate check.

## Backend

The API is not in this repo. It is the Express app in the separate `chi-versel` repo (`index.js`), deployed to https://chi247.vercel.app. It stores albums in MySQL. URLs are set in [src/config.js](src/config.js):

- `serverUrl` (`/api/albums`) — `list` and `delete`. Called through [src/request.js](src/request.js), which posts `application/x-www-form-urlencoded`.
- `serverUrlNew` (`/api/albums-new`) — `add` and `edit`. Called with **superagent** as `multipart/form-data`, which is what the endpoint parses.

Contract details:

- The `action` field selects the operation. Success is `{ ok: true, ... }`. Failures the API handles itself are `{ error }` with HTTP 200, so check the body and not just the status.
- `add` and `edit` must send every text field, even when empty: the server calls string methods on each one.
- `add`, `edit` and `delete` need `pass`, a single shared edit password checked on the server.
- Albums have no covers in the app. The `cover` column still exists: `add` writes `NULL`, `edit` leaves it alone, and `list` does not return it.

### Deployment

The production build is committed to the `albums/` folder of `chi-versel` and served at `/albums/`, so asset URLs must be relative: build with `PUBLIC_URL=.`. Vercel deploys when `chi-versel` is pushed.

## Conventions and gotchas

- **Default year is last year**, not current: `Layout.js` initializes `year` to `d.getFullYear() - 1`. Don't "fix" this without checking — it's intentional for browsing the previous year's catalog by default.
- **`year` and `month` are strings.** `month` is 2 characters (`"01"`–`"12"`); `"00"` means all months and year `"0"` means all years, in the list filter only. Normalize months with `pad2` from [src/utils/months.js](src/utils/months.js).
- `MonthYearField` in [DatePicker.js](src/components/DatePicker/DatePicker.js) offers the "all" choices unless `allowAllMonths`, `allowAllYears` and `allowAllTime` are `false`. The album form turns them off because an album needs a specific date.

## Versioning

Every change that reaches users bumps the app version (`MAJOR.MINOR.PATCH`). Pick the level by the size of the change:

- **Patch** — third number, e.g. `1.4.2` → `1.4.3`. Small changes: bug fixes, text or style tweaks, small UI adjustments, refactors, dependency updates.
- **Minor** — second number, patch resets: `1.4.2` → `1.5.0`. Bigger changes: a new feature, screen, mode or option, or a noticeable change in behaviour.
- **Major** — first number, the others reset: `1.4.2` → `2.0.0`. Only for huge changes: a rewrite, a complete redesign, or a change that breaks saved data or file formats. Ask the user before a major bump.

Rules:

- Bump with `npm version patch|minor|major --no-git-tag-version`. It updates `package.json` and `package-lock.json` (both the top-level `version` and `packages[""].version`) together. Don't edit the numbers by hand, and don't let the two files disagree.
- Bump once per task, at the end, at the highest level the task reached. If this task already bumped the version, don't bump again for follow-up fixes in the same task.
- No bump for changes that don't touch the built app: `CLAUDE.md`, `README.md`, comments, tooling-only config.
- The version is shown in the header subtitle (`vX.Y.Z`, in `src/components/Layout/Header.js`). It comes from `process.env.REACT_APP_VERSION`, which `.env` sets to `$npm_package_version`, so it is only filled in when the app runs through `npm start` / `npm run build`. Never hard-code the number anywhere else.
- Mention the new version in the commit message and in the summary to the user.
