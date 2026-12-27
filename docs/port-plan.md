# Port plan

Goal: a browser build that runs the European ANDP release (*Dr Kawashima's Brain Training: How Old Is Your Brain?*).

Status (26 December 2026):

- **Playable build:** [`web/index.html`](../web/index.html) (live at <https://meneerkrabs.github.io/brainage-eu-web/>) runs the ANDP ROM in an EmulatorJS / DeSmuME WebAssembly core. This is emulation, not a native port. See "Alternative B" below.
- **Native decompilation port:** not started. No ANDP decompilation exists (checked: no GitHub project for ANDP, none in recompsoftware.com / recompendium.com, nds-nx only has an untested ANDE entry). The ANDE WASM was tried against the ANDP ROM as a shortcut; it does not work (next section).

## What was tried: ANDE WASM with the ANDP ROM

The upstream `brainage-decomp-web` build (Emscripten 7.0.1, 434 TUs, 670 KB wasm) was rebuilt locally and patched to accept the European ROM: `nds-header.js` accepted `ANDP` and the SHA-256 gate was pointed at the ANDP ROM. Temporal debug exports were added to read a few game globals.

Result:

- The game boots to the ANDE title screen ("Brain Age ... MENU" with Quick Play / Daily Training / Sudoku / Download). The NitroFS HLE reader parses the ANDP FNT/FAT fine.
- Touch input works: `g_TouchState` becomes (200, 96) on a click on Quick Play, `TouchBtnMgr` hit-tests button 1, the scene requests `SCENE_QUICK_PLAY_INTRO` (4) and the manager advances to fade state 3.
- The page then hangs (main thread unresponsive) at the scene 3 -> 4 transition.
- Failed FS opens recorded before the hang:
  - `MDL:/Model/t_kawa_think_w.nsbca`, `MDL:/Model/t_kawa_think.nsbca`, `MDL:/Model/t_kawa_sneeze.nsbca`
  - `data/ASR/English/{dtb,hmm,tree,phn,mdc,str}.bin` (ANDP ships British / French / German / Italian / Spanish ASR only)
- 14 ANDE NitroFS paths do not exist in ANDP: the six ASR files above, `data/Menu/Guide/Guide4_US_ch.cmp`, `data/Menu/File/File_Nou_ch.cmp`, `data/Menu/File/Save_Data_ch.cmp`, `data/Menu/File/Save_Data_sc.bin`, `data/Menu/File/File_Trial_pl.bin`, `data/Text/r_syllables_us.dat`, `data/Text/text20.NFTR`, `data/Title/Notes_US_ch.cmp`.
- Six path aliases were added in `hle_fs.c` (`Guide4_US` -> `Guide4_e`, `File_Nou_ch` -> `File_Nou_e_ch`, `Save_Data_ch` -> `Save_Data_e_ch`, `Save_Data_sc` -> `Save_Data_e_sc`, `r_syllables_us` -> `r_syllables_e`, `Notes_US` -> `Notes_e`). The hang remained.
- The EU language-select screen and per-language routing do not exist in the ANDE game code at all, so even a fixed shortcut would be an English-only, half-mismatched build.

Conclusion: the ANDE code is not a drop-in for the ANDP assets. A native EU build needs ANDP ARM9 code.

## What carries over from upstream for a native build

- The platform/HLE layer and web shell: PPU 2D, 3D GPU, SDAT audio, HLE for OS / CARD / input / mic / ASR, the generic NitroFS reader, the PWA UI. These do not depend on the game region.
- The ARM7 half of the decompilation: byte-identical, so all 846 ARM7 functions and their C sources apply unchanged.
- The build and data tooling structure: `tools/build_wasm.py`, `tools/gen_web_data.py`, the reloc generator, the manifest format.
- The matching workflow: the upstream `NDS_DECOMP_PLAYBOOK.md` (CodeWarrior mwccarm toolchain, batch matching, 6-gate build, ROM-level negative controls) and the ANDE C sources as the baseline for every ANDP function that still matches.

## What a native port has to do

1. **ARM9 function map for ANDP.** Turn the ANDE symbol map into an ANDP map: identify identical functions (address-shifted or not), changed functions, added functions and removed functions. The 13,792 B growth and the 84 changed data files are the main deltas. A normalised diff (branch targets, literal pools) is required; the raw byte comparison in `tools/analyze_rom.py` undercounts shared code.
2. **ARM9 matching decomp.** Reconstruct ANDP's ARM9 binary from C. Reuse ANDE C sources where the function still matches; write new C for language selection and the changed functions; prove a byte-identical rebuild of the ANDP ARM9 (upstream proof style). This needs the retail ANDP ROM as reference and the matching CodeWarrior mwccarm toolchain (plus the ARM7 BIOS only as a key input, as upstream does).
3. **Data/relocations for ANDP.** Regenerate `web_data.c`, `web_rodata.c`, `web_relocs.c` from the ANDP data sections.
4. **Manifest and gates.** Build an ANDP NitroFS manifest; accept ANDP and reject ANDE in `web/nds-header.js`; replace the ANDE SHA-256 with the ANDP SHA-256 in `web/main.js`; update the "expected cartridge" UI text.
5. **Language and ASR testing.** Test all six languages (EN, FR, DE, ES, IT, NL) and the mic paths. Note: there is no Dutch ASR model in the ROM.

## Work estimate and risks

- The cheap part is the exact half: ARM7, platform layer, build tooling.
- The expensive part is the ANDP ARM9 decompilation. Upstream reports doing the ANDE version with a multi-tier AI-agent pipeline and a large model/token budget.
- Required inputs: the ANDP ROM, the matching mwccarm compiler build(s), ARM7 BIOS for packaging checks, and Emscripten for the final wasm build.

## Alternatives

- **A. Native decompilation port.** See above. Not finished.
- **B. WASM DS emulator (implemented).** [`web/index.html`](../web/index.html) embeds EmulatorJS (CDN `cdn.emulatorjs.org`) with the DeSmuME 2015 core (`desmume2015`), which needs no BIOS files. The user picks their own ANDP `.nds`; the file stays local via a blob URL. The core option `desmume_pointer_type=touch` makes mouse clicks act as absolute stylus taps; `EJS_disableLocalStorage` is set so that default core option is honoured. The page offers **Rotate 90°** in the header: after picking a language the game switches to its sideways book layout, and a 90° video rotation gives the side-by-side upright view. All six languages work.
- **C. Partial hack.** Tried and rejected; see the experiment above.

## Next steps for the native route

1. Build the ANDP function map (normalised diff of ANDP ARM9 against ANDE reference functions; classify identical/shifted/changed/added).
2. Decide scope for the first build: single language (English) before all six? Upstream's ANDE first build was English-only.
3. Only then start matching C; keep `docs/analysis.md` and `reports/` updated.
