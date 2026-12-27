# Spanish calculation reference tours

Run **one JSON per process** with `REFERENCE_TOURS=tests/reference/tours/calc-<name>.json` from `tests/` (the runner resolves paths against repo root). Both contexts start empty. Running these in sequence inside one process does not reset the menu. Each file waits for Menú before its first tap. Coordinates below are raw DS `(x,y)`; masks are upright canvas `[x,y,w,h]`. Every checkpoint compares both screens. Threshold pairs are maximum bad-pixel percentage / MAE.

## Routes

- **daily**: Práctica diaria → Leer through the introduction → Sí on the clock → Derecha → brain-age explanation (A thinking, B television, C arithmetic, D reading) → Valoración → Sin voz → calculation instructions → Empezar test. `brain-11` is a navigation-only tap: the native port switches from A/B to C/D a page earlier than the ROM. The neighbouring A/B and C/D pages are compared. The date mask covers clock and date digits, including the differing month/day order; Sí/No remain visible.
- **quick**: Prueba → Práctica sencilla → Atrás to Prueba → Práctica sencilla → Derecha → Leer through the example calculation → Empezar práctica. This is a direct demo, not the unlocked daily exercise selector.
- **duel**: Descarga DS → Cálculo 30: Duelo → Leer → Atrás. Only the selector is compared; the three following `saveOnly` pairs document an actual divergence, not a successful connection. Native displays “Error de conexión. Apaga tu consola Nintendo DS.” with no controls, whereas DeSmuME searches for a receiver. No second DS is connected. The Leer/Atrás taps target the ROM controls only.
- Both single-player routes: writing pad, three vertically spaced dots, Corregir, separate left/right answer slots, then Corregir again. The ROM can recognise isolated dots as digits, reject them or move to a new problem. These are input attempts, not assertions of a particular answer or score. Problem masks leave the equals-sign area, writing pad, border and Corregir under comparison. Previous and next operands, result and feedback vary. Static example `7+1` is not masked. Dialogue masks cover the moving head. The native version has visible text/sprite corruption, missing speech bubbles and different button outlines; tolerances are not a claim of exact rendering.

## Coverage limits

The initial silent assessment leads to signature entry **after** the full test (`src/decomp/game/calc_game.c:386–392`); no established profile or unlock flags are supplied by the runner. I did not reach the daily list or its buttons, the standalone daily Cálculo 20/100 or difficult mode, voice calculation, Triangle Math modes, Head Count, Low to High or Time Lapse. Six selector entries check save features (`game_select_init.c:323–332`). Number Cruncher and Speed Counting are check tests, not separately selected by these routes (`include/game/game_ids.h`, `brainage_check_select_tests.c`). A saved profile with unlocks, selectable check tests and voice input are not represented in these manifests. In-game quit checks the physical pad (`calc_game.c:282–292`), not a stylus button. The manifests cannot submit a held stroke or physical START. No correct handwriting or completion is asserted.

## Verification

All three files ran individually from Menú to the last capture with **exit 0** using the initial `runner.cjs` copied to scratch before the in-page sampler update (only `ROOT` redirected to the repo). Reports: `~/.hermes/cache/scratch/ref-calc/{daily,quick,duel}-original.cjs/report.json`. Excluding boot: daily 43 comparisons, quick 18, duel 1 plus 3 diagnostic saves. Verified every capture ID against the reports.

**Updated runner blocked before any manifest step**: the 6500 ms in-page boot sampler repeatedly raised `native title screen not reached` or `could not identify native boot splash stages`. A separate diagnostic with a longer window reached gameplay but selected a mismatched disclaimer. No runner, application, or boot thresholds were edited in the repository. Exit 0 with the updated sampler remains unverified.

### calc-daily

