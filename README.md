# narrative-radar-atlas

NarrativeRadar — a Solana long-tail narrative breadth, velocity and on-chain confirmation atlas.
It scores the five tracked Solana narrative sectors (`solana-depin`, `solana-ai`, `solana-rwa`,
`solana-gaming`, `solana-memes`) with three original long-tail metrics plus a composite:

| Metric                        | What it answers                                                                                                                               |
| ----------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| **Tail Breadth Index (TBI)**  | Is the whole sub-$100M tail rotating, or is one large cap carrying the sector? `clamp01(tailBreadthRatio × (1 − 0.5 × largeCapAdvanceRatio))` |
| **Turnover Velocity Z-Score** | How unusual is `volume24h / marketCap` against the cross-sector baseline, in standard deviations?                                             |
| **On-Chain Confirmation**     | Does the CoinGecko volume spike show up in Solana `getSignaturesForAddress` activity? `ONCHAIN_CONFIRMED` / `MIXED` / `CEX_ONLY_DIVERGENCE`   |
| **Narrative Momentum Score**  | 0-100 composite: 40% breadth, 35% velocity, 25% confirmation                                                                                  |

Rationale and trade-offs: `docs/adr/002-tail-breadth-and-onchain-confirmation.md`.

## For judges — Long Tail (Superteam × CoinGecko), Analytics, Data & Media track

- **What:** a narrative atlas over five Solana sector baskets (DePIN, AI, RWA, Gaming,
  Memes) scoring each with a Tail Breadth Index, a turnover-velocity z-score, an on-chain
  confirmation check against Solana activity, and a 0–100 composite — exportable as a
  Markdown brief or X thread.
- **Who for:** analysts, researchers and media builders who need to tell a broad tail
  rotation from one large cap carrying a sector, and a real volume spike from a CEX-only one.
- **Why Solana + CoinGecko:** CoinGecko categories/markets/trending supply the sector
  breadth and velocity inputs; Solana `getSignaturesForAddress` samples confirm (or refuse
  to confirm) that the spike exists on-chain. Neither half alone answers the question.
- **Try it (no key needed):** `Copy-Item .env.example .env` in PowerShell
  (`cp .env.example .env` on POSIX; fixture mode needs no edits), run `pnpm run setup`, then
  `pnpm run build`, start the API with
  `node --env-file=.env apps/api/dist/index.js`, then
  `pnpm --filter @narrative-radar/web dev` and open <http://localhost:5173>. Live
  CoinGecko shapes (categories, markets, trending) were re-verified keyless on 2026-12-09 —
  one drift found and fixed: the DePIN category id is `depin`. Since 2026-12-15 live mode also
  runs **with no key** (`APP_COINGECKO_API_TIER=public`), filters every sector to coins with a
  Solana mint, and takes those mints from CoinGecko for on-chain confirmation; a keyless live run
  returned `onChainConfirmationAvailable: true` (see "Live mode without a key" below). Keyed
  demo/pro live mode is still unverified — it needs a CoinGecko Demo key.
- **Demo:** shot-by-shot script in [docs/DEMO_SCRIPT.md](docs/DEMO_SCRIPT.md); submission
  checklist in [SUBMISSION.md](SUBMISSION.md). Deadline 2026-12-15 23:59:59 UTC.

## How Coingecko API is used

CoinGecko supplies every market input. Calls run server-side in `apps/api`
(`infrastructure/coingeckoCategories.ts`); no key reaches the browser.

| Endpoint                                        | What NarrativeRadar does with it                                                                                                                                                                                         |
| ----------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `GET /coins/list?include_platform=true`         | Live mode keeps only coins CoinGecko lists **with a Solana mint** (6,879 of 20,829 coins on 2026-12-15), and takes each coin's SPL mint from the same list for on-chain sampling. Cached for 6 hours.                    |
| `GET /coins/markets?category={id}&per_page=250` | The tail-token universe per sector (DePIN, AI, RWA, Gaming, Memes): market cap, 24 h volume and 24 h change. These feed the Tail Breadth Index and, summed over the Solana-listed coins, the sector's turnover velocity. |
| `GET /coins/categories`                         | Confirms each tracked category exists (a missing one is logged and skipped).                                                                                                                                             |
| `GET /search/trending`                          | Marks trending symbols inside each sector.                                                                                                                                                                               |

