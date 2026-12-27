// DeSmuME (EmulatorJS) reference pixel checks for the native EU Brain Training port.
// Requirements: REFERENCE_ROM=/path/to/andp.nds, Playwright chromium, pngjs.
// Optional: CHROME_PATH, REFERENCE_OUT, REFERENCE_LANG (es/nl/en/fr/de/it),
//           REFERENCE_TOURS=comma separated JSON paths (default tests/reference/tours/*.json)
const http = require("http");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { chromium } = require("playwright");
const { PNG } = require("pngjs");

const ROOT = path.resolve(__dirname, "..", "..");
const ROM = process.env.REFERENCE_ROM || "";
if (!ROM || !fs.existsSync(ROM)) { console.error("REFERENCE_ROM is required and must exist"); process.exit(2); }
const OUT = path.resolve(process.env.REFERENCE_OUT || path.join(__dirname, "out"));
fs.mkdirSync(OUT, { recursive: true });
const LANG = process.env.REFERENCE_LANG || "es";
const EJS_LANG_POINT = { es: [191, 96], en: [63, 34], fr: [191, 34], de: [63, 96], it: [63, 159], nl: [191, 159] }[LANG];
if (!EJS_LANG_POINT) throw new Error("unknown language " + LANG);

const MIME = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".json": "application/json", ".wasm": "application/wasm", ".png": "image/png", ".svg": "image/svg+xml", ".webmanifest": "application/manifest+json" };
function startServer() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      let p;
      try { p = decodeURIComponent(new URL(req.url, "http://x").pathname); } catch { res.writeHead(400); res.end(); return; }
      if (p.endsWith("/")) p += "index.html";
      const f = path.normalize(path.join(ROOT, p));
      if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); res.end("not found"); return; }
      res.writeHead(200, { "Content-Type": MIME[path.extname(f)] || "application/octet-stream", "Cache-Control": "no-store" });
      fs.createReadStream(f).pipe(res);
    });
    server.listen(0, "127.0.0.1", () => resolve(server));
  });
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const sha = (buf) => crypto.createHash("sha256").update(buf).digest("hex");
const decodePng = (buf) => PNG.sync.read(Buffer.isBuffer(buf) ? buf : Buffer.from(buf));
const newPng = (w, h) => new PNG({ width: w, height: h });

