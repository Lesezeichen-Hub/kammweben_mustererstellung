export function floodFill(grid, row, column, colorId) {
  if (row < 0 || row >= grid.rows || column < 0 || column >= grid.columns) return false;
  const target = grid.cells[row * grid.columns + column];
  if (target === colorId) return false;
  const queue = [[row, column]];
  const visited = new Set();
  let changed = false;

  while (queue.length) {
    const [currentRow, currentColumn] = queue.pop();
    const index = currentRow * grid.columns + currentColumn;
    if (visited.has(index) || grid.cells[index] !== target) continue;
    visited.add(index);
    grid.cells[index] = colorId;
    changed = true;
    if (currentRow > 0) queue.push([currentRow - 1, currentColumn]);
    if (currentRow < grid.rows - 1) queue.push([currentRow + 1, currentColumn]);
    if (currentColumn > 0) queue.push([currentRow, currentColumn - 1]);
    if (currentColumn < grid.columns - 1) queue.push([currentRow, currentColumn + 1]);
  }
  return changed;
}

export function createHistory(limit = 60) {
  const undoStack = [];
  const redoStack = [];
  const clone = (value) => JSON.parse(JSON.stringify(value));
  return {
    push(pattern) {
      undoStack.push(clone(pattern));
      if (undoStack.length > limit) undoStack.shift();
      redoStack.length = 0;
    },
    undo(current) {
      if (!undoStack.length) return null;
      redoStack.push(clone(current));
      return undoStack.pop();
    },
    redo(current) {
      if (!redoStack.length) return null;
      undoStack.push(clone(current));
      return redoStack.pop();
    },
    discardLast() {
      undoStack.pop();
    },
    clear() {
      undoStack.length = 0;
      redoStack.length = 0;
    },
    get canUndo() { return undoStack.length > 0; },
    get canRedo() { return redoStack.length > 0; }
  };
}
