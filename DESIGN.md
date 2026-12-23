# Sunset Shift site: design system

## Taste

- **Is:** steady, exact, warm. **Never:** corporate, hacker-edgy, cute.
- **Motion:** heavy and precise, like a lever frame and a station clock.
  - A lever throw takes 200 ms with a 2 px overshoot that settles.
  - A stamp takes 120 ms with a 1–2 px recoil.
  - Entrances use expo out. There are no springs and no bounce.
- **Materials:** enamel plates, brass, time cards, carbon-copy logs, signal lenses, a painted track diagram.
- **Lines not to cross:**
  - no fake terminal typing, no text-scramble effects, no AI sparkles;
  - no logo walls, no stock footage, no 3D tilt;
  - no number that is not read from a real file.
- **Colour meanings never change:**
  - green means merged, red means refused, yellow means parked;
  - amber means live, occupied or in focus.

## Tokens (see `src/styles/tokens.css`)

**Colour:**

- **Night:**
  - ground `#0b0d1a`, surface `#16182b`, inset `#05060f`;
  - text `#ece6da`, quiet `#a9a39a`;
  - line at 12% and 28% of the text colour.
- **Dawn (Proof, and every `.paper` section):**
  - ground `#efe7d6`, surface `#f7f2e8`, inset `#e2d8c3`;
  - ink `#2a1306`, quiet `#6b5644`;
  - carbon `#292b50` for raw log lines.
- **Signals:**
  - amber `#f2a33c` (on dawn `#7a5634`);
  - merged `#3fe0b6` (on dawn `#0a6650`);
  - refused `#ff6b7d` (on dawn `#b51d39`);
  - parked `#e5c062` (on dawn `#7a5634`).
- **Plates:** enamel `#f0efec`, inlay `#2a1306`, plate red `#b51d39`, plate green `#0f7a5e`.

**Type:** Archivo (variable `wdth` 62–125, `wght` 100–900) and Martian Mono (variable `wdth` 75–112.5).

| Role    | Face                           | Size (360 → 1440 px)                  | Line height | Tracking | Case     |
| ------- | ------------------------------ | ------------------------------------- | ----------- | -------- | -------- |
| Hero    | Archivo `wdth 62`, `wght 800`  | `clamp(52px, 9vw, 150px)` (52 → 130)  | 0.9         | −0.005em | upper    |
| h1      | Archivo `wdth 62`, `wght 800`  | `clamp(44px, 6.4vw, 104px)` (44 → 92) | 0.92        | 0        | upper    |
| h2      | Archivo `wdth 62`, `wght 800`  | `clamp(34px, 4.4vw, 68px)` (34 → 63)  | 0.95        | 0        | upper    |
| h3      | Archivo `wdth 100`, `wght 600` | `clamp(20px, 1.8vw, 26px)`            | 1.15        | −0.01em  | sentence |
| Lead    | Archivo `wdth 100`, `wght 400` | `clamp(18px, 1.5vw, 22px)`            | 1.45        | 0        | sentence |
| Body    | Archivo `wdth 100`, `wght 400` | 17 → 18 px                            | 1.6         | 0        | sentence |
| Plate   | Archivo `wdth 125`, `wght 800` | context                               | 1.05        | +0.04em  | upper    |
| Label   | Martian Mono 400               | 12.5 px                               | 1.4         | +0.04em  | upper    |
| Numbers | Martian Mono 400, tabular      | `clamp(28px, 2.6vw, 40px)`            | 1           | 0        | –        |
| Code    | Martian Mono 400               | 14 px                                 | 1.6         | 0        | –        |

- Measure: at most 62 characters.
- Headings use `text-wrap: balance`; body text uses `pretty`.

**Spacing and grid:**

- Spacing scale: 4, 8, 12, 16, 24, 32, 48, 64, 96, 144.
- Grid: 12 columns, gutters 16 / 32 / 48 px (under 768 / from 768 / from 1280), max width 1600.
- Sections are padded `clamp(64px, 10vw, 144px)`.

**Radius:**

- Plates 6 px, buttons 3 px, panels 8 px, lamps round.
- Nothing else is rounded.

**Layers:**

| Layer     | z-index |
| --------- | ------- |
| content   | 0       |
| header    | 50      |
| menu      | 60      |
| blind     | 90      |
| skip link | 100     |

## Motion

**Durations:**

| Name     | Duration |
| -------- | -------- |
| `fast`   | 0.16 s   |
| `ui`     | 0.32 s   |
| `reveal` | 0.64 s   |
| `throw`  | 0.2 s    |
| `stamp`  | 0.12 s   |
| `blind`  | 0.5 s    |

**Easings:**

