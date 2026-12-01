import assert from "node:assert/strict";
import test from "node:test";
import { createPattern, palette } from "../src/pattern-model.js";
import { analyzeWeavability } from "../src/weavability.js";

const cells = [
  "ivory", "teal", "oxide", "teal",
  "blue", "ink", "blue", "moss",
  "ivory", "ochre", "oxide", "ochre"
];

function patternWithCells(nextCells = cells) {
  return createPattern({ id: "weave-test", title: "Webprobe", rows: 3, columns: 4, cells: nextCells, colors: palette });
}

test("two-shed preview recognizes a pattern made from fixed warp and row weft colors", () => {
  const analysis = analyzeWeavability(patternWithCells());
  assert.equal(analysis.exact, true);
  assert.equal(analysis.mismatchCount, 0);
  assert.equal(analysis.firstWarpParity, 0);
  assert.deepEqual(analysis.warpColors, ["ivory", "ink", "oxide", "moss"]);
  assert.deepEqual(analysis.weftColors, ["teal", "blue", "ochre"]);
  assert.deepEqual(analysis.wovenCells, cells);
});

test("two-shed preview checks the other initial Wendekamm position", () => {
  const reversed = [
    "teal", "ink", "teal", "moss",
    "ivory", "blue", "oxide", "blue",
    "ochre", "ink", "ochre", "moss"
  ];
  const analysis = analyzeWeavability(patternWithCells(reversed));
  assert.equal(analysis.exact, true);
  assert.equal(analysis.firstWarpParity, 1);
  assert.deepEqual(analysis.warpColors, ["ivory", "ink", "oxide", "moss"]);
  assert.deepEqual(analysis.weftColors, ["teal", "blue", "ochre"]);
});

test("two-shed preview identifies a conflicting color on one warp thread", () => {
  const changed = [...cells];
  changed[8] = "ink";
  const analysis = analyzeWeavability(patternWithCells(changed));
  assert.equal(analysis.exact, false);
  assert.equal(analysis.mismatchCount, 1);
  assert.deepEqual([...analysis.mismatchIndices], [8]);
  assert.equal(analysis.wovenCells[8], "ivory");
});

test("weavability checks the visible pattern including repeats", () => {
  const pattern = createPattern({ id: "repeat-test", title: "Wiederholung", rows: 2, columns: 2, cells: ["ivory", "ink", "ink", "ivory"], colors: palette, repeatX: 2, repeatY: 3 });
  const analysis = analyzeWeavability(pattern);
  assert.equal(analysis.grid.columns, 4);
  assert.equal(analysis.grid.rows, 6);
  assert.equal(analysis.exact, true);
});
