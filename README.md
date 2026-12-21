# Sunset Shift website

The website of [Sunset Shift](https://github.com/Prashant-thakur77/sunset-shift), a night crew that moves
Java 8 repositories to Java 17 one module at a time and merges only what SonarQube, Gitar and the frozen tests
accept.

Live at https://sunset-shift.prashantthakur.dev

Every number on the site is read from the main repository at build time (`scripts/data.ts`): the night logs in
`runs/`, the Tirion run list, the pull request evidence and the benchmark table. Nothing is typed in by hand.

## Pages

| Page      | What it shows                                                                              |
| --------- | ------------------------------------------------------------------------------------------ |
| `/`       | The whole story on one page: the idea, a night, the checks and the proof                   |
| `/night/` | The night window, the stations every module goes through, the limits, and pulling the plug |
| `/gates/` | The six checks between a patch and main, each with a real refusal                          |
| `/proof/` | The benchmark and the numbers behind how the crew was built                                |
| `/built/` | Every pull request that built the crew, what the checks found and what it cost             |
| `/run/`   | Install it, list your repositories, set a cap and clock out                                |
| `/watch/` | A real night replayed from its log, module by module                                       |

## Run it

Node 22.18+ and pnpm 12.

```sh
pnpm install --frozen-lockfile
pnpm dev          # reads the public repository; set SUNSET_REPO=<path> to read a local checkout
pnpm build        # writes dist/
pnpm lint && pnpm typecheck && pnpm test
```

## Licence

Apache-2.0, as the main repository.

## Deploy

`pnpm build`, then `wrangler deploy`. `wrangler.jsonc` serves `dist/` as static assets on Cloudflare at
sunset-shift.prashantthakur.dev.
