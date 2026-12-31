# Dr Kawashima's Brain Training (Europe) in the browser

**English** · [Nederlands](README.nl.md)

A **native browser port** of the European Nintendo DS release of *Dr Kawashima's Brain Training: How Old Is Your Brain?* (PAL, game code `ANDP`), built from the decompiled C of the USA `ANDE` release and adapted to the European ROM.

## Play in the browser

**https://meneerkrabs.github.io/brainage-eu-web/**

1. Choose the game language: **English, Nederlands, Français, Deutsch, Español, Italiano**.
2. Load your own European `.nds` dump (game code `ANDP`, SHA-1 `a4c8b20886cbfc44311658b97aeb23b407f7aba2`). The ROM stays in this browser tab and is never uploaded.
3. Play. The title screen is the European menu (Quick Play / Demoversie, Daily Training / Dagelijkse training, Sudoku, Download).

### Direct start via URL parameters

The player accepts two optional query parameters:

- `lang` - `en`, `nl`, `fr`, `de`, `es`, `it` (or the numeric EU language ids `2, 1, 4, 6, 5, 7`). It preselects the language, stores it like a picker choice, and works with both `?rom=` and a previously remembered ROM.
- `rom` - a URL to an `.nds` file. It is fetched with CORS, then goes through the same SHA-256 verification as a local file before booting; a failed fetch or wrong dump shows the normal error card.

Example: `https://meneerkrabs.github.io/brainage-eu-web/?lang=nl&rom=https%3A%2F%2Fexample.com%2Fbrain-training-eu.nds`

The ROM is never uploaded; the browser still has to fetch it from wherever your URL points, so the host must allow cross-origin requests (CORS).

This is not an emulator: there is no DS CPU or cartridge-bus emulation. The game code is the decompiled C compiled to WebAssembly, the same native-port architecture as the upstream USA `brainage-decomp-web`, with the platform HLE layer supplying 2D/3D video, SDAT audio, input, mic/ASR and a NitroFS file reader that mounts your own ROM.

**Controls:** the mouse or a finger acts as the stylus on the touch page. Keyboard: arrows = D-pad, `Z` = A, `X` = B, `Q`/`W` = L/R, `Enter` = Start, `Shift` = Select, `S`/`A` = X/Y. Brain Training is played holding the DS like a book; the shell renders the two screens side by side (book-right by default; switch layout in Settings).

## What the native ANDP build changes

The upstream `brainage-decomp-web` (24 December 2026) hardcodes the USA `ANDE` release: its ARM9 C, `.data`/`.rodata`, relocations, ASR language and front-end gates. The European `ANDP` ROM is a different ARM9 build with six language packs. The port in this repo is the upstream engine plus these changes (source diff in [`patches/andp-native.patch`](patches/andp-native.patch), details in [`docs/port-plan.md`](docs/port-plan.md)):

