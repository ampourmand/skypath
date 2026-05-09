# SkyPath ✈

A flight tracker web app built for INST 377. Type a flight number, see it on a map, get the gate and delay info.

**Live Vercel app:** https://skypath-nu.vercel.app/

---

## Description

SkyPath lets you look up any flight by IATA code (like AA1004 or TK7) and see:
- A marker on the map at the airport location
- A card with gate, terminal, delay, and estimated times
- A full detail page with a Chart.js timeline of scheduled vs actual times

Recent searches are saved in Supabase and shown as chips under the search bar so you don't have to retype.

---

## Target Browsers

Tested on modern desktop browsers:

| Browser | Version |
|---|---|
| Google Chrome | 120+ |
| Mozilla Firefox | 120+ |
| Apple Safari | 17+ |
| Microsoft Edge | 120+ |

Mobile isn't fully supported, the map layout is built for desktop.

---

## Developer Manual

See [docs/developer-manual.md](docs/developer-manual.md) for the full standalone version.

---

---

# Developer Manual

The audience for this section is future developers taking over SkyPath. It assumes JavaScript and Node.js knowledge but no prior knowledge of this codebase.

## How to Install

You'll need Node.js 20+, a Supabase project, and an Aviationstack API key (free plan works).

```bash
git clone https://github.com/YOUR_USERNAME/skypath.git
cd skypath
npm install
cp .env.example .env.local
# fill in your credentials in .env.local
```

---

## How to Run

```bash
npx vercel dev
```

Opens at `http://localhost:3000`. The first time it runs, Vercel CLI will ask you to log in and link a project.

---

## How to Run Tests

No automated tests. Manual checklist:

1. `npx vercel dev` → go to `http://localhost:3000`
2. Search `AA1004` → map marker appears, arrival card slides up
3. Click "View Full Details" → flight.html loads with Chart.js timeline
4. Visit `http://localhost:3000/about` → about page loads
5. Check Supabase → Table Editor → `recent_searches` has new rows
6. Reload home page → chips appear for recent searches

---

## API Documentation

### `GET /api/flight?flight_iata=AA1004`

Calls Aviationstack and saves the search to Supabase.

**Parameters:**

| Param | Required | Example |
|---|---|---|
| `flight_iata` | Yes | `AA1004` |

**Success (200):**

```json
{
  "data": [{
    "flight_date": "2026-04-14",
    "flight_status": "landed",
    "departure": { "airport": "Raleigh-Durham International Airport", "iata": "RDU", "gate": "C23" },
    "arrival": { "airport": "Charlotte Douglas", "iata": "CLT", "baggage": "3" },
    "airline": { "name": "American Airlines" },
    "flight": { "iata": "AA1004" },
    "live": null
  }]
}
```

**Errors:**

| Status | Reason |
|---|---|
| 400 | Missing `flight_iata` param |
| 500 | `AVIATIONSTACK_KEY` env var not set |
| 502 | Aviationstack returned an error |

---

### `GET /api/recent`

Returns the 5 most recent searches from Supabase. Always returns 200.

```json
[
  { "flight_iata": "AA1004", "searched_at": "2026-04-14T14:32:00+00:00" },
  { "flight_iata": "TK7",    "searched_at": "2026-04-14T13:00:00+00:00" }
]
```

Returns `[]` if the database is empty or unreachable.

---

## Known Bugs

1. **Live coordinates are always null**, Aviationstack free plan returns `"live": null` for all flights. The app shows the airport location on the map instead of a live in-flight position.

2. **No auto-refresh**, Flight status doesn't update automatically. You have to search again.

3. **Chart times are UTC**, The timeline chart converts all times to UTC minutes. Can be confusing for international flights.

---

## Roadmap

- [ ] Auto-refresh for active flights (poll every 60 seconds)
- [ ] Mobile-responsive layout
- [ ] User accounts with saved flight watchlists
- [ ] Push notifications for gate changes / delays
- [ ] Airport detail pages (all arrivals/departures for an airport)
