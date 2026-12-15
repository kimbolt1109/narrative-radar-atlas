# HUMAN_WORK_LIST

> Wave-12 accuracy sweep (2026-12-09): linked paths / env parity / placeholders / counts
> checked — evidence in workspace `scripts/wave12-accuracy.md`. No new human steps added.

Everything below needs a human with a credential, an external account or a decision about
real-world data. Nothing else in this repo is blocked: `pnpm run setup`, `build`, `format`,
`lint`, `test` all run offline against the fixture portfolio.

Hackathon: The Long Tail (Superteam × CoinGecko), deadline **2026-12-15 23:59:59 UTC**,
<https://superteam.fun/earn/hackathon/long-tail/>.

The API does not load `.env` by itself. Run it with Node's loader from the repo root:
`node --env-file=.env apps/api/dist/index.js` (after `pnpm run build`).

## 1. Live CoinGecko credential

- Create a CoinGecko account and copy a Demo (or Pro) API key.
- `Copy-Item .env.example .env` (PowerShell; POSIX: `cp .env.example .env`), then set
  `APP_COINGECKO_API_KEY=…`, `APP_DATA_MODE=live` and
  `APP_COINGECKO_API_TIER` to match the key (`demo` or `pro`). Never commit `.env`.
- Start the API with `node --env-file=.env apps/api/dist/index.js`, then check
  `curl.exe -s http://127.0.0.1:3001/api/v1/narratives` from PowerShell (bare `curl` on POSIX):
  five narratives with `attribution` set means the
  headers, category ids and response mapping all worked. A `502 UPSTREAM_ERROR` body names the
  failing CoinGecko path.
- The five `CATEGORY_IDS` in `apps/api/src/infrastructure/coingeckoCategories.ts` were checked
  against the live `/coins/categories` list on 2026-12-09 (keyless): four matched, and
  `solana-depin` was corrected to the live id `depin` (the previously configured longer slug is
  absent live; a missing id makes the adapter skip the sector with a warning). A regression test
  drives the adapter with the recorded shape in
  `apps/api/tests/fixtures/live/cg-categories.json`. Still yours: re-check the ids with your key
  (`curl.exe -H "x-cg-demo-api-key: $env:APP_COINGECKO_API_KEY" https://api.coingecko.com/api/v3/coins/categories`
  from PowerShell; bare `curl` with `$APP_COINGECKO_API_KEY` on POSIX) in case
  CoinGecko renames again, and decide whether the other four sectors (only `solana-memes` uses a
  Solana-named category) should be narrowed to Solana tokens.
- Unverified from this machine: live HTTP calls have never been made (see the note below). The
  adapter is unit-tested with an injected `fetch`, including 429 retry and caching.

## 2. CoinGecko coin id to SPL mint registry (live on-chain confirmation is off until this exists)

- The live adapter samples Solana on-chain activity only for mints it is given, and `app.ts`
  currently passes none. Until a registry exists every live sector is classified `MIXED` by design
  (no on-chain samples, no divergence claim) and no `getSignaturesForAddress` call is made.
  The API and dashboard say so: `GET /api/v1/narratives` returns
  `onChainConfirmationAvailable: false` with an `onChainConfirmationNote`, and the dashboard shows
  an "On-chain confirmation unavailable" notice. The flag flips to `true` on its own once sampled
  signatures exist; there is no switch to change.
- What a human must add to enable it: a curated registry of mainnet SPL mints per sector (items 2
  and 3 together) and a mainnet `APP_SOLANA_RPC_URL`. The registry is intentionally not built in
  this repo because the spec defines none.
- Get the mint for each coin id the sectors contain:
  `curl.exe -H "x-cg-demo-api-key: $env:APP_COINGECKO_API_KEY" "https://api.coingecko.com/api/v3/coins/list?include_platform=true"`
  from PowerShell (bare `curl` with `$APP_COINGECKO_API_KEY` on POSIX)
  and read `platforms.solana` per coin id (response shape recalled from CoinGecko docs, not checked
  here). Cross-check each address on a Solana explorer before using it.
- Build the map in `apps/api/src/app.ts` (`mintRegistry` option on `CoinGeckoCategories`, keyed by
  CoinGecko coin id, valued by SPL mint address). At most three mints per sector are sampled.

## 3. Solana RPC cluster for live sampling

