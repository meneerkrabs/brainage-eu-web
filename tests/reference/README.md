# Reference pixel tests (DeSmuME via EmulatorJS)

These Playwright tests drive the native port (`/`) and the EmulatorJS DeSmuME page (`/emulator/`) through the same touch interaction tour, capture the top and touch screens, and compare them pixel by pixel.

- `runner.cjs`: shared runner. Loads the ROM from `REFERENCE_ROM`, boots both builds, checks the boot screens and title against the DeSmuME reference, then executes a JSON tour from `tours/`.
- `fetch-rom.sh`: CI helper that fetches the exact EU dump (SHA-256 `6b7beaf0...`), from `ANDP_ROM_URL` or the PlanetEmu mirror, verifies it and reuses a cache. No ROM is committed.
- `fixtures/generate.cjs`: deterministic generator for the 256 KiB unlocked save used by tours with `"save": "unlocked.sav"` (the `.sav` file itself is gitignored; the runner generates the bytes in memory on clean checkouts).
- `tours/*.json`: one tour per feature group or exercise. Coordinates are raw DS touch coordinates (256x192). Captures can carry masks and per-screen thresholds; `saveOnly` captures are evidence without a pass/fail gate.
- `tours/REPORT-*.md` and `REPORT-*.md`: routes, coordinates, masks, measured gates, known native rendering differences and remaining gaps.

Run one tour locally:

```bash
cd tests
REFERENCE_ROM=/path/to/andp.nds \
CHROME_PATH="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" \
REFERENCE_OUT=/tmp/ref-out \
REFERENCE_TOURS=tests/reference/tours/unlocked-math-20.json \
node reference/runner.cjs
```

On CI `.github/workflows/reference-pixels.yml` lists `tests/reference/tours/*.json` and runs each manifest in its own job with the cached ROM and chromium. Every job uploads native, DeSmuME and diff PNGs plus `report.json`.

Known native rendering differences documented in the reports are deliberately masked or captured as `saveOnly` evidence; they include missing speech-bubble outlines on dialogue/Descarga screens, garbled sprites on the calendar and selector, blank native Reading (`Lecturas`) pages, English native prompts and corrupt answer glyphs in Syllable Count, and broken signature/stamp canvases. Passing a gated tour is a regression check, not a claim that those art issues are fixed.
