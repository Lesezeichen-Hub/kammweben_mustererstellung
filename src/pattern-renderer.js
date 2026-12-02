import { getExpandedGrid } from "./pattern-model.js";

export function calculatePrintLayout(columns, rows, orientation, margin, requestedCellSize = Infinity) {
  const cellSize = 24;
  const svgWidth = columns * cellSize + 50;
  const svgHeight = rows * cellSize + 50;
  const pageWidth = (orientation === "landscape" ? 297 : 210) - margin * 2;
  const pageHeight = (orientation === "landscape" ? 210 : 297) - margin * 2;
  const scale = Math.min(pageWidth / svgWidth, pageHeight / svgHeight, requestedCellSize / cellSize);
  return { width: svgWidth * scale, height: svgHeight * scale, cellSize: cellSize * scale };
}

export function renderPatternSvg(pattern, options = {}) {
  const expanded = getExpandedGrid(pattern);
  const palette = new Map(pattern.palette.map((color) => [color.id, color.hex]));
  const cellSize = Math.max(10, Math.min(36, Number(options.cellSize) || 24));
  const gutter = options.labels === false ? 10 : 34;
  const width = expanded.columns * cellSize + gutter + 16;
  const height = expanded.rows * cellSize + gutter + 16;
  const currentRow = Number.isInteger(options.currentRow) ? options.currentRow : -1;
  const title = escapeXml(options.title ?? pattern.title);
  const cells = [];

  expanded.cells.forEach((cell, index) => {
    const row = Math.floor(index / expanded.columns);
    const column = index % expanded.columns;
    const x = gutter + column * cellSize;
    const y = gutter + row * cellSize;
    const mismatch = options.highlightCells?.has(index) ?? false;
    cells.push(`<rect class="pattern-cell${mismatch ? " is-mismatch" : ""}" x="${x}" y="${y}" width="${cellSize}" height="${cellSize}" fill="${palette.get(cell)}" stroke="${mismatch ? "#E66D58" : cellStroke(row, currentRow)}" stroke-width="${mismatch ? 2.5 : row === currentRow ? 2.5 : 0.7}" data-row="${row}" data-column="${column}"/>`);
  });

  const labels = options.labels === false ? "" : rowAndColumnLabels(expanded, cellSize, gutter, currentRow);
  const markerColor = options.markerColor ?? "#FFCB70";
  const markerLabel = options.markerLabel === false ? "" : `<text x="${gutter - 12}" y="${gutter + currentRow * cellSize + cellSize * 0.68}" fill="${markerColor}" font-size="${Math.max(8, cellSize * 0.36)}" font-family="sans-serif" font-weight="700" text-anchor="end">→</text>`;
  const currentRowBand = currentRow < 0 ? "" : `<rect x="${gutter - 3}" y="${gutter + currentRow * cellSize - 3}" width="${expanded.columns * cellSize + 6}" height="${cellSize + 6}" fill="none" stroke="${markerColor}" stroke-width="3" rx="2" pointer-events="none"/>${markerLabel}`;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${title}" data-pattern-id="${escapeXml(pattern.id)}"><title>${title}</title><rect width="100%" height="100%" fill="${options.background ?? "#111417"}"/>${labels}${cells.join("")}${currentRowBand}</svg>`;
}

export function downloadSvg(pattern, options = {}) {
  const svg = renderPatternSvg(pattern, { ...options, currentRow: -1 });
  downloadBlob(new Blob([svg], { type: "image/svg+xml;charset=utf-8" }), `${safeFilename(pattern.title)}.svg`);
}

export async function downloadPng(pattern, options = {}) {
  const svg = renderPatternSvg(pattern, { ...options, currentRow: -1 });
  const blob = new Blob([svg], { type: "image/svg+xml;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const image = new Image();
  await new Promise((resolve, reject) => {
    image.onload = resolve;
    image.onerror = reject;
    image.src = url;
  });
  const scale = Math.max(1, Number(options.scale) || 3);
  const canvas = document.createElement("canvas");
  canvas.width = image.width * scale;
  canvas.height = image.height * scale;
  const context = canvas.getContext("2d");
  context.scale(scale, scale);
  context.drawImage(image, 0, 0);
  URL.revokeObjectURL(url);
  const png = await new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
  if (png) downloadBlob(png, `${safeFilename(pattern.title)}.png`);
}

export function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function rowAndColumnLabels(expanded, cellSize, gutter, currentRow) {
  const labels = [];
  const color = "#AEB7BF";
  const fontSize = Math.max(8, Math.min(11, cellSize * 0.42));
  for (let column = 0; column < expanded.columns; column += 1) {
    labels.push(`<text x="${gutter + column * cellSize + cellSize / 2}" y="${gutter - 11}" fill="${color}" font-size="${fontSize}" text-anchor="middle" font-family="sans-serif">${column + 1}</text>`);
  }
  for (let row = 0; row < expanded.rows; row += 1) {
    const labelColor = row === currentRow ? "#FFCB70" : color;
    labels.push(`<text x="${gutter - 10}" y="${gutter + row * cellSize + cellSize / 2 + fontSize / 3}" fill="${labelColor}" font-size="${fontSize}" text-anchor="end" font-family="sans-serif" font-weight="${row === currentRow ? 700 : 400}">${row + 1}</text>`);
  }
  return labels.join("");
}

function cellStroke(row, currentRow) {
  return row === currentRow ? "#FFCB70" : "#0A0C0E";
}

function safeFilename(value) {
  return value.normalize("NFKD").replace(/[^a-z0-9-_]+/gi, "-").replace(/^-|-$/g, "").toLowerCase() || "muster";
}

function escapeXml(value) {
  return String(value).replace(/[<>&'\"]/g, (character) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", "'": "&apos;", '"': "&quot;" })[character]);
}
