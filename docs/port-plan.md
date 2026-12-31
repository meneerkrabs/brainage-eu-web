# Native EU port: how the ANDP build works

Status: **native EU build shipped** in `web/` (served at the repository root, <https://meneerkrabs.github.io/brainage-eu-web/>). Built from the upstream USA `brainage-decomp-web` at commit `297fe8d`; source diff in [`../patches/andp-native.patch`](../patches/andp-native.patch).

## Why the ANDE WASM was not a simple ROM swap

The upstream player is the ANDE (USA) decompiled C compiled to wasm32. Pointed at the ANDP (Europe) ROM with only the header/SHA gate patched, it booted to the USA title screen and touch reached the game, then hung when leaving the title. Debugging with temporary markers showed:

1. `KawashimaScene_Destroy` -> `MicRec_Destroy` -> `MicRec_Stop` waited forever on `while (r->cbDone == 0)`.
2. `MicRec_Stop` called `Asr_StopRecognition`; the HLE ASR flush returned early because `g_asr_active` was 0.
3. `Asr_StartRecognition` had returned early because `data_020e60e4` (ASR engine ready) was 0: `Asr_InitEngine` had failed in `MicRec_Create`.
4. `Asri_InitCore` returned -2 because `Asri_LoadModelChunks` rejected the first model chunk: its header word 0 (2 for the British model) did not equal the mode argument 3 (US English) hardcoded by the ANDE code.
5. The ANDE code also requested `data/ASR/English/*`; ANDP has `British`, `French`, `German`, `Italian`, `Spanish` folders only.

The fix is to pass the selected EU language id to `Asr_InitEngine` (2 British, 4 French, 5 Spanish, 6 German, 7 Italian; Dutch falls back to British because there is no Dutch ASR model) and to remap `/ASR/English/` to the right folder in the HLE FS. With that, `Asri_InitCore` returns 0, the ASR worker becomes active, the stop callback fires, `MicRec_Stop` exits, and the title scene destroys cleanly. The next scenes (Quick Play intro, handedness question, Quick Training explanation) run.

## Language support

The ANDE decompilation had two locale stubs:

- `Locale_GetLanguage()` -> always 0
- `Locale_FormatAssetPath(format, x)` -> always formats with `0x65` (`e`)

Both are replaced with dynamic versions driven by `g_eu_language`, set from the web shell (`_web_set_language`) before `_web_boot()`:

| id | language | suffix | ASR model |
|---:|---|---|---|
| 1 | Nederlands | `d` | British (fallback) |
| 2 | English (UK) | `e` | British |
| 4 | Français | `f` | French |
| 5 | Español | `s` | Spanish |
| 6 | Deutsch | `g` | German |
| 7 | Italiano | `i` | Italian |

These ids match the model chunk headers and the language branches already present in the ANDE C (e.g. `Locale_GetLanguage() == 4` special cases in `kawashima_scene_init.c` / `result_scene.c`). One extra subtlety: ANDE code also uses several hardcoded English paths and plain names that need a language letter in ANDP. The HLE FS layer builds a candidate path before opening:

- `_e_ch.cmp` / `_e_sc.bin` / `_e.bmg` / `_e.dat` -> `_<char>_ch.cmp` etc.
- `_US_` -> `_<char>_`
- `r_syllables_us.dat` -> `r_syllables_<char>.dat`
- plain `_ch.` / `_sc.` -> `_<char>_ch.` / `_<char>_sc.` (needed for English too: e.g. `Title_bg_ch.cmp` -> `Title_bg_e_ch.cmp`, which is the "Dr Kawashima's Brain Training" title rather than the US "Brain Age" logo)
- `/ASR/English/` -> `/ASR/<British|French|Spanish|German|Italian>/`

The candidate is used if it exists in the NitroFS; otherwise the original path is tried (so shared files still load). The six ANDE-only paths (`Guide4_US`, `File_Nou_ch`, `Save_Data_ch`, `Save_Data_sc`, `r_syllables_us`, `Notes_US`) have explicit aliases as a fallback in the same function.

The EU retail release's own language-select screen lives in its ANDP ARM9 code, which is not part of the ANDE decompilation; the web shell provides a small language picker on the cover screen instead and remembers it in `localStorage`.

## Title screen graphics (EU split backdrop)

The EU title background is not one tile file like ANDE's `Title_bg_ch.cmp`. It consists of `Title_bg_noe_ch.cmp` (64 language-neutral tiles: orange bar, copyright line tiles) loaded at BG char offset 0 and `Title_bg_<lang>_ch.cmp` (512 tiles) loaded at BG char offset **0x800** (tile 64), with the Nintendo of Europe `Title_bg_noe_sc.bin` 32x32 map and `Title_bg_pl.bin` palette. The ANDE title scene loaded a single `Title_bg_ch.cmp` at offset 0, which produced the green blocks, broken logo, top garbage strip and garbled footer from the first port build. The port now issues both loads (noe at 0, localized at 0x800) and sets the main BG palette entry 0 (`HW_BG_PLTT_VU16[0]`) to white instead of the palette's dark green. Combining `Title_bg_noe_ch` + `Title_bg_<lang>_ch` render cleanly offline and on the build (orange top bar, clean title lettering, 3D head, NIKOLI copyright line).

The EU footer needs the Nintendo of Europe map variant: `Title_bg_sc.bin` only references the NIKOLI line, while `Title_bg_noe_sc.bin` fills the two columns above it with tiles 0x4d.. (from the same `Title_bg_noe_ch` + `Title_bg_<lang>_ch` char bank) to draw "© 2005 - 2006 Nintendo". The title scene now loads `Title_bg_noe_sc.bin` for `Gfx_LoadMainBg1Scr`. With both lines present the unshifted 3D head covered the first line, so the title branch now calls `SetPos(0x44, 18)` (frustumOffY 18 instead of 0) to lift the head clear; the EU head otherwise uses the same frustum/camera values as ANDE. Verified in the native build: both copyright lines and the head gap render cleanly.

CI: `.github/workflows/ci.yml` runs `wasm-repro` (fresh build from upstream + patch at Emscripten 7.0.1; must match the committed `wasm/brainage.wasm` SHA-256) and `web-smoke` (`tests/smoke.cjs` Playwright checks for `?lang=`, static assets, bad-ROM rejection, failed `?rom=` card).

URL parameters: `index.html?lang=<nl|en|fr|de|es|it|id>&rom=<CORS URL to .nds>` preselects the locale and fetches/boots the ROM through the normal SHA-256 gate (`main.js` `parseEuLanguageParam`, `handleRomUrl`, run before the cached-ROM auto-boot).

## Verified on the clean build (27 Dec 2026)

- English (id 2): EU title logo "Dr Kawashima's BRAIN TRAINING / How Old Is Your Brain?", EU menu Quick Play / Daily Training / Sudoku / Download; Quick Play shows "This is Quick Play mode..."; Quick Training -> "Which hand do you use to write?" (Left/Right) -> explanation pages.
- Nederlands (id 1): title "Hoe oud is uw brein?", menu "Demoversie / Dagelijkse training / Sudoku / Download"; Quick Play page "Dit is de Demo-versie. Handig om familie en vrienden te laten spelen." with buttons "Einde / Meer / Demo hersenleeftijdstest / Demo training / Demo sudoku".
- Français (id 4): "Version Démo" page and "Fin / Démo Evaluation / Démo Entraînement / Démo Sudoku".
- Three missing file requests during boot remain: `MDL:/Model/t_kawa_think_w.nsbca`, `t_kawa_think.nsbca`, `t_kawa_sneeze.nsbca`. They are rejected gracefully; no scene load failed and the 3D head still renders from the loaded model NARC. The EU disc apparently lacks those transition animations.

Not exercised end to end: every exercise, brain-age check flow, save/profile creation, Sudoku, Download/wireless, microphone recognition in each language, long sessions. The native port is the ANDE code base plus the patches above; any ANDP ARM9-only gameplay differences outside the tested paths could still surface.

## EU ASR grammars and Word Colour

`Asr_StartRecognition` builds its grammar from a per-mode string table. The ANDE build's tables are US English phoneme spellings; fed to the EU British model, mode 0 (Word Colour colours) fails to compile (`Asri_CompileWordGraph` returns 0 for a word such as `#blu`), `Asr_StartRecognition` returns -6, `MicRec_Start` still sets `running = 1`, and `MicRec_Stop` later spins forever on `cbDone`. That was the freeze after "Press here to start" in Quick Brain Age Check.

The port adds the EU grammar string tables and per-entry ids (extracted from ANDP ARM9 pointer tables) to `mic_rec_engine.c` for all six languages. Mode 0 = colours (blue/red/yellow/black answer ids 1..4), mode 1 = numbers 0-10, mode 2 = greetings (4 ids). Dutch has no ASR model; its tables use British phoneme spellings (`#blaU`, `#OUt`, ... and phonetic number spellings). `MicRec_SetMode` picks the table for `g_eu_language`. In addition `MicRec_Stop` no longer spins on `cbDone` because the HLE stop path is synchronous: when a session is active the callback already fired inside `Asr_StopRecognition`, otherwise there is nothing to wait for.

Two visual fixes belong to Word Colour:

- `CalculationR_ch.cmp` is the language-neutral white board for the Stroop scene; the `_<lang>_ch` variants are the calculation exercise art. `try_eu_lang_path` keeps `CalculationR_ch.cmp` unremapped.
- The scene's palette slot 0 is a dark colour in the EU palette; the title code (and this scene through the shared reset) sets the white backdrop.

After these changes Quick Brain Age Check reaches the actual Word Colour test: top screen shows a single large coloured word on white (e.g. "Blue" in black), touch shows only "Quit". Verified 27 Dec 2026.

## Boot splash base tile bank

The logo/copyright scenes (`kawashima_guides_and_logo_scene.c`) load `/data/Title/Logo_ch.cmp` as the shared base at BG0 char offset 0 and then `Locale_FormatAssetPath("/data/Title/Logo_%c_ch.cmp")` at offset 0x5000. The generic plain `_ch.` language insertion also rewrote `Logo_ch.cmp` to `Logo_<lang>_ch.cmp`, overwriting the base bank with the localized art. The loading quote then rendered as shredded fragments with `x` filler rows and dotted noise bands. `try_eu_lang_path` now returns the original path unchanged for `Logo_ch.cmp`. Verified across all six languages on 27 Dec 2026: clean quote, attribution "Ryuta Kawashima, MD" and signature on the boot splash.

## Download Play (Descarga DS) asset branch

Scene 8 (`SCENE_WIRELESS_MENU`) has two asset branches in the decompiled code, selected by `g_KawashimaHostSpecialFlag`:

- 0: US pack, `Com_HomeR_US_ch.cmp` + `Com_HomeR_US.NCER/.NANR`, two buttons.
- 1: EU pack, `Com_HomeR_EU_ch.cmp` + `Com_HomeR_EU_<lang>_ch.cmp` + `Com_HomeR_EU.NCER/.NANR`, three buttons.

The title scene originally reset the flag to 0, so the ANDE code loaded US assets against EU files. The EU build sets it to 1 in title init. `Com_HomeR_EU_ch.cmp` is a base tile bank (160 tiles) holding the flat grey shadow tiles (tile 44 is colour index 11 throughout; rows at +32 update in 2D OBJ mapping) and must not be locale-remapped. The generic `_ch.` insertion rule used to rewrite it to `Com_HomeR_EU_<lang>_ch.cmp`, overwriting the base bank with the localised card art; that is what produced the black dashed strips under the three cards. `try_eu_lang_path` now skips insertion when the tag before `_ch.` is an uppercase token such as `_EU` (`upper_tag`). Result: three rounded cards, Cálculo 30: Duelo / Demo / Descargar sudoku, with flat grey shadows; top screen message stays clean. Verified in Spanish on 27 Dec 2026.

## Sudoku button captions

The ANDE banks `Sudoku_ch.cmp` (main OBJ) and `SudokuBG_ch.cmp` (sub OBJ) contain English captions. ANDP adds `Sudoku_fwd_<lang>_ch.cmp` (0x4000 bytes; the English one equals `SudokuBG_ch.cmp[0x4000:]`). The ANDP ARM9 scene init (around `0x02047840`) loads it, copies 0x280 bytes per 0x400 from buffer offset 0x1000 (12 rows) into main OBJ at 0x5000 onwards, and loads all 0x4000 bytes into sub OBJ at 0x4000. `SudokuScene_InitScene` does the same.

## Build

```sh
git clone https://github.com/rustygraham/brainage-decomp-web upstream
cd upstream && git checkout 297fe8d
git apply --ignore-whitespace ../patches/andp-native.patch
python3 tools/build_wasm.py --emsdk ~/emsdk --jobs 8 --copy-web   # Emscripten 7.0.1
```

Copy `web/` (except its `README.md`) to the repository root, preserving `wasm/`.

## Earlier emulator fallback

`emulator/index.html` is the EmulatorJS / DeSmuME page from before the native routes worked. It runs the ANDP ROM in a WASM port of DeSmuME, needs no BIOS, and uses a 90 degree rotation for the book layout. Kept only as a fallback; the root page is the native build.
