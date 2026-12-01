import assert from "node:assert/strict";
import test from "node:test";
import { createPattern, normalizePattern, palette, validatePattern } from "../src/pattern-model.js";
import { colorSegments, workingRow } from "../src/tapestry.js";
import { prepareTemplate, renderTemplateTileSvg } from "../src/template-renderer.js";
import { calculateImageDetail } from "../src/image-detail.js";

test("bildweben segments preserve separate color areas within one row", () => {
  const grid = { rows: 1, columns: 7, cells: ["ivory", "ivory", "oxide", "oxide", "ivory", "ivory", "ivory"] };
  assert.deepEqual(colorSegments(grid, 0), [
    { startColumn: 1, endColumn: 2, colorId: "ivory" },
    { startColumn: 3, endColumn: 4, colorId: "oxide" },
    { startColumn: 5, endColumn: 7, colorId: "ivory" }
  ]);
  assert.equal(workingRow(7, 0, "tapestry"), 6);
  assert.equal(workingRow(7, 1, "tapestry"), 5);
  assert.equal(workingRow(7, 1, "plain"), 1);
});

test("bildweben mode survives normalization and invalid modes fail import", () => {
  const pattern = createPattern({ id: "tapestry-mode", title: "Bild", rows: 2, columns: 2, cells: Array(4).fill("ivory"), colors: palette, weaveMode: "tapestry" });
  assert.equal(normalizePattern(pattern).weaveMode, "tapestry");
  pattern.weaveMode = "unknown";
  assert.equal(validatePattern(pattern).valid, false);
});

test("1:1 template keeps physical dimensions and splits larger work onto A4 pages", () => {
  const pattern = createPattern({ id: "template", title: "A & B", rows: 4, columns: 4, cells: Array(16).fill("ivory"), colors: palette });
  const small = prepareTemplate(pattern, { columnsPerCm: 0.4, rowsPerCm: 0.4 });
  assert.equal(small.widthMm, 100);
  assert.equal(small.heightMm, 100);
  assert.equal(small.pages.length, 1);
  assert.match(renderTemplateTileSvg(pattern, small, small.pages[0]), /width="100.000mm" height="100.000mm"/);

  const large = prepareTemplate(pattern, { columnsPerCm: 0.1, rowsPerCm: 0.1 });
  assert.equal(large.pages.length, 6);
  assert.deepEqual(large.pages.map((page) => [page.widthMm, page.heightMm]), [[190, 250], [190, 250], [20, 250], [190, 150], [190, 150], [20, 150]]);
  const svg = renderTemplateTileSvg(pattern, large, large.pages[0]);
  assert.match(svg, /width="190.000mm" height="250.000mm"/);
  assert.match(svg, /A &amp; B/);
});

test("pre-import detail preview detects physical aspect distortion", () => {
  const balanced = calculateImageDetail({ sourceWidth: 1000, sourceHeight: 1000, columns: 20, rows: 30, columnsPerCm: 2, rowsPerCm: 3 });
  assert.equal(balanced.widthCm, 10);
  assert.equal(balanced.lengthCm, 10);
  assert.equal(balanced.sourcePixelsPerCellX, 50);
  assert.equal(balanced.aspectChanged, false);
  const distorted = calculateImageDetail({ sourceWidth: 1000, sourceHeight: 1000, columns: 32, rows: 32, columnsPerCm: 2, rowsPerCm: 3 });
  assert.equal(distorted.aspectChanged, true);
});
