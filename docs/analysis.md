# ANDP analysis: measurements

ROM under test: *Dr Kawashima's Brain Training: How Old Is Your Brain?* (Europe) (En,Fr,De,Es,It,Nl), game code `ANDP`.

- Size: 16,777,216 bytes
- SHA-1: `a4c8b20886cbfc44311658b97aeb23b407f7aba2`
- SHA-256: `6b7beaf059af57c6b53717f851554aa83996d43b9d455dcc176a44fa55f75b43`
- Header title: `DS TRAINING`, maker code `01`, version `0`

Reproduce with:

```sh
python3 tools/analyze_rom.py --rom <your ANDP .nds> --json reports/andp-analysis.json
```

## Header and CPU binaries

| Field | ANDP value | ANDE reference (upstream) |
|---|---|---|
| ARM9 offset / entry / RAM | `0x4000` / `0x02000800` / `0x02000000` | `0x4000` / `0x02000800` / `0x02000000` |
| ARM9 size | 878,584 B (`0xD67F8`) | 864,792 B |
| ARM9 SHA-256 | `d765014178b3a7df65ad17dfa39c3958ec2b7d5b4266d90a1d4c5ed5eca4eb16` | (not published upstream) |
| ARM7 offset / entry / RAM | `0xDAA00` / `0x02380000` / `0x02380000` | `0xD7400` / `0x02380000` / `0x02380000` |
| ARM7 size | 159,524 B (`0x26F24`) | 159,524 B |
| ARM7 SHA-256 | `abef0964e4dde0ad115b814ff5b31a3e748c48691bed8cd4e910bb709069b931` | `abef0964e4dde0ad115b814ff5b31a3e748c48691bed8cd4e910bb709069b931` |
| FNT offset / size | `0x101A00` / 18,899 B (`0x49D3`) | `0xFE400` / 10,621 B |
| FAT offset / size | `0x106400` / 7,984 B (`0x1F30`) | `0x100E00` / 4,576 B |

**ARM7 is byte-identical between the two builds.** The ANDP ARM7 stored image hash equals the ANDE ARM7 stored hash published in upstream `BUILDING.md`. This accounts for 846 functions (109,192 code bytes) that need no porting.

**ARM9 is not identical.** ANDP is 13,792 B larger than ANDE (878,584 vs 864,792). The 512-byte alignment gap shifts the ARM7 from `0xD7400` to `0xDAA00` (+13,824 B).

## ARM9 function check against the ANDE symbol map

Input: upstream `tools/matching/sources.json`, which lists every ANDE ARM9 function with its address, size (`reference_bytes`; the sum over all entries is 793,002 B, the ANDE ARM9 code size) and `reference_sha256` over those bytes.

For each ANDE function that falls inside the main-RAM image (address >= `0x02000000`), the SHA-256 of the ANDP ARM9 bytes at that same address was compared with the upstream hash:

| Metric | Value |
|---|---:|
| ANDE ARM9 functions total | 2,988 |
| Comparable in main RAM | 2,977 |
| Skipped (ITCM addresses at `0x01FF8xxx`, stored elsewhere in the image) | 11 |
| **Byte-identical at the same address** | **582** |
| Bytes covered by those matches | 72,814 |
| Highest matched end address | `0x0202583C` |
| Matches per class | `libs` 567, `game` 15, `middleware` 0 |

The 15 `game` hits are mostly MSL C++ runtime / exception helpers (`MwExcept_*`, `MwRt_*`) plus `Calc_CheckAnswer` and `Calc_HandleDigitInput`.

Matches are found only below `0x0202583C`. Above that address no ANDE function has identical bytes at its old address. Additional probes over the whole ANDP ARM9 image (4-byte aligned windows) for `Calc_DrawSprite`, `Calc_RenderVsRank` and `Calc_RenderProblemRow` found no byte-identical copy, so those functions are not just shifted copies.

**Caveat:** this check compares raw bytes. Functions that load or store absolute addresses through literal pools change as soon as data moves, even when the source is unchanged. 582 is therefore a lower bound on shared code, not a complete function-level diff, and it says nothing directly about how many ANDE C sources can be reused.

## NitroFS comparison

ANDP NitroFS: 998 files in 42 directories that contain files, 12,083,731 payload bytes (largest file end `0xCC6000`).

ANDE manifest (upstream `nitrofs_manifest.json`): 572 files, 6,976,591 payload bytes.

| Comparison | Count |
|---|---:|
| Paths in common | 558 |
| Common and byte-identical | 474 |
| Common but changed | 84 |
| Only in ANDP | 440 |
| Only in ANDE | 14 |

What changed:

- **Language packs.** Two-letter language tokens appear in file names as `_d`, `_e`, `_f`, `_g`, `_i`, `_s`: Dutch, English, French, German, Italian, Spanish. Examples: `data/Letter/Question_*.txt`, `data/Menu/File/*_<lang>_ch.cmp`, `data/Menu/Guide/Guide*_<lang>_ch.cmp`, `data/Title/Logo_<lang>_ch.cmp`, `data/Title/Title_bg_<lang>_ch.cmp`. ANDE only carries the English (`_e`) or US variants. The mapping is confirmed from the file contents: `Question_d.txt` is Dutch ("Ach-ter de wol-ken..."), `Question_e.txt` English, `Question_g.txt` German ("Was ha-ben Sie ge-ges-sen?").
- **Language selection screen.** New under `data/Title/`: `LanguageA_ch.cmp`, `LanguageA_sc.bin`, `LanguageB.NANR`, `LanguageB.NCER`, `LanguageB_ch.cmp`, `Warning_DU*`.
- **ASR models.** ANDP has `data/ASR/{British,French,German,Italian,Spanish}/` (6 files each); ANDE has `data/ASR/English/`. There is no Dutch ASR set.
- **Changed shared files.** 84 common files differ in size or hash, including `data/MB/child.srl` (1,066,184 B in ANDP vs 907,976 B in ANDE), `data/MB/child_trial.srl` (2,426,056 vs 1,309,384 B), `data/Decuma/_databas_le.bin`, the `data/Calculation/*` and `data/Menu/*` NANR/NCER archives and the English text files (`data/Letter/Question_e.txt` 7,305 vs 7,388 B).
- **Dropped US-only files (14).** e.g. `data/Text/r_syllables_us.dat`, `data/Text/text20.NFTR`, `data/Menu/Guide/Guide4_US_ch.cmp`, `data/Title/Notes_US_ch.cmp`, plus the English ASR directory.

The full file lists are in `reports/andp-analysis.json`.

## Verdict

- The ARM7 side of an EU port is free: the binary is identical.
- The ARM9 side is region-specific: +13,792 B, with a large shared prefix and language-related changes elsewhere.
- The NitroFS data is substantially different because the EU release carries six language packs and five ASR models. The HLE NitroFS reader in the upstream WASM is generic and can read the ANDP filesystem, but the compiled game code and data tables in the WASM are ANDE-only.
