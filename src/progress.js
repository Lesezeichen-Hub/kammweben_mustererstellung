export function advanceRowProgress(current, delta, totalRows) {
  const total = Math.max(1, Math.trunc(totalRows));
  const next = Math.trunc(current) + Math.trunc(delta);
  if (delta > 0) return next % total;
  return Math.max(0, next);
}

export function displayRow(completedPicks, totalRows) {
  const total = Math.max(1, Math.trunc(totalRows));
  return Math.min(total, completedPicks + 1);
}
