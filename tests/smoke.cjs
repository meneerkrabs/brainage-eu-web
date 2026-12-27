// ROM-free browser smoke test for the static site.
// Run: npm install && npx playwright install chromium && node smoke.cjs
const http = require("http");
const fs = require("fs");
const path = require("path");
const { chromium } = require("playwright");

const ROOT = path.resolve(__dirname, "..");
const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript",
  ".mjs": "text/javascript",
  ".css": "text/css",
  ".json": "application/json",
  ".wasm": "application/wasm",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".webmanifest": "application/manifest+json",
};

function startServer() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      let p;
      try {
        p = decodeURIComponent(new URL(req.url, "http://x").pathname);
      } catch {
        res.writeHead(400);
        res.end();
        return;
      }
      if (p === "/") p = "/index.html";
      const f = path.normalize(path.join(ROOT, p));
      if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) {
        res.writeHead(404);
        res.end("not found");
        return;
      }
      res.writeHead(200, {
        "Content-Type": MIME[path.extname(f)] || "application/octet-stream",
        "Cache-Control": "no-store",
      });
      fs.createReadStream(f).pipe(res);
    });
    server.listen(0, "127.0.0.1", () => resolve(server));
  });
}

function assert(cond, msg) {
  if (!cond) throw new Error("ASSERT: " + msg);
}

(async () => {
  const server = await startServer();
  const base = `http://127.0.0.1:${server.address().port}`;
  const browser = await chromium.launch(
    process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {}
  );
  try {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    const page = await ctx.newPage();

    // 1. ?lang=nl preselects Nederlands before any ROM is loaded.
    await page.goto(`${base}/?lang=nl`, { waitUntil: "load" });
    await page.waitForSelector("#eu-language");
    assert((await page.locator("#eu-language").inputValue()) === "1", "?lang=nl should select id 1");
    const values = await page.$$eval("#eu-language option", (els) => els.map((e) => e.value).sort());
    assert(values.join(",") === "1,2,4,5,6,7", "six EU language options expected, got " + values.join(","));
    assert((await page.title()).includes("Brain Training"), "page title mentions Brain Training");

    // PWA assets actually served.
    const wasm = await ctx.request.get(`${base}/wasm/brainage.wasm`);
    assert(wasm.ok(), "brainage.wasm is served");
    assert((await wasm.body()).subarray(0, 4).toString("hex") === "0061736d", "wasm magic bytes");

    // 2. Wrong ROM is rejected by the local header gate, nothing boots.
    await page.setInputFiles("#rom-input", {
      name: "fake.nds",
      mimeType: "application/octet-stream",
      buffer: Buffer.from("this is not a Nintendo DS ROM".repeat(64)),
    });
    await page.waitForFunction(
      () => document.getElementById("rom-gate")?.getAttribute("data-state") === "mismatch",
      null,
      { timeout: 10000 }
    );

    // 3. ?rom= fetch failure shows the mismatch/error card.
    const page2 = await ctx.newPage();
    await page2.goto(`${base}/?rom=${encodeURIComponent("http://127.0.0.1:1/missing.nds")}`, {
      waitUntil: "load",
    });
    await page2.waitForFunction(
      () => document.getElementById("rom-gate")?.getAttribute("data-state") === "mismatch",
      null,
      { timeout: 10000 }
    );
    const text = await page2.locator("body").innerText();
    assert(text.includes("Could not fetch ROM from URL"), "failed ?rom= shows the fetch error card");

    console.log("smoke: OK");
  } finally {
    await browser.close();
    server.close();
  }
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
