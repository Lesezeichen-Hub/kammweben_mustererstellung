import { generatePattern } from "./pattern-generator.js";
import { createHistory, floodFill } from "./editor-tools.js";
import { parseImagePattern } from "./image-pattern.js";
import { clonePattern, createPattern, expandPatternVariants, getExpandedGrid, insertRowAtTop, normalizePattern, palette, resizePatternGrid, validatePattern } from "./pattern-model.js";
import { downloadPng, downloadSvg } from "./pattern-renderer.js";
import { exportWorkspace, getProgress, getSetting, listPatterns, removePattern, savePattern, setProgress, setSetting } from "./storage.js";
import { advanceRowProgress } from "./progress.js";
import { renderPatternSvg } from "./pattern-renderer.js";
import { calculatePlan, DEFAULT_PLAN } from "./planning.js";
import { analyzeWeavability } from "./weavability.js";
import { colorSegments, workingRow } from "./tapestry.js";
import { prepareTemplate, renderTemplateTileSvg } from "./template-renderer.js";
import { calculateImageDetail } from "./image-detail.js";

const state = {
  bundled: [],
  custom: [],
  current: null,
  currentId: null,
  progress: 0,
  selectedColor: "ivory",
  editing: false,
  filter: "all",
  orientation: "landscape",
  resizeSourceGrid: null,
  imageFile: null,
  imagePreviewUrl: null,
  imageDetail: null,
  imageDetailTimer: null,
  imageDetailRequest: 0,
  tapestryPage: 0,
  favorites: new Set(),
  paintTool: "paint",
  painting: false,
  strokeChanged: false,
  history: createHistory()
};

const elements = Object.fromEntries([...document.querySelectorAll("[id]")].map((element) => [element.id.replace(/-([a-z])/g, (_, letter) => letter.toUpperCase()), element]));
const cmFormatter = new Intl.NumberFormat("de-DE", { maximumFractionDigits: 1 });

await initialize();

async function initialize() {
  try {
    const responses = await Promise.all([
      fetch("./data/patterns.json", { cache: "no-store" }),
      fetch("./data/patterns-extra-a.json", { cache: "no-store" }),
      fetch("./data/patterns-extra-b.json", { cache: "no-store" }),
      fetch("./data/patterns-classic-weaves.json", { cache: "no-store" }),
      fetch("./data/patterns-classic-weaves-extra.json", { cache: "no-store" }),
      fetch("./data/patterns-mining.json", { cache: "no-store" })
    ]);
    if (responses.some((response) => !response.ok)) throw new Error("Eine Musterbibliothek konnte nicht geladen werden.");
    const databases = await Promise.all(responses.map((response) => response.json()));
    const sourcePatterns = databases.flatMap((database) => database.patterns);
    const latestPatterns = sourcePatterns.filter((pattern, index) => sourcePatterns.findLastIndex((candidate) => candidate.id === pattern.id) === index);
    state.bundled = latestPatterns.flatMap(expandPatternVariants).map(normalizePattern);
    state.custom = await listPatterns().then((patterns) => patterns.map(normalizePattern));
    state.favorites = new Set(await getSetting("favorites", []));
    bindEvents();
    renderLibrary();
    await selectPattern(state.bundled[0]);
  } catch (error) {
    showToast(error.message || "Die Anwendung konnte nicht gestartet werden.", true);
    elements.patternTitle.textContent = "Start fehlgeschlagen";
  }
}

function bindEvents() {
  elements.patternSearch.addEventListener("input", renderLibrary);
  document.querySelectorAll("[data-filter]").forEach((button) => button.addEventListener("click", () => {
    state.filter = button.dataset.filter;
    document.querySelectorAll("[data-filter]").forEach((item) => item.classList.toggle("is-active", item === button));
    renderLibrary();
  }));
  document.querySelectorAll("[data-tool-tab]").forEach((button) => button.addEventListener("click", () => openTool(button.dataset.toolTab)));
  document.querySelectorAll("[data-orientation]").forEach((button) => button.addEventListener("click", () => setOrientation(button.dataset.orientation)));
  elements.newPattern.addEventListener("click", createNewPattern);
  elements.editToggle.addEventListener("click", toggleEditing);
  elements.duplicatePattern.addEventListener("click", duplicateCurrentPattern);
  elements.deletePattern.addEventListener("click", deleteCurrentPattern);
  elements.insertTopRow.addEventListener("click", insertTopRow);
  elements.clearRaster.addEventListener("click", clearRaster);
  elements.savePattern.addEventListener("click", persistCurrentPattern);
  elements.generatePattern.addEventListener("click", generateNewPattern);
  elements.generatorColors.addEventListener("input", syncGeneratorOutputs);
  elements.generatorRun.addEventListener("input", syncGeneratorOutputs);
  elements.imageFile.addEventListener("change", (event) => setImageFile(event.target.files[0]));
  elements.imageDrop.addEventListener("dragover", (event) => { event.preventDefault(); elements.imageDrop.classList.add("is-dragover"); });
  elements.imageDrop.addEventListener("dragleave", () => elements.imageDrop.classList.remove("is-dragover"));
  elements.imageDrop.addEventListener("drop", (event) => {
    event.preventDefault();
    elements.imageDrop.classList.remove("is-dragover");
    setImageFile(event.dataTransfer.files[0]);
  });
  window.addEventListener("paste", onPasteImage);
  elements.imageColors.addEventListener("input", () => elements.imageColorsOutput.textContent = elements.imageColors.value);
  [elements.imageColumns, elements.imageRows, elements.imageColors, elements.imageOriginalColors, elements.imageGrayscale].forEach((input) => input.addEventListener("input", scheduleImageDetail));
  elements.imagePreviewFile.addEventListener("load", scheduleImageDetail);
  elements.imageUsePlan.addEventListener("click", usePlannedImageGrid);
  elements.parseImage.addEventListener("click", convertImage);
  elements.weaveMode.addEventListener("change", changeWeaveMode);
  elements.tapestryAllDetails.addEventListener("toggle", () => { if (elements.tapestryAllDetails.open) renderTapestryOverview(); });
  elements.tapestryPageBack.addEventListener("click", () => { state.tapestryPage -= 1; renderTapestryOverview(); });
  elements.tapestryPageNext.addEventListener("click", () => { state.tapestryPage += 1; renderTapestryOverview(); });
  elements.totalRows.addEventListener("change", previewFieldDimensions);
  elements.totalColumns.addEventListener("change", previewFieldDimensions);
  [elements.planWidth, elements.planLength, elements.planColumnsDensity, elements.planRowsDensity].forEach((input) => {
    input.addEventListener("input", () => { renderPlanning(); if (state.imageFile) scheduleImageDetail(); });
    input.addEventListener("change", updatePatternPlan);
  });
  elements.applyPlan.addEventListener("click", applyPlanningDimensions);
  elements.rowNext.addEventListener("click", () => moveProgress(1));
  elements.rowBack.addEventListener("click", () => moveProgress(-1));
  elements.rowReset.addEventListener("click", () => updateProgress(0));
  elements.patternCanvas.addEventListener("pointerdown", beginPaint);
  elements.patternCanvas.addEventListener("pointermove", continuePaint);
  window.addEventListener("pointerup", finishPaint);
  elements.patternCanvas.addEventListener("contextmenu", (event) => event.preventDefault());
  document.querySelectorAll("[data-paint-tool]").forEach((button) => button.addEventListener("click", () => selectPaintTool(button.dataset.paintTool)));
  elements.undoEdit.addEventListener("click", undoEdit);
  elements.redoEdit.addEventListener("click", redoEdit);
  window.addEventListener("keydown", onEditorShortcut);
  elements.patternList.addEventListener("click", async (event) => {
    const favorite = event.target.closest("[data-favorite-id]");
    if (favorite) return toggleFavorite(favorite.dataset.favoriteId);
    const button = event.target.closest("[data-pattern-id]");
    if (button) await selectPattern(allPatterns().find((pattern) => pattern.id === button.dataset.patternId));
  });
  elements.palettePicker.addEventListener("click", (event) => {
    const swatch = event.target.closest("[data-color-id]");
    if (!swatch) return;
    state.selectedColor = swatch.dataset.colorId;
    renderPalette();
  });
  elements.customColorPicker.addEventListener("input", () => elements.customColorHex.value = elements.customColorPicker.value.toUpperCase());
  elements.customColorHex.addEventListener("input", syncCustomColorPicker);
  elements.addCustomColor.addEventListener("click", addCustomColor);
  elements.downloadSvg.addEventListener("click", () => downloadSvg(state.current));
  elements.downloadPng.addEventListener("click", () => downloadPng(state.current, { scale: 3 }));
  elements.downloadJson.addEventListener("click", downloadCurrentJson);
  elements.importJson.addEventListener("click", () => elements.fileInput.click());
  elements.patternImport.addEventListener("click", () => elements.fileInput.click());
  elements.patternExportCurrent.addEventListener("click", downloadCurrentJson);
  elements.patternExportAll.addEventListener("click", downloadWorkspace);
  elements.fileInput.addEventListener("change", importJson);
  elements.exportWorkspace.addEventListener("click", downloadWorkspace);
  elements.quickPrint.addEventListener("click", () => {
    openTool("print");
    printCurrentPattern();
  });
  elements.printPattern.addEventListener("click", printCurrentPattern);
  elements.printTemplate.addEventListener("click", printFullSizeTemplate);
  elements.printCellSize.addEventListener("input", updatePrintWarning);
  elements.printMargin.addEventListener("input", updatePrintWarning);
  elements.printMode.addEventListener("change", updatePrintWarning);
  window.addEventListener("beforeprint", () => { if (!document.body.classList.contains("print-template")) { preparePrintSheet(); setPatternPageStyle(); } });
  window.addEventListener("afterprint", () => document.body.classList.remove("print-portrait", "print-landscape", "print-template"));
}