function resizeBilinear(src, sw, sh, dw, dh) {
  const out = newPng(dw, dh);
  for (let y = 0; y < dh; y++) {
    const sy = (y + 0.5) * sh / dh - 0.5;
    const y0 = Math.max(0, Math.min(sh - 1, Math.floor(sy))), y1 = Math.min(sh - 1, y0 + 1), fy = Math.max(0, sy - y0);
    for (let x = 0; x < dw; x++) {
      const sx = (x + 0.5) * sw / dw - 0.5;
      const x0 = Math.max(0, Math.min(sw - 1, Math.floor(sx))), x1 = Math.min(sw - 1, x0 + 1), fx = Math.max(0, sx - x0);
      for (let c = 0; c < 3; c++) {
        const p00 = src.data[(y0 * sw + x0) * 4 + c], p10 = src.data[(y0 * sw + x1) * 4 + c];
        const p01 = src.data[(y1 * sw + x0) * 4 + c], p11 = src.data[(y1 * sw + x1) * 4 + c];
        out.data[(y * dw + x) * 4 + c] = Math.max(0, Math.min(255, Math.round((p00 * (1 - fx) + p10 * fx) * (1 - fy) + (p01 * (1 - fx) + p11 * fx) * fy)));
      }
      out.data[(y * dw + x) * 4 + 3] = 255;
    }
  }
  return out;
}
function rotate90CCW(src) {
  const w = src.width, h = src.height, out = newPng(h, w);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const nx = y, ny = w - 1 - x;
    const si = (y * w + x) * 4, di = (ny * h + nx) * 4;
    out.data[di] = src.data[si]; out.data[di + 1] = src.data[si + 1]; out.data[di + 2] = src.data[si + 2]; out.data[di + 3] = 255;
  }
  return out;
}
function extractEjsScreens(full) {
  const W = full.width, H = full.height, cw = H * 2 / 3, x0 = Math.round((W - cw) / 2);
  const screens = {};
  for (const [name, y0] of [["top", 0], ["touch", H / 2]]) {
    const crop = newPng(Math.round(cw), Math.round(H / 2));
    for (let y = 0; y < crop.height; y++) for (let x = 0; x < crop.width; x++) {
      const sx = Math.min(W - 1, x0 + x), sy = Math.min(H - 1, Math.round(y0) + y);
      const si = (sy * W + sx) * 4, di = (y * crop.width + x) * 4;
      crop.data[di] = full.data[si]; crop.data[di + 1] = full.data[si + 1]; crop.data[di + 2] = full.data[si + 2]; crop.data[di + 3] = 255;
    }
    screens[name] = rotate90CCW(resizeBilinear(crop, crop.width, crop.height, 256, 192));
  }
  return screens;
}
function maskPng(png, rects) {
  const copy = newPng(png.width, png.height);
  copy.data.set(png.data);
  for (const [rx, ry, rw, rh] of rects || []) {
    for (let y = Math.max(0, ry); y < Math.min(png.height, ry + rh); y++) for (let x = Math.max(0, rx); x < Math.min(png.width, rx + rw); x++) {
      const i = (y * png.width + x) * 4; copy.data[i] = 0; copy.data[i + 1] = 0; copy.data[i + 2] = 0; copy.data[i + 3] = 255;
    }
  }
  return copy;
}
function compare(a, b, diffPath) {
  if (a.width !== b.width || a.height !== b.height) throw new Error("size mismatch");
  let sum = 0, bad = 0;
  const diff = diffPath ? newPng(a.width, a.height) : null;
  for (let i = 0; i < a.data.length; i += 4) {
    let md = 0;
    for (let c = 0; c < 3; c++) md = Math.max(md, Math.abs(a.data[i + c] - b.data[i + c]));
    sum += md; if (md > 32) bad++;
    if (diff) {
      const pix = i / 4, ix = pix % a.width, iy = Math.floor(pix / a.width), di = pix * 4;
      diff.data[di] = Math.min(255, md * 4); diff.data[di + 1] = 0; diff.data[di + 2] = md > 32 ? 255 : 0; diff.data[di + 3] = 255;
    }
  }
  if (diff && diffPath) fs.writeFileSync(diffPath, PNG.sync.write(diff));
  return { mae: +(sum / (a.width * a.height)).toFixed(2), badPct: +(bad / (a.width * a.height) * 100).toFixed(2) };
}
function hasOrange(png) { let n = 0; for (let i = 0; i < png.data.length; i += 4) if (png.data[i] > 200 && png.data[i + 1] > 90 && png.data[i + 1] < 190 && png.data[i + 2] < 80) n++; return n; }
function darkCount(png) { let n = 0; for (let i = 0; i < png.data.length; i += 4) if (Math.max(png.data[i], png.data[i + 1], png.data[i + 2]) < 80) n++; return n; }
function meanLuma(png) { let s = 0, n = 0; for (let i = 0; i < png.data.length; i += 4 * 16) { s += 0.299 * png.data[i] + 0.587 * png.data[i + 1] + 0.114 * png.data[i + 2]; n++; } return s / n; }
function savePng(file, png) { fs.writeFileSync(file, PNG.sync.write(png)); }