- `APP_SOLANA_RPC_URL` defaults to `https://api.devnet.solana.com`. Mainnet token mints have no
  activity on devnet, so both windows return zero signatures. The scorer now reads zero against
  zero as no evidence (the sector stays `MIXED` and the API reports
  `onChainConfirmationAvailable: false`), so a wrong cluster can no longer produce a false
  `CEX_ONLY_DIVERGENCE`, but it also yields no confirmation at all. When using a mainnet mint
  registry, set `APP_SOLANA_RPC_URL` to a mainnet-beta endpoint (a provider URL is safer than the
  rate-limited public one).
- Check the endpoint before running the API:
  `curl.exe -s -X POST -H "content-type: application/json" -d '{\"jsonrpc\":\"2.0\",\"id\":1,\"method\":\"getSignaturesForAddress\",\"params\":[\"So11111111111111111111111111111111111111112\",{\"limit\":3}]}' $env:APP_SOLANA_RPC_URL`
  from PowerShell (POSIX: bare `curl` with the unescaped JSON body and `"$APP_SOLANA_RPC_URL"`)
  returns a `result` array of recent signatures.
- Each `GET /api/v1/narratives` samples every mint again (only CoinGecko responses are cached), so
  size the RPC plan for up to 15 `getSignaturesForAddress` calls per request.

## 4. Acceptable rate-limit budget

- `GET /coins/categories` plus five `/coins/markets` calls plus `/search/trending` run on a 60s
  cache. A Demo-tier key may still be too slow for a 5-sector sweep; confirm the plan covers 7
  calls per minute, otherwise raise `cacheTtlMs`.

## 5. Deployment

- Build: run `pnpm install --frozen-lockfile`, then `pnpm run build`.
- API process: `node --env-file=.env apps/api/dist/index.js` on a host with the production `.env`.
  Terminate TLS in front of it; the server speaks plain HTTP.
- Web: the API sends no CORS headers and does not serve static files, so `apps/web/dist` must sit
  behind a reverse proxy that forwards `/api` and `/health` to the API and serves everything else
  from `apps/web/dist` (leave `VITE_API_BASE_URL` empty). For a quick demo host,
  `pnpm --filter @narrative-radar/web exec vite preview --host 0.0.0.0 --port 4173` does the same
  forwarding to `127.0.0.1:<APP_PORT>` (`$env:APP_PORT` in PowerShell, `$APP_PORT` on POSIX;
  default 3001): set `APP_PORT` in the shell that starts
  vite to match a non-default API port — no config edit needed (verified at `APP_PORT=4781`,
  2026-12-09; see `scripts/wave11-smoke.md` in the workspace root).
- Put the resulting public URL in the README and the Superteam submission.

## 6. Demo video and hackathon submission

- Record the demo video: the matrix and scatter, the `CEX_ONLY_DIVERGENCE` filter (fixture mode shows
  `solana-memes`), a Markdown brief and an X thread export, and the visible `Data by CoinGecko` badge.
  If live mode is ready, show a live call instead of fixtures.
- Make the GitHub repo public (check that `git log -p` holds no key) and submit repo link, demo
  link and video through Superteam Earn: <https://superteam.fun/earn/hackathon/long-tail/>.

## Note on verification

Every test in this repo runs offline: the fixture portfolio plus injected `fetch`/`Connection`
fakes. On 2026-12-09 the live CoinGecko shapes were re-verified keyless (categories, markets
and trending returned 200 with the fields the parsers read, after the `depin` id fix; a burst
past the keyless limit returned 429). Still **unverified**: keyed header acceptance, real
rate limits, and any live Solana RPC signature window — no keyed live call or RPC call has
been executed from this repo yet.

## Demo smoke 2026-12-09

- Built-server demo smoke 2026-12-09: fresh build exit 0, built server booted on a scratch port and every documented DEMO_SCRIPT first beat passed in fixture mode (keyless; live/keyed mode still unverified). Evidence: C:\Side projects\hackathon\scripts\wave9-longtail-smoke.md

## Wave 11 vite proxy smoke 2026-12-09

- Vite dev/preview proxy verified end-to-end at non-default `APP_PORT=4781` (preview 4173 and dev 5173 both proxied `/health` and `/api/v1/narratives` count=5 from the API on 4781; with `APP_PORT` unset the proxy still targets 3001, ECONNREFUSED proof in log). The proxy now honours `APP_PORT` from the web shell env (default 3001, 3 new tests in `apps/web/viteProxy.test.ts`); no config edit needed. Evidence: C:\Side projects\hackathon\scripts\wave11-smoke.md

## Wave 11 .env-file smoke 2026-12-09

- Literal documented start verified in fixture mode with a real temp `.env` (scratch
  `APP_PORT=4843`, removed after): `node --env-file=.env apps/api/dist/index.js` listened on
  4843, `/health` fixture, `/api/v1/narratives` count=5 (matches wave9); negative
  live-without-key in `.env` failed at startup with `ConfigError`. Evidence:
  C:\Side projects\hackathon\scripts\wave11-envfile-smoke.md