|Step|Scene|Tap|Top|Touch|Mask|
|---:|---|---|---|---|---|
|1|wait|—|—|—|—|
|2|intro|[135, 96]|13/17|16/31|M0|
|3|research|[240, 155]|13/17|5/6|M0|
|4|training|[240, 155]|13/17|5/6|M0|
|5|go|[240, 155]|13/17|5/6|M0|
|6|clock-intro|[240, 155]|13/17|5/6|M0|
|7|confirm-date|[240, 155]|13/17|7/6|M1|
|8|writing-hand|[24, 144]|13/17|5/6|M0|
|9|brain-age|[125, 145]|13/17|5/6|M0|
|10|brain-2|[240, 155]|13/17|5/6|M0|
|11|brain-3|[240, 155]|13/17|5/6|M0|
|12|brain-4|[240, 155]|13/17|5/6|M0|
|13|brain-5|[240, 155]|13/17|5/6|M0|
|14|brain-6|[240, 155]|13/17|5/6|M0|
|15|brain-7|[240, 155]|13/17|5/6|M0|
|16|brain-8|[240, 155]|13/17|5/6|M0|
|17|brain-9|[240, 155]|13/17|5/6|M0|
|18|brain-10|[240, 155]|13/17|5/6|M0|
|19|advance|[240, 155]|—|—|—|
|20|brain-12|[240, 155]|13/17|5/6|M0|
|21|brain-13|[240, 155]|13/17|5/6|M0|
|22|brain-14|[240, 155]|13/17|5/6|M0|
|23|brain-15|[240, 155]|13/17|5/6|M0|
|24|brain-16|[240, 155]|13/17|5/6|M0|
|25|brain-17|[240, 155]|13/17|5/6|M0|
|26|brain-18|[240, 155]|13/17|5/6|M0|
|27|brain-19|[240, 155]|13/17|5/6|M0|
|28|brain-20|[240, 155]|13/17|5/6|M0|
|29|assessment|[240, 155]|13/17|5/6|M0|
|30|voice|[240, 155]|13/17|5/6|M0|
|31|voice-choice|[240, 155]|13/17|15/23|M0|
|32|sin-voz|[80, 96]|13/17|11/17|M0|
|33|speed|[240, 155]|13/17|11/17|M0|
|34|arithmetic|[240, 155]|13/17|11/17|M0|
|35|cortex|[240, 155]|13/17|11/17|M0|
|36|adelante|[240, 155]|13/17|11/17|M0|
|37|start-test|[240, 155]|13/17|5/6|M0|
|38|board|[120, 96]|3/5|0.5/1.5|M2|
|39|ink-1|[155, 95]|3/5|0.5/1.5|M3|
|40|ink-2|[115, 95]|3/5|0.5/1.5|M3|
|41|ink-3|[75, 95]|3/5|0.5/1.5|M3|
|42|correct|[24, 96]|3/5|0.5/1.5|M3|
|43|answer-left|[150, 45]|3/5|0.5/1.5|M3|
|44|answer-right|[150, 145]|3/5|0.5/1.5|M3|
|45|clear|[24, 96]|3/5|0.5/1.5|M3|

### calc-quick

|Step|Scene|Tap|Top|Touch|Mask|
|---:|---|---|---|---|---|
|1|wait|—|—|—|—|
|2|prueba|[200, 96]|13/17|5/6|M0|
|3|hand|[125, 96]|13/17|5/6|M0|
|4|back|[240, 35]|13/17|5/6|M0|
|5|hand-again|[125, 96]|13/17|5/6|M0|
|6|intro|[125, 145]|13/17|13/21|M0|
|7|speed|[240, 155]|13/17|11/17|M0|
|8|arithmetic|[240, 155]|13/17|11/17|M0|
|9|cortex|[240, 155]|13/17|11/17|M0|
|10|adelante|[240, 155]|13/17|11/17|M0|
|11|start-practice|[240, 155]|13/17|5/6|M0|
|12|board|[120, 96]|3/5|0.5/1.5|M2|
|13|ink-1|[155, 95]|3/5|0.5/1.5|M3|
|14|ink-2|[115, 95]|3/5|0.5/1.5|M3|
|15|ink-3|[75, 95]|3/5|0.5/1.5|M3|
|16|correct|[24, 96]|3/5|0.5/1.5|M3|
|17|answer-left|[150, 45]|3/5|0.5/1.5|M3|
|18|answer-right|[150, 145]|3/5|0.5/1.5|M3|
|19|clear|[24, 96]|3/5|0.5/1.5|M3|

### calc-duel

|Step|Scene|Tap|Top|Touch|Mask|
|---:|---|---|---|---|---|
|1|wait|—|—|—|—|
|2|descarga|[38, 97]|13/17|5/7|M4|
|3|duel|[188, 96]|—|—|—|
|4|read|[240, 155]|—|—|—|
|5|back|[240, 35]|—|—|—|

### Mask key

- M0: `{"top": [[4, 142, 90, 114]]}`
- M1: `{"touch": [[17, 39, 159, 167]], "top": [[4, 142, 90, 114]]}`
- M2: `{"top": [[3, 104, 96, 48], [3, 194, 96, 48], [119, 103, 67, 50]]}`
- M3: `{"top": [[3, 104, 96, 48], [3, 194, 96, 48], [119, 103, 67, 50], [3, 13, 96, 50], [119, 3, 67, 72]]}`
- M4: `{"top": [[4, 142, 95, 114]]}`
