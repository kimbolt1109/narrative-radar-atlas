# SUBMISSION — NarrativeRadar Atlas

- **Hackathon:** Long Tail (Superteam × CoinGecko) — <https://superteam.fun/earn/hackathon/long-tail/>
- **Track:** Analytics, Data & Media
- **Deadline:** 2026-12-15 23:59:59 UTC
- **Pitch (verified claims only):** five Solana narrative sectors scored with a Tail
  Breadth Index, turnover-velocity z-score and on-chain confirmation vs Solana activity
  (composite 0–100), exportable as a Markdown brief or X thread. Market data credited
  **Data by CoinGecko** — <https://www.coingecko.com> (visible badge, README, every API
  payload and exported brief), proxied server-side only.

## Final submission pack (2026-12-15)

Deadline: **2026-12-15 23:59:59 UTC = Wed 2026-12-16 08:59:59 KST**. Listing (track
**Analytics, Data and Media**): <https://superteam.fun/earn/listing/long-tail-analytics-data-and-media-with-coingecko-data>. The whole plan, order and commands are in the parent folder's
`FINAL_PLAN.md`. Paste these answers into the Earn form (field names are from the listing API):

1. **Public GitHub repository:** `https://github.com/<your-github-user>/narrative-radar-atlas`
2. **Demo video, up to 3 minutes:** the YouTube/Loom/X link of the uploaded video (an agent-made,
   narrated draft is prepared outside this repo; see `FINAL_PLAN.md`).
3. **Project name and one-line pitch:** NarrativeRadar: scores Solana narratives on tail breadth, turnover velocity and on-chain confirmation, and exports the ranking as a research brief or X thread.
4. **What role does Coingecko API play in your project?** /coins/list?include_platform=true keeps only coins with a Solana mint and supplies those mints. /coins/markets per category (DePIN, AI, RWA, Gaming, Memes) gives the tail-token universe for the Tail Breadth Index and the turnover-velocity z-score. /search/trending flags trending symbols. A keyless live run was verified on 15 Dec 2026 (raw JSON in docs/evidence). 'Data by CoinGecko' is on every screen, payload, brief and thread.
5. **How does your project use Solana?** Solana RPC getSignaturesForAddress on up to three SPL mints per sector compares the last hour's transactions with the hour before. A CoinGecko volume spike that shows up on chain is ONCHAIN_CONFIRMED; one that does not is CEX_ONLY_DIVERGENCE; with no evidence the sector is MIXED and the API says so instead of guessing.
6. **Team members' X handles:** your own handle (solo entry).
7. **Any feedback on building with Coingecko API? (optional):** The keyless public API made a
   no-key judge path possible. A documented per-minute limit for the public host would help
   builders pace requests.

Screenshots in the README (the listing asks for two to four):

- `docs/screenshots/01-narrative-matrix-and-scatter.png`
- `docs/screenshots/02-cex-only-divergence-filter.png`
- `docs/screenshots/03-markdown-brief-export.png`
- `docs/screenshots/05-live-keyless-solana-only.png`

