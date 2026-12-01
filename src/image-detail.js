export function calculateImageDetail({ sourceWidth, sourceHeight, columns, rows, columnsPerCm, rowsPerCm }) {
  if ([columns, rows, columnsPerCm, rowsPerCm].some((value) => !Number.isFinite(value) || value <= 0)) {
    throw new Error("Bildraster und Webdichte müssen positiv sein.");
  }
  const widthCm = columns / columnsPerCm;
  const lengthCm = rows / rowsPerCm;
  const hasSourceSize = Number.isFinite(sourceWidth) && sourceWidth > 0 && Number.isFinite(sourceHeight) && sourceHeight > 0;
  const ratio = hasSourceSize ? (widthCm / lengthCm) / (sourceWidth / sourceHeight) : 1;
  return {
    widthCm,
    lengthCm,
    cellWidthMm: 10 / columnsPerCm,
    cellHeightMm: 10 / rowsPerCm,
    sourcePixelsPerCellX: hasSourceSize ? sourceWidth / columns : null,
    sourcePixelsPerCellY: hasSourceSize ? sourceHeight / rows : null,
    aspectChanged: ratio < 0.9 || ratio > 1.1
  };
}