function allPatterns() {
  return [...state.custom, ...state.bundled];
}

function renderLibrary() {
  const query = elements.patternSearch.value.trim().toLocaleLowerCase("de");
  const patterns = allPatterns().filter((pattern) => {
    const typeMatches = state.filter === "all"
      || (state.filter === "custom" && pattern.type !== "curated")
      || (state.filter === "curated" && pattern.type === "curated")
      || (state.filter === "favorites" && state.favorites.has(pattern.id));
    const haystack = `${pattern.title} ${pattern.description} ${pattern.tags.join(" ")}`.toLocaleLowerCase("de");
    return typeMatches && (!query || haystack.includes(query));
  });
  elements.patternList.innerHTML = patterns.length ? patterns.map(patternListItem).join("") : '<p class="field-note">Keine Muster gefunden.</p>';
}

function patternListItem(pattern) {
  const colorMap = new Map(pattern.palette.map((color) => [color.id, color.hex]));
  const sample = pattern.grid.cells.slice(0, 16);
  const expanded = getExpandedGrid(pattern);
  const cells = Array.from({ length: 16 }, (_, index) => `<span style="background:${colorMap.get(sample[index % sample.length]) ?? "#222"}"></span>`).join("");
  const favorite = state.favorites.has(pattern.id);
  return `<div class="pattern-item-wrap ${pattern.id === state.currentId ? "is-active" : ""}"><button type="button" class="pattern-item" data-pattern-id="${escapeHtml(pattern.id)}"><span class="pattern-thumb" aria-hidden="true">${cells}</span><span class="pattern-item-copy"><strong>${escapeHtml(pattern.title)}</strong><span>${expanded.columns} Spalten × ${expanded.rows} Reihen · ${pattern.weaveMode === "tapestry" ? "Bildweben" : pattern.type === "curated" ? "Musterklasse" : "Eigene Fassung"}</span></span></button><button type="button" class="favorite-button ${favorite ? "is-favorite" : ""}" data-favorite-id="${escapeHtml(pattern.id)}" title="${favorite ? "Aus Favoriten entfernen" : "Als Favorit markieren"}" aria-label="${favorite ? "Aus Favoriten entfernen" : "Als Favorit markieren"}" aria-pressed="${favorite}">${favorite ? "★" : "☆"}</button></div>`;
}

async function toggleFavorite(patternId) {
  if (state.favorites.has(patternId)) state.favorites.delete(patternId);
  else state.favorites.add(patternId);
  await setSetting("favorites", [...state.favorites]);
  renderLibrary();
}

async function selectPattern(pattern) {
  if (!pattern) return;
  state.current = clonePattern(pattern);
  state.currentId = pattern.id;
  state.resizeSourceGrid = cloneGrid(pattern.grid);
  state.history.clear();
  updateHistoryButtons();
  state.progress = await getProgress(pattern.id);
  state.tapestryPage = 0;
  state.editing = false;
  elements.patternCanvas.classList.remove("is-editing");
  elements.editToggle.textContent = "Bearbeiten";
  state.selectedColor = pattern.palette[0]?.id ?? "ivory";
  syncPatternFields();
  renderCurrentPattern();
  renderLibrary();
}

