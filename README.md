# Dr Kawashima's Brain Training (Europe) in the browser

**English** · [Nederlands](README.nl.md)

Research, tooling and a playable browser build for the European Nintendo DS release of *Dr Kawashima's Brain Training: How Old Is Your Brain?* (PAL, game code `ANDP`).

## Play in the browser

**https://meneerkrabs.github.io/brainage-eu-web/**

Load your own European `.nds` dump (game code `ANDP`) and play. The page runs the ROM in an EmulatorJS / DeSmuME WebAssembly core ([`index.html`](index.html)); your file stays in the browser and all six languages of the European release work. After picking a language, press **Rotate 90°** for the game's book layout.

Verified on the live page: the European language picker shows all six languages; choosing **English** reaches the European title screen and its menu (Quick Play, Daily Training, Sudoku, Download); choosing **Nederlands** reaches the Dutch health-and-safety warning and its touch prompt.

This player is emulator-based, not the native decompilation port this repo started on. The native route is unfinished: the USA (`ANDE`) decompiled game code boots the European (`ANDP`) ROM to the US title screen and reacts to touch, but hangs when a mode starts, and the EU language-select code has no equivalent in the ANDE decomp. See [`docs/port-plan.md`](docs/port-plan.md) for what was tried and [`docs/analysis.md`](docs/analysis.md) for the ROM measurements. The sections below describe that research.

## Why the EU ROM cannot simply be dropped into the US WASM

Upstream (24-25 December 2026) publishes:

- [`brainage-decomp`](https://github.com/rustygraham/brainage-decomp): a matching decompilation of *Brain Age: Train Your Brain in Minutes a Day!* (USA Rev 1, game code `ANDE`), 2,988 ARM9 + 846 ARM7 functions.
- [`brainage-decomp-web`](https://github.com/rustygraham/brainage-decomp-web) and [`brainage-decomp-multiplayer`](https://github.com/rustygraham/brainage-decomp-multiplayer): bring-your-own-ROM WebAssembly ports that compile that decompiled C and the ANDE data sections to wasm32. Your own ANDE USA Rev 1 `.nds` supplies the NitroFS assets and the 256 KiB SRAM; the HLE NitroFS reader parses FNT/FAT from the mounted ROM at runtime.

So the WASM does not execute ARM machine code from the cartridge. It executes C compiled from the ANDE decompilation, plus `.data`/`.rodata` and pointer relocations generated from the ANDE build. The platform layer (2D/3D PPU, SDAT audio, HLE OS/CARD/input/mic/ASR and the generic NitroFS reader) is game-agnostic, but the game code and data are pinned to ANDE. The front-end additionally knows ANDP and rejects it (`web/nds-header.js`), and a SHA-256 gate accepts only the ANDE USA Rev 1 ROM (`web/main.js`).

## Verified findings on the European ANDP ROM

Measured with [`tools/analyze_rom.py`](tools/analyze_rom.py); details in [`docs/analysis.md`](docs/analysis.md) and [`reports/andp-analysis.json`](reports/andp-analysis.json). No ROM is included in this repository.

| | ANDE (USA Rev 1, upstream) | ANDP (Europe, measured) |
|---|---:|---:|
| ROM size | 16,777,216 B | 16,777,216 B |
| ARM9 binary | 864,792 B | 878,584 B (+13,792 B) |
| ARM7 binary | 159,524 B | 159,524 B |
| NitroFS files | 572 | 998 |
| NitroFS payload | 6,976,591 B | 12,083,731 B |

- **ARM7 is byte-identical.** The ANDP ARM7 stored binary has SHA-256 `abef0964e4dde0ad115b814ff5b31a3e748c48691bed8cd4e910bb709069b931`, the same hash that upstream `BUILDING.md` lists for the ANDE ARM7. All 846 ARM7 functions carry over unchanged.
- **ARM9 differs.** The ANDP ARM9 has SHA-256 `d765014178b3a7df65ad17dfa39c3958ec2b7d5b4266d90a1d4c5ed5eca4eb16` and is 13,792 bytes larger. Of the 2,977 main-RAM ANDE ARM9 functions that can be compared, **582 are byte-identical at the same address** (72,814 bytes; 567 library functions and 15 runtime/exception functions that live in game source files). The identical region ends at `0x0202583c`; above that address no ANDE function matches at its old address. A whole-image 4-byte-aligned scan for the sampled `Calc_*` functions found no identical copy elsewhere either. Caveat: ANDE code embeds absolute data addresses in literal pools, so bytes can differ even when the source is the same. 582 is a lower bound on unchanged code, not a function-level diff.
- **NitroFS grew by 426 files.** 558 paths are shared: 474 identical, 84 changed. 440 files exist only in ANDP, 14 only in ANDE. ANDP adds the language packs: per-language assets with suffixes `_d` (Dutch), `_e` (English), `_f` (French), `_g` (German), `_i` (Italian) and `_s` (Spanish), a language-select screen under `data/Title/` (`LanguageA_*`, `LanguageB.*`), and ASR models for British English, French, German, Italian and Spanish (ANDE ships English only; ANDP has no Dutch ASR model).

## What an EU port needs

1. A decompilation of the ANDP ARM9 binary (the ARM7 half is already identical). The ANDE decompilation is the baseline: its C sources, symbol map and `NDS_DECOMP_PLAYBOOK.md` (mwccarm, 6-gate builds, ROM-level negative controls).
2. Regenerated data tables and relocations for ANDP. Upstream `tools/gen_web_data.py` reads the ANDE `.s` data sections.
3. An ANDP NitroFS manifest, plus removal of the ANDE-only checks in `web/nds-header.js` and `web/main.js`.
4. Testing all six languages and the microphone/ASR paths.

This is not a small patch; the ANDE decompilation came out of a dedicated AI-agent pipeline. For immediate EU play, a DS emulator in WASM is the alternative, but that is emulation and not what this port is about. See [`docs/port-plan.md`](docs/port-plan.md).

## Repository layout

- `tools/analyze_rom.py` - parses an `.nds`, prints the header, hashes, ARM sizes, NitroFS inventory, compares it with the upstream ANDE manifest and the ANDE per-function reference hashes, and writes JSON.
- `docs/analysis.md` - the measurements behind the table above.
- `index.html` - the playable browser build (EmulatorJS / DeSmuME core loaded from cdn.emulatorjs.org).
- `docs/port-plan.md` - routes, blockers and next steps, including what happened when the ANDE WASM was pointed at the ANDP ROM.
- `reports/andp-analysis.json` - machine-readable report from the ROM analysed here (hashes, names and counts only, no ROM data).

## Run

```sh
python3 tools/analyze_rom.py \
  --rom "/path/to/Dr Kawashima's Brain Training - How Old Is Your Brain (Europe) (En,Fr,De,Es,It,Nl).nds" \
  --json reports/andp-analysis.json
```

The script downloads the pinned upstream reference files into `local/upstream/` on first run (or pass `--manifest` and `--sources`). Python 3 standard library only.

## ROM identity

- No-Intro: `Dr Kawashima's Brain Training - How Old Is Your Brain (Europe) (En,Fr,De,Es,It,Nl).nds`
- Game code `ANDP`, 16,777,216 bytes
- SHA-1 `a4c8b20886cbfc44311658b97aeb23b407f7aba2`
- SHA-256 `6b7beaf059af57c6b53717f851554aa83996d43b9d455dcc176a44fa55f75b43`
- ANDE reference: `Brain Age: Train Your Brain in Minutes a Day! (USA) (Rev 1)`, SHA-256 `ac83193346fdca6ea449a6cb60bbe44d327eeb66f2d619d9b1bf8f73600faf5e`

**No game files, ROMs, BIOS dumps or upstream source code are in this repository.** Supply your own legal dump.

## Credits

Upstream projects by [rustygraham](https://github.com/rustygraham): `brainage-decomp`, `brainage-decomp-web`, `brainage-decomp-multiplayer`. Not affiliated with Nintendo or the upstream author. The upstream repositories ship no licence file; this repository links to them and contains only its own tooling, measurements and text.
