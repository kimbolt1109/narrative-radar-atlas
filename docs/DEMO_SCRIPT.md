# Demo script — NarrativeRadar (Analytics, Data & Media)

Target length: 2–3 minutes. Record the dashboard at <http://localhost:5173> full-screen.
Keep the visible **Data by CoinGecko** badge in frame. The default demo is the bundled
fixture portfolio — say so (see fallback narration), especially the live-mode on-chain
confirmation limit.

## Setup (before recording, not on camera)

```powershell
Copy-Item .env.example .env
pnpm run setup
pnpm run build
node --env-file=.env apps/api/dist/index.js   # terminal 1: API on http://localhost:3001 (fixture)
pnpm --filter @narrative-radar/web dev        # terminal 2: dashboard, proxies /api and /health
```

PowerShell forms above (run the server commands in separate terminals, as labelled);
on POSIX shells use `cp .env.example .env` instead of `Copy-Item`, and bare `curl ...`
instead of `curl.exe` in the shot list below.

If the API runs on a non-default `APP_PORT`, set the same `APP_PORT` in terminal 2's shell
before the web command (e.g. `$env:APP_PORT="4781"` in PowerShell, `export APP_PORT=4781`
on POSIX); the vite proxy reads it
(default 3001, no config edit needed — verified 2026-12-09).

## Shot list

| Time      | On screen                                            | Say / do                                                                                                                                                     |
| --------- | ---------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 0:00–0:10 | Narrative matrix (five sectors, momentum-sorted)     | "Five Solana narratives, scored on breadth, velocity and on-chain confirmation — not price alone."                                                           |
| 0:10–0:30 | TBI-vs-velocity scatter                              | Point at a broad-tail sector vs a single-large-cap sector; explain the Tail Breadth Index.                                                                   |
| 0:30–0:50 | Confirmation filter → `ONCHAIN_CONFIRMED`            | "Volume spike that also shows up in Solana activity." Then filter `CEX_ONLY_DIVERGENCE` (`solana-memes` in fixture).                                         |
| 0:50–1:10 | One narrative detail row                             | Read its Tail Breadth Index, turnover z, momentum score, confirmation badge and advancing-tail count.                                                        |
| 1:10–1:35 | Export Markdown brief                                | Show methodology summary (momentum composite = 40% breadth, 35% velocity, 25% confirmation), anomaly table and the `Data by CoinGecko` footer in the export. |
| 1:35–1:55 | Export X thread                                      | Numbered posts ≤280 characters, attribution included.                                                                                                        |
| 1:55–2:15 | Terminal: `curl.exe -s http://127.0.0.1:3001/health` | Show fixture mode; give the fallback/honesty line below, including live on-chain limits.                                                                     |
| 2:15–2:30 | Matrix frame                                         | Close: repo, deployed dashboard and this video are linked in the submission.                                                                                 |

## Fallback narration (live API unavailable or no key)

Say exactly this on camera — it is true in fixture mode:

> "This demo uses the bundled fixture portfolio, offline. The live CoinGecko shapes —
> categories, markets and trending — were re-verified keyless on 2026-12-09 and one drift
> was fixed (the DePIN category id is `depin`), but keyed live mode is unverified until a
> human adds a CoinGecko Analyst/Demo key. And live on-chain confirmation is unavailable
> until a human adds a coin-id to SPL-mint registry and a mainnet RPC — the API and this
> dashboard say so instead of claiming confirmation. Steps: `SUBMISSION.md`,
> `HUMAN_WORK_LIST.md` items 1–3."

If live mode is configured first, show a live `GET /api/v1/narratives` response with
`onChainConfirmationAvailable` as actually observed, and replace the fallback line with facts.
