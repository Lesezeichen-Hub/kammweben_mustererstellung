import assert from "node:assert/strict";
import test from "node:test";
import { generatePattern } from "../src/pattern-generator.js";
import { renderPatternSvg } from "../src/pattern-renderer.js";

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