- 2026-12-09 wave13-BH: intra-repo markdown anchor audit clean - 0 anchor-bearing links, 0 broken, 0 fixed; evidence C:\Side projects\hackathon\scripts\wave13-anchors.md
- 2026-12-09 wave13-BI: README table of contents added (7 level-2 entries, verified 7/7 anchors OK, 0 broken); evidence C:\Side projects\hackathon\scripts\wave13-toc.md
- 2026-12-09 wave13-BN: DEMO_SCRIPT/SUBMISSION shell forms executed literally in PowerShell 5.1 (scratch port 4953, temp `.env` removed after): bare `curl`/`&&` failed pre-fix and are fixed to `curl.exe`/`Copy-Item`/separate-lines forms (pre-existing `$env:APP_PORT` note was already PowerShell-correct; POSIX `export` equivalent added); fixed setup+health+narratives beat re-executed PASS; evidence C:\Side projects\hackathon\scripts\wave13-ts-shell.md
- 2026-12-09 wave13-BO: HUMAN_WORK_LIST/README shell forms executed literally in PowerShell 5.1 (scratch port 4963, temp `.env` removed after): bare-curl/`$KEY`/`$APP_SOLANA_RPC_URL`/`$APP_PORT`-descriptor/`cp`/`&&` forms failed pre-fix and are fixed to `curl.exe`/`$env:`/`Copy-Item`/separate-lines forms (RPC-check body echo-verified parseOk); fixed setup+health+narratives beats re-executed PASS, keyed-live/deploy forms syntax-parse clean only (execution deferred to human publish/deploy step); evidence C:\Side projects\hackathon\scripts\wave13-shell2.md

- 2026-12-09 wave13-CE: SUBMISSION criteria mapping rewritten to the public Long Tail A2 bullets (verbatim) + track lens + differentiation vs the published idea lists; evidence C:\Side projects\hackathon\scripts\wave13-criteria03.md
- 2026-12-09 wave14-DX: SUBMISSION steps rehearsed in-order (fixture, scratch port 3104, temp `.env` deleted verified): step 2 install/build/node/health/narratives PASS (count 5); "each carrying attribution" corrected to payload top-level attribution (per-item attribution absent in fixture payload, spot-boot verified) + terminal-1 label added; steps 1/3-push/4/5/6 human-gated deferred (git/gh/deploy lines parse-checked only); evidence C:\Side projects\hackathon\scripts\wave14-dx-rehearsal.md
- 2026-12-09 wave16-I7: before pasting any mint registry, follow the human enablement steps in `C:\Side projects\hackathon\scripts\wave15-g6-mint-registry.md` §5; caution (G6 §6, quoted): when the flag is `true` and no sector diverged, the thread fallback asserts on-chain counts "agree across the tracked sectors" (`briefPublisher.ts:138-139`) and the Markdown anomaly row asserts "_no CEX-only divergence detected_" (`:81-83`) — "statements that would be false for sectors that were never sampled" — so the flag flip needs ≥1 verified mint/sector or the publisher fix first (design note: `C:\Side projects\hackathon\scripts\wave16-i7-publisher-honesty.md`)
- 2026-12-09 wave16-I29: publisher honesty fix implemented in code per I7 Fix B (per-sector `onChainEvidenceSectorSlugs`; partial-coverage brief/thread wording now qualified to sampled sectors, full-coverage and flag-false wording unchanged): the latent overclaim is resolved-in-code; mint registry still empty and the human flip via G6 §5 remains; evidence `C:\Side projects\hackathon\scripts\wave16-i29-publisherfix.md`
- 2026-12-09 wave16-I16: Long Tail submission-close time aligned to 23:59:59 UTC (seconds precision only, no date change) in SUBMISSION.md and HUMAN_WORK_LIST.md; Analyst tally claim left at minute precision (no seconds stated in research); gate `pnpm run lint` (exit recorded in evidence); evidence C:\Side projects\hackathon\scripts\wave16-i16-235959.md
- 2026-12-09 wave16-I64: README.md deadline token-fixed to 23:59:59 UTC (current claim) and GATE2_REVIEW.md append-only dated errata added for snapshot line :28 (byte-identical preserved; correction to 23:59:59 UTC [V] recheck Q4); Analyst tally left untouched; gate `pnpm run lint` (exit recorded in evidence); evidence C:\Side projects\hackathon\scripts\wave16-i64-2359b.md