function syncPatternFields() {
  const pattern = state.current;
  elements.patternKind.textContent = `${pattern.type === "curated" ? "Gebundene Mustersammlung" : pattern.type === "generated" ? "Generiertes Muster" : "Eigene Fassung"}${pattern.weaveMode === "tapestry" ? " · Bildweben" : ""}`;
  elements.patternTitle.textContent = pattern.title;
  elements.patternDescription.textContent = pattern.description || "Eigene Rastervorlage für Kammweben oder Webbrett.";
  const sourceUrl = safeExternalUrl(pattern.source?.url);
  elements.patternReference.innerHTML = sourceUrl
    ? `Quelle: <a href="${escapeHtml(sourceUrl)}" target="_blank" rel="noreferrer">${escapeHtml(pattern.source.title)}</a><span>${escapeHtml(pattern.source.license)} · ${escapeHtml(pattern.source.note)}</span>`
    : "";
  elements.patternReference.hidden = !sourceUrl;
  elements.patternTags.innerHTML = pattern.tags.map((tag) => `<span class="tag">${escapeHtml(tag)}</span>`).join("");
  const expanded = getExpandedGrid(pattern);
  elements.patternNameInput.value = pattern.title;
  elements.totalRows.value = expanded.rows;
  elements.totalColumns.value = expanded.columns;
  elements.patternSize.textContent = `${expanded.columns} Spalten × ${expanded.rows} Reihen`;
  elements.patternRepeat.textContent = "Gesamtgröße des Musters";
  elements.weaveMode.value = pattern.weaveMode ?? "plain";
  elements.weaveCheck.hidden = pattern.weaveMode === "tapestry";
  elements.tapestryWork.hidden = pattern.weaveMode !== "tapestry";
  syncPlanningFields();
  elements.deletePattern.disabled = pattern.type === "curated";
  renderPalette();
}

function renderCurrentPattern() {
  const expanded = getExpandedGrid(state.current);
  const currentRow = workingRow(expanded.rows, state.progress, state.current.weaveMode);
  elements.patternCanvas.innerHTML = renderPatternSvg(state.current, { currentRow, cellSize: responsiveCellSize(expanded.columns), markerLabel: false });
  elements.currentRow.textContent = currentRow + 1;
  elements.progressTotal.textContent = `von ${expanded.rows}`;
  elements.progressFill.style.width = `${Math.min(100, (state.progress / Math.max(1, expanded.rows)) * 100)}%`;
  elements.progressFill.parentElement.setAttribute("title", `${state.progress} abgeschlossene Reihen`);
  const plan = state.current.plan;
  if (plan) {
    const size = calculatePlan(plan, expanded);
    if (size.valid) elements.patternRepeat.textContent = `ca. ${formatCm(size.currentWidthCm)} × ${formatCm(size.currentLengthCm)} cm`;
  }
  renderPlanning();
  if (!elements.weavePreview.closest("[data-tool-view]").hidden) renderTechniquePreview();
  updatePrintWarning();
}

function renderWeavability() {
  if (!state.current) return;
  const analysis = analyzeWeavability(state.current);
  const { grid } = analysis;
  const row = Math.min(state.progress % grid.rows, grid.rows - 1);
  const colors = new Map(state.current.palette.map((color) => [color.id, color]));
  elements.weaveStatus.classList.toggle("is-exact", analysis.exact);
  elements.weaveStatus.textContent = analysis.exact
    ? `Im vereinfachten Modell vollständig webbar: ${grid.columns} Kettfäden, ${grid.rows} Schussreihen.`
    : `${analysis.mismatchCount} von ${grid.cells.length} Kästchen weichen bei einfacher Leinwandbindung ab. Die Vorschau zeigt die nächstliegende Variante.`;
  elements.weaveWarpSequence.innerHTML = analysis.warpColors.map((id, index) => {
    const color = colors.get(id);
    return `<span role="img" aria-label="Kettfaden ${index + 1}: ${escapeHtml(color.name)}" title="Kettfaden ${index + 1}: ${escapeHtml(color.name)}" style="background:${color.hex}"></span>`;
  }).join("");
  const weft = colors.get(analysis.weftColors[row]);
  const oddWarpVisible = (row + analysis.firstWarpParity) % 2 === 0;
  elements.weaveRowInstruction.innerHTML = `Reihe ${row + 1}: Kettfäden ${oddWarpVisible ? "1, 3, 5 …" : "2, 4, 6 …"} oben · Schuss <i style="background:${weft.hex}"></i><strong>${escapeHtml(weft.name)}</strong>`;

  const firstRow = Math.max(0, Math.min(row - 2, grid.rows - 24));
  const visibleRows = Math.min(24, grid.rows - firstRow);
  const start = firstRow * grid.columns;
  const end = (firstRow + visibleRows) * grid.columns;
  const mismatches = new Set([...analysis.mismatchIndices].filter((index) => index >= start && index < end).map((index) => index - start));
  const previewPattern = {
    ...state.current,
    grid: { rows: visibleRows, columns: grid.columns, cells: analysis.wovenCells.slice(start, end) },
    preview: { repeatX: 1, repeatY: 1 }
  };
  elements.weavePreviewRange.textContent = `Webansicht, Reihen ${firstRow + 1}–${firstRow + visibleRows} von ${grid.rows}`;
  elements.weavePreview.innerHTML = renderPatternSvg(previewPattern, {
    title: `Webansicht: ${state.current.title}`,
    labels: false,
    markerLabel: false,
    currentRow: row - firstRow,
    cellSize: Math.max(10, Math.min(20, Math.floor((elements.weavePreview.clientWidth || 280) / grid.columns))),
    highlightCells: mismatches
  });
}

function renderTechniquePreview() {
  if (state.current.weaveMode === "tapestry") renderTapestrySegments();
  else renderWeavability();
}

function renderTapestrySegments() {
  const grid = getExpandedGrid(state.current);
  const row = workingRow(grid.rows, state.progress, "tapestry");
  const colors = new Map(state.current.palette.map((color) => [color.id, color]));
  const segments = colorSegments(grid, row);
  elements.tapestryCurrentRow.textContent = `Reihe ${row + 1} im Raster · ${segments.length} Farbabschnitte`;
  elements.tapestrySegments.innerHTML = segments.map((segment) => {
    const color = colors.get(segment.colorId);
    return `<li><i style="background:${color.hex}"></i><span>Spalten ${segment.startColumn}${segment.endColumn > segment.startColumn ? `–${segment.endColumn}` : ""}: <strong>${escapeHtml(color.name)}</strong></span></li>`;
  }).join("");
  const next = [];
  for (let nextRow = row - 1; nextRow >= Math.max(0, row - 3); nextRow -= 1) {
    next.push(`Reihe ${nextRow + 1}: ${colorSegments(grid, nextRow).length} Abschnitte`);
  }
  elements.tapestryNextRows.textContent = next.length ? `Danach: ${next.join(" · ")}` : "Letzte Reihe erreicht.";
  if (elements.tapestryAllDetails.open) renderTapestryOverview(grid, colors);
}

