# Fly-Bean

A personal flight PWA: for a trip, is it better to pay cash or use Chase Ultimate Rewards points (Sapphire Preferred)? Fly-Bean ranks the Chase Travel portal and the airline transfer partners by cents per point, shows matching sweet spots, and checks your balance.

Phase A (this version) works from a cash price you type in from Google Flights. Nothing leaves the device. It never transfers points, books, or logs in anywhere.

## Run it

```
npm install
npm run dev      # local dev server (no service worker)
npm test         # Vitest unit tests for src/logic, no network calls
npm run build    # icons, type-check, production build in dist/
npm run preview  # serve the built app
```

## How the numbers work

```
cpp            = (cash cents - award tax cents) / Chase points      (cents per point)
portal points  = cash / base rate (1.0 cents), or / the Points Boost you type in
fare-based     = Southwest, JetBlue: (cash - taxes) / typical value, rounded up to 100
distance chart = Aeroplan, British Airways: one-way price by nonstop distance, x2 for round trip
transfer       = miles / (ratio x (1 + bonus)), rounded up to 1,000-point steps
```

Anything else (United, Flying Blue, Virgin Atlantic, international routes, premium cabins) goes in "Check these too": look up the miles, type them in, and they join the ranking.

## Updating the data

All program facts live in `src/data/`, not in the logic:

- `program-facts.json`: partners, ratios, portal value, thresholds, and per-route pricing. Each estimate has a `source` and a `verified` date. Route keys are two zones sorted A–Z, like `EU-NA`.
- `sweet-spots.json`: the rules shown on Compare and Sweet spots. Each needs `source` and `verified`; add `validUntil` for monthly promos so they drop off by themselves.
- `airports.json`: `[code, city, country, lat, lon, zone, aliases]`. Zones: NA, PAC, CAR, SA, EU, ME, ASIA, OCE. `aliases` is one string of extra search words, like `"disney world universal florida"` for MCO.
- `cities.json`: city groups that search all their airports at once, like NYC = JFK, LGA, EWR. Each code must be a real airport in `airports.json`.

`npm test` checks the files: canonical route keys, sources and dates present, bands in order, no duplicate airports, city groups point at real airports.

## Known limits

- Award prices are estimates from charts and typical values. Always check seats on the airline site before transferring: transfers can't be undone.
- Points Boost offers can't be read by any API; type one in when Chase Travel shows it.
- Cathay Pacific and Qantas were reported as new partners on 2026-11-18 but weren't on chase.com's list on 2026-12-15. Emirates isn't listed there either and is left out.
- The airport list covers about 120 airports. Search finds them by city, airport name, code, country or alias. A code that isn't listed can still be used: the picker offers "Use code XYZ", and it gets the portal row and typed-in prices.
- Dark theme only for now.
- The Gaegu title font is bundled in `src/fonts/` (latin subset, SIL Open Font License, see `src/fonts/OFL.txt`). Numbers always use the system font.

## Phase B (planned)

Live cash search through SerpApi's free plan, behind a free Cloudflare Worker that holds the key, plus a ±3-day price calendar.
