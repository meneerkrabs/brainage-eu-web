# Dr Kawashima's Brain Training (Europa) in de browser

[English](README.md) · **Nederlands**

Onderzoek, gereedschap en een speelbare browserbuild voor de Europese Nintendo DS-release van *Dr Kawashima's Brain Training: How Old Is Your Brain?* (PAL, gamecode `ANDP`).

## In de browser spelen

**https://meneerkrabs.github.io/brainage-eu-web/**

Laad je eigen Europese `.nds`-dump (gamecode `ANDP`) en speel. De pagina draait de ROM in een EmulatorJS-/DeSmuME-WebAssembly-core ([`index.html`](index.html)); je bestand blijft in de browser en alle zes talen van de Europese release werken. Druk na het kiezen van een taal op **Rotate 90°** voor de boekweergave van het spel.

Geverifieerd op de live pagina: de Europese taalkeuze toont alle zes talen; **English** komt op het Europese titelscherm met menu (Quick Play, Daily Training, Sudoku, Download); **Nederlands** komt op de Nederlandse gezondheids- en veiligheidswaarschuwing met de aanraakprompt.

Deze speler gebruikt een emulator, niet de native decompilatiepoort waar dit project mee begon. De native route is niet af: de gedecodeerde Amerikaanse (`ANDE`) gamecode start de Europese (`ANDP`)-ROM wel tot het Amerikaanse titelscherm en reageert op aanraking, maar loopt vast zodra een modus start, en de EU-taal keuzecode bestaat niet in de ANDE-decomp. Zie [`docs/port-plan.md`](docs/port-plan.md) voor wat er geprobeerd is en [`docs/analysis.md`](docs/analysis.md) voor de metingen aan de ROM. De secties hieronder beschrijven dat onderzoek.

## Waarom de EU-ROM niet zomaar in de US-WASM past

Upstream (24 en 25 december 2026) publiceert:

- [`brainage-decomp`](https://github.com/rustygraham/brainage-decomp): een matching-decompilatie van *Brain Age: Train Your Brain in Minutes a Day!* (USA Rev 1, gamecode `ANDE`), 2.988 ARM9- en 846 ARM7-functies.
- [`brainage-decomp-web`](https://github.com/rustygraham/brainage-decomp-web) en [`brainage-decomp-multiplayer`](https://github.com/rustygraham/brainage-decomp-multiplayer): bring-your-own-ROM WebAssembly-poorten die die decompilatie en de ANDE-datasecties naar wasm32 compileren. Je eigen ANDE USA Rev 1 `.nds` levert de NitroFS-assets en de 256 KiB SRAM; de HLE NitroFS-lezer parseert FNT/FAT tijdens het draaien uit de gemounte ROM.

De WASM voert dus geen ARM-machinecode uit de cartridge uit. Hij voert C uit die uit de ANDE-decompilatie is gecompileerd, plus de `.data`/`.rodata` en pointer-relocaties van die build. De platformlaag (2D/3D-PPU, SDAT-audio, HLE voor OS/CARD/input/mic/ASR en de generieke NitroFS-lezer) is game-onafhankelijk, maar de gamecode en data zitten vast aan ANDE. De front-end kent ANDP bovendien en weigert die (`web/nds-header.js`), en een SHA-256-controle accepteert alleen de ANDE USA Rev 1-ROM (`web/main.js`).

## Gemeten aan de Europese ANDP-ROM

Gemeten met [`tools/analyze_rom.py`](tools/analyze_rom.py); details in [`docs/analysis.md`](docs/analysis.md) en [`reports/andp-analysis.json`](reports/andp-analysis.json). Er zit geen ROM in deze repository.

| | ANDE (USA Rev 1, upstream) | ANDP (Europa, gemeten) |
|---|---:|---:|
| ROM-grootte | 16.777.216 B | 16.777.216 B |
| ARM9-binary | 864.792 B | 878.584 B (+13.792 B) |
| ARM7-binary | 159.524 B | 159.524 B |
| NitroFS-bestanden | 572 | 998 |
| NitroFS-payload | 6.976.591 B | 12.083.731 B |

- **ARM7 is byte-identiek.** De ANDP ARM7 heeft SHA-256 `abef0964e4dde0ad115b814ff5b31a3e748c48691bed8cd4e910bb709069b931`, dezelfde hash die upstream `BUILDING.md` voor de ANDE ARM7 noemt. Alle 846 ARM7-functies gaan ongewijzigd over.
- **ARM9 verschilt.** De ANDP ARM9 heeft SHA-256 `d765014178b3a7df65ad17dfa39c3958ec2b7d5b4266d90a1d4c5ed5eca4eb16` en is 13.792 bytes groter. Van de 2.977 ANDE ARM9-functies in het hoofdgeheugen die te vergelijken zijn, zijn er **582 byte-identiek op hetzelfde adres** (72.814 bytes; 567 bibliotheekfuncties en 15 runtime-/exceptionfuncties die in gamebestanden staan). Het identieke gebied eindigt op `0x0202583c`; daarboven matcht geen enkele ANDE-functie op het oude adres. Een scan over de hele ARM9-image (op 4-byte-uitlijning) voor de onderzochte `Calc_*`-functies vond daar ook geen kopie. Kanttekening: ANDE-code bevat absolute data-adressen in literal pools, dus bytes kunnen verschillen terwijl de bron gelijk is. 582 is een ondergrens voor ongewijzigde code, geen functie-diff.
- **NitroFS groeide met 426 bestanden.** 558 paden zijn gedeeld: 474 identiek, 84 gewijzigd. 440 bestanden bestaan alleen in ANDP, 14 alleen in ANDE. ANDP voegt de taalpakketten toe: bestanden per taal met suffix `_d` (Nederlands), `_e` (Engels), `_f` (Frans), `_g` (Duits), `_i` (Italiaans) en `_s` (Spaans), een taalkeuzescherm onder `data/Title/` (`LanguageA_*`, `LanguageB.*`), en ASR-modellen voor Brits Engels, Frans, Duits, Italiaans en Spaans (ANDE heeft alleen Engels; ANDP heeft geen Nederlands ASR-model).

## Wat een EU-poort nodig heeft

1. Een decompilatie van de ANDP ARM9-binary (de ARM7-helft is al identiek). De ANDE-decompilatie is het vertrekpunt: de C-bronnen, de symbolenlijst en `NDS_DECOMP_PLAYBOOK.md` (mwccarm, 6-gate builds, ROM-negatieve controles).
2. Opnieuw gegenereerde datatabellen en relocaties voor ANDP. Upstream `tools/gen_web_data.py` leest de ANDE-datasecties uit de `.s`-bestanden.
3. Een ANDP NitroFS-manifest en het verwijderen van de ANDE-only controles in `web/nds-header.js` en `web/main.js`.
4. Testen van alle zes talen en de microfoon-/ASR-paden.

Dit is geen kleine patch; de ANDE-decompilatie kwam uit een eigen AI-agentpijplijn. Voor direct spelen is een DS-emulator in WASM het alternatief, maar dat is emulatie en niet waar deze poort over gaat. Zie [`docs/port-plan.md`](docs/port-plan.md).

## Indeling van de repository

- `tools/analyze_rom.py` - leest een `.nds`, toont de header, hashes, ARM-groottes en de NitroFS-inventaris, vergelijkt met het upstream ANDE-manifest en de ANDE-functiehashes, en schrijft JSON.
- `docs/analysis.md` - de metingen achter de tabel hierboven.
- `index.html` - de speelbare browserbuild (EmulatorJS-/DeSmuME-core van cdn.emulatorjs.org).
- `docs/port-plan.md` - routes, blokkades en vervolgstappen, inclusief wat er gebeurde toen de ANDE-WASM op de ANDP-ROM werd gezet.
- `reports/andp-analysis.json` - machinaal rapport van de hier onderzochte ROM (alleen hashes, namen en aantallen).

## Uitvoeren

```sh
python3 tools/analyze_rom.py \
  --rom "/pad/naar/Dr Kawashima's Brain Training - How Old Is Your Brain (Europe) (En,Fr,De,Es,It,Nl).nds" \
  --json reports/andp-analysis.json
```

Het script downloadt de vastgezette upstream-referentiebestanden bij de eerste run naar `local/upstream/` (of geef `--manifest` en `--sources` mee). Alleen de Python 3-standaardbibliotheek.

## ROM-identiteit

- No-Intro: `Dr Kawashima's Brain Training - How Old Is Your Brain (Europe) (En,Fr,De,Es,It,Nl).nds`
- Gamecode `ANDP`, 16.777.216 bytes
- SHA-1 `a4c8b20886cbfc44311658b97aeb23b407f7aba2`
- SHA-256 `6b7beaf059af57c6b53717f851554aa83996d43b9d455dcc176a44fa55f75b43`
- ANDE-referentie: `Brain Age: Train Your Brain in Minutes a Day! (USA) (Rev 1)`, SHA-256 `ac83193346fdca6ea449a6cb60bbe44d327eeb66f2d619d9b1bf8f73600faf5e`

**Er zitten geen gamebestanden, ROM's, BIOS-dumps of upstream-broncode in deze repository.** Gebruik je eigen legale dump.

## Credits

Upstream-projecten van [rustygraham](https://github.com/rustygraham): `brainage-decomp`, `brainage-decomp-web`, `brainage-decomp-multiplayer`. Niet verbonden aan Nintendo of de upstream-auteur. De upstream-repositories hebben geen licentiebestand; deze repository linkt ernaar en bevat alleen eigen gereedschap, metingen en tekst.
