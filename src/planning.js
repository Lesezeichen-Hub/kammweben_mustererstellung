// Provisional density for a Wendekamm school loom. Measure actual warp threads per cm to calibrate.
export const DEFAULT_PLAN = Object.freeze({ widthCm: 10, lengthCm: 10, columnsPerCm: 2, rowsPerCm: 3 });

export function calculatePlan(plan, grid, limits = { columns: 160, rows: 240 }) {
  const values = [plan.widthCm, plan.lengthCm, plan.columnsPerCm, plan.rowsPerCm];
  if (values.some((value) => !Number.isFinite(value) || value <= 0)) {
    return { valid: false, error: "Bitte positive Maße und Webdichten eingeben." };
  }
  const columns = Math.ceil(plan.widthCm * plan.columnsPerCm);
  const rows = Math.ceil(plan.lengthCm * plan.rowsPerCm);
  if (!Number.isFinite(columns) || !Number.isFinite(rows)) {
    return { valid: false, error: "Maß oder Dichte ist zu groß." };
  }
  const currentWidthCm = grid.columns / plan.columnsPerCm;
  const currentLengthCm = grid.rows / plan.rowsPerCm;
  return {
    valid: true,
    columns,
    rows,
    currentWidthCm,
    currentLengthCm,
    fitsEditor: columns >= 2 && columns <= limits.columns && rows >= 2 && rows <= limits.rows
  };
}
