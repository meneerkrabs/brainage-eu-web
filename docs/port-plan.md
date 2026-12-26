# Port plan

Goal: a browser build that runs the European ANDP release (*Dr Kawashima's Brain Training: How Old Is Your Brain?*) without an emulator, following the architecture of `brainage-decomp-web`: game C compiled to wasm32, a platform/HLE layer standing in for the DS, and the user's own ROM supplying NitroFS assets and SRAM.

Current status: analysis only. No ANDP decompilation or playable build exists yet (checked 26 December 2026: no GitHub project for ANDP, none in recompsoftware.com / recompendium.com, no entry in the nds-nx compatibility list beyond the untested ANDE entry).

## What carries over from upstream

- The platform/HLE layer and web shell: PPU 2D, 3D GPU, SDAT audio, HLE for OS / CARD / input / mic / ASR, the generic NitroFS reader, the PWA UI. These do not depend on the game region.
- The AND7 half of the decompilation: byte-identical, so all 846 ARM7 functions and their C sources apply unchanged.
- The build and data tooling structure: `tools/build_wasm.py`, `tools/gen_web_data.py`, the reloc generator, the manifest format.
- The matching workflow: the upstream `NDS_DECOMP_PLAYBOOK.md` (CodeWarrior mwccarm toolchain, batch matching, 6-gate build, ROM-level negative controls) and the ANDE C sources as the baseline for every ANDP function that still matches.

## What has to be done

1. **AND9 function map for ANDP.** Turn the ANDE symbol map into an ANDP map: identify identical functions (address-shifted or not), changed functions, added functions and removed functions. The 13,792 B growth and the 84 changed data files are the main deltas. A normalised diff (branch targets, literal pools) is required; the raw byte comparison in `tools/analyze_rom.py` undercounts shared code.
2. **AND9 matching decomp.** Reconstruct ANDP's ARM9 binary from C. Reuse ANDE C sources where the function still matches; write new C for language selection and the changed functions; prove a byte-identical rebuild of the ANDP ARM9 (upstream proof style). This needs the retail ANDP ROM as reference and the matching CodeWarrior mwccarm toolchain (plus the ARM7 BIOS only as a key input, as upstream does).
3. **Data/relocations for ANDP.** Regenerate `web_data.c`, `web_rodata.c`, `web_relocs.c` from the ANDP data sections.
4. **Manifest and gates.** Build an ANDP NitroFS manifest; accept ANDP and reject ANDE in `web/nds-header.js`; replace the ANDE SHA-256 with the ANDP SHA-256 in `web/main.js`; update the "expected cartridge" UI text.
5. **Language and ASR testing.** The EU build adds a language-select screen and language-specific assets and ASR models; test all six languages (EN, FR, DE, ES, IT, NL) and the mic paths. Note: there is no Dutch ASR model in the ROM, so voice exercises in Dutch probably fall back to another language or are unavailable; verify.

## Work estimate and risks

- The cheap part is the exact half: ARM7, platform layer, build tooling.
- The expensive part is the ANDP ARM9 decompilation. Upstream reports doing the ANDE version with a multi-tier AI-agent pipeline and a large model/token budget.
- Required inputs: the ANDP ROM (present here), the matching mwccarm compiler build(s), ARM7 BIOS for packaging checks, and Emscripten for the final wasm build. None of these are in this repository.

## Alternatives

- **WASM DS emulator.** Run the ANDP ROM in an emulator compiled to WebAssembly (e.g. melonDS-based). Instant EU support, six languages, no decompilation, but it is emulation, not a native decompilation port. Useful as a reference to play the EU ROM today.
- **Partial hack.** Relax the US port's gates and mount the ANDP ROM with ANDE code. Rejected as a route: the game code and data are built for ANDE; the EU language-select screen and language file routing are not in the ANDE code. Only worth a quick experiment if someone wants to see where it fails.

## Next steps

1. Finish the ANDP function map (normalised diff of ANDP ARM9 against ANDE reference functions; classify identical/shifted/changed/added).
2. Decide scope for the first build: single language (English) before all six? Upstream's ANDE first build was English-only.
3. Only then start matching C; keep `docs/analysis.md` and `reports/` updated.