- **ARM7:** the ANDP ARM7 stored binary is byte-identical to ANDE (`abef0964...`), so all 846 ARM7 functions carry over unchanged.
- **ASR language model:** the ANDE code asks for `data/ASR/English` with engine mode 3 (US English). ANDP ships British, French, German, Italian and Spanish models; that mismatch made `Asr_InitEngine` fail, which made leaving the title screen hang in `MicRec_Stop` (its `cbDone` wait never got a callback). The port passes the selected EU language id to `Asr_InitEngine` (British = 2, French = 4, Spanish = 5, German = 6, Italian = 7; Dutch has no ASR model and uses British), and remaps the hardcoded `data/ASR/English/` requests to the right language folder.
- **Locale hooks:** in the ANDE decomp `Locale_GetLanguage()` was a stub returning 0 and `Locale_FormatAssetPath()` always formatted the character `e`. They now use the EU language ids (1 Dutch, 2 English UK, 4 French, 5 Spanish, 6 German, 7 Italian) and format the matching `d/e/f/g/i/s` suffix.
- **Language-aware file paths:** hardcoded English suffixes and names in the ANDE code (`_e_ch.cmp`, `_e.bmg`, `_e_sc.bin`, `_e.dat`, `_US_`, plain `_ch.cmp`/`_sc.bin`, `r_syllables_us.dat`) now resolve to the selected language variant in the ANDP NitroFS when it exists. Six ANDE-only paths are aliased to their `_e` equivalents.
- **Front-end:** the gate accepts the ANDP header and SHA-256, the UI text names the European release, and a language picker on the cover screen calls the new `_web_set_language` export before boot.
- **Title graphics:** the EU backdrop tiles are split over two files: `Title_bg_noe_ch.cmp` (64 language-neutral tiles, at BG char offset 0) and `Title_bg_<lang>_ch.cmp` (512 title tiles, at offset 0x800). ANDE loaded one combined `Title_bg_ch.cmp` at offset 0, which produced a garbled title (green blocks, broken logo, garbage strip) when fed the EU data. The title scene now loads both files at the right offsets, uses the Nintendo-of-Europe title map `Title_bg_noe_sc.bin` (both copyright lines), sets the main backdrop (palette entry 0) to white, and lifts the 3D head's title frustum (`SetPos(0x44, 18)` instead of `SetPos(0x44, 0)`) so the chin no longer covers the first copyright line. Some ANDE-data string paths also get the EU language variant via the HLE.

