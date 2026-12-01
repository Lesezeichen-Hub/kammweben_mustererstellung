import { calculatePlan } from "./planning.js";

export const SCHEMA_VERSION = 1;

export const palette = [
  { id: "ivory", name: "Natur", hex: "#F2EBDD" },
  { id: "ink", name: "Schwarz", hex: "#181A1D" },
  { id: "oxide", name: "Oxidrot", hex: "#B54735" },
  { id: "ochre", name: "Ocker", hex: "#D29A36" },
  { id: "moss", name: "Moos", hex: "#687A55" },
  { id: "teal", name: "Petrol", hex: "#356D74" },
  { id: "blue", name: "Blau", hex: "#365A8D" }
];

export function createPattern({ id, title, rows, columns, cells, colors = palette, category = "custom", description = "", tags = [], repeatX = 1, repeatY = 1, seed = null, generator = null, weaveMode = "plain" }) {
  return normalizePattern({
    schemaVersion: SCHEMA_VERSION,
    id,
    title,
    technique: "comb-weaving",
    type: category,
    description,
    tags,
    palette: colors,
    grid: { rows, columns, cells },
    preview: { repeatX, repeatY },
    weaveMode,
    seed,
    generator
  });
}

export function validatePattern(pattern) {
  const errors = [];
  const warnings = [];

  if (!pattern || typeof pattern !== "object") return { valid: false, errors: ["Muster ist kein Objekt."], warnings };
  if (pattern.schemaVersion !== SCHEMA_VERSION) errors.push(`Unbekannte Schemaposition: ${pattern.schemaVersion}.`);
  if (pattern.technique !== "comb-weaving") errors.push("Unbekanntes Webrahmen-Rasterformat.");
  if (!isText(pattern.id)) errors.push("Eine Muster-ID fehlt.");
  if (!isText(pattern.title)) errors.push("Ein Mustertitel fehlt.");
  if (pattern.weaveMode !== undefined && !["plain", "tapestry"].includes(pattern.weaveMode)) errors.push("Unbekannter Webmodus.");

  const colors = pattern.palette;
  if (!Array.isArray(colors) || colors.length < 1 || colors.length > 32) {
    errors.push("Die Palette muss zwischen 1 und 32 Farben enthalten.");
  } else {
    const ids = new Set();
    for (const color of colors) {
      if (!isText(color?.id) || ids.has(color.id)) errors.push("Farb-IDs müssen eindeutig und nicht leer sein.");
      ids.add(color?.id);
      if (!isText(color?.name)) errors.push(`Farbname fehlt für ${color?.id ?? "unbekannte Farbe"}.`);
      if (!/^#[0-9a-f]{6}$/i.test(color?.hex ?? "")) errors.push(`Ungültiger Hexwert für ${color?.id ?? "unbekannte Farbe"}.`);
    }
  }

  const rows = pattern.grid?.rows;
  const columns = pattern.grid?.columns;
  const cells = pattern.grid?.cells;
  if (!Number.isInteger(rows) || rows < 1 || rows > 240) errors.push("Reihenzahl muss zwischen 1 und 240 liegen.");
  if (!Number.isInteger(columns) || columns < 1 || columns > 160) errors.push("Spaltenzahl muss zwischen 1 und 160 liegen.");
  if (!Array.isArray(cells)) {
    errors.push("Rasterzellen fehlen.");
  } else if (Number.isInteger(rows) && Number.isInteger(columns) && cells.length !== rows * columns) {
    errors.push(`Raster enthält ${cells.length} statt ${rows * columns} Zellen.`);
  }

  const colorIds = new Set(Array.isArray(colors) ? colors.map((color) => color.id) : []);
  if (Array.isArray(cells)) {
    const usedColors = new Set();
    cells.forEach((cell, index) => {
      if (!colorIds.has(cell)) errors.push(`Zelle ${index + 1} verwendet unbekannte Farbe ${String(cell)}.`);
      else usedColors.add(cell);
    });
    if (usedColors.size === 1) warnings.push("Das Muster enthält nur eine verwendete Farbe.");
  }

  const repeatX = pattern.preview?.repeatX;
  const repeatY = pattern.preview?.repeatY;
  if (!Number.isInteger(repeatX) || repeatX < 1 || repeatX > 12) errors.push("Horizontale Wiederholung muss zwischen 1 und 12 liegen.");
  if (!Number.isInteger(repeatY) || repeatY < 1 || repeatY > 80) errors.push("Vertikale Wiederholung muss zwischen 1 und 80 liegen.");
  if (errors.length === 0 && rows * repeatY > 500) warnings.push("Die gewählte Reihenanzahl wird beim Ausdruck mehrseitig.");

  if (pattern.plan !== undefined) {
    const plan = pattern.plan;
    const values = [plan?.widthCm, plan?.lengthCm, plan?.columnsPerCm, plan?.rowsPerCm];
    if (values.some((value) => !Number.isFinite(value) || value <= 0)) errors.push("Die Planung benötigt positive Maße und Webdichten.");
    else if (!calculatePlan(plan, { columns, rows }).valid) errors.push("Ungültige Planung.");
  }

  return { valid: errors.length === 0, errors, warnings };
}

export function normalizePattern(pattern) {
  const result = validatePattern(pattern);
  if (!result.valid) throw new Error(result.errors.join(" "));
  return {
    ...pattern,
    description: typeof pattern.description === "string" ? pattern.description : "",
    tags: Array.isArray(pattern.tags) ? pattern.tags.filter(isText).map((tag) => tag.trim()) : [],
    palette: pattern.palette.map((color) => ({ id: color.id, name: color.name, hex: color.hex.toUpperCase() })),
    grid: { rows: pattern.grid.rows, columns: pattern.grid.columns, cells: [...pattern.grid.cells] },
    preview: { repeatX: pattern.preview.repeatX, repeatY: pattern.preview.repeatY },
    weaveMode: pattern.weaveMode ?? "plain",
    ...(pattern.plan ? { plan: { ...pattern.plan } } : {})
  };
}

export function getExpandedGrid(pattern) {
  const { rows, columns, cells } = pattern.grid;
  const repeatX = pattern.preview.repeatX;
  const repeatY = pattern.preview.repeatY;
  const expanded = [];

  for (let repeatRow = 0; repeatRow < repeatY; repeatRow += 1) {
    for (let row = 0; row < rows; row += 1) {
      for (let repeatColumn = 0; repeatColumn < repeatX; repeatColumn += 1) {
        expanded.push(...cells.slice(row * columns, (row + 1) * columns));
      }
    }
  }

  return { cells: expanded, rows: rows * repeatY, columns: columns * repeatX };
}

export function expandPatternVariants(pattern) {
  const variants = Array.isArray(pattern.variants) ? pattern.variants : [];
  return [pattern, ...variants.map((variant) => ({
    ...pattern,
    id: variant.id,
    title: variant.title,
    description: variant.description ?? pattern.description,
    tags: variant.tags ?? pattern.tags,
    preview: { repeatX: variant.repeatX, repeatY: variant.repeatY },
    variants: undefined
  }))];
}

export function insertRowAtTop(grid, colorId) {
  return {
    rows: grid.rows + 1,
    columns: grid.columns,
    cells: [...Array(grid.columns).fill(colorId), ...grid.cells]
  };
}

export function resizePatternGrid(grid, rows, columns) {
  const nextRows = Math.max(1, Math.trunc(rows));
  const nextColumns = Math.max(1, Math.trunc(columns));
  const cells = [];

  for (let row = 0; row < nextRows; row += 1) {
    for (let column = 0; column < nextColumns; column += 1) {
      cells.push(grid.cells[(row % grid.rows) * grid.columns + (column % grid.columns)]);
    }
  }

  return { rows: nextRows, columns: nextColumns, cells };
}

export function clonePattern(pattern) {
  return normalizePattern(JSON.parse(JSON.stringify(pattern)));
}

function isText(value) {
  return typeof value === "string" && value.trim().length > 0;
}