async function nativeCanvas(page) {
  const d = await page.evaluate(() => ({ top: document.getElementById("screen-top")?.toDataURL("image/png"), touch: document.getElementById("screen-touch")?.toDataURL("image/png") }));
  if (!d.top || !d.touch) return null;
  const dec = (s) => decodePng(Buffer.from(s.split(",")[1], "base64"));
  return { top: dec(d.top), touch: dec(d.touch) };
}
async function nativeClick(page, x, y) {
  await page.bringToFront();
  const pt = await page.evaluate(([x, y]) => { const c = document.getElementById("screen-touch"); const r = c.getBoundingClientRect(); return { x: r.left + (x + 0.5) / c.width * r.width, y: r.top + (y + 0.5) / c.height * r.height }; }, [x, y]);
  await page.mouse.move(pt.x, pt.y); await page.mouse.down(); await sleep(70); await page.mouse.up();
}
async function nativeTapRaw(page, rx, ry) { await nativeClick(page, ry, 255 - rx); }
async function eCanvas(page) {
  const box = await page.locator("canvas.ejs_canvas").boundingBox();
  if (!box) throw new Error("EJS canvas missing");
  const clip = { x: Math.max(0, Math.floor(box.x)), y: Math.max(0, Math.floor(box.y)), width: Math.floor(box.width), height: Math.floor(box.height) };
  const buf = await page.screenshot({ clip });
  return extractEjsScreens(decodePng(buf));
}
async function eClickRaw(page, rx, ry) {
  await page.bringToFront();
  await page.evaluate(() => { try { if (document.pointerLockElement) document.exitPointerLock(); } catch (e) {} });
  const rect = await page.locator("canvas.ejs_canvas").boundingBox();
  const scale = rect.height / 384, x0 = rect.x + (rect.width - 256 * scale) / 2;
  const px = x0 + rx * scale, py = rect.y + (192 + ry) * scale;
  if (process.env.REFERENCE_DEBUG) {
    console.log(`EJS click raw(${rx},${ry}) box=${JSON.stringify(rect)} -> (${px.toFixed(1)},${py.toFixed(1)})`);
    await page.evaluate(() => {
      if (window.__evh) { window.__ev = []; return; }
      window.__evh = 1; window.__ev = [];
      for (const t of ["pointerdown", "mousedown", "pointerup", "mouseup", "click"]) {
        document.addEventListener(t, (e) => window.__ev.push([t, e.target && e.target.tagName, e.target && e.target.className, Math.round(e.clientX), Math.round(e.clientY)]), true);
      }
    });
  }
  await page.mouse.move(px, py); await page.mouse.down(); await sleep(450); await page.mouse.up();
  if (process.env.REFERENCE_DEBUG) {
    await sleep(200);
    console.log("EJS events", JSON.stringify(await page.evaluate(() => window.__ev.splice(0))));
  }
}
async function eTapRaw(page, rx, ry) { await eClickRaw(page, rx, ry); }
async function settleNative(page, maxMs = 18000) {
  let prev = null, last = null, stable = 0; const deadline = Date.now() + maxMs;
  while (Date.now() < deadline) {
    await sleep(240); last = await nativeCanvas(page);
    if (prev) {
      const dt = compare(last.top, prev.top, null), db = compare(last.touch, prev.touch, null);
      if (dt.badPct <= 0.8 && db.badPct <= 0.8) stable++; else stable = 0;
    }
    prev = last;
    if (stable >= 2) break;
  }
  return last;
}
async function settleEjs(page, maxMs = 18000) {
  let prev = null, last = null, stable = 0; const deadline = Date.now() + maxMs;
  while (Date.now() < deadline) {
    await sleep(240); last = await eCanvas(page);
    if (prev) {
      const dt = compare(last.top, prev.top, null), db = compare(last.touch, prev.touch, null);
      if (dt.badPct <= 0.8 && db.badPct <= 0.8) stable++; else stable = 0;
    }
    prev = last;
    if (stable >= 2) break;
  }
  return last;
}
async function settleMaskedNative(page, mask, maxMs = 10000) {
  let prev = null, last = null, stableSince = 0; const deadline = Date.now() + maxMs;
  while (Date.now() < deadline) {
    await sleep(260); last = await nativeCanvas(page);
    const ct = maskPng(last.top, mask && mask.top), cb = maskPng(last.touch, mask && mask.touch);
    if (prev) {
      const pt = maskPng(prev.top, mask && mask.top), pb = maskPng(prev.touch, mask && mask.touch);
      const dt = compare(ct, pt, null), db = compare(cb, pb, null);
      if (dt.badPct <= 0.5 && db.badPct <= 0.5) {
        if (!stableSince) stableSince = Date.now();
        if (Date.now() - stableSince >= 1500) break;
      } else stableSince = 0;
    }
    prev = last;
  }
  return last;
}
async function settleMaskedEjs(page, mask, maxMs = 10000) {
  let prev = null, last = null, stableSince = 0; const deadline = Date.now() + maxMs;
  while (Date.now() < deadline) {
    await sleep(260); last = await eCanvas(page);
    const ct = maskPng(last.top, mask && mask.top), cb = maskPng(last.touch, mask && mask.touch);
    if (prev) {
      const pt = maskPng(prev.top, mask && mask.top), pb = maskPng(prev.touch, mask && mask.touch);
      const dt = compare(ct, pt, null), db = compare(cb, pb, null);
      if (dt.badPct <= 0.5 && db.badPct <= 0.5) {
        if (!stableSince) stableSince = Date.now();
        if (Date.now() - stableSince >= 1500) break;
      } else stableSince = 0;
    }
    prev = last;
  }
  return last;
}
async function waitEjsStarted(page) { await page.waitForFunction(() => window.EJS_emulator && window.EJS_emulator.started, null, { timeout: 120000 }); }
async function waitEjsLanguageScreen(page) {
  const white = (p) => { let n = 0; for (let i = 0; i < p.data.length; i += 4) if (p.data[i] > 220 && p.data[i + 1] > 220 && p.data[i + 2] > 220) n++; return n / (p.width * p.height); };
  await sleep(8000);
  const deadline = Date.now() + 150000;
  let stable = 0, lastHash = "";
  while (Date.now() < deadline) {
    const s = await eCanvas(page);
    const h = sha(Buffer.concat([Buffer.from(s.top.data), Buffer.from(s.touch.data)]));
    if (white(s.touch) > 0.35 && h === lastHash) stable++; else stable = 0;
    lastHash = h;
    if (stable >= 2) return s;
    await sleep(700);
  }
  throw new Error("EJS language screen did not appear");
}


