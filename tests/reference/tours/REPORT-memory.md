# Memory, language and visual reference coverage (Spanish)

Run `REFERENCE_TOURS=tests/reference/tours/memory-reading.json node reference/runner.cjs` from `tests` with `REFERENCE_ROM`, `REFERENCE_OUT` and `CHROME_PATH` set. Start a fresh process, not a continuation of `core.json`.

## What the path checks

From Menú, enter Práctica diaria, advance with Leer, accept the clock, select Derecha, and compare Kawashima’s explanation of brain activity. The A/B scans show thinking and watching television; the C/D slides include “La imagen D muestra el cerebro durante la lectura” and “son el cálculo aritmético y la lectura.” This is **onboarding**, not the Reading Aloud game. Leer advances dialogue; it is not a shortcut to the game. The opening animation is diagnostic only. Subsequent captures exclude the animated portrait and, at the clock only, changing date/time digits. The scan illustrations, explanatory text and controls are compared.

## Gates observed

- In a separate paired probe, continuing to Valoración and choosing Sin voz led to calculation instructions. The native voice-choice buttons were visibly corrupted compared with DeSmuME. The two games both advanced on raw tap `[80,96]`.
- `kawashima_scene_update.cpp` (empty save, lines 412–438; first check, 1251–1256 and 1346–1351) routes a new player through setup and Stroop or Calculations 20. `calc_game.c` (386–392) sends the first result to signature entry. `birthday_entry.c` (495, 533, 569) uses handwriting recognition. I could not complete profile creation using isolated taps. The runner starts new browser contexts and supplies no matching saved profile, strokes or voice samples.
- Consequently Reading Aloud start/preview/credits, Syllable Count variants, Low-to-High, Drawing Quiz/Gallery new/review/alternate and their dialogs were not exercised. `game_select_init.c` (326–344) also checks save unlock flags. Drawing review requires saved content.
- Word Memory and both Connect Maze variants were not reached. `home_menu_scene.c` (206–216) checks a held pad bit for manual test selection; `brainage_check_select_tests.c` otherwise samples a random set. A tap-only path cannot assume the same random test in both games. Speed Counting was left out to avoid overlap.

For deterministic game-level coverage, the runner needs paired profile fixtures with the relevant unlocks and drawings, held-key support for manual test selection, and stroke replay for drawing and handwriting. No unverified exercise captures are labeled as passing.

## Verification

The repository runner exited 1 before any manifest step: repeated `native title screen not reached` (runner.cjs:268), then `could not identify native boot splash stages: 2 frames, 1 stages` (:264). A timing probe saw the first orange title at 7602 ms, after the 6500 ms sampling window. With only that window extended to 12000 ms in a scratch copy, all 10 asserted tour checkpoints passed, plus one save-only capture. The scratch run still exited 1 on the shared `boot-disclaimer` (96.52% top, 97.03% touch bad pixels); splash and title passed. See `~/.hermes/cache/scratch/ref-memory/cal/report.json`. No repository runner changes.
