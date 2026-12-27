# Dr Kawashima's Brain Training (Europa) in de browser

[English](README.md) · **Nederlands**

Een **native browserpoort** van de Europese Nintendo DS-release van *Dr Kawashima's Brain Training: How Old Is Your Brain?* (PAL, gamecode `ANDP`), gebouwd uit de gedecodeerde C van de Amerikaanse `ANDE`-release en aangepast voor de Europese ROM.

## In de browser spelen

**https://meneerkrabs.github.io/brainage-eu-web/**

1. Kies de spelttaal: **English, Nederlands, Français, Deutsch, Español, Italiano**.
2. Laad je eigen Europese `.nds`-dump (gamecode `ANDP`, SHA-1 `a4c8b20886cbfc44311658b97aeb23b407f7aba2`). De ROM blijft in dit browservenster en wordt nooit geüpload.
3. Speel. Het titelscherm is het Europese menu (Quick Play / Demoversie, Daily Training / Dagelijkse training, Sudoku, Download).

### Direct starten met URL-parameters

De speler kent twee optionele queryparameters:

- `lang` - `en`, `nl`, `fr`, `de`, `es`, `it` (of de numerieke EU-taal-id's `2, 1, 4, 6, 5, 7`). Het kiest de taal vooraf, onthoudt die net als een keuze in de lijst, en werkt zowel met `?rom=` als met een eerder onthouden ROM.
- `rom` - een URL naar een `.nds`-bestand. Dit wordt met CORS opgehaald en daarna door dezelfde SHA-256-controle gehaald als een lokaal bestand voordat het start; een mislukte download of verkeerde dump toont de gewone foutkaart.

Voorbeeld: `https://meneerkrabs.github.io/brainage-eu-web/?lang=nl&rom=https%3A%2F%2Fexample.com%2Fbrain-training-eu.nds`

De ROM wordt nog steeds niet geüpload; de browser haalt hem op bij de URL die jij opgeeft, dus die host moet cross-origin verzoeken (CORS) toestaan.

Dit is geen emulator: er wordt geen DS-CPU of cartridgebus geëmuleerd. De gamecode is de gedecodeerde C, gecompileerd naar WebAssembly, met dezelfde native-poortarchitectuur als de upstream Amerikaanse `brainage-decomp-web`; de HLE-platformlaag levert 2D/3D-video, SDAT-audio, invoer, mic/ASR en een NitroFS-lezer die je eigen ROM mount.

**Besturing:** muis of vinger doet dienst als stylus op het touch-scherm. Toetsenbord: pijlen = D-pad, `Z` = A, `X` = B, `Q`/`W` = L/R, `Enter` = Start, `Shift` = Select, `S`/`A` = X/Y. Brain Training speel je met de DS als een boek; de schil toont de twee schermen naast elkaar (standaard book-right; wissel van indeling in Instellingen).

## Wat de native ANDP-build verandert

Upstream `brainage-decomp-web` (24 december 2026) is vastgezet op de Amerikaanse `ANDE`-release: de ARM9-C, `.data`/`.rodata`, relocaties, ASR-taal en front-endcontroles. De Europese `ANDP`-ROM is een andere ARM9-build met zes taalpakketten. De poort in deze repo is de upstream engine plus deze wijzigingen (bronverschil in [`patches/andp-native.patch`](patches/andp-native.patch), toelichting in [`docs/port-plan.md`](docs/port-plan.md)):

- **ARM7:** de ANDP ARM7 is byte-identiek aan ANDE (`abef0964...`), dus alle 846 ARM7-functies gaan ongewijzigd over.
- **ASR-taal:** de ANDE-code vraagt om `data/ASR/English` met engine-modus 3 (Amerikaans Engels). ANDP levert Britse, Franse, Duitse, Italiaanse en Spaanse modellen; die mismatch liet `Asr_InitEngine` falen, waardoor het verlaten van het titelscherm hing in `MicRec_Stop` (de `cbDone`-lus kreeg nooit een callback). De poort geeft de gekozen EU-taal-id mee aan `Asr_InitEngine` (Brits = 2, Frans = 4, Spaans = 5, Duits = 6, Italiaans = 7; Nederlands heeft geen ASR-model en gebruikt Brits), en leidt de hardgecodeerde `data/ASR/English/`-paden om naar de juiste taalmap.
- **Locale-hooks:** in de ANDE-decomp was `Locale_GetLanguage()` een stub die 0 teruggaf en formatteerde `Locale_FormatAssetPath()` altijd `e`. Ze gebruiken nu de EU-taal-id's (1 Nederlands, 2 Brits Engels, 4 Frans, 5 Spaans, 6 Duits, 7 Italiaans) en de bijbehorende suffix `d/e/f/g/i/s`.
- **Taalbewuste bestandspaden:** hardgecodeerde Engelse suffixen en namen in de ANDE-code (`_e_ch.cmp`, `_e.bmg`, `_e_sc.bin`, `_e.dat`, `_US_`, kale `_ch.cmp`/`_sc.bin`, `r_syllables_us.dat`) lossen nu in de ANDP-NitroFS op naar de gekozen taalvariant wanneer die bestaat. Zes ANDE-only paden zijn gealiast naar hun `_e`-equivalent.
- **Front-end:** de poort accepteert de ANDP-header en SHA-256, de UI-teksten noemen de Europese release, en een taalkeuzelijst op het omslagscherm roept vóór de boot de nieuwe `_web_set_language`-export aan.
- **Titelgraphics:** de EU-achtergrondtegels zijn gesplitst over twee bestanden: `Title_bg_noe_ch.cmp` (64 taalonafhankelijke tegels, op BG-charoffset 0) en `Title_bg_<taal>_ch.cmp` (512 titeltegels, op offset 0x800). ANDE laadde één gecombineerd `Title_bg_ch.cmp` op offset 0, wat met de EU-data een verminkte titel gaf (groene blokken, kapot logo, vuile band). De titelscène laadt nu beide bestanden op de juiste offsets, gebruikt de Nintendo-of-Europe-titelmap `Title_bg_noe_sc.bin` (beide copyrightregels), zet de hoofd-backdrop (paletentry 0) op wit en tilt de 3D-kop in de titel op (`SetPos(0x44, 18)` i.p.v. `SetPos(0x44, 0)`) zodat de kin de eerste copyrightregel niet meer bedekt. Enkele in ANDE hardgecodeerde tekstpaden krijgen via de HLE de EU-taalvariant.

- **Spraakherkenning per taal:** de ANDE-code gebruikt Amerikaanse grammatica's (kleuren, getallen, begroetingen) die niet passen bij de Britse/EU-modellen; mode 0 (Word Colour) faalde daardoor op het compileren van de grammatica, waarna `MicRec_Stop` oneindig op `cbDone` wachtte bij het verlaten van het uitlegscherm. De poort gebruikt nu de EU-grammaticalijsten per taal (kleuren, getallen 0-10 en begroetingen; Nederlands fonetisch via het Britse model) en `MicRec_Stop` wacht niet meer op een callback die nooit komt.
- **Word Colour (Stroop):** de scène laadt de taalonafhankelijke `CalculationR_ch.cmp`-achtergrond in plaats van de `_<taal>_ch`-variant van de rekenoefening; dat herstelt de witte achtergrond en de gekleurde woorden.
- **Download Play (Descarga DS):** de titel zet `g_KawashimaHostSpecialFlag` op 1, zodat scène 8 de EU-assetgroep `Com_HomeR_EU_*.cmp` + `Com_HomeR_EU.NCER/NANR` gebruikt. De taaltag-regel laat `Com_HomeR_EU_ch.cmp` (de basistilebank met de grijze schaduwtegels) ongemoeid. Zonder deze twee punten passen spritecellen en tilebanken niet bij elkaar en verschijnen zwarte fragmenten onder de kaarten.
- **Bootsplash (Logo/Copyright):** de logo-scenes laden `Logo_ch.cmp` als gedeelde basistilebank op offset 0 en `Logo_<taal>_ch.cmp` apart op offset 0x5000. De generieke `_ch.`-taalregel herschreef `Logo_ch.cmp` naar `Logo_<taal>_ch.cmp`, waardoor de basisbank werd overschreven met de verkeerde tekeningen en de laadschermtekst onderaan in losse brokstukken en `x`-reeksen veranderde. `Logo_ch.cmp` blijft nu als basispad staan; het laadscherm is in alle zes talen schoon.

## Geverifieerd

Getest op de schone build (headless Chrome via Playwright) op 27 december 2026:

- **Titelscherm (alle talen):** schone EU-titel: oranje bovenbalk, witte achtergrond, "Dr Kawashima's BRAIN TRAINING / How Old Is Your Brain?", 3D-hoofd van Dr Kawashima, en beide copyrightregels "© 2005 - 2006 Nintendo" en "© 2006 NIKOLI Co.,Ltd." met de kop vrij van de tekst.

- **Directe start:** `?lang=nl&rom=<CORS-URL>` startte de Nederlandse titel met beide copyrightregels en de kop vrij van de tekst, zonder klikken; `?lang=fr` kiest Frans vooraf in de gewone bestandskiezer-flow.
- **English:** start naar het Europese titelscherm *Dr Kawashima's BRAIN TRAINING* / "How Old Is Your Brain?" met het EU-menu; Quick Play toont de EU-tekst "This is Quick Play mode..."; Quick Play -> Quick Training -> vraag naar schrijfhand ("Which hand do you use to write?", Left/Right) -> "Now I'll explain the training..." -> "Touch above to read more".
- **English (Word Colour):** Quick Play -> Quick Brain Age Check -> zeven uitlegpagina's -> "Press here to start": de test start zonder freeze; het gekleurde woord ("Blue" in zwart, eerder "Black" in rood) staat schoon op wit en het touchscherm toont alleen de "Quit"-knop.
- **Español (Descarga DS):** titel en menu in het Spaans; Descarga DS toont de drie kaarten "Cálculo 30: Duelo", "Demo" en "Descargar sudoku" met iconen, groene randen en gladde grijze schaduwen, zonder zwarte banden of afgesneden tekst.
- **Bootsplash in zes talen:** het laadscherm (citaat van Ryuta Kawashima, MD plus signatuur) rendert schoon in Nederlands, Engels, Frans, Duits, Spaans en Italiaans, zonder verspreide brokstukken, `x`-rijen of ruisbanden.
- **Nederlands:** titelscherm "Hoe oud is uw brein?" met menu "Demoversie / Dagelijkse training / Sudoku / Download"; de Quick Play-intro toont de Nederlandse tekst "Dit is de Demo-versie. Handig om familie en vrienden te laten spelen." (uit `msg_normal_d.bmg`), touchknoppen "Einde / Meer / Demo hersenleeftijdstest / Demo training / Demo sudoku".
- **Français:** het "Version Démo"-scherm en de knoppen "Fin / Démo Evaluation / Démo Entraînement / Démo Sudoku".

Nog niet volledig doorlopen: de overige onderdelen van de hersenleeftijdstest, alle trainingsoefeningen, save-/profielgegevens, Sudoku, draadloos spelen en echte microfooninvoer per taal. Bekende onschuldige missers: drie animatiebestanden die tijdens de boot bij naam worden gevraagd (`MDL:/Model/t_kawa_think_w.nsbca`, `t_kawa_think.nsbca`, `t_kawa_sneeze.nsbca`) bestaan niet op de EU-schijf; het spel loopt verder.

## Waarom de EU-ROM niet zomaar in de US-WASM past

Gemeten met [`tools/analyze_rom.py`](tools/analyze_rom.py); details in [`docs/analysis.md`](docs/analysis.md) en [`reports/andp-analysis.json`](reports/andp-analysis.json). Er zit geen ROM in deze repository.

| | ANDE (VS Rev 1, upstream) | ANDP (Europa, gemeten) |
|---|---:|---:|
| ROM-grootte | 16.777.216 B | 16.777.216 B |
| ARM9-binary | 864.792 B | 878.584 B (+13.792 B) |
| ARM7-binary | 159.524 B | 159.524 B |
| NitroFS-bestanden | 572 | 998 |
| NitroFS-payload | 6.976.591 B | 12.083.731 B |

- **ARM7 is byte-identiek** (`abef0964e4dde0ad115b814ff5b31a3e748c48691bed8cd4e910bb709069b931`).
- **ARM9 verschilt.** De ANDP ARM9 heeft SHA-256 `d765014178b3a7df65ad17dfa39c3958ec2b7d5b4266d90a1d4c5ed5eca4eb16` en is 13.792 bytes groter. Van de 2.977 ANDE ARM9-functies in het hoofdgeheugen die te vergelijken zijn, zijn **582 byte-identiek op hetzelfde adres** (72.814 bytes). Het identieke gebied eindigt op `0x0202583c`; daarboven matcht geen enkele ANDE-functie op het oude adres (absolute adressen in literal pools maken dat de raw-bytevergelijking gedeelde code onderschat).
- **NitroFS groeide met 426 bestanden.** 558 paden zijn gedeeld (474 identiek, 84 gewijzigd); 440 bestanden bestaan alleen in ANDP, 14 alleen in ANDE. ANDP voegt de zes taalpakketten toe (`_d`, `_e`, `_f`, `_g`, `_i`, `_s`), taalkeuzescherm-assets onder `data/Title/`, en ASR-modellen voor Brits Engels, Frans, Duits, Italiaans en Spaans (geen Nederlands model).

## Repository-indeling

- `index.html`, `main.js`, `style.css`, `sw.js`, `nds-header.js`, `manifest.webmanifest`, worklets, `wasm/` - de native browserplayer op GitHub Pages.
- `emulator/index.html` - de eerdere emulatorpagina (EmulatorJS), bewaard als terugvaloptie; de rootpagina is de native build.
- `patches/andp-native.patch` - bronverschil tegen upstream `brainage-decomp-web` op commit `297fe8d`.
- `tools/analyze_rom.py` - ROM-header, hashes, NitroFS-inventaris en ANDE-vergelijking.
- `docs/analysis.md` - de metingen hierboven; `docs/port-plan.md` - native-poortnotities, geverifieerde grenzen en bouwstappen.
- `reports/andp-analysis.json` - machinaal rapport (alleen hashes, namen en aantallen).
- `.github/workflows/ci.yml`, `tests/` - CI voor de publieke repo: reproduceerbare WASM-buildcontrole en Playwright-browsersmoketests (zie hieronder).

## WASM opnieuw bouwen

```sh
git clone https://github.com/rustygraham/brainage-decomp-web upstream
cd upstream && git checkout 297fe8d
git apply --ignore-whitespace ../patches/andp-native.patch
# Emscripten 7.0.1 via emsdk in ~/emsdk
python3 tools/build_wasm.py --emsdk ~/emsdk --jobs 8 --copy-web
# de gebouwde bestanden staan in web/: index.html, main.js, style.css, nds-header.js, wasm/
```

De aangepaste `web/`-uitvoer is wat deze repository op de root serveert. De diff is gemaakt tegen een schone clone op dezelfde commit.

## CI (GitHub Actions)

Elke push, pull request en handmatige dispatch start twee jobs op de publieke-repo-runners van GitHub:

- **wasm-repro**: checkt upstream `brainage-decomp-web` uit op commit `297fe8d`, past `patches/andp-native.patch` toe, installeert Emscripten 7.0.1 en herbouwt de WASM. De job faalt tenzij de verse `brainage.wasm` byte-identiek is aan `wasm/brainage.wasm` in deze repo, en uploadt het gebouwde bestand als artifact.
- **web-smoke**: installeert Playwright Chromium en draait `tests/smoke.cjs` tegen een lokale server. Het controleert de `?lang=...`-voorselectie, de zes taalkeuzes, levering van de WASM-assets, afwijzing van een ongeldige ROM en de foutkaart bij een mislukte `?rom=`-fetch. Er is geen game-ROM nodig.

Er is ook een **reference-pixels**-workflow (`.github/workflows/reference-pixels.yml`): elke tour in `tests/reference/tours/*.json` draait als eigen job, haalt de ROM via `fetch-rom.sh` op (PlanetEmu of `ANDP_ROM_URL`, SHA-256-controle, Actions-cache) en vergelijkt de native build pixel voor pixel met EmulatorJS DeSmuME (`desmume2015`). De tours dekken boot, titel, menu's, Descarga DS, profiel, Sudoku, opties, Stroop, de negen dagtrainingen via de gegenereerde unlocked-save (`fixtures/generate.cjs`) en de Quick Play/Brain Age Check-paden. Elke job uploadt native/DeSmuME/diff-PNG's en `report.json`; bekende afwijkingen in de native weergave staan per tour in `tests/reference/REPORT-*.md` en `tests/reference/tours/REPORT-*.md`.

De browsersmoketest lokaal draaien: `cd tests && npm install && npx playwright install chromium && node smoke.cjs`. Een reference-tour lokaal draaien staat in `tests/reference/README.md`.

## ROM-identiteit

- No-Intro: `Dr Kawashima's Brain Training - How Old Is Your Brain (Europe) (En,Fr,De,Es,It,Nl).nds`
- Gamecode `ANDP`, 16.777.216 bytes
- SHA-1 `a4c8b20886cbfc44311658b97aeb23b407f7aba2`
- SHA-256 `6b7beaf059af57c6b53717f851554aa83996d43b9d455dcc176a44fa55f75b43`
- ANDE-referentie: `Brain Age: Train Your Brain in Minutes a Day! (USA) (Rev 1)`, SHA-256 `ac83193346fdca6ea449a6cb60bbe44d327eeb66f2d619d9b1bf8f73600faf5e`

**Er zitten geen gamebestanden, ROM's of BIOS-dumps in deze repository.** Gebruik je eigen dump.

## Credits

Upstream-projecten van [rustygraham](https://github.com/rustygraham): `brainage-decomp`, `brainage-decomp-web`, `brainage-decomp-multiplayer`. Deze poort bouwt voort op de gedecodeerde bronnen, de HLE-platformlaag en de web-schil van `brainage-decomp-web`; de auteurs behouden alle rechten en de upstream-repositories hebben geen licentiebestand. Niet verbonden aan Nintendo. Ben je de upstream-auteur en wil je dat deze aangepaste poort wordt verwijderd of als fork wordt opgezet, open een issue.