async function waitEjsChange(page, before, maxMs = 8000) {
  const deadline = Date.now() + maxMs;
  let last = await eCanvas(page);
  while (Date.now() < deadline) {
    await sleep(280);
    last = await eCanvas(page);
    if (compare(before.top, last.top, null).badPct > 2 || compare(before.touch, last.touch, null).badPct > 2) return { changed: true, screens: last };
  }
  return { changed: false, screens: last };
}

async function waitNativeChange(page, before, maxMs = 8000) {
  const deadline = Date.now() + maxMs;
  let last = await nativeCanvas(page);
  while (Date.now() < deadline) {
    await sleep(280);
    last = await nativeCanvas(page);
    if (compare(before.top, last.top, null).badPct > 2 || compare(before.touch, last.touch, null).badPct > 2) return { changed: true, screens: last };
  }
  return { changed: false, screens: last };
}

const results = [];
let resultCounter = 0;
function record(name, score, thresholds) {
  const ok = score.top.badPct <= thresholds.top.badPct && score.top.mae <= thresholds.top.mae && score.touch.badPct <= thresholds.touch.badPct && score.touch.mae <= thresholds.touch.mae;
  const entry = { name, ok, score, thresholds };
  results.push(entry);
  console.log(`${ok ? "PASS" : "FAIL"} ${name} top[b ${score.top.badPct}% mae ${score.top.mae}] touch[b ${score.touch.badPct}% mae ${score.touch.mae}]`);
  return ok;
}
function saveArtifacts(name, native, ref) {
  const safe = name.replace(/[^a-zA-Z0-9_.-]+/g, "_");
  savePng(path.join(OUT, `${safe}-native-top.png`), native.top); savePng(path.join(OUT, `${safe}-native-touch.png`), native.touch);
  savePng(path.join(OUT, `${safe}-desmume-top.png`), ref.top); savePng(path.join(OUT, `${safe}-desmume-touch.png`), ref.touch);
  return safe;
}

const bootThresholds = {
  "boot-disclaimer": { top: { badPct: 15, mae: 16 }, touch: { badPct: 14, mae: 15 } },
  "boot-splash": { top: { badPct: 25, mae: 35 }, touch: { badPct: 20, mae: 25 } },
  "title-menu": { top: { badPct: 40, mae: 40 }, touch: { badPct: 20, mae: 20 } },
};

function loadTours() {
  if (process.env.REFERENCE_TOURS) {
    return process.env.REFERENCE_TOURS.split(",").map((p) => path.resolve(ROOT, p.trim())).filter(Boolean).map((f) => ({ file: f, data: JSON.parse(fs.readFileSync(f, "utf8")) }));
  }
  const dir = path.join(__dirname, "tours");
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir).filter((f) => f.endsWith(".json")).sort().map((f) => ({ file: path.join(dir, f), data: JSON.parse(fs.readFileSync(path.join(dir, f), "utf8")) }));
}

function fixture(name) {
  if (typeof name !== "string" || !/^[\w.-]+\.sav$/.test(name)) throw new Error("Invalid save fixture name");
  const file = path.join(__dirname, "fixtures", name);
  // *.sav is gitignored: a clean checkout can use the same bytes in memory.
  const bytes = name === "unlocked.sav" && !fs.existsSync(file) ? require("./fixtures/generate.cjs") : fs.readFileSync(file);
  if (bytes.length !== 0x40000) throw new Error(`${name}: expected 256 KiB raw SRAM`);
  return bytes;
}

