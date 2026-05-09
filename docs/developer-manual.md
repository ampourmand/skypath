# SkyPath, Developer Manual

This doc is for anyone picking up this project. It assumes you know JavaScript and basic web dev but haven't seen this codebase before.

---

## Architecture

SkyPath is plain HTML/JS/CSS with two Vercel serverless functions. No React, no build step.

```
Frontend (static HTML)
  └── fetches /api/flight   → calls Aviationstack, writes to Supabase
  └── fetches /api/recent   → reads from Supabase
```

All pages are `.html` files at the project root. `vercel.json` adds clean URLs for `/about` and `/flight`.

---

## How to Install

You need Node.js 20+, a Supabase project, and an Aviationstack key.

```bash
git clone https://github.com/YOUR_USERNAME/skypath.git
cd skypath
npm install
cp .env.example .env.local
```

Fill in `.env.local` with your credentials (see below). This file is gitignored, don't commit it.

---

## Environment Variables

```
AVIATIONSTACK_KEY=your_key_here
SUPABASE_URL=https://your-project-id.supabase.co
SUPABASE_ANON_KEY=your_anon_key_here
```

- `AVIATIONSTACK_KEY`, from aviationstack.com → Dashboard → API Access Key
- `SUPABASE_URL`, Supabase project → Settings → API → Project URL (just the base URL, no path)
- `SUPABASE_ANON_KEY`, Supabase project → Settings → API → anon public key

---

## Supabase Setup

Run this in the Supabase SQL Editor before starting the app:

```sql
create table recent_searches (
  id uuid default gen_random_uuid() primary key,
  flight_iata text not null,
  searched_at timestamp with time zone default now()
);
```

---

## How to Run Locally

```bash
npx vercel dev
```

First run will ask you to log in to Vercel and link a project, just follow the prompts. After that, the app runs at `http://localhost:3000`. The serverless functions in `/api` run locally too and read from `.env.local`.

---

## How to Run Tests

No automated tests. Manual checklist:

1. `npx vercel dev` → open `http://localhost:3000`
2. Search `AA1004` → arrival card appears, map marker placed at airport
3. Click "View Full Details" → `flight.html?iata=AA1004` loads with Chart.js chart
4. Visit `/about` → about page renders
5. Check Supabase Table Editor → `recent_searches` shows new rows
6. Reload home → chips appear under the search bar
7. Click a chip → re-triggers search

---

## API Reference

### `GET /api/flight?flight_iata=XX1234`

Proxies a call to Aviationstack and saves the search in Supabase.

| Param | Required | Notes |
|---|---|---|
| `flight_iata` | Yes | e.g. `AA1004`, `TK7` |

| Status | Meaning |
|---|---|
| 200 | Aviationstack JSON passed through |
| 400 | Missing `flight_iata` |
| 500 | `AVIATIONSTACK_KEY` not set |
| 502 | Aviationstack returned an error |

---

### `GET /api/recent`

Returns the 5 most recently searched flights from Supabase.

Always returns 200. Returns `[]` if the database is empty or unreachable.

```json
[
  { "flight_iata": "AA1004", "searched_at": "2026-04-14T14:32:00+00:00" },
  { "flight_iata": "TK7",    "searched_at": "2026-04-14T13:00:00+00:00" }
]
```

---

## File Structure

```
skypath/
├── api/
│   ├── flight.js          # Aviationstack proxy + Supabase write
│   └── recent.js          # Supabase read, last 5 searches
├── css/
│   └── style.css          # Map layout, card animations, chip styles
├── js/
│   ├── home.js            # Home page: map, search, arrival card, recent chips
│   └── flight-detail.js   # Detail page: Chart.js timeline, full data render
├── docs/
│   └── developer-manual.md  (this file)
├── index.html             # Page 1: Home (map + search)
├── about.html             # Page 2: About
├── flight.html            # Page 3: Flight Detail
├── .env.example           # Env var template
├── .gitignore
├── vercel.json            # Clean URL rewrites
├── package.json
└── README.md
```

---

## Key Dependencies

| Package | Where used | What it does |
|---|---|---|
| `@supabase/supabase-js` | api/flight.js, api/recent.js | Database client |
| Leaflet.js (CDN) | js/home.js | Interactive map |
| Chart.js (CDN) | js/flight-detail.js | Horizontal bar chart |
| Tailwind CSS (CDN) | All HTML files | Utility CSS |
| vercel (devDep) | CLI | Local dev server + deploy |

---

## Known Bugs

1. **Live position is always null**, Aviationstack free plan returns `"live": null`. The app geocodes the airport name instead using OpenStreetMap Nominatim, so the marker shows the airport location rather than live in-flight position.

2. **No auto-refresh**, Flight status doesn't update on its own. User has to search again.

3. **Chart times are UTC**, The timeline chart converts times to UTC minutes-from-midnight. Can be confusing for flights that cross timezones.

---

## Roadmap

- [ ] Auto-refresh for active flights
- [ ] Mobile-responsive layout
- [ ] User accounts with saved watchlists
- [ ] Push notifications for gate changes and delays
- [ ] Airport pages showing all arrivals/departures
