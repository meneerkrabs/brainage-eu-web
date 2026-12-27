# Unlocked daily training: language and memory (EU, Spanish)

All four final files ran separately through the repository runner with `unlocked.sav` and exited **0**. From `tests/`, set `REFERENCE_ROM`, `CHROME_PATH` and `REFERENCE_OUT`, then run `REFERENCE_TOURS=tests/reference/tours/unlocked-lang-lecturas.json node reference/runner.cjs` (substitute each filename below). PNGs in `~/.hermes/cache/scratch/ref-unlocked-lang` are prefixed by tour name; `report.json` is overwritten per process. Each capture saves top and touch from both implementations. **Exit 0 does not mean exercise parity**: only the gates listed below and the runner's shared boot checks are asserted.

| File in `tours/` | Down taps | Additional assertions beyond explanation and advance | Exit |
|---|---:|---|---:|
| unlocked-lang-lecturas.json | 0 | none; native reading screens blank | 0 |
| unlocked-memory-retentiva.json | 1 | grid, next | 0 |
| unlocked-lang-silabas.json | 2 | prompt, corrected | 0 |
| unlocked-memory-personas.json | 3 | entry, answer | 0 |

## Routes (raw DS x,y)

Follow unlocked-probe: (135,96), slot (193,99), seven (240,155) greeting advances, Práctica (139,97). Scroll (16,96) as above. On the last visible row tap Explic. (55,160), Leer (240,155), Atrás (240,30), then the title (55,76). Selector and return are diagnostic: native shows damaged calendar and list graphics. All tours exercise the explanation exit. No stylus quit button was visible during the numeric exercises; no hardware buttons, microphone, or drag events are injected.

- **Lecturas:** extra Leer for silent-reading guidance. `entry` and `preview` sample the opening spread. Sig. (240,155), previous (240,30), then repeated Sig. On DeSmuME the pages changed, `page3` showed the too-fast warning, `page4` returned to the selector and `exit` (240,30) returned to daily. Native showed two white screens throughout the reading and exit sequence. These are saveOnly evidence, not successful native navigation. No spoken performance or normal score tested.
- **Retentiva:** this selector launches number recall, **not Word Memory**. The explanation asks for ascending digits; `flash_memory.c` generates the board. `flash0`–`flash6` sample the brief reveal (numbers visible around `flash4`–`flash5`), then `grid` shows the empty response cells. Tap (118,71), (118,121), (168,71), (168,121). A wrong choice reveals the answer and advances automatically; later taps may fall during countdown. `next` checks the next recall grid. Random digits differ; no correct ordering or separate word test claimed.
- **Cuenta-sílabas:** `prompt` → (142,96) dot recognized as 7 on DeSmuME → `recognition` syllable breakdown and cross → (20,95) Corregir / next prompt. Three taps (176,94), (139,94), (98,94) produced 1 on the reference; (20,95) cleared it. Native showed English sayings and damaged answer glyphs despite Spanish menus. Prompt text and scoring are not asserted.
- **Cuenta-personas:** Normal (142,96), countdown, people moving into/out of the house, `answer` (¿Cuántas quedan?), then (142,96) wrote 7 in both. `recount` showed 7 correct on native vs 5 expected on reference; `feedback` already showed the next group and `next`/`next-house` subsequent movement. Random populations and marks are diagnostic. Difficult mode and full results not tested.

## Pixel gates and reproducibility

Limits below are bad-pixel percentage / MAE, top then touch. Masks are upright `[x,y,w,h]` on top only. All other checkpoints are saveOnly.

- All `explanation`, `advance`: 17/23 and 11/18; mask `[0,152,192,104]` for animated portrait, keeping the heading, upper dialogue and full touch example. Some residual native corruption remains within these tolerances.
- Retentiva `grid`: 2/3 both; `next`: 3/5 and 4/5. No masks.
- Sílabas `prompt`: 1/2 both; `corrected`: 2/4 and 1/2. Mask `[7,7,178,192]` excludes the variable phrase, leaving frame, answer slots and full touch canvas.
- Personas `entry`: 16/22 and 11/19, portrait mask `[0,140,192,116]`; `answer`: 9/14 and 2/4 unmasked.

Some exploratory and Retentiva runs failed the shared **boot-disclaimer** (touch 9.37% bad, MAE 10.08–10.97); one retry lost the native page execution context before boot. The unchanged final Retentiva file passed on retry. Timing-sensitive frame IDs and single-dot recognition are observations, not guaranteed synchronization. No runner or fixture changes.
