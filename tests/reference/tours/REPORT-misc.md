# Fresh Spanish save: menus, profile introduction and Sudoku

Run each `misc-*.json` **separately** from Menú (`REFERENCE_TOURS=tests/reference/tours/misc-menus.json`, etc.). The runner shares game state between files in one invocation; `core.json` already leaves Menú. Use separate output directories. Raw taps below are DS coordinates, not portrait pixels. No stored save, clock setting or language preference was edited. Spanish was selected by boot at (191,96); no other language was required.

## Routes

- `misc-menus`: Prueba (192,97), Fin (241,36), Descarga DS (38,97), Leer (241,154), Fin, Sudoku (90,97), Leer, Atrás (241,36). On a new save the yellow page says to create a profile in Práctica diaria; it is not a puzzle selector.
- Descarga DS: both pages are unmasked `saveOnly`. Native lacks the grey rounded outline and tail around Kawashima’s dialogue (portrait top roughly x=4–187, y=47–198). DeSmuME also shows animated continuation dots; the head, antialiasing and Leer pulse vary. The text and three green cards remain visible. Separate native-only disposable runs selected Cálculo 30: Duelo (187,96), Demo (114,96) and Descargar sudoku (40,96). Each led to “Error de conexión. Apaga tu consola Nintendo DS.” with blank touch screen, not a lobby. Fin did not recover the duel. These terminal taps are not replayed in the returning route; no wireless transfer tested.
- `misc-profile`: Práctica diaria (140,97), Leer ×5 through research, exercise and clock text, Sí (23,143), Derecha (123,144), Leer ×5 through “¿Qué es la edad cerebral?” to the A/B brain illustrations. The tutorial overlay and clock are unmasked `saveOnly`: native shows black fragments around the cue and corrupt date digits; time is not synchronized. This is onboarding, not an existing profile list. No assessment completed or signature, birthday, profile confirmation or save attempted. No Options, settings rows, credits or profile management appeared on this path. The blue globe visible in DeSmuME at home is absent on native.

- `misc-sudoku`: Prueba (192,97) → Prueba de sudoku (40,96) → Derecha (123,144). Advance at (241,154) through digits, columns, rows, boxes, solution, zoom, large numbers, notes, erase, back, exit and Adel. The demo goes straight into a fixed puzzle, not difficulty selection. Tap blank row 1 column 3 (208,52), zoom out (14,44), then Quit (241,36). The last capture is diagnostic: on return to Prueba native has grey sprite fragments around the text. The native play buttons read Quit / Undo / Zoom Out / Erase instead of Salir / Rehacer / Atrás / Corregir. Guide highlights have broken corners and fluctuate between yellow and red. Full Sudoku selection, separate lessons, difficulty, rankings and saved games remain behind the profile gate.

## Comparison scope

Dialogue checks mask the moving head on top `[0,144,192,112]` while retaining title and dialogue. Home returns mask top `[25,130,140,102]` and touch `[150,0,42,32]` (head and missing globe); all four menu choices remain checked. On Sudoku column, row and large-number examples, `[126,0,64,32]` on touch excludes the pulsing Leer button, not the board. Fixed delays avoid waiting indefinitely on animated faces. `saveOnly` is evidence, not parity.

## Verification

The checked-in runner with 50 ms sampling failed before the tour (`native title screen not reached`, line 268; under load also line 264, two frames/one stage). Its 6500 ms window ended before the native title. Extending just that window in scratch also exposed a `boot-disclaimer` fade-selection failure. No repository runner changes made.

For independent validation, a scratch copy of the original runner used a 20 s native boot deadline and, for profile and Sudoku, a settled title sample 1300 ms after first orange. No tour logic or boot thresholds changed. All three isolated runs returned OK: 36 asserted tour checkpoints, five evidence-only captures. Reports and PNGs: `~/.hermes/cache/scratch/ref-misc/base-{menus,profile,sudoku}/`. Descarga DS top bad pixels / MAE: 16.85% / 19.73, touch 2.26% / 2.60. After Leer: top 16.26% / 19.88, touch 0% / 0.45. These scores include animated head and button differences, not just the missing border.