function renderTapestryOverview(grid = getExpandedGrid(state.current), colors = new Map(state.current.palette.map((color) => [color.id, color]))) {
  const pageSize = 25;
  const pageCount = Math.ceil(grid.rows / pageSize);
  state.tapestryPage = Math.max(0, Math.min(pageCount - 1, state.tapestryPage));
  const firstStep = state.tapestryPage * pageSize;
  const lastStep = Math.min(grid.rows, firstStep + pageSize);
  elements.tapestryPageLabel.textContent = `Arbeitsschritte ${firstStep + 1}–${lastStep} von ${grid.rows}`;
  elements.tapestryPageBack.disabled = state.tapestryPage === 0;
  elements.tapestryPageNext.disabled = state.tapestryPage === pageCount - 1;
  const rows = [];
  for (let step = firstStep; step < lastStep; step += 1) {
    const row = workingRow(grid.rows, step, "tapestry");
    const segments = colorSegments(grid, row).map((segment) => {
      const color = colors.get(segment.colorId);
      return `<span><i style="background:${color.hex}"></i>${segment.startColumn}${segment.endColumn > segment.startColumn ? `–${segment.endColumn}` : ""} ${escapeHtml(color.name)}</span>`;
    }).join("");
    rows.push(`<div class="tapestry-overview-row"><strong>Reihe ${row + 1}</strong><div>${segments}</div></div>`);
  }
  elements.tapestryAllRows.innerHTML = rows.join("");
}

function changeWeaveMode() {
  if (state.current.weaveMode === elements.weaveMode.value) return;
  const draftName = elements.patternNameInput.value;
  state.history.push(state.current);
  state.current.weaveMode = elements.weaveMode.value;
  syncPatternFields();
  elements.patternNameInput.value = draftName;
  renderCurrentPattern();
  updateHistoryButtons();
  markUnsaved();
}

function formatCm(value) { return cmFormatter.format(value); }

function expandedDimensions(pattern) {
  return { columns: pattern.grid.columns * pattern.preview.repeatX, rows: pattern.grid.rows * pattern.preview.repeatY };
}

function readPlanningFields() {
  return {
    widthCm: Number(elements.planWidth.value),
    lengthCm: Number(elements.planLength.value),
    columnsPerCm: Number(elements.planColumnsDensity.value),
    rowsPerCm: Number(elements.planRowsDensity.value)
  };
}

function syncPlanningFields() {
  const plan = state.current.plan ?? DEFAULT_PLAN;
  elements.planWidth.value = plan.widthCm;
  elements.planLength.value = plan.lengthCm;
  elements.planColumnsDensity.value = plan.columnsPerCm;
  elements.planRowsDensity.value = plan.rowsPerCm;
  renderPlanning();
}

function renderPlanning() {
  if (!state.current) return;
  const plan = readPlanningFields();
  const grid = expandedDimensions(state.current);
  const result = calculatePlan(plan, grid);
  elements.applyPlan.disabled = !result.valid || !result.fitsEditor;
  if (!result.valid) {
    elements.planNeeded.textContent = "–";
    elements.planCurrent.textContent = "Aktuelles Raster: –";
    elements.planMessage.textContent = result.error;
    return;
  }
  elements.planNeeded.textContent = `${result.columns} Spalten × ${result.rows} Reihen`;
  elements.planCurrent.textContent = `Aktuelles Raster: ${grid.columns} × ${grid.rows} → ca. ${formatCm(result.currentWidthCm)} × ${formatCm(result.currentLengthCm)} cm`;
  elements.planMessage.textContent = result.fitsEditor
    ? "Die Rechnung rundet auf ganze Rasterzellen auf."
    : "Das Ziel überschreitet das Editorlimit von 160 Spalten oder 240 Reihen (mindestens 2 je Richtung).";
}

function updatePatternPlan() {
  const plan = readPlanningFields();
  if (!calculatePlan(plan, expandedDimensions(state.current)).valid) return;
  if (JSON.stringify(plan) === JSON.stringify(state.current.plan)) return;
  state.history.push(state.current);
  state.current.plan = plan;
  updateHistoryButtons();
  renderCurrentPattern();
  markUnsaved();
}

function applyPlanningDimensions() {
  const plan = readPlanningFields();
  const expanded = getExpandedGrid(state.current);
  const result = calculatePlan(plan, expanded);
  if (!result.valid || !result.fitsEditor) return;
  state.history.push(state.current);
  state.current.plan = plan;
  state.current.grid = resizePatternGrid(expanded, result.rows, result.columns);
  state.current.preview = { repeatX: 1, repeatY: 1 };
  state.resizeSourceGrid = cloneGrid(state.current.grid);
  state.progress = Math.min(state.progress, result.rows);
  syncPatternFields();
  renderCurrentPattern();
  updateHistoryButtons();
  markUnsaved();
  showToast(`Raster auf ${result.columns} Spalten und ${result.rows} Reihen angepasst.`);
}

function responsiveCellSize(columns) {
  const available = Math.max(260, elements.patternCanvas.clientWidth - 70);
  return Math.max(10, Math.min(30, Math.floor(available / columns)));
}

function renderPalette() {
  elements.palettePicker.innerHTML = state.current.palette.map((color) => `<button type="button" class="color-swatch ${state.selectedColor === color.id ? "is-active" : ""}" data-color-id="${escapeHtml(color.id)}" style="--swatch:${color.hex}" title="${escapeHtml(color.name)} (${color.hex})" aria-label="${escapeHtml(color.name)}" aria-pressed="${state.selectedColor === color.id}"></button>`).join("");
}

function syncCustomColorPicker() {
  const hex = normalizeHexColor(elements.customColorHex.value);
  elements.customColorHex.setAttribute("aria-invalid", String(!hex));
  if (hex) elements.customColorPicker.value = hex;
}

function addCustomColor() {
  const hex = normalizeHexColor(elements.customColorHex.value);
  if (!hex) return showToast("Bitte einen gültigen Hexwert wie #8A2BE2 eingeben.", true);
  const existing = state.current.palette.find((color) => color.hex.toUpperCase() === hex);
  if (existing) {
    state.selectedColor = existing.id;
    renderPalette();
    return showToast(`${existing.name} ist bereits ausgewählt.`);
  }
  if (state.current.palette.length >= 32) return showToast("Ein Muster kann höchstens 32 Farben enthalten.", true);
  const name = elements.customColorName.value.trim() || hex;
  const id = `custom-${hex.slice(1).toLowerCase()}-${Date.now()}`;
  state.history.push(state.current);
  state.current.palette.push({ id, name, hex });
  state.selectedColor = id;
  state.resizeSourceGrid = cloneGrid(state.current.grid);
  renderPalette();
  updateHistoryButtons();
  markUnsaved();
  elements.customColorHex.value = hex;
  elements.customColorPicker.value = hex;
  showToast(`${name} wurde der Palette hinzugefügt und ausgewählt.`);
}

