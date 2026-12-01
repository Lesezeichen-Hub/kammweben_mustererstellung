import { getExpandedGrid } from "./pattern-model.js";

const PAGE_WIDTH_MM = 190;
const PAGE_HEIGHT_MM = 250;

export function prepareTemplate(pattern, plan) {
  if (!Number.isFinite(plan?.columnsPerCm) || plan.columnsPerCm <= 0 || !Number.isFinite(plan?.rowsPerCm) || plan.rowsPerCm <= 0) {
    throw new Error("Für die Bildvorlage gültige Spalten- und Reihendichten eingeben.");
  }
  const grid = getExpandedGrid(pattern);
  const widthMm = grid.columns * 10 / plan.columnsPerCm;
  const heightMm = grid.rows * 10 / plan.rowsPerCm;
  if (!Number.isFinite(widthMm) || !Number.isFinite(heightMm)) throw new Error("Die Bildvorlage ist zu groß.");
  const across = Math.ceil(widthMm / PAGE_WIDTH_MM - 1e-10);
  const down = Math.ceil(heightMm / PAGE_HEIGHT_MM - 1e-10);
  if (across * down > 100) throw new Error("Die Bildvorlage benötigt mehr als 100 A4-Seiten. Bitte Dichte oder Raster prüfen.");
  const pages = [];
  for (let y = 0; y < down; y += 1) {
    for (let x = 0; x < across; x += 1) {
      const offsetX = x * PAGE_WIDTH_MM;
      const offsetY = y * PAGE_HEIGHT_MM;
      pages.push({ x: offsetX, y: offsetY, widthMm: Math.min(PAGE_WIDTH_MM, widthMm - offsetX), heightMm: Math.min(PAGE_HEIGHT_MM, heightMm - offsetY), column: x + 1, row: y + 1 });
    }
  }
  return { grid, widthMm, heightMm, across, down, pages };
}

export function renderTemplateTileSvg(pattern, template, page) {
  const { grid, widthMm, heightMm } = template;
  const cellWidth = widthMm / grid.columns;
  const cellHeight = heightMm / grid.rows;
  const firstColumn = Math.max(0, Math.floor(page.x / cellWidth));
  const lastColumn = Math.min(grid.columns - 1, Math.ceil((page.x + page.widthMm) / cellWidth) - 1);
  const firstRow = Math.max(0, Math.floor(page.y / cellHeight));
  const lastRow = Math.min(grid.rows - 1, Math.ceil((page.y + page.heightMm) / cellHeight) - 1);
  const colors = new Map(pattern.palette.map((color) => [color.id, color.hex]));
  const cells = [];
  for (let row = firstRow; row <= lastRow; row += 1) {
    for (let column = firstColumn; column <= lastColumn; column += 1) {
      cells.push(`<rect x="${(column * cellWidth - page.x).toFixed(4)}" y="${(row * cellHeight - page.y).toFixed(4)}" width="${cellWidth.toFixed(4)}" height="${cellHeight.toFixed(4)}" fill="${colors.get(grid.cells[row * grid.columns + column])}"/>`);
    }
  }
  const lines = [];
  for (let column = firstColumn; column <= lastColumn + 1; column += 1) {
    const x = column * cellWidth - page.x;
    lines.push(`<path d="M ${x.toFixed(4)} 0 V ${page.heightMm.toFixed(4)}" stroke="#353535" stroke-width="0.16"/>`);
  }
  for (let row = firstRow; row <= lastRow + 1; row += 1) {
    const y = row * cellHeight - page.y;
    lines.push(`<path d="M 0 ${y.toFixed(4)} H ${page.widthMm.toFixed(4)}" stroke="#777" stroke-width="0.10"/>`);
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${page.widthMm.toFixed(3)}mm" height="${page.heightMm.toFixed(3)}mm" viewBox="0 0 ${page.widthMm.toFixed(4)} ${page.heightMm.toFixed(4)}" preserveAspectRatio="none" role="img" aria-label="Bildvorlage ${escapeXml(pattern.title)}"><title>${escapeXml(pattern.title)}</title>${cells.join("")}${lines.join("")}</svg>`;
}

function escapeXml(value) {
  return String(value).replace(/[<>&'\"]/g, (character) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", "'": "&apos;", '"': "&quot;" })[character]);
}