| Name    | Curve                                                    |
| ------- | -------------------------------------------------------- |
| `ui`    | `cubic-bezier(.22,.61,.36,1)`                            |
| `out`   | `cubic-bezier(.16,1,.3,1)` (expo out)                    |
| `blind` | `cubic-bezier(.77,0,.175,1)`                             |
| `throw` | `back.out(1.2)`, the only overshoot, used only on levers |

**Rules:**

- Staggers are 60–80 ms.
- Headings rise from masks (lines from `yPercent 105`) over 0.9 s `out`, once, at `top 88%`.
- Other blocks rise 12 px with opacity over `reveal`, once.
- Lenis smooth scroll runs with `lerp 0.12` from the GSAP ticker.
- Nothing pins for longer than one screen on phones.

**Page transition (the next carriage):**

- View Transitions API, same-document and cross-document (`@view-transition { navigation: auto }`).
- The new page pulls in from the right with a hard clip edge over 560 ms (`--e-out`), like the next carriage; the old page is drawn back 8% and dimmed, never faded, so the night and paper grounds never mix into grey.
- The amber nav marker (`nav-here`) slides to the new page's link over 480 ms.
- Headings start 0.3 s after the swap.

**Reduced motion:**

- No Lenis, no blind, no reveals, no auto-motion.
- Levers jump straight to their end state, and the board shows its final state.

## Grounds and transitions

- **Alternation:** at build time `src/render/paper.ts` walks each page's sections. Plain sections alternate paper (odd) and night (even). A section marked `data-night` stays night (the watch board). Proof is all paper and skips the walk.
- **Sky bands:** each paper section opens with a sunrise band and closes with a sunset band (`src/art/band.ts`): night to plum to amber to cream, a sun and a few stars. Scrolling scrubs them: the sun rises out of the horizon and the stars fade on the way in; on the way out the sun sinks and the stars return. Reduced motion shows the sun half up, still.
- **Split sections:** a section whose content is two columns (the lever, the split rows) is printed half night and half paper on desktop (1000 px and up), the two halves meeting at the middle of the screen. The paper side swaps from right to left on each split section down a page. On phones the section is a full paper section with bands.
- **Never:** grey fades between the grounds, or text that sits across the seam.

## Signature: the interlocked merge lever

- **Plate:** `MERGE → MAIN`, with the leads `SQ · GT · OR · BH` (SonarQube gate, Gitar review, frozen oracle, behaviour checks).
- **Pulled while a lead is still normal:** the lever moves 4 px over 90 ms, stops hard, and settles back over 160 ms. The unreversed leads light red with a short 3-step blink.
- **Visitor control:** each lead is a small lever the visitor can reverse.
- **Pulled once all four are reversed:** the lever throws over 200 ms (`throw`), and the signal lamp turns green.
- **Teaching:** the line under the plate explains what each lead checks, in plain words.
- **Keyboard:**
  - Space or Enter on the lever pulls it;
  - each lead is a toggle button with `aria-pressed`;
  - a live region announces "Refused: OR and BH not reversed" or "Line clear: merged".
- **Touch:** tap.
- **Reduced motion:** state changes only.

## The station board (`/watch/`)

- **What it shows:** one lamp for each module of the night, piled above the station where it stopped. Nine stations on one rail: Yard, Tests, Recipe, Tirion, Pull request, SonarQube, Gitar, Challenger, Main. Main is the thick rail.
- **Lamps:** the state colours; a ring means skipped or not started; amber with a halo means working.
- **Play:** each log line sends its module's lamp down to the rail, along it and up onto the next pile, 620 ms, one line every 130 ms. The slider goes to any moment.
- **Stations are tabs:** a click or the arrow keys list the modules that stopped there, each with its reason.
- **Phone:** the yard has its own line; the eight stations share the one below, with their names on end.
- **Reduced motion:** lamps change place without travelling.

## Home page score

1. **Hero (night, a sunset over the five gates):**
   - The kicker names the runtime move and the packs; the headline rises in 2 lines, then the lead, the CTAs and the proof strip follow, 80 ms apart, all done by about 1.1 s.
   - The scene (`src/art/horizon.ts`): a sun sets behind five gate signals (SQ GT OR BH RG) with four sidings that join one ladder into MAIN. Lines draw on load; the sun sinks as the hero scrolls away (scrub).
   - Idle: a loop runs two passes. A module passes all five gates and MAIN turns green; then a module is refused at one gate (red lamp, the reason line). The caption under the scene says which, in plain words. It pauses off screen and when the tab is hidden.
   - The readout row reads the last real night and links to `/watch/`.
2. **Section 01, the lever:** the plate and its leads (the signature). On scroll entry the plate is stamped down (`stamp`).
3. **Section 02, a night:**
   - The route Scout → Plan → Migrate → SQ · GT · OR · BH → MAIN is a straight track with signals.
   - Bell-code pulses travel along it at the times the run log records.
