import { getExpandedGrid } from "./pattern-model.js";

// A two-shed plain weave shows either one fixed warp color per column or
// one weft color per row at each crossing. The visible thread alternates.
export function analyzeWeavability(pattern) {
  const grid = getExpandedGrid(pattern);
  const first = analyzeOrientation(grid, 0);
  const second = analyzeOrientation(grid, 1);
  const best = second.mismatchCount < first.mismatchCount ? second : first;
  return {
    ...best,
    grid,
    exact: best.mismatchCount === 0
  };
}

function analyzeOrientation(grid, firstWarpParity) {
  const { rows, columns, cells } = grid;
  const warpColors = Array.from({ length: columns }, (_, column) => {
    const visible = [];
    for (let row = 0; row < rows; row += 1) {
      if (isWarpVisible(row, column, firstWarpParity)) visible.push(cells[row * columns + column]);
    }
    return mostCommon(visible, cells[column]);
  });
  const weftColors = Array.from({ length: rows }, (_, row) => {
    const visible = [];
    for (let column = 0; column < columns; column += 1) {
      if (!isWarpVisible(row, column, firstWarpParity)) visible.push(cells[row * columns + column]);
    }
    return mostCommon(visible, cells[row * columns]);
  });
  const wovenCells = cells.map((_, index) => {
    const row = Math.floor(index / columns);
    const column = index % columns;
    return isWarpVisible(row, column, firstWarpParity) ? warpColors[column] : weftColors[row];
  });
  const mismatchIndices = new Set();
  wovenCells.forEach((color, index) => { if (color !== cells[index]) mismatchIndices.add(index); });
  return { firstWarpParity, warpColors, weftColors, wovenCells, mismatchIndices, mismatchCount: mismatchIndices.size };
}

function isWarpVisible(row, column, firstWarpParity) {
  return (row + column) % 2 === firstWarpParity;
}

function mostCommon(values, fallback) {
  const counts = new Map();
  let winner = fallback;
  let highest = 0;
  for (const value of values) {
    const count = (counts.get(value) ?? 0) + 1;
    counts.set(value, count);
    if (count > highest) {
      winner = value;
      highest = count;
    }
  }
  return winner;
}