function normalizeHexColor(value) {
  const raw = String(value ?? "").trim();
  const normalized = raw.startsWith("#") ? raw : `#${raw}`;
  return /^#[0-9a-f]{6}$/i.test(normalized) ? normalized.toUpperCase() : "";
}

function openTool(name) {
  document.querySelectorAll("[data-tool-tab]").forEach((button) => button.setAttribute("aria-selected", String(button.dataset.toolTab === name)));
  document.querySelectorAll("[data-tool-view]").forEach((view) => {
    const active = view.dataset.toolView === name;
    view.hidden = !active;
    view.classList.toggle("is-active", active);
  });
  if (name === "planning") renderTechniquePreview();
  if (name === "image" && state.imageFile) scheduleImageDetail();
}

function toggleEditing() {
  state.editing = !state.editing;
  elements.patternCanvas.classList.toggle("is-editing", state.editing);
  elements.editToggle.textContent = state.editing ? "Fertig" : "Bearbeiten";
  elements.editHint.textContent = state.editing ? "Klick auf ein Kästchen füllt es mit der gewählten Farbe" : "Bearbeiten wählen oder direkt auf ein Kästchen klicken";
}

function selectPaintTool(tool) {
  state.paintTool = tool;
  document.querySelectorAll("[data-paint-tool]").forEach((button) => button.classList.toggle("is-active", button.dataset.paintTool === tool));
  elements.editHint.textContent = tool === "fill" ? "Fläche anklicken, um zusammenhängende Zellen zu füllen" : "Klicken oder ziehen, um Kästchen zu malen";
}

function beginPaint(event) {
  const cell = event.target.closest(".pattern-cell");
  if (!cell || event.button !== 0) return;
  event.preventDefault();
  if (!state.editing) toggleEditing();
  state.history.push(state.current);
  state.painting = state.paintTool === "paint";
  state.strokeChanged = false;
  const changed = paintCell(cell);
  state.strokeChanged = changed;
  if (state.paintTool === "fill") finishPaint();
}

function continuePaint(event) {
  if (!state.painting || event.buttons !== 1) return;
  const cell = event.target.closest(".pattern-cell");
  if (cell) state.strokeChanged = paintCell(cell) || state.strokeChanged;
}

function finishPaint() {
  if (!state.painting && !state.strokeChanged) return;
  state.painting = false;
  if (!state.strokeChanged) state.history.discardLast();
  updateHistoryButtons();
  state.strokeChanged = false;
}

function paintCell(cell) {
  const row = Number(cell.dataset.row) % state.current.grid.rows;
  const column = Number(cell.dataset.column) % state.current.grid.columns;
  let changed;
  if (state.paintTool === "fill") {
    changed = floodFill(state.current.grid, row, column, state.selectedColor);
  } else {
    const index = row * state.current.grid.columns + column;
    changed = state.current.grid.cells[index] !== state.selectedColor;
    state.current.grid.cells[index] = state.selectedColor;
  }
  if (changed) {
    state.resizeSourceGrid = cloneGrid(state.current.grid);
    renderCurrentPattern();
    markUnsaved();
  }
  return changed;
}

function undoEdit() {
  const previous = state.history.undo(state.current);
  if (!previous) return;
  restoreEditorPattern(previous);
}

function redoEdit() {
  const next = state.history.redo(state.current);
  if (!next) return;
  restoreEditorPattern(next);
}

function restoreEditorPattern(pattern) {
  state.current = normalizePattern(pattern);
  state.resizeSourceGrid = cloneGrid(state.current.grid);
  syncPatternFields();
  renderCurrentPattern();
  updateHistoryButtons();
  markUnsaved();
}

function updateHistoryButtons() {
  elements.undoEdit.disabled = !state.history.canUndo;
  elements.redoEdit.disabled = !state.history.canRedo;
}

function onEditorShortcut(event) {
  if (!(event.ctrlKey || event.metaKey) || event.altKey) return;
  if (event.key.toLowerCase() === "z") {
    event.preventDefault();
    event.shiftKey ? redoEdit() : undoEdit();
  } else if (event.key.toLowerCase() === "y") {
    event.preventDefault();
    redoEdit();
  }
}

function applyFieldDimensions() {
  const expanded = getExpandedGrid(state.current);
  const rows = Math.max(2, Math.min(240, Math.trunc(Number(elements.totalRows.value) || expanded.rows)));
  const columns = Math.max(2, Math.min(160, Math.trunc(Number(elements.totalColumns.value) || expanded.columns)));
  if (rows !== expanded.rows || columns !== expanded.columns) {
    state.current.grid = resizePatternGrid(state.resizeSourceGrid ?? expanded, rows, columns);
    state.current.preview = { repeatX: 1, repeatY: 1 };
  }
  state.current.title = elements.patternNameInput.value.trim() || "Unbenanntes Muster";
}

function previewFieldDimensions() {
  state.history.push(state.current);
  applyFieldDimensions();
  state.progress = Math.min(state.progress, getExpandedGrid(state.current).rows);
  syncPatternFields();
  renderCurrentPattern();
  updateHistoryButtons();
  markUnsaved();
}

async function persistCurrentPattern() {
  applyFieldDimensions();
  if (state.current.type === "curated") state.current.id = newCustomId();
  state.current.type = "custom";
  state.current.updatedAt = new Date().toISOString();
  const result = validatePattern(state.current);
  if (!result.valid) return showToast(result.errors.join(" "), true);
  state.current = normalizePattern(state.current);
  state.resizeSourceGrid = cloneGrid(state.current.grid);
  await savePattern(state.current);
  state.custom = (await listPatterns()).map(normalizePattern);
  state.currentId = state.current.id;
  renderLibrary();
  syncPatternFields();
  renderCurrentPattern();
  showToast("Eigene Fassung lokal gespeichert.");
  elements.saveStatus.textContent = "Gespeichert";
}