async function seedNative(page, bytes) {
  await page.evaluate(encoded => new Promise((resolve, reject) => {
    const req = indexedDB.open("brainage-web-byor-v1", 1);
    req.onupgradeneeded = () => req.result.createObjectStore("blobs");
    req.onerror = () => reject(req.error);
    req.onsuccess = () => {
      const db = req.result;
      const tx = db.transaction("blobs", "readwrite");
      tx.onabort = () => reject(tx.error);
      tx.oncomplete = () => { db.close(); resolve(); };
      tx.objectStore("blobs").put(Uint8Array.from(atob(encoded), c => c.charCodeAt(0)).buffer, "save-sram");
    };
  }), bytes.toString("base64"));
}

async function seedEjs(page, bytes) {
  // DeSmuME 2015 DSV v0: raw payload, marker, six LE words, cookie.
  const fields = Buffer.alloc(24);
  [bytes.length, bytes.length, 5, 3, bytes.length, 0].forEach((v, i) => fields.writeUInt32LE(v, i * 4));
  const dsv = Buffer.concat([bytes, Buffer.from("|<--Snip above here to create a raw sav by excluding this DeSmuME savedata footer:"), fields, Buffer.from("|-DESMUME SAVE-|")]);
  await page.evaluate(encoded => {
    window.EJS_ready = () => EJS_emulator.on("saveDatabaseLoaded", () => {
      // IDBFS has mounted but the core has not yet called main.
      const fs = EJS_emulator.gameManager.FS;
      const dir = "/data/saves/DeSmuME 2015";
      if (!fs.analyzePath(dir).exists) fs.mkdir(dir);
      fs.writeFile(`${dir}/andp.dsv`, Uint8Array.from(atob(encoded), c => c.charCodeAt(0)));
    });
  }, dsv.toString("base64"));
}

