import assert from "node:assert/strict";
import test from "node:test";
import { createHistory, floodFill } from "../src/editor-tools.js";

test("flood fill only changes the connected region", () => {
  const grid = { rows: 3, columns: 4, cells: ["a", "a", "b", "a", "a", "b", "b", "a", "a", "a", "b", "a"] };
  assert.equal(floodFill(grid, 0, 0, "c"), true);
  assert.deepEqual(grid.cells, ["c", "c", "b", "a", "c", "b", "b", "a", "c", "c", "b", "a"]);
  assert.equal(floodFill(grid, 0, 0, "c"), false);
});

test("history supports undo redo and clears redo after a new edit", () => {
  const history = createHistory();
  const initial = { value: 1 };
  history.push(initial);
  const changed = { value: 2 };
  assert.deepEqual(history.undo(changed), initial);
  assert.deepEqual(history.redo(initial), changed);
  history.push(initial);
  assert.equal(history.canRedo, false);
});
