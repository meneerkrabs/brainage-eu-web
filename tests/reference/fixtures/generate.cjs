// Run with node tests/reference/fixtures/generate.cjs. No ROM or player data needed.
// Mirrors SCENE_DEBUG_FILL_SAVE (option_signature_and_debug_fill.c), slot zero.
const fs = require("node:fs");
const path = require("node:path");
const save = Buffer.alloc(0x40000, 0xff);
function block(offset, length, populate) {
  const b = Buffer.alloc(length);
  populate(b);
  b.writeUInt16LE(0xffff - (b.reduce((a, v) => a + v, 0) & 0xffff), length - 2);
  b.copy(save, offset);
  b.copy(save, offset + 0x20000);
}
for (let offset = 0; offset < save.length; offset += 0x8000) {
  save.write("NOU-DRILL-DS \0", offset);
  // The native loader accepts 0x6d, the retail EU ROM 0x6e. Both scan all
  // eight redundant headers and accept any match. Keep both in each half.
  save.writeUInt16LE(offset & 0x8000 ? 0x6e : 0x6d, offset + 14);
}
save.write("CLEAR-RAM-CHECK\0", 0x180);
block(0x100, 16, b => {
  b.writeUInt16LE(1990);
  b.set([1, 1, 0, 0, 1, 1, 0, 0, 5, 1, 1], 2); // right-handed, used, default signature
});
for (let i = 0; i < 360; i++) {
  const day = new Date(Date.UTC(2005, 0, i + 1));
  block(0x1b00 + i * 32, 32, b => {
    b.writeUInt16LE(0x600);
    b.writeUInt16LE(32, 0x12);
    b.set([5, day.getUTCMonth() + 1, day.getUTCDate(), 1], 0x14);
  });
}
block(0x7000, 48, b => {
  b.writeUInt32LE(1); // first journal entry
  b.writeUInt16LE(360, 4);
  b.writeUInt16LE(0xffff, 6); // played games 0..15
  b.writeUInt32LE(0x007fffff, 8); // tips 0..22
  b.writeUInt16LE(360, 0x12); // stamps
  b.writeUInt16LE(0x7ff, 0x14); // all eleven debug unlock bits 0..10
  b[0x1a] = 0xff;
  b.set([31, 5, 12, 26, 0, 0, 0, 1, 1, 1, 1], 0x20); // age, login, Sudoku lessons seen
});
block(0x7400, 0x228, b => {
  b.writeUInt16LE(136);
  b[2] = 1;
  for (let i = 0; i < 136; i++) b.writeUInt32LE((3600 << 4) | 3, 4 + 4 * i); // cleared
});
module.exports = save;
if (require.main === module) fs.writeFileSync(path.join(__dirname, "unlocked.sav"), save);
