# Unlocked Spanish menus and assessments

Run each `unlocked-misc-*.json` separately from `tests/` with `REFERENCE_ROM` and `CHROME_PATH` set, e.g. `REFERENCE_TOURS=tests/reference/tours/unlocked-misc-age.json node reference/runner.cjs`. All tours use `unlocked.sav` in both builds. Coordinates below are raw DS taps. Masks use portrait pixels. `saveOnly` means evidence, not a passing comparison.

## Routes

- `quick`: Prueba (200,98) → Test sencillo de edad cerebral (189,95) → Atrás (242,33) → reopen. Leer (242,153) through the example, colour palette, rule, purpose, language notice and start prompt. Empezar test (122,97) → Colores (Stroop 20) → Salir (245,33) returns directly to Prueba. Práctica sencilla (112,99) → Atrás → reopen → Derecha (120,141) → Leer (242,154) through calculation instructions → Empezar práctica (119,96) → writing pad, dot (124,94), Corregir (14,93). There is no visible Salir on this pad; no correct answer or completion claimed. Prueba does not offer a yes/no microphone prompt or the nine training choices.
- Shared daily entry: Práctica diaria (135,96), saved slot (193,99), Leer (240,155) seven times; spare taps hit the disabled calendar control. The profile is diagnostic: native draws stale sprites over the slot. The calendar dates also render incorrectly.
- `daily`: Práctica (139,97), down (16,96) six times, Atrás (241,33). The seven overlapping windows show Cálculo 20, Cálculo 100, Lecturas, Retentiva, Cuenta-sílabas, Cuenta-personas, Triángulo aritmético, Temporizador and Sonidos, with Explic. buttons. This tour checks the selector, not nine playthroughs.
- `age`: Test de edad cerebral (195,97) → Leer (240,155) four times through the three-test explanation → Con voz (144,96) → Colores tutorial → Empezar test (122,97) → Stroop 50 → Salir (241,33) returns to the assessment introduction, not straight to the voice buttons. Atrás returns to the calendar.
- `silent`: same assessment introduction → Sin voz (80,96), one example tap, Atrás, four more Leer taps, second draw, ten Leer attempts, start (121,96) and quit (241,33). These are attempts, not promises of matching draws or identical tutorial lengths.

- `options`: Otros (35,96) → Ajustes (190,96) → Cambio de tamaño de letra (190,135) → Normal (92,125), reopen → Grande (155,125). Borrar perfil (52,130) → cancel with Atrás (241,33), **never confirm**. Writing hand (121,130) → Derecha (122,143), reopen → Izquierda (122,48), inspect 180° rotation instructions and cancel. Back to Otros, open Cambio de firma (145,96), Diseño marcador (80,97) and Consejos (33,70), using Atrás after each; Leer (240,155) advances the tip introduction. Person icon (31,163) opens Staff Credits. No signature or stamp was saved. The rotation was cancelled, and neither persistence nor the full credits roll was tested.

## Comparison scope

- Dialogue: mask the moving portrait below y=144 and the speech-bubble rim (native often shows stale calendar numbers or letters instead). Keep the title and central dialogue. Higher touch limits on Quick Play tutorial cues account for broken arrows and borders. The native Con voz / Sin voz controls show age-label fragments; compare the surrounding chrome, preserve a raw choice in `age` and check the actual destination. Random draws keep the touch header including Atrás and Leer, excluding changing exercise art and most of the portrait screen. Raw pages show the selections.
- Calendar: mask the date grid from y=50 and the broken month widget on touch. Selector additionally masks the arrow sprites and thin strips of corrupt row borders/shadows, not the exercise names or explanation labels. Stroop masks the word areas but checks frame and Salir. Quick calculation masks the changing rows and later answer feedback, keeping the writing surface and Corregir. Raw captures show the native glyph corruption.

- Otros masks stale text in the row shadows and icon; Ajustes masks the three lower borders. Native Borrar perfil draws grey fragments around Sí / No. Mask just the damaged sides and borders of those controls, preserving both labels. Signature and stamp canvases have severe native artefacts and are evidence only, as is the rotated prompt; returns to the menu are asserted. The font selection tests the prompts and returns, not downstream reading size.

## Pool limits

`home_menu_scene.c:206–216` requires held pad bit 4 for manual test selection, which the runner cannot express. `brainage_check_select_tests.c`, `scene_ids.h` and `web_rodata.c:703` establish that Con voz starts with 0x1d (Stroop 50); Speed Counting (0x27) can only appear later in a voiced session. Sin voz excludes both and samples Word Memory (0x2a), Connect Maze (0x29), Number Cruncher (0x31) and eligible Cálculo 20 (0x11). No microphone, held keys, speech verdicts, completed assessment, score or later test is asserted. The alternative maze scene 0x28 is not in that pool.

In the `silent` run the native first draw showed Trazador (Connect Maze) and DeSmuME showed Memorión (Word Memory). Atrás returned both to the three-test introduction. The second draw started Cálculo 20 on native and Memorión on DeSmuME. The final tap landed on the native pad and did not stop the reference countdown. Those captures do **not** establish matching gameplay, a Connect Maze board or a successful silent quit. Number Cruncher was not drawn in this run.

A second isolated `silent` run also exited 0. Both first drew Cálculo 20. The second draw reached Cuentacifras (Number Cruncher) instructions and gameplay on native versus Cálculo 20 on DeSmuME. Both interpreted the attempted quit tap as a handwritten 7. Neither Number Cruncher nor Connect Maze is a deterministic paired assertion.

## Verification

All five final JSON files exited 0 individually with the repository runner and the supplied EU ROM. Counts below exclude the three shared boot checks per run. In total: 78 asserted tour checkpoints and 32 diagnostic captures.

| unlocked-misc-*.json | Exit | Assertions passed | saveOnly |
|---|---:|---:|---:|
| quick | 0 | 24 | 3 |
| age | 0 | 17 | 3 |
| daily | 0 | 9 | 1 |
| options | 0 | 20 | 4 |
| silent | 0 | 8 | 21 |

Earlier daily runs failed only `boot-disclaimer` (touch MAE 10.08 or 10.97 against 10); the unchanged tour passed on retry. All seven selector windows measured 0.15% bad touch pixels after masking. The initial options check failed `erase-prompt` at 21.9% bad touch pixels before isolating the damaged borders. Final checks include the Sí/No text. Reports: `~/.hermes/cache/scratch/ref-unlocked-misc/<suffix>-final.json`; first silent screenshots under `draws1/`, second in the output root with `report.json`.
