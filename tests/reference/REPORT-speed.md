# Speed and Word Colour reference tests (EU, Spanish)

Run each JSON separately from Menú with `REFERENCE_TOURS=tests/reference/tours/speed-<name>.json` and a distinct `REFERENCE_OUT`. The runner shares state between files in one invocation; these are not a playlist. No saved profile, keyboard, stylus drag or microphone input is assumed.

- `speed-stroop.json`: Prueba → Test sencillo de edad cerebral → Atrás → reopen → Leer, including the example, palette, rule, purpose and language warning → Adel. → Empezar test → Word Colour 20 → Salir → Fin. Salir went directly to Prueba in the probe; there was no extra confirmation dialog.
- `speed-calc.json`: Prueba → Práctica sencilla → handedness → Atrás → reopen → Derecha → instructions → Empezar práctica → writing pad → single dot → Corregir. There is no exercise list here. The pad is not a keypad. A dot was interpreted as 7 and marked wrong in a reference probe; random arithmetic means the test cannot require this verdict. No Salir control was visible on the board.
- `speed-daily.json`: first-run clock confirmation, Derecha and brain-age explanation lead to Valoración. The intended branch is Con voz → Word Colour 50. `kawashima_scene_update.cpp` selects `SCENE_STROOP_20` for Quick Play and `SCENE_STROOP_50` for the first voiced assessment; `stroop_init.c` sets the respective lengths.

## Pixel checks and gaps

The masks exclude the moving portrait and speech-bubble border (missing or corrupted in the native renderer). The upper title and centre of the dialogue remain checked; the text raster differs by about one pixel. The animated Leer control and broken native tutorial art account for higher touch allowances on the introduction and example. Home excludes the emulator overlay icon. Word Colour checks the frame and Salir, with an additional unmasked `word-raw` capture for the random word and colour. Native also showed the word on the touch board in one run, unlike the reference. The four colours are an explanation graphic, not answer buttons. The runner has no voice input. Arithmetic masks random rows, preserves pad and Corregir, and records unmasked answer feedback.

Not covered: completing a voice test, deterministic correct/wrong speech, or later daily tests. Speed Counting and Number Cruncher (including variants) are in the random test pool (`brainage_check_select_tests.c`, `web_rodata.c`), not direct Quick Play options. Head Count is training ID 8 and requires profile unlock bit 5 (`game_ids.h`, `game_select_init.c:329`); hard follows normal via difficulty selection (`kawashima_scene_update.cpp:1376`). Neither difficulty was reachable in a fresh, unseeded run. No claim of coverage for these or their quit/continue paths.

## Verification

The unmodified `node reference/runner.cjs` did **not** exit 0. Repeated runs stopped before tap 1: `native title screen not reached` or `could not identify native boot splash stages: 2 frames, 1 stages`. The in-page sample window at runner line 236 was 6500 ms; diagnostic runs measured the first native title at 7751 ms and 10710 ms.

In-memory diagnostics extended only the boot recording to 14500 ms and logged the first title timestamp. Both ran through all taps; boot-disclaimer still failed (top bad pixels 96.52% and 96.04%). The reference screenshots confirmed that daily Salir returns directly to the voice choice. Native showed broken age-label graphics instead of the two voice buttons, but tapping the Con voz position worked. The choice and quit thresholds account for that known difference. Quick Play had no separate quit confirmation either.

Re-scoring the diagnostic screenshots with the final limits and masks passed 14 Stroop, 12 calculation and 13 daily comparisons. This is not a clean runner pass: saved PNGs already contain the earlier masks, so pixels lost to those masks cannot be rechecked, and new raw-word snapshots require a fresh run. The diagnostic `report.json` files under scratch `ref-speed-diagnostic` and `ref-speed-voice` describe the earlier limits, not the rescoring. No runner, app, ROM or decomp files were changed.