function createNewPattern() {
  state.current = createPattern({ id: newCustomId(), title: "Neues Muster", rows: 10, columns: 12, cells: Array(120).fill("ivory"), colors: palette, category: "custom", description: "Leeres Raster für ein eigenes Kammwebmuster. Kästchen anklicken, um sie einzufärben.", tags: ["leeres Raster", "eigene Vorlage"], repeatX: 1, repeatY: 1 });
  state.currentId = state.current.id;
  state.resizeSourceGrid = cloneGrid(state.current.grid);
  state.progress = 0;
  state.tapestryPage = 0;
  state.editing = true;
  elements.patternCanvas.classList.add("is-editing");
  elements.editToggle.textContent = "Fertig";
  syncPatternFields();
  renderCurrentPattern();
  openTool("pattern");
  elements.patternNameInput.focus();
  showToast("Leeres Raster bereit. Farbe wählen und Kästchen anklicken.");
}

function insertTopRow() {
  const expanded = getExpandedGrid(state.current);
  state.history.push(state.current);
  state.current.grid = insertRowAtTop(expanded, state.current.palette[0].id);
  state.current.preview = { repeatX: 1, repeatY: 1 };
  state.resizeSourceGrid = cloneGrid(state.current.grid);
  if (state.current.weaveMode !== "tapestry") state.progress += 1;
  syncPatternFields();
  renderCurrentPattern();
  updateHistoryButtons();
  markUnsaved();
  showToast("Neue leere Reihe oben eingefügt. Das vorhandene Bild wurde vollständig nach unten verschoben.");
}

function clearRaster() {
  state.history.push(state.current);
  applyFieldDimensions();
  const emptyColor = state.current.palette[0].id;
  state.current.grid.cells = Array(state.current.grid.rows * state.current.grid.columns).fill(emptyColor);
  state.resizeSourceGrid = cloneGrid(state.current.grid);
  state.editing = true;
  elements.patternCanvas.classList.add("is-editing");
  elements.editToggle.textContent = "Fertig";
  state.progress = 0;
  markUnsaved();
  syncPatternFields();
  renderCurrentPattern();
  updateHistoryButtons();
  showToast("Raster geleert. Farbe wählen und neu füllen.");
}

async function duplicateCurrentPattern() {
  const copy = clonePattern(state.current);
  copy.id = newCustomId();
  copy.title = `${copy.title} · Kopie`;
  copy.type = "custom";
  state.current = copy;
  state.currentId = copy.id;
  state.resizeSourceGrid = cloneGrid(copy.grid);
  state.progress = 0;
  state.tapestryPage = 0;
  syncPatternFields();
  renderCurrentPattern();
  showToast("Kopie erzeugt. Speichern legt sie lokal ab.");
}

async function deleteCurrentPattern() {
  if (state.current.type === "curated") return;
  if (!window.confirm(`„${state.current.title}“ lokal löschen?`)) return;
  await removePattern(state.current.id);
  state.custom = (await listPatterns()).map(normalizePattern);
  await selectPattern(state.bundled[0]);
  showToast("Muster gelöscht.");
}

function setImageFile(file) {
  if (!file) return;
  if (!file.type.startsWith("image/")) return showToast("Bitte eine Bilddatei wählen.", true);
  if (file.size > 15 * 1024 * 1024) return showToast("Das Bild darf höchstens 15 MB groß sein.", true);
  if (state.imagePreviewUrl) URL.revokeObjectURL(state.imagePreviewUrl);
  state.imageFile = file;
  state.imageDetail = null;
  state.imagePreviewUrl = URL.createObjectURL(file);
  elements.imagePreviewFile.src = state.imagePreviewUrl;
  elements.imagePreview.hidden = false;
  elements.parseImage.disabled = false;
  elements.parseImage.textContent = `${file.name} umwandeln`;
  openTool("image");
}

function imageImportOptions() {
  const maxColors = Math.max(2, Math.min(7, Number(elements.imageColors.value) || 4));
  let imagePalette = palette.slice(0, maxColors);
  if (elements.imageOriginalColors.checked) imagePalette = [{ ...palette[0] }];
  else if (elements.imageGrayscale.checked) imagePalette = grayscalePalette(maxColors);
  return {
    columns: elements.imageColumns.value,
    rows: elements.imageRows.value,
    palette: imagePalette,
    originalColors: elements.imageOriginalColors.checked,
    colorCount: maxColors
  };
}

function usePlannedImageGrid() {
  const result = calculatePlan(readPlanningFields(), expandedDimensions(state.current));
  if (!result.valid || !result.fitsEditor) return showToast(result.error || "Das Zielmaß überschreitet das Rasterlimit.", true);
  elements.imageColumns.value = result.columns;
  elements.imageRows.value = result.rows;
  scheduleImageDetail();
  showToast(`Bildraster auf ${result.columns} × ${result.rows} Zellen eingestellt.`);
}

function scheduleImageDetail() {
  if (!state.imageFile) return;
  clearTimeout(state.imageDetailTimer);
  const request = ++state.imageDetailRequest;
  state.imageDetail = null;
  elements.imageDetail.hidden = false;
  elements.imageDetailStatus.textContent = "Rastervorschau wird berechnet …";
  state.imageDetailTimer = setTimeout(() => createImageDetail(request), 250);
}

async function createImageDetail(request) {
  const file = state.imageFile;
  const options = imageImportOptions();
  const optionsKey = JSON.stringify(options);
  try {
    const pattern = await parseImagePattern(file, options);
    if (request !== state.imageDetailRequest || file !== state.imageFile) return;
    state.imageDetail = { file, optionsKey, pattern };
    const { rows, columns, cells } = pattern.grid;
    const canvas = elements.imageDetailCanvas;
    canvas.width = columns;
    canvas.height = rows;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Die Detailvorschau wird von diesem Browser nicht unterstützt.");
    const colors = new Map(pattern.palette.map((color) => [color.id, color.hex]));
    cells.forEach((id, index) => {
      context.fillStyle = colors.get(id);
      context.fillRect(index % columns, Math.floor(index / columns), 1, 1);
    });
    const plan = readPlanningFields();
    const columnsPerCm = plan.columnsPerCm;
    const rowsPerCm = plan.rowsPerCm;
    const sourceWidth = elements.imagePreviewFile.naturalWidth;
    const sourceHeight = elements.imagePreviewFile.naturalHeight;
    const detail = calculateImageDetail({ sourceWidth, sourceHeight, columns, rows, columnsPerCm, rowsPerCm });
    const scale = Math.min(Math.max(100, elements.imageDetail.clientWidth - 22) / detail.widthCm, 260 / detail.lengthCm);
    canvas.style.width = `${detail.widthCm * scale}px`;
    canvas.style.height = `${detail.lengthCm * scale}px`;
    elements.imageDetailStatus.textContent = `${columns} × ${rows} Rasterzellen · ${pattern.palette.length} Farben`;
    const sourceDetail = detail.sourcePixelsPerCellX ? ` · 1 Zelle fasst etwa ${formatCm(detail.sourcePixelsPerCellX)} × ${formatCm(detail.sourcePixelsPerCellY)} Bildpixel zusammen` : "";
    elements.imageDetailInfo.textContent = `Gewebt etwa ${formatCm(detail.widthCm)} × ${formatCm(detail.lengthCm)} cm · 1 Zelle etwa ${formatCm(detail.cellWidthMm)} × ${formatCm(detail.cellHeightMm)} mm${sourceDetail}${detail.aspectChanged ? " · Achtung: Seitenverhältnis wird verändert." : ""}`;
  } catch (error) {
    if (request === state.imageDetailRequest) {
      elements.imageDetailStatus.textContent = error.message;
      elements.imageDetailInfo.textContent = "";
    }
  }
}

