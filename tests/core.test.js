import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { generatePattern } from "../src/pattern-generator.js";
import { getExpandedGrid, normalizePattern, resizePatternGrid, validatePattern } from "../src/pattern-model.js";

test("all bundled patterns are valid", async () => {
  const files = ["patterns.json", "patterns-extra-a.json", "patterns-extra-b.json"];
  const databases = await Promise.all(files.map(async (file) => JSON.parse(await readFile(new URL(`../data/${file}`, import.meta.url), "utf8"))));
  const patterns = databases.flatMap((database) => database.patterns);
  assert.equal(patterns.length, 20);
  databases.forEach((database) => assert.equal(database.schemaVersion, 1));
  patterns.forEach((pattern) => {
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

test("resizing stretches the complete pattern to the target size", () => {
  const grid = { rows: 2, columns: 2, cells: ["a", "b", "c", "d"] };
  assert.deepEqual(resizePatternGrid(grid, 3, 3), {
    rows: 3,
    columns: 3,
    cells: ["a", "b", "b", "c", "d", "d", "c", "d", "d"]
  });
  assert.deepEqual(resizePatternGrid(grid, 4, 2).cells, ["a", "b", "a", "b", "c", "d", "c", "d"]);
});

test("horizontal extension widens the pattern without changing row count", () => {
  const grid = { rows: 2, columns: 2, cells: ["a", "b", "c", "d"] };
  assert.deepEqual(resizePatternGrid(grid, 2, 5), {
    rows: 2,
    columns: 5,
    cells: ["a", "a", "b", "b", "b", "c", "c", "d", "d", "d"]
  });
});

test("invalid imports fail validation", () => {
  const pattern = generatePattern({ seed: 2 });
  pattern.grid.cells.pop();
  assert.equal(validatePattern(pattern).valid, false);
});