CoinGecko's DePIN, AI, RWA and Gaming categories span every chain, so live mode sizes each
sector from its Solana-listed coins only, instead of the cross-chain category total.
**Data by CoinGecko** is on every screen, every JSON payload and every exported brief and thread.

## How Solana is used

- **On-chain confirmation** (`infrastructure/solanaActivityRpc.ts`): `getSignaturesForAddress`
  on up to three SPL mints per sector compares transactions in the last hour with the hour
  before. A volume spike that also shows up on chain is `ONCHAIN_CONFIRMED`; volume without
  on-chain activity is `CEX_ONLY_DIVERGENCE`; no evidence is `MIXED`, and the API says so instead
  of claiming confirmation.
- Mints come from CoinGecko's platform list (live) or an operator registry. Sampling is one mint
  at a time, because public RPC endpoints rate-limit bursts.

## Screenshots

| Fixture: matrix and TBI-vs-velocity scatter                     | Fixture: CEX-only divergence filter                             |
| --------------------------------------------------------------- | --------------------------------------------------------------- |
| ![Matrix](docs/screenshots/01-narrative-matrix-and-scatter.png) | ![CEX-only](docs/screenshots/02-cex-only-divergence-filter.png) |
| **Fixture: Markdown brief export**                              | **Live, keyless CoinGecko + Solana mainnet (2026-12-15)**       |
| ![Brief](docs/screenshots/03-markdown-brief-export.png)         | ![Live](docs/screenshots/05-live-keyless-solana-only.png)       |

More: [X thread export](docs/screenshots/04-x-thread-export.png).

## Live mode without a key (verified 2026-12-15)

After `pnpm run setup` and `pnpm run build`:

```powershell
$env:APP_DATA_MODE="live"; $env:APP_COINGECKO_API_TIER="public"
$env:APP_SOLANA_RPC_URL="https://api.mainnet-beta.solana.com"
node apps/api/dist/index.js                 # terminal 1 (no .env needed)
pnpm --filter @narrative-radar/web dev      # terminal 2: http://localhost:5173
```

The keyless host is rate limited, so requests are spaced 4 seconds apart and the first load takes
about 75 seconds. Observed on 2026-12-15 (raw JSON in
[docs/evidence/live-keyless-2026-12-15/](docs/evidence/live-keyless-2026-12-15/)):
`onChainConfirmationAvailable: true`; Solana Memes ranked first (momentum 62.1, turnover z 2.25,
`ONCHAIN_CONFIRMED`, 40 of 246 tail tokens advancing). The live screenshot is a refresh about three minutes later
(momentum 62.4, z 2.26, 41 of 246), which shows the numbers move with the market. Live mode on public endpoints is
best-effort: a second run minutes later failed with a Solana RPC 429 and returned an error rather
than guessing. For reliable live use, set a free CoinGecko Demo key and a dedicated RPC URL. The
fixture mode is the dependable judge path.

## Built during the hackathon

This is a new project written for Long Tail from 1 Dec 2026. It is not an existing product with
a new feature.

## Contents