function onPasteImage(event) {
  const item = [...(event.clipboardData?.items ?? [])].find((entry) => entry.type.startsWith("image/"));
  if (!item) return;
  const file = item.getAsFile();
  if (file) {
    event.preventDefault();
    setImageFile(file);
    showToast("Bild aus der Zwischenablage geladen.");
  }
}

async function convertImage() {
  if (!state.imageFile) return;
  const options = imageImportOptions();
  elements.parseImage.disabled = true;
  elements.parseImage.textContent = "Raster wird erzeugt…";
  try {
    const cached = state.imageDetail?.file === state.imageFile && state.imageDetail.optionsKey === JSON.stringify(options) ? state.imageDetail.pattern : null;
    state.current = cached ? clonePattern(cached) : await parseImagePattern(state.imageFile, options);
    state.current.id = newCustomId();
    state.current.weaveMode = elements.imageAsTapestry.checked ? "tapestry" : "plain";
    const plan = readPlanningFields();
    if (calculatePlan(plan, state.current.grid).valid) state.current.plan = plan;
    state.currentId = state.current.id;
    state.resizeSourceGrid = cloneGrid(state.current.grid);
    state.progress = 0;
    state.tapestryPage = 0;
    state.editing = true;
    syncPatternFields();
    renderCurrentPattern();
    renderLibrary();
    openTool("pattern");
    elements.patternCanvas.classList.add("is-editing");
    elements.editToggle.textContent = "Fertig";
    showToast(`Bild als ${state.current.grid.columns} × ${state.current.grid.rows} Raster erzeugt. Speichern legt es lokal ab.`);
  } catch (error) {
    showToast(error.message, true);
  } finally {
    elements.parseImage.disabled = false;
    elements.parseImage.textContent = state.imageFile ? `${state.imageFile.name} umwandeln` : "Raster erzeugen";
  }
}

function grayscalePalette(count) {
  return Array.from({ length: count }, (_, index) => {
    const value = Math.round(242 - (index / Math.max(1, count - 1)) * 218);
    const hex = `#${value.toString(16).padStart(2, "0")}${value.toString(16).padStart(2, "0")}${value.toString(16).padStart(2, "0")}`;
    return { id: `gray-${index}`, name: index === 0 ? "Sehr hell" : index === count - 1 ? "Sehr dunkel" : `Graustufe ${index}`, hex };
  });
}

async function generateNewPattern() {
  try {
    state.current = generatePattern({
      seed: Number(elements.generatorSeed.value) || (Date.now() >>> 0),
      rows: elements.generatorRows.value,
      columns: elements.generatorColumns.value,
      symmetry: elements.generatorSymmetry.value,
      maxColors: elements.generatorColors.value,
      maxRunLength: elements.generatorRun.value,
      repeatX: 1,
      repeatY: 1,
      palette
    });
    state.currentId = state.current.id;
    state.resizeSourceGrid = cloneGrid(state.current.grid);
    state.progress = 0;
    state.tapestryPage = 0;
    state.editing = false;
    syncPatternFields();
    renderCurrentPattern();
    renderLibrary();
    openTool("pattern");
    showToast("Zufallsmuster erzeugt. Noch nicht gespeichert.");
  } catch (error) {
    showToast(error.message, true);
  }
}

function syncGeneratorOutputs() {
  elements.generatorColorsOutput.textContent = elements.generatorColors.value;
  elements.generatorRunOutput.textContent = elements.generatorRun.value;
}

async function moveProgress(delta) {
  const total = getExpandedGrid(state.current).rows;
  const previous = state.progress;
  await updateProgress(advanceRowProgress(state.progress, delta, total));
  if (delta > 0 && previous === total - 1) showToast(state.current.weaveMode === "tapestry" ? "Runde abgeschlossen. Weiter mit der untersten Reihe." : "Runde abgeschlossen. Weiter mit Reihe 1.");
}

async function updateProgress(value) {
  state.progress = Math.max(0, Math.trunc(value));
  await setProgress(state.current.id, state.progress);
  renderCurrentPattern();
  elements.saveStatus.textContent = `${state.progress} Reihen abgeschlossen`;
}

function setOrientation(orientation) {
  state.orientation = orientation;
  document.querySelectorAll("[data-orientation]").forEach((button) => button.classList.toggle("is-active", button.dataset.orientation === orientation));
  updatePrintWarning();
}

function updatePrintWarning() {
  if (!state.current) return;
  const expanded = getExpandedGrid(state.current);
  const pageWidth = state.orientation === "landscape" ? 277 : 190;
  const pageHeight = state.orientation === "landscape" ? 190 : 277;
  const margin = Number(elements.printMargin.value) || 10;
  const requested = Number(elements.printCellSize.value) || 6;
  const fitLimit = Math.floor(Math.min((pageWidth - margin * 2) / expanded.columns, (pageHeight - margin * 2 - 38) / expanded.rows) * 10) / 10;
  const tooSmall = fitLimit < 3;
  elements.printWarning.classList.toggle("is-warning", tooSmall);
  elements.printWarning.textContent = tooSmall
    ? `A4 wird eng: höchstens ${fitLimit.toFixed(1)} mm je Zelle. Weniger Wiederholungen wählen.`
    : elements.printMode.value === "true-size"
      ? `Zellgröße ${requested} mm; bei Bedarf automatisch auf ${fitLimit.toFixed(1)} mm und damit ein A4-Blatt begrenzt.`
      : `Einpassung ergibt etwa ${fitLimit.toFixed(1)} mm je Zelle auf einem A4-Blatt.`;
}

function printCurrentPattern() {
  preparePrintSheet();
  setPatternPageStyle();
  window.print();
}

function setPatternPageStyle() {
  const style = document.getElementById("print-page-style") || document.head.appendChild(Object.assign(document.createElement("style"), { id: "print-page-style" }));
  style.textContent = `@page { size: A4 ${state.orientation}; margin: ${Number(elements.printMargin.value) || 10}mm; }`;
}

