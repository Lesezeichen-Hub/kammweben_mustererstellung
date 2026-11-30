import { createPattern, palette } from "./pattern-model.js";

export const GENERATOR_VERSION = "1.0";

export function generatePattern(options = {}) {
  const rows = clampInteger(options.rows, 2, 40, 10);
  const columns = clampInteger(options.columns, 2, 40, 12);
  const maxColors = clampInteger(options.maxColors, 2, 7, 3);
  const symmetry = ["none", "horizontal", "vertical", "both"].includes(options.symmetry) ? options.symmetry : "none";
  const selectedPalette = Array.isArray(options.palette) && options.palette.length >= 2 ? options.palette : palette.slice(0, maxColors);
  const colors = selectedPalette.slice(0, maxColors).map((color) => ({ ...color }));
  if (colors.length < 2) throw new Error("Mindestens zwei Farben werden benötigt.");
  const seed = Number.isFinite(Number(options.seed)) ? Math.trunc(Number(options.seed)) : Date.now() >>> 0;
  const random = mulberry32(seed >>> 0);
  const sourceRows = symmetry === "vertical" || symmetry === "both" ? Math.ceil(rows / 2) : rows;
  const sourceColumns = symmetry === "horizontal" || symmetry === "both" ? Math.ceil(columns / 2) : columns;
  const cells = Array(rows * columns).fill(null);
  const maxRunLength = clampInteger(options.maxRunLength, 1, columns, Math.max(2, Math.floor(columns / 3)));

  for (let row = 0; row < sourceRows; row += 1) {
    for (let column = 0; column < sourceColumns; column += 1) {
      cells[row * columns + column] = chooseColor(cells, row, column, columns, colors, maxRunLength, random);
    }
  }

  mirrorRows(cells, rows, columns, symmetry);
  mirrorColumns(cells, rows, columns, symmetry);
  fillAnyMissing(cells, colors, random);

  return createPattern({
    id: `generated-${seed}-${rows}x${columns}`,
    title: `Zufallsmuster ${seed}`,
    rows,
    columns,
    cells,
    colors,
    category: "generated",
    description: "Reproduzierbarer, aus Seed und Einstellungen erzeugter Farbentwurf.",
    tags: ["zufall", symmetry === "none" ? "frei" : symmetry],
    repeatX: clampInteger(options.repeatX, 1, 8, 2),
    repeatY: clampInteger(options.repeatY, 1, 12, 2),
    seed,
    generator: { version: GENERATOR_VERSION, symmetry, maxRunLength, maxColors }
  });
}

function chooseColor(cells, row, column, columns, colors, maxRunLength, random) {
  let color = colors[Math.floor(random() * colors.length)].id;
  let attempts = 0;
  while (attempts < 12 && runWouldExceed(cells, row, column, columns, color, maxRunLength)) {
    color = colors[Math.floor(random() * colors.length)].id;
    attempts += 1;
  }
  return color;
}

function runWouldExceed(cells, row, column, columns, candidate, limit) {
  let run = 0;
  for (let index = column - 1; index >= 0 && cells[row * columns + index] === candidate; index -= 1) run += 1;
  return run >= limit;
}

function mirrorRows(cells, rows, columns, symmetry) {
  if (symmetry !== "horizontal" && symmetry !== "both") return;
  for (let row = 0; row < rows; row += 1) {
    for (let column = columns - 1; column >= Math.ceil(columns / 2); column -= 1) {
      cells[row * columns + column] = cells[row * columns + (columns - 1 - column)];
    }
  }
}

function mirrorColumns(cells, rows, columns, symmetry) {
  if (symmetry !== "vertical" && symmetry !== "both") return;
  for (let row = Math.ceil(rows / 2); row < rows; row += 1) {
    for (let column = 0; column < columns; column += 1) {
      cells[row * columns + column] = cells[(rows - 1 - row) * columns + column];
    }
  }
}

function fillAnyMissing(cells, colors, random) {
  cells.forEach((cell, index) => {
    if (cell == null) cells[index] = colors[Math.floor(random() * colors.length)].id;
  });
}

function clampInteger(value, minimum, maximum, fallback) {
  const integer = Math.trunc(Number(value));
  return Number.isFinite(integer) ? Math.min(maximum, Math.max(minimum, integer)) : fallback;
}

function mulberry32(seed) {
  return function random() {
    let value = seed += 0x6D2B79F5;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}
