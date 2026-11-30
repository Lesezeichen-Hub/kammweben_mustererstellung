import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { generatePattern } from "../src/pattern-generator.js";
import { getExpandedGrid, normalizePattern, validatePattern } from "../src/pattern-model.js";

test("all bundled patterns are valid", async () => {
  const database = JSON.parse(await readFile(new URL("../data/patterns.json", import.meta.url), "utf8"));
  assert.equal(database.schemaVersion, 1);
  assert.ok(database.patterns.length >= 7);
  database.patterns.forEach((pattern) => {
    const result = validatePattern(pattern);
    assert.equal(result.valid, true, `${pattern.id}: ${result.errors.join(" ")}`);
  });
});

test("generator returns the same raster for the same seed", () => {
  const options = { seed: 781, rows: 8, columns: 10, maxColors: 4, symmetry: "both" };
  assert.deepEqual(generatePattern(options).grid.cells, generatePattern(options).grid.cells);
});

test("horizontal and vertical symmetry are reflected", () => {
  const pattern = generatePattern({ seed: 90210, rows: 9, columns: 11, symmetry: "both" });
  const { rows, columns, cells } = pattern.grid;
  for (let row = 0; row < rows; row += 1) {
    for (let column = 0; column < columns; column += 1) {
      assert.equal(cells[row * columns + column], cells[row * columns + (columns - 1 - column)]);
      assert.equal(cells[row * columns + column], cells[(rows - 1 - row) * columns + column]);
    }
  }
});

test("expanded grid repeats a base pattern", () => {
  const pattern = generatePattern({ seed: 13, rows: 2, columns: 3, repeatX: 3, repeatY: 4 });
  const expanded = getExpandedGrid(pattern);
  assert.equal(expanded.rows, 8);
  assert.equal(expanded.columns, 9);
  assert.equal(expanded.cells.length, 72);
  assert.deepEqual(normalizePattern(pattern), pattern);
});

test("invalid imports fail validation", () => {
  const pattern = generatePattern({ seed: 2 });
  pattern.grid.cells.pop();
  assert.equal(validatePattern(pattern).valid, false);
});