- **Per-language speech recognition:** the ANDE code ships US English grammars (colours, numbers, greetings) that do not compile against the British/EU ASR models. Mode 0 (Word Colour) failed grammar compilation, after which `MicRec_Stop` waited forever on `cbDone` when leaving the explanation scene. The port now uses the EU grammar lists per language (colours, numbers 0-10 and greetings; Dutch via phonetic spellings for the British model) and `MicRec_Stop` no longer waits for a callback that never arrives.
- **Word Colour (Stroop):** the scene loads the language-neutral `CalculationR_ch.cmp` background (not the calculation exercise's `_<lang>_ch` variant), restoring the white board and coloured words.
- **Download Play (Descarga DS):** the title now sets `g_KawashimaHostSpecialFlag` to 1, so scene 8 uses the EU asset pack `Com_HomeR_EU_*.cmp` plus `Com_HomeR_EU.NCER/NANR`. The language-tag rule leaves the base `Com_HomeR_EU_ch.cmp` tile bank (the grey shadow tiles) untouched. Without these two changes the sprite cells and tile banks do not match and black fragments appear under the cards.
- **Boot splash (Logo/Copyright):** the logo scenes load `Logo_ch.cmp` as the shared base tile bank at offset 0 and `Logo_<lang>_ch.cmp` separately at offset 0x5000. The generic `_ch.` language rule rewrote `Logo_ch.cmp` to `Logo_<lang>_ch.cmp`, overwriting the base bank with the wrong artwork and scrambling the loading-screen quote into fragments and `x` rows. `Logo_ch.cmp` now stays unremapped; the loading screen is clean in all six languages.
- **Sudoku button captions:** the localised corner buttons (Salir / Rehacer / Atrás / Corregir and their equivalents) are in `Sudoku_fwd_<lang>_ch.cmp`, which the ANDE code never loads. Like the European ARM9, `SudokuScene_InitScene` now copies its twelve label chunks into the main OBJ bank and loads the whole file as the second half of the sub OBJ bank.

## Verified

Tested on the clean build (headless Chrome via Playwright) on 27 December 2026:

- **Title screen (all languages):** clean EU title: orange top bar, white background, "Dr Kawashima's BRAIN TRAINING / How Old Is Your Brain?", 3D Dr Kawashima head, and both copyright lines "© 2005 - 2006 Nintendo" and "© 2006 NIKOLI Co.,Ltd." with the head clear of the text.

- **Direct start:** `?lang=nl&rom=<CORS URL>` booted the Dutch title with both copyright lines and the head clear of the text, without any clicks; `?lang=fr` preselects French on the normal file-picker flow.
- **English:** boots to the European title screen *Dr Kawashima's BRAIN TRAINING* / "How Old Is Your Brain?" with the EU menu; Quick Play opens the EU text "This is Quick Play mode..."; Quick Play -> Quick Training -> handedness question ("Which hand do you use to write?", Left/Right) -> "Now I'll explain the training..." -> "Touch above to read more".
- **English (Word Colour):** Quick Play -> Quick Brain Age Check -> seven explanation pages -> "Press here to start": the test starts without freezing; the coloured word ("Blue" in black, earlier "Black" in red) renders cleanly on white, and the touch screen shows only the "Quit" button.
- **Español (Descarga DS):** Spanish title and menu; Descarga DS shows the three cards "Cálculo 30: Duelo", "Demo" and "Descargar sudoku" with icons, green borders and smooth grey drop shadows, with no black bands or clipped text.
- **Boot splash in six languages:** the loading quote (Ryuta Kawashima, MD plus signature) renders cleanly in Dutch, English, French, German, Spanish and Italian, with no scattered fragments, `x` rows or noise bands.
- **Nederlands:** title screen "Hoe oud is uw brein?" with menu "Demoversie / Dagelijkse training / Sudoku / Download"; Quick Play intro shows the Dutch text "Dit is de Demo-versie. Handig om familie en vrienden te laten spelen." (loaded from `msg_normal_d.bmg`), touch buttons "Einde / Meer / Demo hersenleeftijdstest / Demo training / Demo sudoku".
- **Français:** "Version Démo" screen and buttons "Fin / Démo Evaluation / Démo Entraînement / Démo Sudoku".

Not yet exercised end to end: the remaining brain-age check tests, every training exercise, save/profile data, Sudoku, actual wireless play, and live microphone input on each language. Known harmless misses: three animation files requested by name during boot (`MDL:/Model/t_kawa_think_w.nsbca`, `t_kawa_think.nsbca`, `t_kawa_sneeze.nsbca`) do not exist on the EU disc; the game continues.

## Why the EU ROM cannot simply be dropped into the US WASM

Measured with [`tools/analyze_rom.py`](tools/analyze_rom.py); details in [`docs/analysis.md`](docs/analysis.md) and [`reports/andp-analysis.json`](reports/andp-analysis.json). No ROM is included in this repository.

| | ANDE (USA Rev 1, upstream) | ANDP (Europe, measured) |
|---|---:|---:|
| ROM size | 16,777,216 B | 16,777,216 B |
| ARM9 binary | 864,792 B | 878,584 B (+13,792 B) |
| ARM7 binary | 159,524 B | 159,524 B |
| NitroFS files | 572 | 998 |
| NitroFS payload | 6,976,591 B | 12,083,731 B |

- **ARM7 is byte-identical** (`abef0964e4dde0ad115b814ff5b31a3e748c48691bed8cd4e910bb709069b931`).
- **ARM9 differs.** The ANDP ARM9 has SHA-256 `d765014178b3a7df65ad17dfa39c3958ec2b7d5b4266d90a1d4c5ed5eca4eb16` and is 13,792 bytes larger. Of the 2,977 main-RAM ANDE ARM9 functions that can be compared, **582 are byte-identical at the same address** (72,814 bytes). The identical region ends at `0x0202583c`; above that address no ANDE function matches at its old address (AND-relative addresses in literal pools make raw-byte matching undercount shared code anyway).
- **NitroFS grew by 426 files.** 558 paths are shared (474 identical, 84 changed); 440 files exist only in ANDP, 14 only in ANDE. ANDP adds the six language packs (`_d`, `_e`, `_f`, `_g`, `_i`, `_s`), language-select assets under `data/Title/`, and ASR models for British English, French, German, Italian and Spanish (no Dutch model).

## Repository layout

- `index.html`, `main.js`, `style.css`, `sw.js`, `nds-header.js`, `manifest.webmanifest`, worklets, `wasm/` - the native browser player served by GitHub Pages.
- `emulator/index.html` - earlier emulator-based page (EmulatorJS), kept as a fallback; the root page is the native build.
- `patches/andp-native.patch` - source diff against upstream `brainage-decomp-web` at commit `297fe8d`.
- `tools/analyze_rom.py` - ROM header, hashes, NitroFS inventory and ANDE comparison.
- `docs/analysis.md` - the measurements above; `docs/port-plan.md` - native-port notes, verified limits and build steps.
- `reports/andp-analysis.json` - machine-readable report (hashes, names and counts only).
- `.github/workflows/ci.yml`, `tests/` - public-repo CI: reproducible WASM build check and Playwright browser smoke tests (details below).

## Rebuild the WASM

```sh
git clone https://github.com/rustygraham/brainage-decomp-web upstream
cd upstream && git checkout 297fe8d
git apply --ignore-whitespace ../patches/andp-native.patch
# Emscripten 7.0.1 installed via emsdk at ~/emsdk
python3 tools/build_wasm.py --emsdk ~/emsdk --jobs 8 --copy-web
# the built files are in web/: index.html, main.js, style.css, nds-header.js, wasm/
```

The patched `web/` output is what this repository serves at the root. The diff was generated from a clean clone at the same commit.

## CI (GitHub Actions)

Every push, pull request and manual dispatch runs two jobs on GitHub's public-repo runners:

- **wasm-repro**: checks out upstream `brainage-decomp-web` at commit `297fe8d`, applies `patches/andp-native.patch`, installs Emscripten 7.0.1 and rebuilds the WASM. The job fails unless the fresh `brainage.wasm` is byte-identical to `wasm/brainage.wasm` in this repo, and uploads the built file as an artifact.
- **web-smoke**: installs Playwright Chromium and runs `tests/smoke.cjs` against a local server. It checks the `?lang=...` preselect, six language options, WASM asset delivery, rejection of an invalid ROM, and the error card for a failed `?rom=` URL fetch. No game ROM is needed.

There is also a **reference-pixels** workflow (`.github/workflows/reference-pixels.yml`): each tour in `tests/reference/tours/*.json` runs as its own job, fetches the ROM via `fetch-rom.sh` (PlanetEmu or `ANDP_ROM_URL`, SHA-256 check, Actions cache) and compares the native build pixel by pixel against EmulatorJS DeSmuME (`desmume2015`). The tours cover boot, title, menus, Descarga DS, profile, Sudoku, options, Stroop, the nine daily trainings via the generated unlocked save (`fixtures/generate.cjs`) and the Quick Play/Brain Age Check paths. Every job uploads native/DeSmuME/diff PNGs and `report.json`; known native rendering differences are documented per tour in `tests/reference/REPORT-*.md` and `tests/reference/tours/REPORT-*.md`.

Run the browser smoke test locally with `cd tests && npm install && npx playwright install chromium && node smoke.cjs`. Local reference-tour instructions are in `tests/reference/README.md`.

## ROM identity

- No-Intro: `Dr Kawashima's Brain Training - How Old Is Your Brain (Europe) (En,Fr,De,Es,It,Nl).nds`
- Game code `ANDP`, 16,777,216 bytes
- SHA-1 `a4c8b20886cbfc44311658b97aeb23b407f7aba2`
- SHA-256 `6b7beaf059af57c6b53717f851554aa83996d43b9d455dcc176a44fa55f75b43`
- ANDE reference: `Brain Age: Train Your Brain in Minutes a Day! (USA) (Rev 1)`, SHA-256 `ac83193346fdca6ea449a6cb60bbe44d327eeb66f2d619d9b1bf8f73600faf5e`

**No game files, ROMs or BIOS dumps are in this repository.** Supply your own dump.

## Credits

Upstream projects by [rustygraham](https://github.com/rustygraham): `brainage-decomp`, `brainage-decomp-web`, `brainage-decomp-multiplayer`. This port builds on the `brainage-decomp-web` decompiled sources, HLE platform layer and web shell; their authors retain all rights, and the upstream repositories ship no licence file. Not affiliated with Nintendo. If you are the upstream author and want this adapted port taken down or reworked into a fork, open an issue.
