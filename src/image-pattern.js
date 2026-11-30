import { createPattern, palette } from "./pattern-model.js";

export async function parseImagePattern(file, options = {}) {
  if (!file || !file.type.startsWith("image/")) throw new Error("Bitte eine Bilddatei auswählen.");
  if (file.size > 15 * 1024 * 1024) throw new Error("Das Bild darf höchstens 15 MB groß sein.");

  const image = await loadImage(file);
  const columns = clampInteger(options.columns, 2, 160, 24);
  const rows = clampInteger(options.rows, 2, 240, 24);
  let chosenPalette = Array.isArray(options.palette) && options.palette.length ? options.palette : palette;
  const canvas = document.createElement("canvas");
  canvas.width = columns;
  canvas.height = rows;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) throw new Error("Bildparser wird von diesem Browser nicht unterstützt.");
  context.imageSmoothingEnabled = true;
  context.imageSmoothingQuality = "high";
  context.fillStyle = chosenPalette[0].hex;
  context.fillRect(0, 0, columns, rows);
  context.drawImage(image, 0, 0, columns, rows);

  const pixels = context.getImageData(0, 0, columns, rows).data;
  if (options.originalColors) chosenPalette = extractDominantColors(pixels, options.colorCount ?? 8);
  const cells = [];
  for (let offset = 0; offset < pixels.length; offset += 4) {
    cells.push(nearestPaletteColor([pixels[offset], pixels[offset + 1], pixels[offset + 2]], chosenPalette).id);
  }

  return createPattern({
    id: `image-${Date.now()}-${columns}x${rows}`,
    title: imageTitle(file.name),
    rows,
    columns,
    cells,
    colors: chosenPalette,
    category: "custom",
    description: `Aus ${file.name} in ${columns} waagerechte und ${rows} senkrechte Rasterreihen umgewandelt.`,
    tags: ["bildimport", "raster"],
    repeatX: 1,
    repeatY: 1
  });
}

export function nearestPaletteColor(rgb, colors) {
  if (!Array.isArray(colors) || !colors.length) throw new Error("Mindestens eine Rasterfarbe wird benötigt.");
  let nearest = colors[0];
  let distance = Number.POSITIVE_INFINITY;
  for (const color of colors) {
    const candidate = hexToRgb(color.hex);
    const current = (rgb[0] - candidate[0]) ** 2 + (rgb[1] - candidate[1]) ** 2 + (rgb[2] - candidate[2]) ** 2;
    if (current < distance) {
      distance = current;
      nearest = color;
    }
  }
  return nearest;
}

export function extractDominantColors(data, count = 8) {
  const bucket = new Map();
  for (let offset = 0; offset < data.length; offset += 4) {
    if (data[offset + 3] < 32) continue;
    const red = data[offset] & 0xF0;
    const green = data[offset + 1] & 0xF0;
    const blue = data[offset + 2] & 0xF0;
    const key = `${red},${green},${blue}`;
    bucket.set(key, (bucket.get(key) ?? 0) + 1);
  }
  const dominant = [...bucket.entries()]
    .sort((left, right) => right[1] - left[1])
    .slice(0, Math.max(2, Math.min(32, count)))
    .map(([key], index) => {
      const rgb = key.split(",").map(Number);
      const hex = `#${rgb.map((value) => value.toString(16).padStart(2, "0")).join("")}`.toUpperCase();
      return { id: `image-${hex.slice(1)}`, name: `Bildfarbe ${index + 1}`, hex };
    });
  return dominant.length >= 2 ? dominant : [...dominant, { id: "image-background", name: "Hintergrund", hex: "#F2EBDD" }];
}

export function hexToRgb(hex) {
  const normalized = String(hex).replace("#", "");
  if (!/^[0-9a-f]{6}$/i.test(normalized)) throw new Error(`Ungültiger Hexwert: ${hex}`);
  return [parseInt(normalized.slice(0, 2), 16), parseInt(normalized.slice(2, 4), 16), parseInt(normalized.slice(4, 6), 16)];
}

function loadImage(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      URL.revokeObjectURL(url);
      resolve(image);
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Das Bild konnte nicht gelesen werden."));
    };
    image.src = url;
  });
}

function imageTitle(filename) {
  const name = filename.replace(/\.[^.]+$/, "").trim();
  return name ? `Bild: ${name}` : "Importiertes Bild";
}

function clampInteger(value, minimum, maximum, fallback) {
  const integer = Math.trunc(Number(value));
  return Number.isFinite(integer) ? Math.min(maximum, Math.max(minimum, integer)) : fallback;
}