function printFullSizeTemplate() {
  try {
    const template = prepareTemplate(state.current, readPlanningFields());
    elements.templateSheet.innerHTML = template.pages.map((page, index) => `<div class="template-page">
      <header><strong>${escapeHtml(state.current.title)}</strong><span>Bildvorlage 1:1 · Blatt ${index + 1}/${template.pages.length}</span></header>
      <p>Gesamtmaß ca. ${formatCm(template.widthMm / 10)} × ${formatCm(template.heightMm / 10)} cm · Ausschnitt ${formatCm(page.x / 10)}–${formatCm((page.x + page.widthMm) / 10)} cm breit, ${formatCm(page.y / 10)}–${formatCm((page.y + page.heightMm) / 10)} cm lang</p>
      ${renderTemplateTileSvg(state.current, template, page)}
      <footer><span class="template-scale-check" aria-hidden="true"></span><span>Kontrollquadrat 1 × 1 cm · im Druckdialog 100 % / tatsächliche Größe wählen</span></footer>
    </div>`).join("");
    document.body.classList.add("print-template");
    const style = document.getElementById("print-page-style") || document.head.appendChild(Object.assign(document.createElement("style"), { id: "print-page-style" }));
    style.textContent = "@page { size: A4 portrait; margin: 10mm; }";
    window.print();
  } catch (error) {
    showToast(error.message, true);
  }
}

function preparePrintSheet() {
  if (!state.current) return;
  const expanded = getExpandedGrid(state.current);
  const margin = Number(elements.printMargin.value) || 10;
  const pageWidth = (state.orientation === "landscape" ? 297 : 210) - margin * 2;
  const pageHeight = (state.orientation === "landscape" ? 210 : 297) - margin * 2;
  const fitSize = Math.min((pageWidth - 10) / expanded.columns, (pageHeight - 42) / expanded.rows);
  const cellMm = elements.printMode.value === "true-size" ? Math.min(Number(elements.printCellSize.value) || 6, fitSize) : fitSize;
  const cellPx = Math.max(8, cellMm * 3.7795);
  const currentRow = elements.printCurrent.checked ? workingRow(expanded.rows, state.progress, state.current.weaveMode) : -1;
  const sheet = elements.printSheet;
  document.body.classList.toggle("print-portrait", state.orientation === "portrait");
  document.body.classList.toggle("print-landscape", state.orientation === "landscape");
  sheet.classList.toggle("true-size", elements.printMode.value === "true-size");
  sheet.classList.toggle("no-legend", !elements.printLegend.checked);
  elements.printTitle.textContent = state.current.title;
  const plan = state.current.plan && calculatePlan(state.current.plan, expanded);
  elements.printDescription.textContent = `${expanded.columns} Spalten × ${expanded.rows} Reihen${plan?.valid ? ` · ca. ${formatCm(plan.currentWidthCm)} × ${formatCm(plan.currentLengthCm)} cm` : ""}`;
  const printTarget = elements.printPatternCanvas;
  printTarget.innerHTML = renderPatternSvg(state.current, { currentRow, cellSize: cellPx, background: "#FFFFFF", markerColor: "#D58A00", markerLabel: true });
  printTarget.querySelector("svg").style.width = `${expanded.columns * cellMm + 12}mm`;
  elements.printFooter.innerHTML = elements.printLegend.checked ? `<span>Farbpalette</span><span class="legend">${state.current.palette.map((color) => `<span class="legend-item"><i class="legend-swatch" style="background:${color.hex}"></i>${escapeHtml(color.name)}</span>`).join("")}</span>` : "";
}

function downloadCurrentJson() {
  const singlePattern = {
    format: "kammweb-pattern",
    schemaVersion: 1,
    pattern: normalizePattern(state.current)
  };
  const blob = new Blob([JSON.stringify(singlePattern, null, 2)], { type: "application/json" });
  downloadBlob(blob, `${safeFilename(state.current.title)}.kammweb.json`);
}

async function downloadWorkspace() {
  const backup = await exportWorkspace();
  downloadBlob(new Blob([JSON.stringify(backup, null, 2)], { type: "application/json" }), `kammweb-sicherung-${new Date().toISOString().slice(0, 10)}.json`);
}

async function importJson(event) {
  const file = event.target.files[0];
  if (!file) return;
  try {
    const payload = JSON.parse(await file.text());
    const candidates = payload?.format === "kammweb-pattern" && payload.pattern
      ? [payload.pattern]
      : Array.isArray(payload.patterns) ? payload.patterns : [payload];
    if (!candidates.length) throw new Error("Die Datei enthält keine Muster.");
    const prepared = candidates.map((candidate) => {
      const result = validatePattern(candidate);
      if (!result.valid) throw new Error(`${candidate?.title || "Muster"}: ${result.errors.join(" ")}`);
      const pattern = normalizePattern(candidate);
      if (pattern.id.startsWith("curated-")) pattern.id = newCustomId();
      pattern.type = "custom";
      return pattern;
    });
    const importedIds = new Set(prepared.map((pattern) => pattern.id));
    for (const pattern of prepared) await savePattern(pattern);
    if (Array.isArray(payload.progress)) {
      for (const item of payload.progress) {
        if (importedIds.has(item?.patternId) && Number.isFinite(Number(item.completedPicks))) await setProgress(item.patternId, item.completedPicks);
      }
    }
    state.custom = (await listPatterns()).map(normalizePattern);
    renderLibrary();
    await selectPattern(prepared[0]);
    showToast(`${prepared.length} Muster importiert. ${prepared[0].title} ist geöffnet.`);
  } catch (error) {
    showToast(`Import abgebrochen: ${error.message}`, true);
  } finally {
    elements.fileInput.value = "";
  }
}

function markUnsaved() {
  elements.saveStatus.textContent = "Ungespeicherte Änderungen";
}

function newCustomId() {
  const suffix = globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(16).slice(2)}`;
  return `local-${suffix}`;
}

function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function showToast(message, error = false) {
  elements.toast.textContent = message;
  elements.toast.style.background = error ? "#f0a18e" : "";
  elements.toast.classList.add("is-visible");
  clearTimeout(showToast.timer);
  showToast.timer = setTimeout(() => elements.toast.classList.remove("is-visible"), 3200);
}

function cloneGrid(grid) {
  return { rows: grid.rows, columns: grid.columns, cells: [...grid.cells] };
}

function safeExternalUrl(value) {
  try {
    const url = new URL(value);
    return ["http:", "https:"].includes(url.protocol) ? url.href : "";
  } catch {
    return "";
  }
}

function safeFilename(value) {
  return value.normalize("NFKD").replace(/[^a-z0-9-_]+/gi, "-").replace(/^-|-$/g, "").toLowerCase() || "muster";
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;" })[character]);
}