Corrections on 2026-12-15: the Analyst-key Tally form below is **closed** ("Hackathon API
registration is now closed", fetched 2026-12-15). Do not wait for it; a key is optional. A free
CoinGecko Demo key is the fallback, and the keyless `public` tier needs none.

## Criteria mapping

Criteria are public: each Long Tail track listing publishes the same five
unweighted bullets plus a track-specific lens (fetched 2026-12-09; full rubric
in workspace `scripts/research-judges-03-04.md`, section A2). The mapping below
uses the published wording. `[U]` remains only for the exact FAQ answers, which
a human must still confirm while logged in on Superteam Earn.

**Track lens (verbatim):** "is the insight original and accurate, and would people share it?"

| Criterion (published wording)                                                         | Evidence in this repo                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| ------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Usefulness** ("Would someone use it next week?")                                    | Analysts and media builders can tell a broad tail rotation from one large cap carrying a sector, and a real volume spike from a CEX-only one (README, "For judges") - in fixture mode and, with a key, live.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| **Coingecko data at work** ("the data drives the product, and it's used well")        | CoinGecko categories/markets/trending are proxied server-side (429 retry, 60s cache) with `Data by CoinGecko` on every payload, the visible badge, and every exported brief. Keyless live shapes were re-verified 2026-12-09 - one drift found and fixed: the DePIN category id is `depin`, pinned by a recorded-live regression fixture (`cg-categories.json`; README "Data modes", `HUMAN_WORK_LIST.md` section 1). Keyed live mode is unverified - needs an Analyst/Demo key.                                                                                                                                                                                                                                          |
| **Execution** ("a judge can run it from the README")                                  | README run path needs no key: `pnpm run setup` -> `pnpm run build` -> `node --env-file=.env apps/api/dist/index.js` plus the web console, serving the bundled five-sector fixture portfolio (`pnpm run build`/`lint`/`test` exit 0 on 2026-12-09). 88 tests (core 25 + api 39, including 1 recorded-live regression test, + web 24, including 3 vite-proxy tests), coordinator-verified. Wave-9 built-server smoke PASS: `count: 5`, `solana-ai` `ONCHAIN_CONFIRMED` (75.5), `solana-memes` `CEX_ONLY_DIVERGENCE` (34.2), others `MIXED` (evidence: workspace `scripts/wave9-longtail-smoke.md`); the non-default-port vite proxy was later verified end-to-end at `APP_PORT=4781` (`HUMAN_WORK_LIST.md`, wave-11 entry). |
| **Solana integration** (onchain data, wallets, payments, programs, Actions or Blinks) | Solana `getSignaturesForAddress` samples confirm or refuse to confirm a CoinGecko volume spike on-chain (`SolanaActivityRpc`, unit-tested against a fake `Connection`); zero signatures against zero baseline is treated as no evidence (`MIXED`), never false divergence. Honest live limit: until a human adds a coin-id to SPL-mint registry plus a mainnet RPC, live mode reports `onChainConfirmationAvailable: false` with a note on every payload/brief and a dashboard notice - fixture mode shows the full confirmed/divergence flow, and live confirmation is not claimed (`HUMAN_WORK_LIST.md` items 2-3).                                                                                                     |
| **Design and demo** (clear UX, clear 3-minute story)                                  | Sortable matrix, Tail-Breadth-vs-velocity scatter, confirmation filter pills and one-click brief/thread export, with the `Data by CoinGecko` badge visible. `docs/DEMO_SCRIPT.md` and `HUMAN_WORK_LIST.md` section 6 include the export beats in the 2-3 minute recording.                                                                                                                                                                                                                                                                                                                                                                                                                                                |

### Differentiation - Analytics idea #2 (narrative tracker + weekly note)

The listing's suggested Analytics idea #2 (research section A5.4) is a
"narrative rotation tracker... with an auto-written weekly note", judged on
whether the insight is original, accurate, and shareable. A dashboard alone
loses to a shareable artefact, so this product ships one:

- **Shareable artefact (verified in code):** `POST /api/v1/briefs/export` with
  `{"format":"markdown"}` returns a Markdown newsletter brief (methodology
  summary, anomaly table, `Data by CoinGecko` footer) and with
  `{"format":"thread"}` returns numbered X posts of at most 280 characters
  (README, "API"; `renderMarkdownBrief`/`renderSocialThread` in
  `packages/core/src/briefPublisher.ts`, with one-click export in the web UI).
  The demo shows the export being produced and shared, not only browsed.
- **Original insight layer beyond tracker-plus-note:** Tail Breadth Index,
  turnover-velocity z-score and on-chain confirmation combined into a 0-100
  Narrative Momentum Score (40% breadth, 35% velocity, 25% confirmation;
  README metrics table, ADR 002).
- **Accuracy guardrails:** zero-vs-zero signature samples are `MIXED` (no
  evidence), never `CEX_ONLY_DIVERGENCE`; when no signatures were sampled the
  brief and thread state that on-chain confirmation is unavailable instead of
  claiming on-chain activity agrees with CoinGecko volume
  (`briefPublisher.test.ts`).
- **Cadence note:** export is on-demand one-click generation; no scheduled
  weekly job is claimed.

## Required links checklist (human completes in order)

- [ ] Public GitHub repo URL: ________________________________________
- [ ] Live demo URL (deployed dashboard, `/` matrix): __________________
- [ ] Demo video URL (unlisted/public), recorded from `docs/DEMO_SCRIPT.md`: _________________________
- [ ] CoinGecko Analyst/Demo key registered (step 1) — never paste the key anywhere public.

## Human steps (ordered, exact commands)

1. **(Closed as of 2026-12-15, skip; see "Final submission pack" above.) Register for the free CoinGecko Analyst key (human-only form):**
   <https://tally.so/r/4arjxO> — registration is a web form; no agent can submit it.
   (Fallback if the form is gone: create a Demo key at <https://www.coingecko.com/en/api>.)
2. **Configure and smoke-test live mode** (details: `HUMAN_WORK_LIST.md` items 1–4):

   ```powershell
   pnpm install --frozen-lockfile   # fresh clone first (or: pnpm run setup)
   Copy-Item .env.example .env
   # edit .env: APP_DATA_MODE=live, APP_COINGECKO_API_KEY=<key>,
   # APP_COINGECKO_API_TIER=demo (or pro), APP_SOLANA_RPC_URL=<mainnet-beta RPC if sampling>
   pnpm run build
   node --env-file=.env apps/api/dist/index.js   # terminal 1 (keep running; run the curl in terminal 2)
   curl.exe -s http://127.0.0.1:3001/api/v1/narratives
   ```

   (PowerShell forms above; on POSIX shells use `cp .env.example .env` and bare
   `curl ...`.)

   Expect five narratives, with the payload carrying top-level `attribution` (2026-12-09 keyless re-verification
   found all five category ids live after the `depin` fix). Keyed live mode is
   **unverified — needs CoinGecko Analyst key** until step 2 is actually run, and live
   on-chain confirmation remains unavailable (`onChainConfirmationAvailable: false`,
   sectors `MIXED`) until a human adds a coin-id→SPL-mint registry per sector plus a
   mainnet RPC (`HUMAN_WORK_LIST.md` items 2–3) — do not claim confirmation live.

3. **Publish the repo:** from this directory run `git init`, then `git add .`, confirm
   `git check-ignore .env` prints `.env` and `git grep -nE "CG-[A-Za-z0-9]{10,}"` prints
   nothing (also check `git log -p` holds no key), commit, then
   `gh repo create narrative-radar-atlas --public --source . --push`.
4. **Deploy (details: `HUMAN_WORK_LIST.md` item 5):** run `pnpm install --frozen-lockfile`,
   then `pnpm run build`; API via `node --env-file=.env apps/api/dist/index.js` behind TLS;
   `apps/web/dist` behind a reverse proxy forwarding `/api` and `/health` to the API
   (the API sends no CORS headers and serves no static files; leave
   `VITE_API_BASE_URL` empty behind the proxy).
5. **Record the video** from `docs/DEMO_SCRIPT.md` (2–3 min, badge visible, fixture honesty
   line unless a live response was genuinely observed), upload unlisted/public, copy URL.
6. **Submit on Superteam Earn** before 2026-12-15 23:59:59 UTC: listing URL above, track
   **Analytics, Data & Media**, repo + demo + video links, pitch text from this file.
   Confirm the exact FAQ answers while logged in (`[U]` - criteria are public, see Criteria mapping above).