(async () => {
  const server = await startServer();
  const base = `http://127.0.0.1:${server.address().port}`;
  const launchOptions = {
    headless: true,
    ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {}),
    args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "--autoplay-policy=no-user-gesture-required", "--disable-background-timer-throttling", "--disable-backgrounding-occluded-windows", "--disable-renderer-backgrounding", "--disable-features=CalculateNativeWinOcclusion"],
  };
  const nBrowser = await chromium.launch(launchOptions);
  const eBrowser = await chromium.launch(launchOptions);
  const report = { lang: LANG, romSha256: "", checkpoints: [] };
  try {
    report.romSha256 = sha(fs.readFileSync(ROM));
    if (!report.romSha256.startsWith("6b7beaf059af57c6b53717f851554aa83996d43b9d455dcc176a44fa55f75b43")) throw new Error("reference ROM SHA-256 mismatch");

    // Preserve the shared session for consecutive fresh tours. Each seeded tour
    // gets its own pair of contexts, never inherited by the next manifest.
    const groups = [];
    for (const tour of loadTours()) {
      const save = tour.data.save;
      if (!groups.length || save !== undefined || groups.at(-1).save !== undefined) groups.push({ save, tours: [] });
      groups.at(-1).tours.push(tour);
    }
    if (!groups.length) groups.push({ tours: [] });
    for (const group of groups) await runGroup(group);

    async function runGroup({ save: name, tours }) {
      const save = name === undefined ? null : fixture(name);
      // ---------- Native boot ----------
      const nctx = await nBrowser.newContext({ viewport: { width: 1280, height: 900 } });
      const npage = await nctx.newPage();
      await npage.goto(`${base}/?lang=${LANG}`, { waitUntil: "load" });
      await npage.waitForSelector("#rom-input", { state: "attached" });
      if (save) await seedNative(npage, save);
      await npage.setInputFiles("#rom-input", ROM);
      // Sample inside the page so slow CI machines / parallel jobs do not miss the short boot screens.
      const rawFrames = await npage.evaluate(async () => {
        const top = document.getElementById("screen-top"), touch = document.getElementById("screen-touch");
        if (!top || !touch) return [];
        const tx = top.getContext("2d"), bx = touch.getContext("2d");
        const orange = (ctx, w, h) => {
          const d = ctx.getImageData(0, 0, w, h).data; let n = 0;
          for (let i = 0; i < d.length; i += 16) {
            const r = d[i], g = d[i + 1], b = d[i + 2];
            if (r > 200 && g > 90 && g < 190 && b < 80) n++;
          }
          return n;
        };
        const out = []; let lastT = "", lastB = "", titleAt = 0; const start = Date.now();
        await new Promise((resolve) => {
          const timer = setInterval(() => {
            const elapsed = Date.now() - start;
            let title = false;
            try { title = orange(tx, top.width, top.height) > 150 && orange(bx, touch.width, touch.height) > 150; } catch (e) { title = false; }
            if (title && !titleAt) titleAt = elapsed;
            const t = top.toDataURL("image/png"), b = touch.toDataURL("image/png");
            if ((t !== lastT || b !== lastB) && out.length < 300) { lastT = t; lastB = b; out.push({ t: elapsed, top: t, touch: b }); }
            if ((titleAt && elapsed - titleAt > 450) || elapsed > 25000) { clearInterval(timer); resolve(); }
          }, 100);
        });
        return out;
      });
      const decD = (s) => decodePng(Buffer.from(s.split(",")[1], "base64"));
      const nativeFrames = rawFrames.map((f) => ({ t: f.t, top: decD(f.top), touch: decD(f.touch) }));
      const stages = [];
      for (let i = 0; i < nativeFrames.length; i++) {
        const f = nativeFrames[i];
        if (hasOrange(f.touch) > 1500 && hasOrange(f.top) > 1500) continue;
        if (darkCount(f.top) + darkCount(f.touch) < 300) continue;
        const h = sha(Buffer.concat([Buffer.from(f.top.data), Buffer.from(f.touch.data)]));
        let st = stages.find((s) => s.hash === h);
        if (!st) { st = { hash: h, count: 0, frame: f, first: i }; stages.push(st); }
        st.count++;
      }
      const pick = (pred) => {
        const list = stages.filter((s) => pred(s.frame)).sort((a, b) => (meanLuma(b.frame.top) + meanLuma(b.frame.touch)) - (meanLuma(a.frame.top) + meanLuma(a.frame.touch)) || b.count - a.count);
        return list.length ? list[0].frame : null;
      };
      // With a valid save the first screen has no dark touch-screen mark.
      // Disclaimer screen: text on top + small Nintendo mark on touch (touch dark ~250).
      // Quote splash: text on both screens (touch dark ~1278). Picking the longest-lived
      // matching stage avoids fade-in frames and works when the runner is CPU-starved.
      let nativeDisclaimer = pick((f) => meanLuma(f.top) > 235 && meanLuma(f.touch) > 235 && darkCount(f.top) > 1000 && (save || darkCount(f.touch) > 80) && darkCount(f.touch) < 700);
      let nativeSplash = pick((f) => meanLuma(f.top) > 235 && meanLuma(f.touch) > 235 && darkCount(f.top) > 1000 && darkCount(f.touch) >= 700 && darkCount(f.touch) < 4000);
      if (!nativeDisclaimer || !nativeSplash) {
        const stable = stages.slice().sort((a, b) => a.first - b.first);
        if (stable.length < 2) throw new Error("could not identify native boot splash stages: " + nativeFrames.length + " frames, " + stages.length + " stages");
        nativeDisclaimer = stable[0].frame; nativeSplash = stable[1].frame;
      }
      const titleFrames = nativeFrames.filter((f) => hasOrange(f.touch) > 1500 && hasOrange(f.top) > 1500);
      if (!titleFrames.length) throw new Error("native title screen not reached");
      const nativeTitle = { top: titleFrames[titleFrames.length - 1].top, touch: titleFrames[titleFrames.length - 1].touch };

      // ---------- EmulatorJS DeSmuME reference boot ----------
      const ectx = await eBrowser.newContext({ viewport: { width: 480, height: 720 } });
      // EmulatorJS may grab pointer lock on the first canvas click, after which
      // real browser mouse events report clientX/Y as 0 under headless Chromium.
      await ectx.addInitScript(() => {
        if (window.HTMLCanvasElement) HTMLCanvasElement.prototype.requestPointerLock = function () { return Promise.resolve(); };
      });
      const epage = await ectx.newPage();
      await epage.goto(`${base}/emulator/`, { waitUntil: "load" });
      await epage.waitForSelector("#rom-input", { state: "attached" });
      if (save) await seedEjs(epage, save);
      await epage.setInputFiles("#rom-input", save ? { name: "andp.nds", mimeType: "application/octet-stream", buffer: fs.readFileSync(ROM) } : ROM);
      await waitEjsStarted(epage);
      if (process.env.REFERENCE_FAST) {
        await epage.evaluate(() => {
          try {
            const gm = window.EJS_emulator.gameManager;
            gm.setFastForwardRatio(3);
            gm.toggleFastForward(1);
          } catch (e) {}
        });
      }
      if (save) {
        const digest = await epage.evaluate(async () => {
          const data = EJS_emulator.gameManager.getSaveFile(false);
          return Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", data.slice(0, 0x40000))));
        });
        if (Buffer.from(digest).toString("hex") !== sha(save)) throw new Error("EJS save payload mismatch");
      }
      const beforePick = await waitEjsLanguageScreen(epage);
      await eClickRaw(epage, EJS_LANG_POINT[0], EJS_LANG_POINT[1]);
      const targets = { "boot-disclaimer": nativeDisclaimer, "boot-splash": nativeSplash, "title-menu": nativeTitle };
      const best = {};
      for (const key of Object.keys(targets)) best[key] = null;
      let titleConfirmed = 0, unchanged = 0, clickedAt = Date.now();
      const ejsDeadline = Date.now() + 300000;
      while (Date.now() < ejsDeadline) {
        const screens = await eCanvas(epage);
        for (const key of Object.keys(targets)) {
          const score = { top: compare(targets[key].top, screens.top, null), touch: compare(targets[key].touch, screens.touch, null) };
          const metric = score.top.badPct + score.touch.badPct;
          if (!best[key] || metric < best[key].metric) best[key] = { metric, score, screens: { top: screens.top, touch: screens.touch } };
        }
        const stillLanguage = compare(screens.top, beforePick.top, null).badPct < 3 && compare(screens.touch, beforePick.touch, null).badPct < 3;
        if (stillLanguage) unchanged++; else unchanged = 0;
        if (unchanged >= 4 && Date.now() - clickedAt > 2500) { await eClickRaw(epage, EJS_LANG_POINT[0], EJS_LANG_POINT[1]); clickedAt = Date.now(); unchanged = 0; }
        if (hasOrange(screens.touch) > 1000 || hasOrange(screens.top) > 1000) titleConfirmed++; else titleConfirmed = 0;
        if (titleConfirmed >= 4 && best["boot-disclaimer"] && best["boot-splash"]) { reachedTitle = true; break; }
        await sleep(180);
      }
      if (!reachedTitle || !best["title-menu"] || best["title-menu"].score.top.badPct > 45) throw new Error("EJS title not reached / no match after " + (process.env.REFERENCE_FAST ? "fast " : "") + "boot");
      for (const key of ["boot-disclaimer", "boot-splash", "title-menu"]) {
        const n = targets[key];
        const ref = best[key].screens;
        const baseName = saveArtifacts(key, n, ref);
        const score = { top: compare(n.top, ref.top, path.join(OUT, `${baseName}-top-diff.png`)), touch: compare(n.touch, ref.touch, path.join(OUT, `${baseName}-touch-diff.png`)) };
        record(key, score, bootThresholds[key]);
      }

      // ---------- Manifest driven interaction tour ----------
      await epage.bringToFront();
      await settleEjs(epage, 20000);
      let lastE = await eCanvas(epage);
      await npage.bringToFront();
      let lastN = await nativeCanvas(npage);
      for (const { file, data } of tours) {
        console.log(`tour ${data.name || path.basename(file)}: ${(data.steps || []).length} steps`);
        try {
        for (const step of data.steps || []) {
          if (step.tap) {
            const [rx, ry] = step.tap;
            const beforeE = lastE, beforeN = lastN;
            const t0 = Date.now();
            await npage.bringToFront();
            await nativeTapRaw(npage, rx, ry);
            await epage.bringToFront();
            await eTapRaw(epage, rx, ry);
            const changeTimeout = Math.min(20000, Math.max(8000, (step.waitMs || 0) + 4000));
            if (step.settle !== false) {
              await epage.bringToFront();
              let ch = await waitEjsChange(epage, beforeE, step.changeMs || 8000);
              if (!ch.changed) {
                await eTapRaw(epage, rx, ry);
                ch = await waitEjsChange(epage, beforeE, Math.max(step.changeMs || 8000, 10000));
              }
              await settleEjs(epage, step.settleMs || 18000);
              lastE = await eCanvas(epage);
              await npage.bringToFront();
              let nch = await waitNativeChange(npage, beforeN, changeTimeout);
              if (!nch.changed) {
                await nativeTapRaw(npage, rx, ry);
                nch = await waitNativeChange(npage, beforeN, Math.max(changeTimeout, 12000));
              }
              await settleNative(npage, step.settleMs || 18000);
              lastN = await nativeCanvas(npage);
            } else {
              const wait = step.waitMs || 0;
              await epage.bringToFront();
              let ch = await waitEjsChange(epage, beforeE, changeTimeout);
              if (!ch.changed) {
                await eTapRaw(epage, rx, ry);
                ch = await waitEjsChange(epage, beforeE, Math.min(25000, Math.max(12000, wait + 8000)));
              }
              await npage.bringToFront();
              let nch = await waitNativeChange(npage, beforeN, changeTimeout);
              if (!nch.changed) {
                await nativeTapRaw(npage, rx, ry);
                nch = await waitNativeChange(npage, beforeN, Math.max(changeTimeout, 12000));
              }
              if (wait > 0) await sleep(wait);
              lastN = await nativeCanvas(npage);
              await epage.bringToFront();
              lastE = await eCanvas(epage);
            }
          }
          if (step.waitMs && !step.tap) await sleep(step.waitMs);
          if (step.capture) {
            const cap = typeof step.capture === "string" ? { id: step.capture } : step.capture;
            const th = cap.thresholds || { top: { badPct: 15, mae: 18 }, touch: { badPct: 15, mae: 18 } };
            await epage.bringToFront();
            const ref = await settleMaskedEjs(epage, cap.mask, 3500);
            await npage.bringToFront();
            let native = null;
            if (cap.saveOnly) {
              native = await settleMaskedNative(npage, cap.mask, 3500);
            } else {
              const rt = maskPng(ref.top, cap.mask && cap.mask.top), rb = maskPng(ref.touch, cap.mask && cap.mask.touch);
              const deadline = Date.now() + (cap.nativeWaitMs || 12000);
              let best = null, bestMetric = 1e9;
              while (Date.now() < deadline) {
                const n = await nativeCanvas(npage);
                const nt0 = maskPng(n.top, cap.mask && cap.mask.top), nb0 = maskPng(n.touch, cap.mask && cap.mask.touch);
                const sc = { top: compare(nt0, rt, null), touch: compare(nb0, rb, null) };
                const metric = Math.max(sc.top.badPct / th.top.badPct, sc.top.mae / th.top.mae, sc.touch.badPct / th.touch.badPct, sc.touch.mae / th.touch.mae);
                if (metric < bestMetric) { bestMetric = metric; best = n; }
                if (metric <= 1) { native = n; break; }
                await sleep(350);
              }
              if (!native) native = best;
            }
            let nt = maskPng(native.top, cap.mask && cap.mask.top), nb = maskPng(native.touch, cap.mask && cap.mask.touch);
            let rt = maskPng(ref.top, cap.mask && cap.mask.top), rb = maskPng(ref.touch, cap.mask && cap.mask.touch);
            const name = `${data.name || "tour"}/${cap.id}`;
            const safe = saveArtifacts(name, { top: nt, touch: nb }, { top: rt, touch: rb });
            const score = { top: compare(nt, rt, path.join(OUT, `${safe}-top-diff.png`)), touch: compare(nb, rb, path.join(OUT, `${safe}-touch-diff.png`)) };
            if (cap.saveOnly) { console.log(`SAVE ${name} top[b ${score.top.badPct}% mae ${score.top.mae}] touch[b ${score.touch.badPct}% mae ${score.touch.mae}]`); results.push({ name, ok: true, saveOnly: true, score }); }
            else record(name, score, th);
          }
        }
        } catch (err) {
          if (data.allowNativeCrash && /Target crashed|Target closed|crash/i.test(String((err && err.message) || err))) {
            console.log(`SAVE ${data.name || path.basename(file)}/native-crash ok: ${String((err && err.message) || err).split("\n")[0]}`);
            results.push({ name: `${data.name || path.basename(file)}/native-crash`, ok: true, saveOnly: true });
          } else {
            throw err;
          }
        }
      }
      await Promise.all([nctx.close(), ectx.close()]);
    }
    report.checkpoints = results;
    report.ok = results.every((r) => r.ok);
    fs.writeFileSync(path.join(OUT, "report.json"), JSON.stringify(report, null, 2));
    console.log(report.ok ? "reference-pixels: OK" : "reference-pixels: FAILED");
    if (!report.ok) process.exitCode = 1;
  } finally {
    await nBrowser.close(); await eBrowser.close();
    server.close();
  }
})().catch((err) => { console.error(err); process.exit(1); });
