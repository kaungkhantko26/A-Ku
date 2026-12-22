import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const REQUIRED = {
  icp4: 16,
  icp5: 32,
  icp6: 64,
  ic07: 128,
  ic08: 256,
  ic09: 512,
  ic10: 1024,
  ic11: 32,
  ic12: 64,
  ic13: 256,
  ic14: 512,
};

function icnsChunks(bytes) {
  assert.equal(bytes.subarray(0, 4).toString("latin1"), "icns");
  assert.equal(bytes.readUInt32BE(4), bytes.length);
  const chunks = new Map();
  let offset = 8;
  while (offset + 8 <= bytes.length) {
    const type = bytes.subarray(offset, offset + 4).toString("latin1");
    const size = bytes.readUInt32BE(offset + 4);
    assert.ok(size >= 8 && offset + size <= bytes.length, `${type} chunk is truncated`);
    chunks.set(type, bytes.subarray(offset + 8, offset + size));
    offset += size;
  }
  assert.equal(offset, bytes.length);
  return chunks;
}

function pngSide(payload) {
  assert.equal(payload.subarray(0, 8).toString("latin1"), "\x89PNG\r\n\x1a\n");
  assert.equal(payload.subarray(12, 16).toString("latin1"), "IHDR");
  const width = payload.readUInt32BE(16);
  const height = payload.readUInt32BE(20);
  assert.equal(width, height);
  return width;
}

test("the macOS app icon carries every size Keychain and the Dock ask for", () => {
  const chunks = icnsChunks(readFileSync(new URL("../build/icon.icns", import.meta.url)));
  for (const [type, side] of Object.entries(REQUIRED)) {
    const payload = chunks.get(type);
    assert.ok(payload, `icon.icns is missing ${type}`);
    assert.equal(pngSide(payload), side, `${type} is not ${side}x${side}`);
  }
});
