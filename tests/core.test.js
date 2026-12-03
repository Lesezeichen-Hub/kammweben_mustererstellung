import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { generatePattern } from "../src/pattern-generator.js";
import { extractDominantColors, hexToRgb, nearestPaletteColor } from "../src/image-pattern.js";
import { expandPatternVariants, getExpandedGrid, insertRowAtTop, normalizePattern, resizePatternGrid, validatePattern } from "../src/pattern-model.js";
import { calculatePlan, DEFAULT_PLAN } from "../src/planning.js";

test("all bundled patterns are valid", async () => {
  const files = ["patterns.json", "patterns-extra-a.json", "patterns-extra-b.json", "patterns-classic-weaves.json", "patterns-classic-weaves-extra.json", "patterns-mining.json"];
  const databases = await Promise.all(files.map(async (file) => JSON.parse(await readFile(new URL(`../data/${file}`, import.meta.url), "utf8"))));
  const allSourcePatterns = databases.flatMap((database) => database.patterns);
  const sourcePatterns = allSourcePatterns.filter((pattern, index) => allSourcePatterns.findLastIndex((candidate) => candidate.id === pattern.id) === index);
  const patterns = sourcePatterns.flatMap(expandPatternVariants);
  assert.equal(sourcePatterns.length, 36);
  assert.equal(patterns.length, 37);
  databases.forEach((database) => assert.equal(database.schemaVersion, 1));
  patterns.forEach((pattern) => {
    const result = validatePattern(pattern);
    assert.equal(result.valid, true, `${pattern.id}: ${result.errors.join(" ")}`);
    if (pattern.id.startsWith("classic-")) {
      assert.match(pattern.source?.url ?? "", /^https:\/\//);
      assert.ok(pattern.source?.license);
    }
  });
});

test("hammer and pick has single and repeated variants", async () => {
  const database = JSON.parse(await readFile(new URL("../data/patterns-mining.json", import.meta.url), "utf8"));
  const base = database.patterns.find((item) => item.id === "classic-hammer-pick");
  const [single, repeated] = expandPatternVariants(base);
  assert.equal(single.grid.rows, 17);
  assert.equal(single.grid.columns, 17);
  assert.deepEqual(single.preview, { repeatX: 1, repeatY: 1 });
  assert.equal(repeated.id, "classic-hammer-pick-repeat");
  assert.deepEqual(repeated.preview, { repeatX: 3, repeatY: 2 });
  assert.deepEqual(getExpandedGrid(repeated), {
    cells: getExpandedGrid(repeated).cells,
    rows: 34,
    columns: 51
  });
});

test("image parser assigns pixels to the nearest weaving color", () => {
  const colors = [{ id: "dark", name: "Dunkel", hex: "#181A1D" }, { id: "light", name: "Hell", hex: "#F2EBDD" }];
  assert.equal(nearestPaletteColor([20, 20, 20], colors).id, "dark");
  assert.equal(nearestPaletteColor([240, 235, 220], colors).id, "light");
  assert.deepEqual(hexToRgb("#356D74"), [53, 109, 116]);
  assert.throws(() => hexToRgb("#XYZ"), /Ungültiger Hexwert/);
});

test("image parser extracts dominant original colors", () => {
  const pixels = new Uint8ClampedArray([
    250, 10, 10, 255, 249, 11, 11, 255,
    10, 200, 20, 255, 240, 10, 10, 255
  ]);
  const colors = extractDominantColors(pixels, 2);
  assert.deepEqual(colors.map((color) => color.hex), ["#F00000", "#00C010"]);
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

test("inserting a top row shifts the complete image down without cropping", () => {
  const grid = { rows: 2, columns: 3, cells: ["a", "b", "c", "d", "e", "f"] };
  assert.deepEqual(insertRowAtTop(grid, "white"), {
    rows: 3,
    columns: 3,
    cells: ["white", "white", "white", "a", "b", "c", "d", "e", "f"]
  });
});

test("expanded grid repeats a base pattern", () => {
  const pattern = generatePattern({ seed: 13, rows: 2, columns: 3, repeatX: 3, repeatY: 4 });
  const expanded = getExpandedGrid(pattern);
  assert.equal(expanded.rows, 8);
  assert.equal(expanded.columns, 9);
  assert.equal(expanded.cells.length, 72);
  assert.deepEqual(normalizePattern(pattern), pattern);
});

test("resizing continues the complete pattern without streaks", () => {
  const grid = { rows: 2, columns: 2, cells: ["a", "b", "c", "d"] };
  assert.deepEqual(resizePatternGrid(grid, 3, 3), {
    rows: 3,
    columns: 3,
    cells: ["a", "b", "a", "c", "d", "c", "a", "b", "a"]
  });
  assert.deepEqual(resizePatternGrid(grid, 4, 2).cells, ["a", "b", "c", "d", "a", "b", "c", "d"]);
});

test("horizontal extension repeats the pattern without changing row count", () => {
  const grid = { rows: 2, columns: 2, cells: ["a", "b", "c", "d"] };
  assert.deepEqual(resizePatternGrid(grid, 2, 5), {
    rows: 2,
    columns: 5,
    cells: ["a", "b", "a", "b", "a", "c", "d", "c", "d", "c"]
  });
});

test("invalid imports fail validation", () => {
  const pattern = generatePattern({ seed: 2 });
  pattern.grid.cells.pop();
  assert.equal(validatePattern(pattern).valid, false);
});

test("default planning uses the measured school loom density", () => {
  const result = calculatePlan(DEFAULT_PLAN, { columns: 48, rows: 30 });
  assert.equal(result.columns, 26);
  assert.equal(result.rows, 30);
  assert.ok(Math.abs(result.currentWidthCm - 48 / 2.6) < 1e-10);
});

test("physical planning estimates rows and columns for target sizes", () => {
  const density = { columnsPerCm: 4, rowsPerCm: 8 };
  const grid = { columns: 12, rows: 10 };
  assert.deepEqual(calculatePlan({ widthCm: 10, lengthCm: 10, ...density }, grid), {
    valid: true, columns: 40, rows: 80, currentWidthCm: 3, currentLengthCm: 1.25, fitsEditor: true
  });
  const larger = calculatePlan({ widthCm: 15, lengthCm: 25, ...density }, grid);
  assert.equal(larger.columns, 60);
  assert.equal(larger.rows, 200);
  assert.equal(larger.fitsEditor, true);
  assert.equal(calculatePlan({ widthCm: 10.1, lengthCm: 10.1, ...density }, grid).rows, 81);
  assert.equal(calculatePlan({ widthCm: 15, lengthCm: 31, ...density }, grid).fitsEditor, false);
});

test("planning data is validated and survives pattern normalization", () => {
  const pattern = generatePattern({ seed: 12 });
  pattern.plan = { widthCm: 15, lengthCm: 25, columnsPerCm: 4, rowsPerCm: 8 };
  const normalized = normalizePattern(pattern);
  assert.deepEqual(normalized.plan, pattern.plan);
  assert.notEqual(normalized.plan, pattern.plan);
  pattern.plan.rowsPerCm = 0;
  assert.equal(validatePattern(pattern).valid, false);
});