4. **Section 03, the gates:** index rows, one per gate, each tied to a real refused or merged PR.
5. **Section 04, sunrise (a paper section):**
   - The proof numbers, each with its source file and date.
   - The sunrise report as a time card, with `MERGED` / `REFUSED` stamps that land with `stamp` as they enter.
6. **CTA band:** "Run it on your repo?" with the install line.
7. **Questions people ask:** six answers in `details` rows (tests, a broken merge, cost, what leaves the machine, a crash, languages). The heading column stays put while the answers scroll; each row opens with a height transition (off under reduced motion).
8. **Footer:**
   - The plate mark at large size; four link columns.
   - The live line `● ON WATCH · NIGHT n · SUNRISE hh:mm` from the last real run.
   - Finale: the footer plate's lever throws when the footer enters, once.

## Pages

| Page             | Job                 | Order                                                                                                                                                                                          |
| ---------------- | ------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/`              | The whole story     | As above                                                                                                                                                                                       |
| `/night/`        | How a night runs    | The clock-out time as a giant clock → the route in 7 sections (Scout, Plan, Migrate, Challenge, Gatekeep, Approve, Clerk) → carry-over and budget stops → the crash test (SIGKILL at 7 points) |
| `/gates/`        | Why it says no      | The interlock explained → one lever per gate (`LEVER 01 / 06` …), each with what it checks, a real refusal and its evidence → what a person still decides                                      |
| `/proof/` (dawn) | The numbers         | Benchmark results with n, ranges and intervals → the negative result → the published reference row → method and seed                                                                           |
| `/watch/`        | Watch a night       | The sticky board on the left and the scrolling train register (real log lines) on the right → hold, step and run controls → the dial for time left                                             |
| `/run/`          | Run it on your repo | Requirements → install → `.sunset.yml` → budget caps → what it will never do                                                                                                                   |
| `/built/`        | How it was built    | The build journal as a dated register: each PR with its gate, review findings and Tirion cost, plus "What we don't know"                                                                       |
| `/404`           | Recover             | "This section is not on the board." A parked clock that holds                                                                                                                                  |

Documents of the repository that are also pages here. `src/render/docs.ts` lists them, `src/render/md.ts` reads their Markdown, and `pnpm stubs` writes the entry files and the sitemap when the list changes. The words come from the repository, so they are corrected there.

| Path                                                                    | Document                                                                               |
| ----------------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| `/stack/tirion/`, `/stack/sonarqube/`, `/stack/omega/`, `/stack/gitar/` | `docs/sponsors/`, one page per tool. The head shows three figures from the first table |
| `/why/`, `/different/`, `/tests/`, `/six-days/`                         | `docs/why-it-matters.md`, `how-it-differs.md`, `tests.md`, `six-days.md`               |
| `/scoring/` and six pages below it                                      | `docs/scoring/`, one page per criterion                                                |

On these pages a ground changes only after about 1,500 characters of text, so short chapters share one. Table columns get their width from the longest word and the amount of text in them. Below 700 px each row becomes a labelled card.

## Components

- **Header (64 px):** the plate mark and wordmark; a live clock in the centre; five links.
  - It hides past 120 px when scrolling down and returns on scroll up over `ui`.
- **Menu (under 900 px):** a "Menu" / "Close" text button opens a full panel with numbered rows and the live line.
  - It enters with one 200 ms throw. The page goes `inert`, Escape closes it, and focus moves into the menu and back.
- **Buttons:**
  - mono caps, 1 px border, 3 px radius;
  - primary is enamel on night and turns amber on hover;
  - presses scale to 0.97.
- **Links:** an underline grows from the left over `ui`.
- **Index rows:** number, title, mono meta, hairlines.
- **Plates, lamps, stamps, the track board, the time card:** see `src/art/`.
- **Sound:** a single "Sound off / on" toggle, off by default, for the lever clunk and the stamp thunk.

## Art

- **Drawing:** everything is SVG drawn in code from `src/art/`.
- **Horizon (home hero):** a sun disc clipped at the horizon, a blurred glow (no gradient box), gate posts with lamps, sidings drawn as one curve each into the ladder.
- **Track board:**
  - 3 px strokes, junctions as cubic curves, lamps as solid (done) or hollow (queued) circles;
  - signals are a post and a lamp;
  - sections carry a mono number and the module name.
- **Plates:** enamel, a 2 px inlay border, wide capitals.
- **Stamps:** a rotation of ±4–8°, a 3 px border, wide capitals, colour by meaning.
- **Logo:** the lever plate.
  - Normal: hand left, red tab. Thrown: hand right, green tab.
  - The preloader plays normal → thrown once per session.
- **No art:** inside tables, forms or long text.
