# TREE.md — annotated file tree

Verify order: `setup` → `build` → `lint` → `test` (`apps/api` and `apps/web` compile against
`packages/core/dist`, which `build` produces).
Generated artifacts are omitted: `node_modules/` and per-package `dist/` (created by `build`).
`pnpm-lock.yaml` is a generated lockfile, committed per the conventions, listed but not annotated
line-by-line.

```
narrative-radar-atlas/
├── .env.example                                  # every env var the code reads, one comment per var, safe defaults
├── .gitignore                                    # ignores .env, node_modules/, dist/, tsbuildinfo, coverage
├── .prettierignore                               # keeps prettier off generated files
├── .prettierrc.json                              # the only prettier config; packages discover it upward
├── HUMAN_WORK_LIST.md                            # human-only work: CoinGecko key, mint registry, live verification
├── README.md                                     # metrics, quickstart, local dashboard run, API surface, data modes
├── TREE.md                                       # this annotated tree
├── eslint.config.js                              # the only ESLint flat config; packages discover it upward
├── package.json                                  # root: private, all devDependencies, the six standard scripts
├── pnpm-lock.yaml                                # pnpm lockfile (generated, committed)
├── pnpm-workspace.yaml                           # workspace globs (apps/*, packages/*) + allowed build scripts
├── tsconfig.base.json                            # shared strict compiler flags every package tsconfig extends
├── apps/
│   ├── api/
│   │   ├── package.json                          # @narrative-radar/api; express 5, @solana/web3.js, core via workspace:*
│   │   ├── tsconfig.build.json                   # emit config: outDir dist, rootDir src, excludes *.test.ts
│   │   ├── tsconfig.json                         # type-check config: extends base, @/ -> src/, includes tests/
│   │   ├── vitest.config.ts                      # resolves the @/ alias for vitest (matches tsconfig paths)
│   │   ├── src/
│   │   │   ├── api/
│   │   │   │   └── routes/
│   │   │   │       ├── health.ts                 # GET /health: liveness, data mode, uptime, attribution
│   │   │   │       └── radar.ts                  # GET /api/v1/narratives(/:slug), POST /api/v1/briefs/export
│   │   │   ├── app.ts                            # createApp(): Express factory, composition root for the HTTP surface
│   │   │   ├── config.test.ts                    # colocated unit tests for loadConfig (env passed as an argument)
│   │   │   ├── config.ts                         # the ONLY module reading process.env; throws ConfigError on live-without-key
│   │   │   ├── domain/
│   │   │   │   ├── radarService.test.ts          # RadarService with stub ports: 0/0 signatures, availability flag, brief wording
│   │   │   │   └── radarService.ts               # CategoryMarketPort, SolanaActivityPort, RadarService, on-chain availability flag
│   │   │   ├── index.ts                          # entrypoint: loads config once, listens, graceful shutdown
│   │   │   ├── infrastructure/
│   │   │   │   ├── coingeckoCategories.test.ts    # unit tests for the live adapter (injected fetch, 429 retry, cache)
│   │   │   │   ├── coingeckoCategories.ts        # live CoinGecko v3: categories + markets + trending, tier headers, cache
│   │   │   │   ├── fixtureCategories.ts          # five-sector demo portfolio: broad rotation, divergence, large-cap dominance
│   │   │   │   ├── fixtureSolanaActivity.ts       # fixed getSignaturesForAddress samples (confirmed / flat / cooling)
│   │   │   │   ├── solanaActivityRpc.test.ts      # unit tests for the sampler (fake Connection, window bucketing, failures)
│   │   │   │   └── solanaActivityRpc.ts          # @solana/web3.js velocity sampler per SPL mint (current vs baseline window)
│   │   │   └── lib/
│   │   │       ├── errors.ts                     # AppError root + Config/Validation/NotFound/Upstream subclasses
│   │   │       ├── logger.ts                     # LogLevel, createLogger(level, sink): no print() in modules
│   │   │       └── solanaMintIds.ts               # deterministic fixture-only SPL mint ids (base58-shaped)
│   │   └── tests/
│   │       └── integration/
│   │           └── api.test.ts                    # boots createApp() on port 0: routes, ConfigError, live-mode availability flag, static compliance
│   └── web/
│       ├── index.html                            # Vite entry document (#root + /src/main.tsx)
│       ├── package.json                          # @narrative-radar/web; react 19, core via workspace:*
│       ├── tsconfig.json                         # strict DOM config, @/ -> src/
│       ├── tsconfig.node.json                    # type-checks vite.config.ts under Node types
│       ├── vite.config.ts                        # React plugin, @/ alias, dev/preview proxy to the API, vitest jsdom + setup file
│       └── src/
│           ├── App.tsx                           # composes masthead + matrix + brief publisher over useNarratives
│           ├── config.test.ts                    # unit tests for loadWebConfig (VITE_API_BASE_URL only)
│           ├── config.ts                         # the ONLY module reading import.meta.env (VITE_API_BASE_URL)
│           ├── features/
│           │   ├── attribution/
│           │   │   ├── CoinGeckoBadge.test.tsx    # renders label, href, target, rel
│           │   │   └── CoinGeckoBadge.tsx        # mandatory "Data by CoinGecko" badge + local mirror of the constants
│           │   ├── brief-publisher/
│           │   │   ├── BriefPublisher.test.tsx    # export trigger, copy, download, failure state, visible attribution
│           │   │   ├── BriefPublisher.tsx         # one-click Markdown brief / X thread UI with copy + download
│           │   │   └── useBriefExport.ts          # POST /api/v1/briefs/export, decode, clipboard + Blob download
│           │   └── narrative-matrix/
│           │       ├── NarrativeMatrix.test.tsx   # rendering, filter pills, sort, scatter, attribution, unavailable notice
│           │       ├── NarrativeMatrix.tsx        # sortable matrix, TBI-vs-velocity SVG scatter, divergence badges, notice
│           │       ├── useNarratives.test.ts      # decodeSnapshot carries the on-chain availability flag
│           │       └── useNarratives.ts           # GET /api/v1/narratives with explicit decode + load state
│           ├── main.tsx                           # mounts <App> with loadWebConfig()
│           ├── styles.css                         # dark editorial theme for the matrix, scatter and publisher
│           ├── test/
│           │   └── setup.ts                        # jest-dom matchers + cleanup between tests
│           └── vite-env.d.ts                      # vite/client types for import.meta.env
├── docs/
│   └── adr/
│       ├── 001-record-architecture-decisions.md   # ADR 001: decisions are recorded as ADRs in docs/adr/
│       └── 002-tail-breadth-and-onchain-confirmation.md  # ADR 002: the four metrics and their trade-offs
└── packages/
    └── core/
        ├── package.json                          # @narrative-radar/core v0.1.0; main/types point at dist/
        ├── tsconfig.build.json                   # emit config: outDir dist, rootDir src, declaration, no tests
        ├── tsconfig.json                         # type-check config extending ../../tsconfig.base.json
        └── src/
            ├── briefPublisher.test.ts             # methodology, anomaly table and "Data by CoinGecko"
            ├── briefPublisher.ts                  # renderMarkdownBrief + renderSocialThread (pure renderers)
            ├── index.ts                           # the package's ONLY barrel — the whole public API surface
            ├── models.ts                          # narrative slugs, sector/token models, scores, brief, thread post
            ├── velocityScorer.test.ts             # low TBI for a lone large cap; CEX_ONLY_DIVERGENCE on flat RPC tx; 0/0 = no evidence
            └── velocityScorer.ts                  # TBI, turnover z-score, on-chain confirmation (+ evidence guard), momentum score
```
