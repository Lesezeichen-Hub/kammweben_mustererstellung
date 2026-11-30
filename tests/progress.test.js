import assert from "node:assert/strict";
import test from "node:test";
import { advanceRowProgress, displayRow } from "../src/progress.js";

test("progress wraps to the first row after the final row", () => {
  assert.equal(advanceRowProgress(15, 1, 16), 0);
  assert.equal(displayRow(0, 16), 1);
  assert.equal(displayRow(15, 16), 16);
});

test("reverse progress stops at zero", () => {
  assert.equal(advanceRowProgress(0, -1, 16), 0);
  assert.equal(advanceRowProgress(7, -1, 16), 6);
});
