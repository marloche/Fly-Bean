# Fly-Bean

A personal flight PWA. It finds the best flights out of your home airports, checks them against price history, ranks them, and says whether Chase Ultimate Rewards points (Sapphire Preferred) help on each one.

A free Cloudflare Worker (`worker/`) does the searching through SerpApi's free plan and holds the key. The app works without it too: type in a cash price and it compares that with points. It never transfers points, books, or logs in anywhere.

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
- `more-airports.json`: every other airport with scheduled flights, from [OurAirports](https://ourairports.com/data/) (public domain). Rebuild it with `node scripts/airports.mjs path/to/airports.csv`.
- `airline-partners.json`: which Chase partners can book each airline, best known first. `estimates` names the partners whose chart or fare estimate holds for that airline. An airline that isn't listed counts as "no partner".
- `ranking.json`: weights, tiers and cutoffs for finds.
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

## Live prices

```
Saturdays, 4 AM Florida (5 AM in summer), one search per run
  1-3  deals search: weekend, one week, two weeks, from all home airports
  4-6  price check on the best finds without a current one (a check holds 3 days, unless the price moves)
```

- **Cap:** 240 searches a month, below SerpApi's 250. Searches by hand can only use what the weekly scans won't need: at least 210 a month. SerpApi's own counter is read too, and the lower number wins. Failed searches aren't counted.
- **Private:** the Worker gets routes, dates and home airports. The Chase balance and the points check stay on the device. The Worker address and passcode stay on the device and out of backups.
- **Price history:** every price seen is saved in D1. After 8 days with a sighting, Fly-Bean's own history for a route and trip length is used when Google's isn't there. It never earns Great or Unreal.
- **Endpoints**, all with `Authorization: Bearer <passcode>`: `GET /finds` and `GET /status` (no search), `POST /scan` `{step: 1-6}` (one search at most), `POST /route` (one search; two when flexible, which also returns the 8 cheapest dates), `PUT /homes` (no search).

### Set it up

You need free accounts at [serpapi.com](https://serpapi.com/) and [cloudflare.com](https://www.cloudflare.com/). In `worker/`:

```
npx wrangler login
npx wrangler d1 create fly-bean
```

Put the `database_id` it prints into `worker/wrangler.jsonc` (it isn't a secret). Then:

```
npx wrangler d1 migrations apply fly-bean --remote
npx wrangler deploy
npx wrangler secret put SERPAPI_KEY
npx wrangler secret put PASSCODE
```

The last two ask for the value without showing it. Make the passcode in a password manager, 16 characters or more. Never put either one in a file here or in a chat.

Then open Fly-Bean, Settings, Live prices, and enter the `https://fly-bean.<your-name>.workers.dev` address and the passcode.

### Limits

- Stops and flight time are for the way out. The way back would cost one more search each.
- Fares can be basic economy without bags.
- Flexible dates for a city with several airports look at its first airport's calendar, then price all of them on the best dates.
