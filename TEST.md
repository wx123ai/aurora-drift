# TEST.md — Aurora Drift v2

How this entry was tested locally (Node v24.22.1, sandboxed Chromium via
playwright-core; the grader runs Python 3.13 / Node 22, so the code is
plain ES modules with no version-specific features).

## 1. Syntax — every source file parses

```sh
for f in game/src/*.js serve.ts; do node --check "$f"; done
# main.ts is TypeScript run by Node 22's type stripping; it is exercised
# by the dossier runs in step 2, not by node --check.
```

## 2. Dossier — two runs byte-identical

```sh
rm -rf out && mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
sha256sum out/dossier.json
rm -rf out2 && mkdir -p out2 && MAKEFUN_OUTPUT_DIR=out2 node main.ts
sha256sum out2/dossier.json   # must match out/
cmp out/dossier.json out2/dossier.json
```

## 3. Screenshots — real renders, retaken for v2

```sh
node ~/workspace/makefun/scratch-shot/take-shots.mjs
```

Plays each `shots.json` scene in the sandboxed browser (seed 1), waits for
`window.__shotReady`, saves 4 JPEGs 1280×720 to `screenshots/`. The script
also logs every request the page makes and every console/page error.

## 4. Keyboard play test — the game itself

```sh
node ~/workspace/makefun/scratch-shot/play-test.mjs
```

Loads the title screen, presses Enter, thrusts with WASD, scans, checks the
live world via `window.__aurora`, and reports network requests and console
errors. Expected: zero network requests (only localhost game files), zero
console errors, ship moves, fuel falls while thrusting.

## 5. Rules spot-checks (Node, no browser)

- Boost: `stepWorld` with `boost: true` burns fuel ~2.2× and accelerates
  ~1.6× vs the same input without boost.
- Cache: a fresh world has 3 caches; steering the ship onto one marks it
  taken, adds +20 fuel (capped at 100) and +10 credits.
- Complete: surveying all 10 sites sets status `complete`.

## Results (v2, 2026-12-05)

- Syntax: all files pass `node --check` (game/src/*.js, serve.ts).
- Rules spot-checks (Node): boost 2 s — vx 330 vs 250, fuel 6.21 vs 2.82
  (2.20×); cache pickup +20 fuel, +10cr; surveying all 8 sites (incl.
  the revealed anomaly) sets status `complete`.
- Dossier: two runs byte-identical, SHA-256
  `0c9feaa2f70a39c4c55a392278ef0ac407c8c8d298ee12fbe03825e6da35e5ac`.
- Screenshots: 4 retaken, 1280×720, 59–71 KiB each.
- Play test: zero network requests, zero console errors, ship moves and
  surveys at least one site by keyboard; autopilot completes the sector
  in the `complete` shot (final score 2178).
- Kit check: 14 passed, 0 failed (see submission log).

## Results (v3 — 10 sites + H help, 2026-12-05)

- Syntax: all files pass `node --check`.
- Dossier: two runs byte-identical (re-run after the new screenshots),
  SHA-256 `fb50cf5af3a78ce31f79f5eb0cb7870b1c33cbb0f77f081dc76e23018be713e2`.
- Screenshots: 4 retaken, 1280×720; complete shot shows SECTOR CHARTED,
  SURVEYED 10/10, final score 2606; start shot shows the 10-site roster
  and the objective line with "H — help".
- Play test: zero network requests, zero console errors, keyboard survey
  works; new sites Glacier's End and Dune of Echoes present in the world.
- H help: pressing H opens the HOW TO FLY overlay and freezes the world
  (time 0.67 → 0.67), pressing H again resumes it (→ 1.38), zero errors.
