# Unlocked daily training: math, clocks and voice (EU Spanish)

Run one `tests/reference/tours/unlocked-math-<suffix>.json` per process from `tests/` with `REFERENCE_ROM`, `CHROME_PATH`, `REFERENCE_OUT` and `REFERENCE_TOURS` set. All five use `unlocked.sav`. The runner saves both upright screens for both builds. `saveOnly` records the variable greeting, calendar arrival, countdown and unmasked random boards; these are not passes. Selector, Explic., return, mode prompts and masked play checkpoints use explicit bad-pixel percentage and MAE gates for **both** screens.

## Routes (raw DS x,y)

Práctica diaria `(135,96)` → profile `(193,99)` → Leer `(240,155)` seven times (extra taps harmless on the calendar) → training `(139,97)`. For the last three tours scroll down with `(16,96)` six times, checking each page. On the target row `x`, tap Explic. `(x,159)`, inspect the first page and example, Atrás `(241,30)`, then `(x,71)` to play. Explanations are not advanced to completion.

|Suffix|Training|Row x|After selecting the exercise|
|---|---|---:|---|
|20|Cálculo 20|167|Auto-start; pad `(150,95)` → Corregir `(24,96)`|
|100|Cálculo 100|111|Normal `(143,96)` → pad `(150,95)` → Corregir `(24,96)`|
|triangle|Triángulo aritmético|167|Normal `(143,96)` → pad `(150,95)` → Corregir `(24,96)`|
|time|Temporizador|111|Auto-start; hours `(200,52)` → upper Corregir `(200,149)` → minutes `(65,50)` → lower Corregir `(65,145)`|
|sound|Sonidos|55|Leer `(240,155)` → Con voz `(143,96)` → spoken calculation board → Salir `(241,30)` → checked selector|

## Masks and interpretation

Rectangles are upright `[x,y,width,height]`, **top only**. No touch controls, writing pads, or explanation examples are masked. Full mask coordinates and thresholds are inline per capture.

- Cálculo: [[3, 104, 96, 48], [3, 194, 96, 48], [119, 103, 67, 50], [3, 13, 96, 50], [119, 3, 67, 72]] for current/next operands, answer and previous problem/feedback. Sonidos uses only the first two operand regions. The equals area remains partly visible. Triangle: [[42, 36, 28, 40], [82, 36, 28, 40], [122, 36, 30, 40], [64, 76, 24, 24], [104, 76, 24, 24], [84, 136, 24, 24], [67, 167, 58, 46]] for three operands, operators and answer interior. The intermediate circles and answer border remain checked.
- Temporizador: [[56, 13, 80, 80], [56, 163, 80, 80]] for moving clock hands; after input also [[26, 107, 36, 42], [90, 107, 60, 42]] for hour and minute answer interiors. The fixed rims, labels, panels and two Corregir controls remain in the comparison.
- The native calendar, professor dialogue, difficulty labels and especially clock graphics show corrupt or missing tiles. Selector and clock thresholds accommodate those **visible existing differences**; passing is a regression check, not proof of faithful rendering. For example the native Cálculo 100 difficulty choices can read Con voz / Sin voz, but the upper hit area starts Normal. No corruption-specific mask was added.
- A stylus tap leaves a dot, not a held stroke. Recognition can produce a digit, advance the exercise or reject the input before correction. These checks cover input and clearing attempts, not correctness, scores, completion or Difícil. Sonidos accepts answers by microphone, not by stylus; the valid in-exercise touch is Salir. No microphone or spoken answer was injected.

## Verification

Local Chrome, runner unchanged. Counts exclude the runner’s three shared boot/title checks per process. Matched the ordered capture IDs in each saved report against its manifest. Local artifacts: `~/.hermes/cache/scratch/ref-unlocked-math/<suffix>-final.json` and named screen PNGs.

|Suffix|Gated pairs|Diagnostic pairs|Runner|
|---|---:|---:|---|
|20|6|11|exit 0|
|100|7|12|exit 0|
|triangle|13|12|exit 0|
|time|14|10|exit 0|
|sound|13|11|exit 0|

During calibration, the initial Temporizador board showed 34.09% top mismatch / 39.84 MAE with the arrow visible, versus the smaller mismatch after answer boxes appear. Only this initial board uses 37% / 45; the subsequent top gates use 33% / 42. The shared `boot-disclaimer` was intermittent: earlier 100 and sound runs failed only its touch MAE gate (10.98 and 10.08 vs 10). No boot changes were made.
