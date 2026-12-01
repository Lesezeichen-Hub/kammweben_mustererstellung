export function workingRow(totalRows, completedRows, weaveMode = "plain") {
  const index = Math.max(0, Math.trunc(Number(completedRows) || 0)) % totalRows;
  return weaveMode === "tapestry" ? totalRows - 1 - index : index;
}

export function colorSegments(grid, row) {
  if (!Number.isInteger(row) || row < 0 || row >= grid.rows) return [];
  const segments = [];
  for (let column = 0; column < grid.columns; column += 1) {
    const colorId = grid.cells[row * grid.columns + column];
    const previous = segments.at(-1);
    if (previous?.colorId === colorId) previous.endColumn = column + 1;
    else segments.push({ startColumn: column + 1, endColumn: column + 1, colorId });
  }
  return segments;
}
