import assert from "node:assert/strict";
import test from "node:test";
import { generatePattern } from "../src/pattern-generator.js";
import { calculatePrintLayout, renderPatternSvg } from "../src/pattern-renderer.js";

test("print layout fits the whole labeled SVG on A4 and honors the requested cell size", () => {
  for (const [columns, rows, orientation] of [[30, 60, "portrait"], [60, 30, "landscape"], [500, 500, "portrait"]]) {
    const layout = calculatePrintLayout(columns, rows, orientation, 10);
    const pageWidth = (orientation === "landscape" ? 297 : 210) - 20;
    const pageHeight = (orientation === "landscape" ? 210 : 297) - 20;
    assert.ok(layout.width <= pageWidth + 1e-9);
    assert.ok(layout.height <= pageHeight + 1e-9);
    assert.ok(Math.abs(layout.width - pageWidth) < 1e-9 || Math.abs(layout.height - pageHeight) < 1e-9);
    assert.ok(calculatePrintLayout(columns, rows, orientation, 10, 3).cellSize <= 3);
  }
});

test("renderer creates one SVG cell for every expanded position", () => {
  const pattern = generatePattern({ seed: 42, rows: 3, columns: 4, repeatX: 2, repeatY: 2 });
  const svg = renderPatternSvg(pattern, { currentRow: 2 });
  assert.equal((svg.match(/class="pattern-cell"/g) ?? []).length, 48);
  assert.match(svg, /stroke="#FFCB70"/);
  assert.match(svg, /aria-label="Zufallsmuster 42"/);
});

test("renderer escapes text in accessible SVG metadata", () => {
  const pattern = generatePattern({ seed: 1, rows: 2, columns: 2 });
  pattern.title = "A & B <Test>";
  assert.doesNotMatch(renderPatternSvg(pattern), /<Test>/);
  assert.match(renderPatternSvg(pattern), /A &amp; B &lt;Test&gt;/);
});

test("renderer marks cells that differ from the feasible weave preview", () => {
  const pattern = generatePattern({ seed: 1, rows: 2, columns: 2 });
  const svg = renderPatternSvg(pattern, { highlightCells: new Set([1]) });
  assert.equal((svg.match(/class="pattern-cell is-mismatch"/g) ?? []).length, 1);
  assert.match(svg, /stroke="#E66D58"/);
});
