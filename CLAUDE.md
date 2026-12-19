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

- [src/utils/albumsCsv.js](src/utils/albumsCsv.js) parses and validates. Columns are positional: artist, title, year, month, cover link, copyright, itunes_link (the last three are optional). The header row is optional, and the delimiter (`,`, `;` or tab) is detected.
- [src/utils/importAlbum.js](src/utils/importAlbum.js) adds one album. The browser downloads the cover and uploads it like a hand-picked file, so the cover's host must allow CORS.
- Albums are sent one at a time, because each request opens its own database and FTP connections on the server.
- The server stores the cover before adding the album: first through cPanel's HTTPS API, then over FTP. If both fail, it answers `Error uploading file: …` within about 40 s and adds nothing. The client waits 60 s and must stay the longer of the two.
- A request with no usable answer is marked `unknown` and is not offered for retry, since the album may have been added. The server has no duplicate check.

## Backend

The API is not in this repo. It is the Express app in the separate `chi-versel` repo (`index.js`), deployed to https://chi247.vercel.app. It stores albums in MySQL and covers on the host behind `https://chi247.me/albums-covers/`. URLs are set in [src/config.js](src/config.js):

- `serverUrl` (`/api/albums`) — `list` and `delete`. Called through [src/request.js](src/request.js), which posts `application/x-www-form-urlencoded`.
- `serverUrlNew` (`/api/albums-new`) — `add` and `edit`. Called with **superagent** as `multipart/form-data` so a cover file can be attached.
- `imgUrl` — prefix for the `cover` filename returned by the API.

Contract details:

- The `action` field selects the operation. Success is `{ ok: true, ... }`. Failures the API handles itself are `{ error }` with HTTP 200, so check the body and not just the status.
- `add` and `edit` must send every text field, even when empty: the server calls string methods on each one.
- `add`, `edit` and `delete` need `pass`, a single shared edit password checked on the server.
- Vercel limits request bodies to 4.5 MB, which caps the cover size.

### Deployment

The production build is committed to the `albums/` folder of `chi-versel` and served at `/albums/`, so asset URLs must be relative: build with `PUBLIC_URL=.`. Vercel deploys when `chi-versel` is pushed.

## Conventions and gotchas

- **Default year is last year**, not current: `Layout.js` initializes `year` to `d.getFullYear() - 1`. Don't "fix" this without checking — it's intentional for browsing the previous year's catalog by default.
- **`year` and `month` are strings.** `month` is 2 characters (`"01"`–`"12"`); `"00"` means all months and year `"0"` means all years, in the list filter only. Normalize months with `pad2` from [src/utils/months.js](src/utils/months.js).
- `MonthYearField` in [DatePicker.js](src/components/DatePicker/DatePicker.js) offers the "all" choices unless `allowAllMonths`, `allowAllYears` and `allowAllTime` are `false`. The album form turns them off because an album needs a specific date.