- [For judges — Long Tail (Superteam × CoinGecko), Analytics, Data & Media track](#for-judges--long-tail-superteam--coingecko-analytics-data--media-track)
- [How Coingecko API is used](#how-coingecko-api-is-used)
- [How Solana is used](#how-solana-is-used)
- [Screenshots](#screenshots)
- [Live mode without a key (verified 2026-12-15)](#live-mode-without-a-key-verified-2026-12-15)
- [Built during the hackathon](#built-during-the-hackathon)
- [Layout](#layout)
- [Quickstart](#quickstart)
- [Data modes](#data-modes)
- [API](#api)
- [Tests](#tests)
- [Attribution](#attribution)

## Layout

- `packages/core` (`@narrative-radar/core`) — pure, deterministic scoring and brief rendering:
  no I/O, no `process.env`, one barrel (`packages/core/src/index.ts`).
- `apps/api` (`@narrative-radar/api`) — Express 5 HTTP server plus the CoinGecko v3 and Solana RPC
  adapters. Every JSON payload carries `attribution: "Data by CoinGecko"` and
  `attributionUrl: "https://www.coingecko.com"`.
- `apps/web` (`@narrative-radar/web`) — React 19 + Vite UI: sortable matrix, TBI-vs-velocity SVG
  scatter, confirmation filter pills, one-click Markdown brief / X thread export, and the mandatory
  `Data by CoinGecko` badge.

## Quickstart

```powershell
pnpm run setup    # install workspace dependencies
pnpm run build    # compile packages/core, then apps/api, then apps/web
pnpm run lint     # eslint + tsc --noEmit per package, prettier --check at root
pnpm run test     # vitest per package
pnpm run format   # prettier --write .
pnpm run dev      # apps/api with reload on APP_PORT (default 3001)
```

Verify order matters: run `setup` → `build` → `lint` → `test`. `apps/api` type-checks and tests
against `packages/core/dist`, so nothing downstream works until `build` has run.

### Run the dashboard locally

The server reads real environment variables only: nothing loads `.env` for you, and `pnpm run dev`
(`tsx watch`) does not either. Use Node's built-in loader against the built server:

```powershell
Copy-Item .env.example .env                   # fixture mode needs no edits
pnpm run build
node --env-file=.env apps/api/dist/index.js  # terminal 1: API on APP_PORT (default 3001)
pnpm --filter @narrative-radar/web dev        # terminal 2: dashboard, proxies /api and /health
```

(PowerShell forms above; on POSIX shells use `cp .env.example .env` instead of `Copy-Item`.)

The API sends no CORS headers, so the browser has to reach it same-origin. `apps/web/vite.config.ts`
proxies `/api` and `/health` to `http://127.0.0.1:<APP_PORT>` (`$env:APP_PORT` in PowerShell;
default 3001) for both `vite` and
`vite preview`, reading the same `APP_PORT` env var as the API server. If you run the API on a
non-default port, set the same `APP_PORT` in the shell that starts the web server too — e.g.
PowerShell `$env:APP_PORT="4781"` (POSIX: `APP_PORT=4781`) before
`pnpm --filter @narrative-radar/web dev`. No config edit is needed; verified end-to-end at
`APP_PORT=4781` on 2026-12-09.

## Data modes

`APP_DATA_MODE=fixture` (default) serves the bundled five-sector demo portfolio: fixed market
caps, volumes, tail token price changes and fixed Solana transaction samples — a broad tail rotation
with on-chain confirmation (`solana-ai`), a CEX-only divergence (`solana-memes`), single large-cap
dominance (`solana-rwa`), a cooling sector (`solana-gaming`) and a mid-cycle sector (`solana-depin`).
No network access is needed and `APP_COINGECKO_API_KEY` may stay empty.

`APP_DATA_MODE=live` talks to CoinGecko v3 `/coins/list?include_platform=true`, `/coins/categories`,
`/coins/markets` and `/search/trending` (no key header on the `public` tier, Demo or Pro header
otherwise; 429 retry and a 60s cache) and to `APP_SOLANA_RPC_URL` for `getSignaturesForAddress`
samples. On the `demo` and `pro` tiers live mode requires `APP_COINGECKO_API_KEY`: `loadConfig`
throws `ConfigError` at startup when it is missing; the `public` tier needs no key.

Live-mode notes. The first bullet below is the 2026-12-09 state and is **superseded (updated
2026-12-15)**: `app.ts` now sets `solanaOnly: true`, so each sector keeps only coins CoinGecko lists
with a Solana mint, and up to three of those mints per sector are sampled on chain. A keyless live
run on 2026-12-15 returned `onChainConfirmationAvailable: true`. `HUMAN_WORK_LIST.md` items 2 and 3
are no longer needed for basic live confirmation; an operator registry still overrides CoinGecko's
mint for a coin id.

- **(Superseded 2026-12-15, kept for history.) On-chain confirmation is unavailable in live mode until a mint registry exists.** `app.ts` gives
  `CoinGeckoCategories` no coin id to SPL mint map, so no `getSignaturesForAddress` call is made and
  every live sector is classified `MIXED` (no evidence). The API says so explicitly: every
  `/api/v1/narratives`, `/api/v1/narratives/:slug` and `/api/v1/briefs/export` payload carries
  `onChainConfirmationAvailable: false` plus an `onChainConfirmationNote`, the dashboard shows an
  "On-chain confirmation unavailable" notice, and exported briefs and threads state it instead of
  claiming that on-chain activity agrees with CoinGecko volume. The sampler (`SolanaActivityRpc`)
  is implemented and unit tested with a fake `Connection`; the fixture mode shows the full
  confirmed / divergence flow. To enable it a human must add (1) a curated mainnet CoinGecko coin
  id to SPL mint registry per sector and (2) a mainnet `APP_SOLANA_RPC_URL`; the exact steps are
  in `HUMAN_WORK_LIST.md` items 2 and 3. The registry is deliberately not built here.
- **Zero signatures are never divergence.** A sample set with no signature in either window (zero
  current and zero baseline, for example mainnet mints read on the default devnet RPC) is treated
  as no evidence: the sector is `MIXED` and `onChainConfirmationAvailable` is `false` when no
  sector has any signature. `CEX_ONLY_DIVERGENCE` needs real, flat on-chain activity.
- **(Superseded 2026-12-15 by the Solana-only filter, kept for history.) Sector scope follows CoinGecko categories, not the Solana chain.** `CATEGORY_IDS` in
  `apps/api/src/infrastructure/coingeckoCategories.ts` maps each sector to one CoinGecko category;
  only `solana-memes` uses a Solana-named category, the other four ids are general category ids
  and may include non-Solana tokens. All five ids were re-verified against the live
  `/coins/categories` on 2026-12-09: four matched, and `solana-depin` was corrected to the live
  id `depin` (the previously configured longer slug is absent from the live list, which would
  have silently dropped the sector); a regression test drives the adapter with the recorded
  live shape in `apps/api/tests/fixtures/live/cg-categories.json`.

`.env.example` lists every variable the code reads with a safe default; `.env` is gitignored and no
secret has a default in code. The browser bundle reads only `VITE_API_BASE_URL` — no CoinGecko or
Solana credential ever reaches the client.

## API

| Route                                     | Purpose                                                                                                                         |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| `GET /health`                             | Liveness, active data mode and uptime                                                                                           |
| `GET /api/v1/narratives?confirmation=ALL` | Momentum-sorted scores; optional `ONCHAIN_CONFIRMED`, `MIXED`, `CEX_ONLY_DIVERGENCE` filter                                     |
| `GET /api/v1/narratives/:slug`            | One scored narrative (`404` outside the tracked set)                                                                            |
| `POST /api/v1/briefs/export`              | `{"format":"markdown"}` returns the Markdown newsletter brief; `{"format":"thread"}` returns numbered X posts (≤280 characters) |

Every response repeats the CoinGecko attribution, and the Markdown brief carries a methodology summary,
an anomaly table and a `Data by CoinGecko` footer linking to <https://www.coingecko.com>.
The narrative list, the single-narrative lookup and the brief export also return
`onChainConfirmationAvailable` (boolean) and `onChainConfirmationNote` (string or `null`):
`false` means no Solana signatures were sampled, so every sector reads `MIXED` (no evidence).

## Tests

- `packages/core/src/velocityScorer.test.ts` — one large cap advancing with a flat tail yields a low
  TBI; a high volume spike with flat Solana RPC counts flags `CEX_ONLY_DIVERGENCE`; zero current and
  zero baseline signatures are no evidence (`MIXED`), never divergence.
- `packages/core/src/briefPublisher.test.ts` — methodology summary, anomaly table and attribution,
  plus the unavailable on-chain wording.
- `apps/api/src/domain/radarService.test.ts` — `RadarService` with stub ports: 0/0 samples, the
  availability flag, real accelerating and flat signatures, brief wording.
- `apps/api/tests/integration/api.test.ts` — boots `createApp()` on port 0 and covers the routes,
  the `ConfigError`, the live-mode on-chain unavailable flag, and static compliance (env docs,
  gitignore, no key in `apps/web/src`).
- `apps/api/src/infrastructure/solanaActivityRpc.test.ts` — `getSignaturesForAddress` window
  bucketing, invalid mint and RPC failure handling, against a fake `Connection`.
- `apps/web/src/features/*/**.test.ts(x)` — matrix rendering, filter pills, the on-chain
  unavailable notice and its decoder, brief export, attribution badge.

`HUMAN_WORK_LIST.md` lists what still needs a human (CoinGecko key, mint registry, live-mode
verification). Decisions live in `docs/adr/`; the annotated tree is `TREE.md`.

## Attribution

Market data is provided by CoinGecko via the API server only. Anything rendered from these scores must
keep the visible `Data by CoinGecko` badge and its link.
