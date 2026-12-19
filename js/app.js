import { drawing } from "./illustrations.js";
import {
  addDays,
  blankMeals,
  clampGrams,
  GRAMS_STEP,
  byLastUsed,
  customTotals,
  deleteMyItem,
  isEstimated,
  saveMyItem,
  blankPlate,
  combos,
  eslabon,
  eslabonList,
  lentilConflict,
  plateTotals,
  portionOf,
  skipMakeup,
  exerciseSeries,
  fmtInt,
  fmtKg,
  fmtNum,
  baseLoad,
  formatDay,
  lastWork,
  checkBody,
  checkLibre,
  checkSet,
  checkWaist,
  estimatedMax,
  mealsKind,
  mealTotals,
  nextTraining,
  pendingMakeup,
  qtyAsk,
  routineById,
  normalizeScale,
  scoopOf,
  parseNum,
  plannedDays,
  prescription,
  progressionRank,
  routineIdFor,
  noteSetTime,
  sessionCounts,
  sessionMinutes,
  streakInfo,
  targetsFor,
  todayISO,
  weekStart,
  weekday,
  weeklyMax,
  weightTrend,
} from "./logic.js";
import { EXERCISES, LOADING, PHRASES, PLAN_START, RULES } from "./plan.js";
import { ensureMeals, loadState, saveState, upsertSession } from "./storage.js";

const app = document.getElementById("app");
const ui = { tab: "hoy", exercise: 0, restUntil: 0, prog: null, note: "", draft: blankPlate(), viewDate: null, adjust: null, mine: blankMine(), makeup: false, makeupLetter: null, makeupDismissed: false, letter: null, letterDate: null, editSet: null };
let state = loadState();
let data = null;
let restGone = true;

const esc = (value) =>
  String(value ?? "").replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));

function save() {
  saveState(state);
}

function today() {
  return todayISO();
}

function activeMakeup(iso = today()) {
  if (iso !== today()) return null;
  const pending = pendingMakeup(state, iso);
  const session = (state.sessions || []).find((row) => row.date === iso && row.makeupFor);
  if (session?.makeupFor) {
    const scheduled = routineIdFor(session.makeupFor, state.planStart || PLAN_START, state.routineOverride);
    return { date: session.makeupFor, routine: session.routine || ui.makeupLetter || scheduled || pending?.routine };
  }
  if (ui.makeup && pending) return { date: pending.date, routine: ui.makeupLetter || pending.routine };
  return null;
}

function currentRoutine(iso = today()) {
  const planStart = state.planStart || PLAN_START;
  const make = iso === today() && !ui.makeupDismissed ? activeMakeup(iso) : null;
  const scheduled = make ? routineIdFor(make.date, planStart) : routineIdFor(iso, planStart);
  if (!scheduled) return null;
  let letter = scheduled;
  if (iso === today() && ui.letterDate === iso && (ui.letter === "A" || ui.letter === "B")) letter = ui.letter;
  else if (make?.routine === "A" || make?.routine === "B") letter = make.routine;
  else {
    const session = (state.sessions || []).find((row) => row.date === iso);
    if (session?.routine === "A" || session?.routine === "B") letter = session.routine;
  }
  return routineById(letter);
}

// Día que se ve y se edita en Comidas: hoy, o uno anterior si Guido navegó hacia atrás.
function mealsIso() {
  return ui.viewDate || today();
}

function blankMine(extra = {}) {
  return { slot: null, itemId: null, more: false, qty: 5, form: false, editingId: null, confirmDelete: false, draft: {}, error: "", ...extra };
}

function closeMine() {
  ui.mine = blankMine();
}

function readMineDraft() {
  const read = (id) => document.getElementById(id)?.value ?? ui.mine.draft?.[id.replace("mine-", "")] ?? "";
  return { name: read("mine-name"), unit: read("mine-unit"), kcal: read("mine-kcal"), p: read("mine-p") };
}

function openMineEdit(slot, id) {
  const item = (state.myItems || []).find((row) => row.id === id);
  if (!item) return;
  ui.mine = blankMine({
    slot,
    form: true,
    editingId: item.id,
    draft: {
      name: item.name,
      unit: item.unit,
      kcal: item.kcal == null ? "" : String(item.kcal),
      p: item.p == null ? "" : String(item.p),
    },
  });
}

function goDay(iso) {
  closeMine();
  ui.viewDate = iso && iso < today() ? iso : null;
  ui.note = "";
  ui.draft = blankPlate();
  render(true);
}

function kindOf(iso = mealsIso()) {
  const log = state.meals[iso];
  const saved = (state.sessions || []).some((session) => session.date === iso && session.makeupFor && sessionCounts(session));
  return mealsKind(iso, Boolean(log?.asTraining), saved);
}

function onClick(event) {
  const tab = event.target.closest("[data-tab]");
  if (tab) {
    ui.tab = tab.dataset.tab;
    ui.viewDate = null;
    closeMine();
    ui.note = "";
    render(true);
    return;
  }
  const step = event.target.closest("[data-step]");
  if (step) {
    nudge(step);
    return;
  }
  const action = event.target.closest("[data-action]");
  if (!action) {
    const link = event.target.closest("[data-eslabon]");
    if (link) pickEslabon(link);
    const combo = event.target.closest("[data-combo]");
    if (combo) pickCombo(combo);
    return;
  }
  const name = action.dataset.action;
  if (name === "toggle-routine") toggleRoutine();
  else if (name === "start-makeup") {
    ui.makeup = true;
    ui.makeupDismissed = false;
    ui.makeupLetter = null;
    ui.letter = null;
    ui.letterDate = null;
    ui.editSet = null;
    ui.exercise = 0;
    ui.note = "";
    render(true);
  } else if (name === "leave-makeup") {
    ui.makeup = false;
    ui.makeupDismissed = true;
    ui.makeupLetter = null;
    ui.letter = null;
    ui.letterDate = null;
    ui.editSet = null;
    ui.exercise = 0;
    ui.note = "";
    render(true);
  }
  else if (name === "confirm-set") confirmSet();
  else if (name === "corregir") corregir(Number(action.dataset.index));
  else if (name === "goto") {
    ui.exercise = Number(action.dataset.index);
    ui.editSet = null;
    render();
  } else if (name === "skip-rest") {
    ui.restUntil = 0;
    render();
  }   else if (name === "skip-meal") skipMeal(action.dataset.meal);
  else if (name === "unskip") unskip(action.dataset.meal);
  else if (name === "log-plate") logPlate();
  else if (name === "remove-plate") removePlate(Number(action.dataset.index));
  else if (name === "extra") toggleExtra(action.dataset.id);
  else if (name === "tennis") toggleTennis();
  else if (name === "adjust") {
    ui.adjust = ui.adjust === action.dataset.target ? null : action.dataset.target;
    render(false);
  } else if (name === "grams") nudgeGrams(action.dataset.target, Number(action.dataset.delta));
  else if (name === "mine-new") {
    const same = ui.mine.slot === action.dataset.slot && ui.mine.form && !ui.mine.editingId;
    closeMine();
    if (!same) ui.mine = blankMine({ slot: action.dataset.slot, form: true });
    render(false);
  } else if (name === "mine-pick") {
    const same = ui.mine.slot === action.dataset.slot && ui.mine.itemId === action.dataset.id;
    closeMine();
    if (!same) ui.mine = blankMine({ slot: action.dataset.slot, itemId: action.dataset.id });
    render(false);
  } else if (name === "mine-edit") {
    const slot = action.dataset.slot;
    const id = action.dataset.id;
    const same = ui.mine.slot === slot && ui.mine.editingId === id;
    closeMine();
    if (!same) openMineEdit(slot, id);
    render(false);
  } else if (name === "mine-qty") logMine(Number(action.dataset.qty));
  else if (name === "mine-more") {
    ui.mine.more = true;
    ui.mine.qty = 5;
    render(false);
  } else if (name === "mine-step") {
    ui.mine.qty = Math.min(99, Math.max(1, ui.mine.qty + Number(action.dataset.delta)));
    render(false);
  } else if (name === "mine-save") saveMine();
  else if (name === "mine-delete") {
    ui.mine.draft = readMineDraft();
    ui.mine.confirmDelete = true;
    render(false);
  } else if (name === "mine-delete-no") {
    ui.mine.draft = readMineDraft();
    ui.mine.confirmDelete = false;
    render(false);
  } else if (name === "mine-delete-yes") deleteMine();
  else if (name === "remove-custom") removeCustom(action.dataset.slot, Number(action.dataset.index));
  else if (name === "day-prev") goDay(addDays(mealsIso(), -1));
  else if (name === "day-next") goDay(addDays(mealsIso(), 1));
  else if (name === "go-today") goDay(null);
  else if (name === "creatina") toggleCreatina();
  else if (name === "scoop") toggleScoop();
  else if (name === "scale") setScale(action);
  else if (name === "colacion") addColacion(action.dataset.id);
  else if (name === "colacion-libre") addLibreColacion();
  else if (name === "remove-colacion") removeColacion(Number(action.dataset.index));
  else if (name === "prog") {
    ui.prog = action.dataset.id;
    render();
  } else if (name === "save-weight") saveWeight();
  else if (name === "export") exportJson();
  else if (name === "import") document.getElementById("import-file").click();
}

function onChange(event) {
  if (event.target.dataset.gramsTarget != null) {
    const g = clampGrams(parseNum(event.target.value));
    if (g != null) setGrams(event.target.dataset.gramsTarget, g);
    else render(false);
    return;
  }
  if (event.target.id === "scoop-kcal" || event.target.id === "scoop-p" || event.target.id === "scoop-g") {
    const kcal = parseNum(document.getElementById("scoop-kcal")?.value);
    const protein = parseNum(document.getElementById("scoop-p")?.value);
    const powder = parseNum(document.getElementById("scoop-g")?.value);
    state.scoopBrand = {};
    if (Number.isFinite(kcal)) state.scoopBrand.kcal = kcal;
    if (Number.isFinite(protein)) state.scoopBrand.protein_g = protein;
    if (Number.isFinite(powder)) state.scoopBrand.powder_g = powder;
    save();
    render(false);
  }
  if (event.target.id === "plan-start") {
    state.planStart = event.target.value || PLAN_START;
    save();
    render();
  }
  if (event.target.id === "import-file") importFile(event.target.files[0]);
}

function nudge(button) {
  const field = button.dataset.step;
  const input = button.parentElement.querySelector("input");
  const current = parseNum(input.value);
  const base = Number.isFinite(current) ? current : 0;
  const delta = Number(button.dataset.delta);
  const next = Math.max(0, Math.round((base + delta) * 10) / 10);
  input.value = field === "kg" ? fmtKg(next) : String(Math.round(next));
}

function toggleRoutine() {
  const iso = today();
  const current = currentRoutine(iso);
  if (!current) return;
  const next = current.id === "A" ? "B" : "A";
  ui.letterDate = iso;
  ui.letter = next;
  ui.makeupLetter = next;
  const session = state.sessions.find((s) => s.date === iso);
  if (session) session.routine = next;
  ui.exercise = 0;
  ui.editSet = null;
  save();
  render();
}

function confirmSet() {
  const iso = today();
  const routine = currentRoutine(iso);
  if (!routine) return;
  const ex = routine.exercises[ui.exercise];
  const box = document.querySelector("[data-current-set]");
  if (!box || !ex) return;
  const reps = parseNum(box.querySelector("[data-field=reps]").value);
  const kgInput = box.querySelector("[data-field=kg]");
  const kg = kgInput ? parseNum(kgInput.value) : null;
  const problem = checkSet(ex, kg, reps);
  if (problem) {
    ui.note = problem;
    render();
    return;
  }
  ui.note = "";
  const make = !ui.makeupDismissed ? activeMakeup(iso) : null;
  let session = state.sessions.find((s) => s.date === iso);
  if (!session) {
    session = { date: iso, routine: routine.id, exercises: {} };
    if (make) session.makeupFor = make.date;
    upsertSession(state, session);
  }
  session.routine = routine.id;
  if (!session.exercises[ex.id]) session.exercises[ex.id] = { sets: [] };
  const sets = session.exercises[ex.id].sets;
  const entry = ex.metric === "sec" ? { reps } : { kg, reps };
  if (Number.isInteger(ui.editSet) && sets[ui.editSet]) {
    sets[ui.editSet] = entry;
    ui.editSet = null;
    save();
    render();
    return;
  }
  if (sets.length < ex.sets) {
    sets.push(entry);
    noteSetTime(session);
  }
  const next = firstGap(session, routine);
  const finishedAll = next == null;
  if (!finishedAll) {
    ui.restUntil = Date.now() + ex.restSec * 1000;
    restGone = false;
    if (sets.length >= ex.sets) ui.exercise = next;
  } else ui.restUntil = 0;
  save();
  render();
}

function firstGap(session, routine) {
  for (let i = 0; i < routine.exercises.length; i++) {
    const ex = routine.exercises[i];
    const n = session?.exercises?.[ex.id]?.sets?.length || 0;
    if (n < ex.sets) return i;
  }
  return null;
}

function corregir(index) {
  ui.editSet = index;
  ui.note = "";
  render();
}

function skipMeal(meal) {
  const day = ensureMeals(state, mealsIso());
  day[meal].skipped = true;
  day[meal].combo = null;
  day[meal].items = [];
  day[meal].custom = [];
  save();
  render();
}

function unskip(meal) {
  const day = ensureMeals(state, mealsIso());
  day[meal].skipped = false;
  const other = meal === "almuerzo" ? "cena" : meal === "cena" ? "almuerzo" : null;
  if (other) day[other].protein2 = null;
  save();
  render();
}

function pickCombo(node) {
  const day = ensureMeals(state, mealsIso());
  const meal = node.dataset.meal;
  const id = node.dataset.combo;
  const entry = day[meal];
  entry.skipped = false;
  entry.combo = null;
  const items = Array.isArray(entry.items) ? entry.items : [];
  entry.items = items.includes(id) ? items.filter((item) => item !== id) : [...items, id];
  save();
  render();
}

function toggleScoop() {
  const day = ensureMeals(state, mealsIso());
  day.scoop = !day.scoop;
  save();
  render(false);
}

function setScale(action) {
  const scale = normalizeScale(action.dataset.scale);
  const target = action.dataset.target;
  if (target === "plato") {
    ui.draft.scale = scale;
    render(false);
    return;
  }
  const day = ensureMeals(state, mealsIso());
  if (target === "desayuno" || target === "merienda") day[target].scale = scale;
  else if (target === "colacion") {
    const item = day.colaciones[Number(action.dataset.index)];
    if (item) item.scale = scale;
  }
  save();
  render(false);
}

function addColacion(id) {
  if (!id || id === "libre") return;
  const day = ensureMeals(state, mealsIso());
  day.colaciones.push({ id, scale: 1 });
  save();
  render(false);
}

function addLibreColacion() {
  const name = document.getElementById("colacion-nombre")?.value?.trim();
  if (!name) {
    ui.note = "Poné qué comiste.";
    render(false);
    return;
  }
  const got = checkLibre(document.getElementById("colacion-kcal")?.value, document.getElementById("colacion-p")?.value);
  if (!got.ok) {
    ui.note = got.message;
    render(false);
    return;
  }
  const day = ensureMeals(state, mealsIso());
  day.colaciones.push({
    kind: "libre",
    name,
    kcal: got.kcal,
    p: got.p,
    scale: 1,
  });
  ui.note = "";
  save();
  render(false);
}

function newItemId() {
  return "mi-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
}

function saveMine() {
  const draft = readMineDraft();
  draft.name = draft.name.trim();
  draft.unit = draft.unit.trim();
  ui.mine.draft = draft;
  if (!draft.name) {
    ui.mine.error = "Poné cómo se llama.";
    ui.mine.confirmDelete = false;
    render(false);
    return;
  }
  const editingId = ui.mine.editingId;
  if (!editingId) draft.id = newItemId();
  const { items, item, error } = saveMyItem(state.myItems, draft, editingId);
  if (!item) {
    ui.mine.error = error || "No encontré ese ítem.";
    render(false);
    return;
  }
  state.myItems = items;
  const slot = ui.mine.slot;
  closeMine();
  if (!editingId) ui.mine = blankMine({ slot, itemId: item.id });
  save();
  render(false);
}

function deleteMine() {
  const id = ui.mine.editingId;
  if (!id) return;
  state.myItems = deleteMyItem(state.myItems, id);
  closeMine();
  save();
  render(false);
}

function logMine(qty) {
  const item = (state.myItems || []).find((row) => row.id === ui.mine.itemId);
  const slot = ui.mine.slot;
  if (!item || !slot || !(qty > 0)) return;
  const day = ensureMeals(state, mealsIso());
  const entry = { itemId: item.id, name: item.name, unit: item.unit, kcal: item.kcal, p: item.p, qty };
  if (slot === "colacion") day.colaciones.push({ ...entry, kind: "mio", scale: 1 });
  else {
    day[slot].skipped = false;
    day[slot].custom.push(entry);
  }
  item.lastUsed = Date.now();
  closeMine();
  save();
  render(false);
}

function removeCustom(slot, index) {
  const day = ensureMeals(state, mealsIso());
  day[slot]?.custom.splice(index, 1);
  save();
  render(false);
}

function removeColacion(index) {
  const day = ensureMeals(state, mealsIso());
  day.colaciones.splice(index, 1);
  save();
  render(false);
}

function plateAt(target) {
  if (target === "draft") return ui.draft;
  return ensureMeals(state, mealsIso()).platos[Number(target)] || null;
}

function setGrams(target, value) {
  const plate = plateAt(target);
  const g = clampGrams(value);
  if (!plate || g == null) return;
  plate.grams = { proteina: g };
  if (target !== "draft") save();
  render(false);
}

function nudgeGrams(target, delta) {
  const plate = plateAt(target);
  if (!plate) return;
  const current = Math.round(plateTotals(plate, data, kindOf()).grams || 0);
  setGrams(target, current + delta);
}

function pickEslabon(node) {
  const group = node.dataset.eslabon;
  const id = node.dataset.id;
  const wasHalf = plateTotals(ui.draft, data, kindOf()).half;
  if (group === "extra") ui.draft.extra = id;
  else ui.draft[group] = ui.draft[group] === id ? null : id;
  // otra proteína, o lentejas que cambian la base de la carne: los gramos propios ya no valen
  if (group === "proteina" || plateTotals(ui.draft, data, kindOf()).half !== wasHalf) delete ui.draft.grams;
  render(false);
}

function logPlate() {
  const day = ensureMeals(state, mealsIso());
  const totals = plateTotals(ui.draft, data, kindOf());
  if (!totals.ready) {
    ui.note = "Elegí una opción de cada eslabón.";
    render(false);
    return;
  }
  if (lentilConflict(day.platos, ui.draft)) {
    ui.note = data.rules.lentejas_not_both_meals;
    render(false);
    return;
  }
  ui.note = "";
  day.platos.push({ ...ui.draft, ...(ui.draft.grams ? { grams: { ...ui.draft.grams } } : {}) });
  ui.draft = blankPlate();
  ui.adjust = null;
  save();
  render(false);
}

function toggleCreatina() {
  const day = ensureMeals(state, mealsIso());
  day.creatina = !day.creatina;
  save();
  render(false);
}

function removePlate(index) {
  const day = ensureMeals(state, mealsIso());
  day.platos.splice(index, 1);
  ui.adjust = null;
  save();
  render(false);
}

function toggleExtra(id) {
  const day = ensureMeals(state, mealsIso());
  day.extras = day.extras.includes(id) ? day.extras.filter((x) => x !== id) : [...day.extras, id];
  save();
  render();
}

function toggleTennis() {
  const day = ensureMeals(state, mealsIso());
  day.asTraining = !day.asTraining;
  save();
  render();
}

function saveWeight() {
  const body = checkBody(document.getElementById("weight-input")?.value);
  const waist = checkWaist(document.getElementById("waist-input")?.value);
  if (!body.ok) {
    ui.note = body.message;
    render();
    return;
  }
  ui.note = waist.ok ? "" : waist.message;
  ui.waistDraft = waist.ok ? null : document.getElementById("waist-input")?.value ?? "";
  const week = weekStart(today());
  const row = { week, kg: body.n, date: today() };
  if (waist.ok && waist.n != null) row.waist = waist.n;
  else if (!waist.ok) {
    const prev = state.weights.find((item) => item.week === week);
    if (prev?.waist != null) row.waist = prev.waist;
  }
  const idx = state.weights.findIndex((w) => w.week === week);
  if (idx >= 0) state.weights[idx] = row;
  else state.weights.push(row);
  save();
  render();
}

function exportJson() {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "coach-entreno.json";
  a.click();
  URL.revokeObjectURL(url);
}

async function importFile(file) {
  if (!file) return;
  try {
    const raw = JSON.parse(await file.text());
    const { migrate } = await import("./storage.js");
    state = migrate(raw);
    save();
    ui.note = "Datos importados.";
  } catch {
    ui.note = "Ese archivo no se pudo leer.";
  }
  render();
}

function render(resetScroll = false) {
  const scroller = app.querySelector(".comidas-body") || app;
  const y = resetScroll ? 0 : scroller.scrollTop;
  const open = [...app.querySelectorAll("details[open]")].map((node) => node.querySelector("summary")?.textContent || "");
  const focusId = document.activeElement?.id || "";
  const selection = document.activeElement && "selectionStart" in document.activeElement
    ? [document.activeElement.selectionStart, document.activeElement.selectionEnd]
    : null;
  const tab = ui.tab;
  app.classList.toggle("is-past", tab === "comidas" && Boolean(ui.viewDate));
  app.classList.toggle("is-meals", tab === "comidas");
  document.querySelectorAll("[data-tab]").forEach((button) => {
    button.setAttribute("aria-current", button.dataset.tab === tab ? "page" : "false");
  });
  if (tab === "hoy") app.innerHTML = renderHoy();
  else if (tab === "comidas") app.innerHTML = renderComidas();
  else if (tab === "progreso") app.innerHTML = renderProgreso();
  else if (tab === "constancia") app.innerHTML = renderConstancia();
  else app.innerHTML = renderPlan();
  for (const node of app.querySelectorAll("details")) {
    const label = node.querySelector("summary")?.textContent || "";
    if (open.includes(label)) node.open = true;
  }
  if (focusId) {
    const field = document.getElementById(focusId);
    if (field) {
      field.focus();
      if (selection && field.setSelectionRange) {
        try { field.setSelectionRange(selection[0], selection[1]); } catch { /* input type */ }
      }
    }
  }
  (app.querySelector(".comidas-body") || app).scrollTop = y;
}

function restBar() {
  const left = Math.ceil((ui.restUntil - Date.now()) / 1000);
  if (left <= 0) return "";
  return `<div id="rest"><strong>Descanso <span id="rest-count">${formatClock(left)}</span></strong><button type="button" class="text-btn" data-action="skip-rest">Saltar</button></div>`;
}

function formatClock(seconds) {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

function renderHoy() {
  const iso = today();
  const routine = currentRoutine(iso);
  const head = `<div class="head"><h1>${esc(formatDay(iso))}</h1></div>${weekStrip(iso, 1)}`;
  if (!routine) {
    const next = nextTraining(iso, state.planStart || PLAN_START);
    const info = streakInfo(state, iso);
    const warn = !info.empty && info.missedInARow >= 1 ? `<p class="banner">${info.missedInARow >= 2 ? "Van dos seguidos." : "Faltaste uno."} ${esc(PHRASES.neverTwo)}</p>` : "";
    const pending = pendingMakeup(state, iso);
    const button = pending
      ? `<button type="button" class="go" data-action="start-makeup">Hacer la rutina pendiente (${esc(pending.routine)})</button>`
      : "";
    return `${head}${warn}<section class="card"><h2>Hoy descansás</h2><p>El próximo: ${esc(formatDay(next.date))}, rutina ${esc(next.routine)}.</p>${button}</section>`;
  }
  const session = state.sessions.find((s) => s.date === iso);
  const started = sessionCounts(session);
  if (ui.exercise >= routine.exercises.length) ui.exercise = 0;
  const ex = routine.exercises[ui.exercise];
  const sets = session?.exercises?.[ex.id]?.sets || [];
  const allDone = firstGap(session, routine) == null && started;
  const dots = routine.exercises
    .map((item, index) => {
      const n = session?.exercises?.[item.id]?.sets?.length || 0;
      const cls = n >= item.sets ? "done" : "";
      return `<button type="button" class="${cls}" data-action="goto" data-index="${index}" aria-current="${index === ui.exercise}" aria-label="${esc(item.name)}">${index + 1}</button>`;
    })
    .join("");
  const doneRows = sets
    .map((set, index) => {
      const label = ex.metric === "sec" ? `${fmtNum(set.reps)} s` : `${fmtKg(set.kg)} ${kgUnit(ex)} × ${fmtNum(set.reps)}`;
      return `<div class="done-set"><span>Serie ${index + 1} · ${label}</span><button type="button" class="text-btn" data-action="corregir" data-index="${index}">Corregir</button></div>`;
    })
    .join("");
  const editing = Number.isInteger(ui.editSet) && sets[ui.editSet];
  const editorIndex = editing ? ui.editSet : sets.length;
  const showEditor = Boolean(editing) || editorIndex < ex.sets;
  const work = lastWork(state.sessions, ex.id, iso);
  const load = editing
    ? { kg: sets[ui.editSet].kg, reps: sets[ui.editSet].reps, bumped: false, addKg: 0 }
    : baseLoad(ex, work?.sets, editorIndex);
  const kgValue = load.kg != null ? fmtKg(load.kg) : "";
  const repsValue = load.reps != null ? fmtNum(load.reps) : "";
  const weightPad = ex.metric === "sec"
    ? ""
    : `<label class="pad${load.bumped ? " is-bump" : ""}"><span${load.bumped ? " data-suggestion" : ""}>${ex.dumbbell ? "Peso (kg c/u)" : "Peso"}${load.bumped ? ` · +${fmtKg(load.addKg)} ${kgUnit(ex)}` : ""}</span><div class="pad-row wide">
        <button type="button" class="step" data-step="kg" data-delta="-5" aria-label="Bajar 5 kilos">−5</button>
        <button type="button" class="step" data-step="kg" data-delta="-2.5" aria-label="Bajar 2,5 kilos">−2,5</button>
        <input data-field="kg" inputmode="decimal" enterkeyhint="done" value="${esc(kgValue)}" autocomplete="off">
        <button type="button" class="step" data-step="kg" data-delta="2.5" aria-label="Subir 2,5 kilos">+2,5</button>
        <button type="button" class="step" data-step="kg" data-delta="5" aria-label="Subir 5 kilos">+5</button>
      </div></label>`;
  const repDelta = ex.metric === "sec" ? 5 : 1;
  const editor = showEditor
    ? `<div data-current-set>
        <p><strong>Serie ${editorIndex + 1} de ${ex.sets}</strong></p>
        <div class="pads">
          ${weightPad}
          <label class="pad"><span>${ex.metric === "sec" ? "Segundos" : "Reps"}</span><div class="pad-row">
            <button type="button" class="step mark" data-step="reps" data-delta="-${repDelta}" aria-label="Bajar ${repDelta}">−</button>
            <input data-field="reps" inputmode="numeric" enterkeyhint="done" value="${esc(repsValue)}" autocomplete="off">
            <button type="button" class="step mark" data-step="reps" data-delta="${repDelta}" aria-label="Subir ${repDelta}">+</button>
          </div></label>
        </div>
        <button type="button" class="go" data-action="confirm-set">Listo</button>
        ${ui.note ? `<p class="error">${esc(ui.note)}</p>` : ""}
      </div>`
    : `<p><strong>Ejercicio listo.</strong></p>`;
  const minutes = allDone ? sessionMinutes(session) : null;
  const finished = allDone ? `<p class="done-line">Sesión anotada.${minutes ? ` ${minutes} min` : ""}</p>` : "";
  const warm = ui.exercise === 0 && !started ? `<p class="small">Calor: 10 min de bici.</p>` : "";
  const how = fold("Cómo se hace", `<ul class="cues">${ex.cues.map((cue) => `<li>${esc(cue)}</li>`).join("")}</ul>`);
  const lastLine = work ? `<p class="last">${esc(lastSummary(ex, work))}</p>` : `<p class="last">Primera vez.</p>`;
  const leave = activeMakeup(iso) && !ui.makeupDismissed
    ? `<button type="button" class="text-btn" data-action="leave-makeup">Hoy no, volver</button>`
    : "";
  const rules = `<p class="rule-line">${esc(PHRASES.neverTwo)} Si cerrás el rango, subís el peso. Si no se mueve en 3 sesiones, bajá 10%.</p>`;
  return `${restBar()}${head}
    <div class="row"><strong>Rutina ${esc(routine.id)}</strong>
      <button type="button" class="text-btn" data-action="toggle-routine">Cambiar a ${routine.id === "A" ? "B" : "A"}</button>
    </div>
    ${leave}
    ${rules}
    <div class="dots">${dots}</div>
    ${finished}
    <section class="card" data-current-exercise="${esc(ex.id)}" data-sets="${ex.sets}" data-metric="${ex.metric || "reps"}" data-rep-max="${ex.repMax}">
      <div class="figure">${drawing(ex.id)}</div>
      <h2>${esc(ex.name)}</h2>
      <p class="rx"><b>${esc(prescription(ex))}</b> · ${ex.restSec} s</p>
      ${warm}
      ${how}
      ${lastLine}
      ${doneRows}
      ${editor}
    </section>`;
}

const SHORT_DAYS = ["dom", "lun", "mar", "mié", "jue", "vie", "sáb"];

function shortWhen(iso) {
  const [, month, day] = iso.split("-").map(Number);
  return `${SHORT_DAYS[weekday(iso)]} ${day}/${month}`;
}

function kgUnit(ex) {
  return ex?.dumbbell ? "kg c/u" : "kg";
}

function lastSummary(ex, work) {
  const when = shortWhen(work.date);
  const sets = work.sets;
  const unit = kgUnit(ex);
  if (ex.metric === "sec") return `Última vez (${when}): ${sets.map((set) => set.reps).join("/")} s`;
  const same = sets.every((set) => set.kg === sets[0].kg);
  if (same) return `Última vez (${when}): ${fmtKg(sets[0].kg)} ${unit} · ${sets.map((set) => set.reps).join("/")}`;
  return `Última vez (${when}): ${sets.map((set) => `${fmtKg(set.kg)} ${unit}×${set.reps}`).join(" · ")}`;
}

function visibleCopy(text) {
  return String(text ?? "").trim();
}

function scaleRow(current, target, index) {
  const indexAttr = index == null ? "" : ` data-index="${index}"`;
  const buttons = [
    [0.5, "½", "Media porción"],
    [0.75, "¾", "Tres cuartos"],
    [1, "Normal", "Porción normal"],
    [1.5, "Más", "Porción y media"],
  ]
    .map(
      ([value, label, name]) =>
        `<button type="button" class="scale" data-action="scale" data-target="${target}" data-scale="${value}"${indexAttr} aria-pressed="${normalizeScale(current) === value}" aria-label="${name}">${label}</button>`,
    )
    .join("");
  return `<div class="scales" role="group" aria-label="Porción">${buttons}</div>`;
}

function optionChip(group, option, pressed, portion) {
  const amount = portion || option;
  return `<button type="button" class="chip" data-eslabon="${esc(group)}" data-id="${esc(option.id)}" aria-pressed="${pressed}">
    <b>${esc(option.name)}</b>
    <small>${esc(amount.porcion || "")}</small>
  </button>`;
}

function fold(summary, inner) {
  if (!inner) return "";
  return `<details class="fold"><summary>${summary}</summary><div class="fold-body">${inner}</div></details>`;
}

function slicePath(start, end, r = 76, cx = 100, cy = 100) {
  const point = (deg) => {
    const a = ((deg - 90) * Math.PI) / 180;
    return [cx + r * Math.cos(a), cy + r * Math.sin(a)];
  };
  const [x1, y1] = point(start);
  const [x2, y2] = point(end);
  const large = end - start > 180 ? 1 : 0;
  return `M ${cx} ${cy} L ${x1.toFixed(1)} ${y1.toFixed(1)} A ${r} ${r} 0 ${large} 1 ${x2.toFixed(1)} ${y2.toFixed(1)} Z`;
}

function weekStrip(anchor, weeks) {
  const start = state.planStart || PLAN_START;
  const monday = weekStart(anchor);
  const names = ["L", "M", "X", "J", "V", "S"];
  const rows = [];
  for (let w = 0; w < weeks; w++) {
    const cells = [];
    for (let i = 0; i < 6; i++) {
      const iso = addDays(monday, w * 7 + i);
      const wd = weekday(iso);
      const routine = wd === 6 ? null : routineIdFor(iso, start);
      const mark = wd === 6 ? "libre" : routine || "";
      const cls = ["slot", wd === 6 ? "is-free" : routine ? `is-${routine}` : "is-off", iso === anchor ? "is-today" : ""]
        .filter(Boolean)
        .join(" ");
      cells.push(`<div class="${cls}"><span>${names[i]}</span><b>${mark || "·"}</b></div>`);
    }
    rows.push(`<div class="cal">${cells.join("")}</div>`);
  }
  const label = weeks > 1 ? "Semanas A-B-A y B-A-B. Sábado libre." : "Esta semana. Sábado libre.";
  return `<div class="cals" role="img" aria-label="${label}">${rows.join("")}</div>`;
}

function ladder() {
  const upper = EXERCISES["press-pecho"].increment;
  const legs = EXERCISES.prensa.increment;
  return `<div class="ladder" role="img" aria-label="De 8 a 12 repeticiones, después subís ${fmtKg(upper)} kg arriba o ${fmtKg(legs)} kg en piernas">
    <div class="ladder-range"><span>8</span><svg viewBox="0 0 72 16" aria-hidden="true"><line x1="2" y1="8" x2="58" y2="8" stroke="currentColor" stroke-width="2.4"/><polyline points="50,3 62,8 50,13" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"/></svg><span>12</span></div>
    <div class="jumps"><span class="jump"><b>+${fmtKg(upper)} kg</b> arriba</span><span class="jump"><b>+${fmtKg(legs)} kg</b> piernas</span></div>
  </div>`;
}

function ring(value, max, id, caption) {
  const r = 26;
  const c = 2 * Math.PI * r;
  const pct = Math.max(0, Math.min(1, max ? value / max : 0));
  const dash = (pct * c).toFixed(1);
  const arc = pct > 0 ? `<circle class="ring-val" cx="32" cy="32" r="${r}" stroke-dasharray="${dash} ${c.toFixed(1)}" transform="rotate(-90 32 32)"/>` : "";
  return `<div class="ring"><svg viewBox="0 0 64 64" aria-hidden="true"><circle class="ring-track" cx="32" cy="32" r="${r}"/>${arc}</svg><div><strong id="${id}">${caption}</strong></div></div>`;
}

function plateSvg(draft) {
  const cuts = [
    ["proteina", "seg-pro", 2, 124],
    ["carbohidrato", "seg-carb", 128, 220],
    ["verdura", "seg-veg", 224, 312],
    ["extra", "seg-fat", 316, 356],
  ];
  const paths = cuts
    .map(([id, cls, a, b]) => `<path class="seg ${cls}${draft[id] ? " on" : ""}" d="${slicePath(a, b)}"/>`)
    .join("");
  const key = cuts
    .map(([id]) => {
      const group = eslabon(data, id);
      const picked = group.options.find((item) => item.id === draft[id]);
      return `<li class="${picked ? "on" : ""}"><i class="swatch seg-${id === "proteina" ? "pro" : id === "carbohidrato" ? "carb" : id === "verdura" ? "veg" : "fat"}"></i>${esc(picked?.name || group.label)}</li>`;
    })
    .join("");
  return `<div class="plate-wrap"><svg class="plate-svg" viewBox="0 0 200 200" role="img" aria-label="Plato: proteína, carbohidrato, verdura y aceite">${paths}<circle class="plate-core" cx="100" cy="100" r="34"/></svg><ul class="plate-key">${key}</ul></div>`;
}

function toggleRow(id, action, on, title, detail) {
  return `<button type="button" class="toggle" id="${id}" data-action="${action}" role="switch" aria-checked="${on ? "true" : "false"}">
    <span class="toggle-text"><b>${title}</b>${detail ? `<small>${detail}</small>` : ""}</span>
    <span class="toggle-state"><span class="toggle-word">${on ? "Sí" : "No"}</span><i class="switch" aria-hidden="true"></i></span>
  </button>`;
}

function renderHoyCard(day, iso) {
  const creatina = data.suplementos.creatina;
  const scoop = scoopOf(data, state.scoopBrand);
  const brand = state.scoopBrand || {};
  const marca = `<label class="field">Polvo (g)<input id="scoop-g" inputmode="decimal" value="${esc(brand.powder_g ?? scoop.powder_g)}"></label>
    <label class="field">kcal<input id="scoop-kcal" inputmode="decimal" value="${esc(brand.kcal ?? scoop.kcal)}"></label>
    <label class="field">Proteína (g)<input id="scoop-p" inputmode="decimal" value="${esc(brand.protein_g ?? scoop.p)}"></label>
    <p class="small">${esc(data.suplementos.scoop.note)}</p>`;
  return `<section class="card" id="creatina">
    <h2>Hoy</h2>
    <div class="toggle-list">
      ${toggleRow("creatina-check", "creatina", day.creatina, "Creatina", `${creatina.recommended_g} g`)}
      ${toggleRow("scoop-check", "scoop", day.scoop, "Scoop de proteína", `${fmtNum(scoop.powder_g)} g · ${fmtInt(scoop.kcal)} kcal · ${fmtNum(scoop.p)} g`)}
      ${toggleRow("tennis-check", "tennis", day.asTraining, "Tenis o pádel", "")}
    </div>
    ${fold("Marca del scoop", marca)}
  </section>`;
}

function dayNav(iso) {
  const isToday = iso === today();
  const prevOk = iso > (state.planStart || PLAN_START);
  const nextOk = iso < today();
  const bar = isToday
    ? ""
    : `<div class="pastbar"><strong>No es hoy</strong><button type="button" class="chip" data-action="go-today">Volver a hoy</button></div>`;
  return `<div class="daynav">
    <button type="button" data-action="day-prev" aria-label="Día anterior"${prevOk ? "" : " disabled"}>‹</button>
    <h1>${esc(formatDay(iso))}</h1>
    <button type="button" data-action="day-next" aria-label="Día siguiente"${nextOk ? "" : " disabled"}>›</button>
  </div>${bar}`;
}

function renderComidas() {
  if (!data) return `<h1>Comidas</h1><p class="error">No pude cargar las comidas. Recargá la página.</p>`;
  const iso = mealsIso();
  const kind = kindOf(iso);
  const day = state.meals[iso] ? ensureMeals(state, iso) : blankMeals();
  if (kind === "free") return `<div class="comidas-frame"><div class="comidas-body">${renderFreeDay(day)}</div></div>`;
  const totals = mealTotals(day, data, kind, state.scoopBrand);
  const target = targetsFor(kind, data);
  const label = kind === "training" ? "Porciones de entreno" : "Porciones de descanso";
  return `<div class="comidas-frame">
    <p class="totals-bar">Prot <span id="total-protein">${fmtNum(totals.p)} / ${target.protein} g</span> · <span id="total-kcal">${fmtInt(totals.kcal)} / ${fmtInt(target.kcal)}</span></p>
    <div class="comidas-body">
    ${dayNav(iso)}
    ${renderHoyCard(day, iso)}
    <p class="small">${esc(label)}</p>
    ${renderBuilder(kind, day)}
    ${renderLoggedPlates(day, kind)}
    ${renderComboMeal("desayuno", "Desayuno", day)}
    ${renderComboMeal("merienda", "Merienda", day)}
    ${renderColaciones(day)}
    </div></div>`;
}

function adjustControl(target, totals) {
  const open = ui.adjust === String(target);
  const summary = totals.adjusted ? `Ajustar · ${fmtNum(Math.round(totals.grams))} g` : "Ajustar";
  const toggle = `<button type="button" class="text-btn adjust-btn" data-action="adjust" data-target="${target}" aria-expanded="${open}">${summary}</button>`;
  if (!open) return `<div class="adjust">${toggle}</div>`;
  return `<div class="adjust">${toggle}
    <div class="grams-row">
      <button type="button" class="grams-btn" data-action="grams" data-target="${target}" data-delta="-${GRAMS_STEP}" aria-label="Bajar ${GRAMS_STEP} gramos">−${GRAMS_STEP}</button>
      <label class="grams-num"><input data-grams-target="${target}" inputmode="numeric" enterkeyhint="done" value="${Math.round(totals.grams)}" aria-label="Gramos de proteína" autocomplete="off"><span>g</span></label>
      <button type="button" class="grams-btn" data-action="grams" data-target="${target}" data-delta="${GRAMS_STEP}" aria-label="Subir ${GRAMS_STEP} gramos">+${GRAMS_STEP}</button>
    </div>
    <p class="small muted">Normal: ${fmtNum(totals.baseGrams)} g</p>
  </div>`;
}

function renderBuilder(kind, day) {
  const draft = ui.draft;
  const live = plateTotals(draft, data, kind);
  const blocked = lentilConflict(day.platos, draft);
  const lentil = eslabon(data, "carbohidrato").options.find((item) => item.id === "lentejas");
  const groups = eslabonList(data)
    .map((group) => {
      const chips = group.options
        .map((option) => {
          const half = group.id === "proteina" && live.half;
          const portion = portionOf(option, kind, half);
          return optionChip(group.id, option, draft[group.id] === option.id, portion);
        })
        .join("");
      const extra = "";
      const adjust = group.id === "proteina" && draft.proteina ? adjustControl("draft", live) : "";
      return `<h3 class="small">${esc(group.label)}</h3><div class="chips">${chips}</div>${adjust}${extra}`;
    })
    .join("");
  const lentilOn = draft.carbohidrato === "lentejas";
  const cookLine = lentilOn ? `<p class="cook-line" data-recipe="lentejas">Herví 20 a 25 minutos.</p>` : "";
  const halfNote = live.half ? `<p class="banner">Media porción de proteína.</p>` : "";
  const bothNote = blocked
    ? `<p class="banner" id="lentil-warn">${esc(data.rules.lentejas_not_both_meals)}</p>`
    : "";
  return `<section class="card">
    <h2>Plato</h2>
    ${plateSvg(draft)}
    ${halfNote}${bothNote}
    ${groups}
    ${cookLine}
    ${scaleRow(draft.scale, "plato")}
    <p class="plate-total" id="plate-kcal"><strong>${fmtInt(live.kcal)} kcal · <span id="plate-protein">${fmtNum(live.p)} g</span></strong></p>
    ${ui.note ? `<p class="error">${esc(ui.note)}</p>` : ""}
    <button type="button" class="go" data-action="log-plate">${blocked ? "No van dos platos de lentejas" : "Anotar plato"}</button>
  </section>`;
}

function renderLoggedPlates(day, kind) {
  if (!day.platos?.length) return "";
  const rows = day.platos
    .map((plate, index) => {
      const totals = plateTotals(plate, data, kind);
      const names = ["proteina", "carbohidrato", "verdura", "extra"]
        .map((id) => {
          const name = eslabon(data, id).options.find((item) => item.id === plate[id])?.name;
          return id === "proteina" && name && totals.adjusted ? `${name} ${fmtNum(Math.round(totals.grams))} g` : name;
        })
        .filter(Boolean)
        .join(" + ");
      return `<div class="plate-row"><div class="done-set"><span>${esc(names)} · ${fmtInt(totals.kcal)} kcal · ${fmtNum(totals.p)} g</span><button type="button" class="text-btn" data-action="remove-plate" data-index="${index}">Sacar</button></div>${adjustControl(index, totals)}</div>`;
    })
    .join("");
  return `<section class="card"><h2>Platos de hoy</h2>${rows}</section>`;
}

function customLine(entry) {
  const got = customTotals(entry);
  const est = isEstimated(entry) ? `<small class="est">estimado</small>` : "";
  return `${esc(entry.name)} · ${fmtNum(Number(entry.qty))} × ${esc(entry.unit)} · ${fmtInt(got.kcal)} kcal · ${fmtNum(got.p)} g ${est}`;
}

function itemInfo(item) {
  const bits = [esc(item.unit)];
  if (item.kcal != null) bits.push(`${fmtNum(item.kcal)} kcal`);
  if (item.p != null) bits.push(`${fmtNum(item.p)} g`);
  if (isEstimated(item)) bits.push(`<span class="est">estimado</span>`);
  return bits.join(" · ");
}

function qtyPanel(item) {
  const buttons = [1, 2, 3, 4]
    .map((n) => `<button type="button" class="qty-btn" data-action="mine-qty" data-qty="${n}">${n}</button>`)
    .join("");
  if (ui.mine.more) {
    return `<div class="qty-panel"><p class="small"><b>${esc(item.name)}</b> · ${esc(item.unit)}</p>
      <div class="qty-more">
        <button type="button" class="qty-step" data-action="mine-step" data-delta="-1" aria-label="Menos">−</button>
        <b class="qty-num" id="mine-qty-num">${ui.mine.qty}</b>
        <button type="button" class="qty-step" data-action="mine-step" data-delta="1" aria-label="Más">+</button>
      </div>
      <button type="button" class="go" data-action="mine-qty" data-qty="${ui.mine.qty}">Anotar ${ui.mine.qty}</button></div>`;
  }
  return `<div class="qty-panel"><p class="small"><b>${esc(item.name)}</b> · ${esc(qtyAsk(item.unit))}</p>
    <div class="qty-row" role="group" aria-label="Cantidad">${buttons}<button type="button" class="qty-btn" data-action="mine-more">Más</button></div></div>`;
}

function newItemForm(slot) {
  const d = ui.mine.draft || {};
  const editing = Boolean(ui.mine.editingId);
  const known = byLastUsed(state.myItems);
  const list = !editing && known.length
    ? `<div class="mine-list">${known
        .map(
          (item) => `<button type="button" data-action="mine-edit" data-slot="${slot}" data-id="${esc(item.id)}">${esc(item.name)}</button>`,
        )
        .join("")}</div>`
    : "";
  const label = (d.name || "").trim() || "este ítem";
  const actions = ui.mine.confirmDelete
    ? `<p class="error">¿Borrar ${esc(label)}?</p>
       <button type="button" class="go" data-action="mine-delete-yes">Sí, borrar</button>
       <button type="button" class="text-btn" data-action="mine-delete-no">No</button>`
    : `<button type="button" class="go" data-action="mine-save">Guardar</button>
       ${editing ? `<button type="button" class="text-btn" data-action="mine-delete">Borrar</button>` : ""}`;
  return `<div class="mine-form">
    ${list}
    <label class="field">Nombre<input id="mine-name" autocomplete="off" value="${esc(d.name || "")}"></label>
    <label class="field">Unidad<input id="mine-unit" autocomplete="off" placeholder="unidad" value="${esc(d.unit || "")}"></label>
    <div class="split">
      <label class="field">kcal por unidad<input id="mine-kcal" inputmode="decimal" autocomplete="off" placeholder="opcional" value="${esc(d.kcal || "")}"></label>
      <label class="field">Proteína (g) por unidad<input id="mine-p" inputmode="decimal" autocomplete="off" placeholder="opcional" value="${esc(d.p || "")}"></label>
    </div>
    ${ui.mine.error ? `<p class="error">${esc(ui.mine.error)}</p>` : ""}
    ${actions}
  </div>`;
}

function renderMine(slot) {
  const here = ui.mine.slot === slot;
  const chips = byLastUsed(state.myItems)
    .map(
      (item) => `<span class="mine-row"><button type="button" class="chip" data-action="mine-pick" data-slot="${slot}" data-id="${esc(item.id)}" aria-pressed="${here && ui.mine.itemId === item.id}"><b>${esc(item.name)}</b><small>${itemInfo(item)}</small></button><button type="button" class="text-btn mine-edit" data-action="mine-edit" data-slot="${slot}" data-id="${esc(item.id)}" aria-pressed="${here && ui.mine.editingId === item.id}" aria-label="Editar ${esc(item.name)}">Editar</button></span>`,
    )
    .join("");
  const item = here && ui.mine.itemId ? (state.myItems || []).find((row) => row.id === ui.mine.itemId) : null;
  const panel = item ? qtyPanel(item) : here && ui.mine.form ? newItemForm(slot) : "";
  return `<h3 class="small">Mis ítems</h3>
    <div class="chips">${chips}<button type="button" class="chip chip-new" data-action="mine-new" data-slot="${slot}" aria-pressed="${here && ui.mine.form && !ui.mine.editingId}"><b>+ Nuevo</b></button></div>
    ${panel}`;
}

function renderComboMeal(id, title, day) {
  const entry = day[id] || { items: [], skipped: false, scale: 1 };
  const selected = new Set(entry.items || []);
  if (entry.skipped) {
    return `<section class="card"><div class="row"><h2>${esc(title)}</h2><button type="button" class="text-btn" data-action="unskip" data-meal="${id}">Elegir</button></div>
      <p>Recuperá la proteína con huevo, queso o el scoop.</p>
    </section>`;
  }
  const buttons = combos(data)
    .map((combo) => {
      const on = selected.has(combo.id);
      const bits = (combo.items || []).map((item) => item.portion_label).join(" + ");
      return `<button type="button" class="combo" data-meal="${id}" data-combo="${esc(combo.id)}" aria-pressed="${on}">
        <b>${esc(combo.name)}</b>
        <span>${fmtInt(combo.kcal)} kcal · ${fmtNum(combo.protein_g)} g</span>
        ${bits ? `<span class="small">${esc(bits)}</span>` : ""}
        ${on && combo.tip ? `<span class="small">${esc(combo.tip)}</span>` : ""}
      </button>`;
    })
    .join("");
  const scale = selected.size ? scaleRow(entry.scale, id) : "";
  const mine = (entry.custom || [])
    .map(
      (item, index) => `<div class="done-set"><span>${customLine(item)}</span><button type="button" class="text-btn" data-action="remove-custom" data-slot="${id}" data-index="${index}">Sacar</button></div>`,
    )
    .join("");
  return `<section class="card" id="meal-${id}"><div class="row"><h2>${esc(title)}</h2><button type="button" class="text-btn" data-action="skip-meal" data-meal="${id}">Me la salteé</button></div>
    ${buttons}${scale}${mine}
    ${renderMine(id)}</section>`;
}

function renderColaciones(day) {
  const rows = (day.colaciones || [])
    .map((item, index) => {
      if (item.kind === "mio") {
        return `<div class="colacion"><div class="done-set"><span>${customLine(item)}</span><button type="button" class="text-btn" data-action="remove-colacion" data-index="${index}">Sacar</button></div></div>`;
      }
      const preset = item.kind === "libre" ? null : (data.colaciones || []).find((row) => row.id === item.id);
      const name = item.kind === "libre" ? item.name : preset?.name || item.id;
      const kcal = (item.kind === "libre" ? Number(item.kcal) || 0 : preset?.kcal || 0) * normalizeScale(item.scale);
      const p = (item.kind === "libre" ? Number(item.p) || 0 : preset?.protein_g || 0) * normalizeScale(item.scale);
      return `<div class="colacion">
        <div class="done-set"><span>${esc(name)} · ${fmtInt(kcal)} kcal · ${fmtNum(p)} g</span><button type="button" class="text-btn" data-action="remove-colacion" data-index="${index}">Sacar</button></div>
        ${scaleRow(item.scale, "colacion", index)}
      </div>`;
    })
    .join("");
  const presets = (data.colaciones || [])
    .map(
      (item) => `<button type="button" class="chip" data-action="colacion" data-id="${esc(item.id)}"><b>${esc(item.name)}</b><small>${esc(item.portion_label)} · ${fmtInt(item.kcal)} kcal</small></button>`,
    )
    .join("");
  return `<section class="card" id="colaciones">
    <h2>Colación</h2>
    <div class="chips">${presets}</div>
    ${renderMine("colacion")}
    ${fold(
      "A mano",
      `<label class="field">Qué<input id="colacion-nombre" autocomplete="off"></label>
       <div class="split">
         <label class="field">kcal<input id="colacion-kcal" inputmode="decimal" autocomplete="off"></label>
         <label class="field">Proteína<input id="colacion-p" inputmode="decimal" autocomplete="off"></label>
       </div>
       <button type="button" class="go" data-action="colacion-libre">Anotar colación</button>`,
    )}
    ${ui.note && ui.tab === "comidas" ? `<p class="error">${esc(ui.note)}</p>` : ""}
    ${rows}
  </section>`;
}

function renderFreeDay(day) {
  const iso = mealsIso();
  const saved = state.meals[iso] ? ensureMeals(state, iso) : day || blankMeals();
  const free = data.rules.free_day;
  return `${dayNav(iso)}
    ${weekStrip(iso, 1)}
    <p class="lead">Día libre. No pesás ni contás.</p>
    <p class="small">${esc(free.keep_one_protein_meal)}</p>
    ${renderHoyCard(saved, iso)}
    ${renderComboMeal("desayuno", "Desayuno, si querés", saved)}
    ${renderReference()}`;
}

function renderReference() {
  const rows = Object.values(data.usda_per_100g)
    .map((food) => `<tr><td>${esc(food.name)}</td><td>${fmtNum(food.kcal)}</td><td>${fmtNum(food.protein_g)}</td><td>${fmtNum(food.carbs_g)}</td><td>${fmtNum(food.fat_g)}</td></tr>`)
    .join("");
  const shop = data.shopping_week.items.map((item) => `<tr><td>${esc(item.name)}</td><td>${esc(item.buy)}</td></tr>`).join("");
  const cook = eslabonList(data)
    .flatMap((group) => group.options.filter((option) => option.cooking).map((option) => `<li><strong>${esc(option.name)}.</strong> ${esc(visibleCopy(option.cooking))}</li>`))
    .join("");
  const queso = visibleCopy(data.excluded.note);
  return `<details><summary>Reglas</summary>
      <p>${esc(visibleCopy(data.rules.skip_meal))}</p>
      <p>${esc(data.rules.lentejas_not_both_meals)} ${esc(data.assembly.almuerzo_cena.lentils_not_both_meals_note)}</p>
      <p>${esc(data.rules.tarta_pizza_empanadas)}</p>
      <p>${esc(data.rules.tennis_or_padel)}</p>
      <p>${esc(data.rules.coffee)}</p>
      <p>${esc(data.rules.other_legumes)}</p>
      <p>${esc(data.rules.protein_powder)}</p>
      ${queso ? `<p>${esc(queso)}</p>` : ""}
    </details>
    <details><summary>Cómo se cocina</summary><ul class="clean">${cook}</ul></details>
    <details><summary>Lista de compras</summary>
      <p class="small muted">${esc(visibleCopy(data.shopping_week.covers))}</p>
      <table><thead><tr><th>Alimento</th><th>Comprá</th></tr></thead><tbody>${shop}</tbody></table>
    </details>
    <details><summary>Valores por 100 g</summary>
      <p class="small muted">${esc(visibleCopy(data.source))}</p>
      <table><thead><tr><th>Alimento</th><th>kcal</th><th>P</th><th>C</th><th>G</th></tr></thead><tbody>${rows}</tbody></table>
    </details>`;
}

function lineChart(values) {
  if (values.length < 2) return `<p class="small muted">Con dos marcas aparece el gráfico.</p>`;
  const w = 320;
  const h = 120;
  const pad = 8;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const pts = values.map((value, index) => {
    const x = pad + (index * (w - pad * 2)) / (values.length - 1);
    const y = pad + (1 - (value - min) / span) * (h - pad * 2);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });
  return `<svg class="chart" viewBox="0 0 ${w} ${h}" role="img"><polyline fill="none" stroke="currentColor" stroke-width="2.5" points="${pts.join(" ")}"/></svg>`;
}

function latestSets(sessions, exerciseId) {
  const rows = (sessions || [])
    .filter((session) => session.exercises?.[exerciseId]?.sets?.length)
    .sort((a, b) => (a.date < b.date ? 1 : -1));
  return rows[0]?.exercises?.[exerciseId]?.sets || [];
}

function renderProgreso() {
  const week = weekStart(today());
  const saved = state.weights.find((row) => row.week === week);
  const trend = weightTrend(state.weights);
  const delta =
    trend.rows.length === 0
      ? "El lunes, en ayunas y después de ir al baño."
      : trend.delta == null
        ? "Quedó anotado. Con otra semana se ve para dónde va."
        : trend.delta === 0
        ? "Igual que la semana pasada."
        : trend.delta < 0
          ? `Bajaste ${fmtKg(Math.abs(trend.delta))} kg respecto de la semana pasada.`
          : `Subiste ${fmtKg(trend.delta)} kg respecto de la semana pasada.`;
  const rank = progressionRank(state.sessions);
  const rankHtml = rank.length
    ? rank
        .map((row) => {
          const unit = kgUnit(EXERCISES[row.id]);
          const change = row.delta == null ? "falta otra sesión" : `${row.delta >= 0 ? "+" : "−"}${fmtKg(Math.abs(row.delta))} ${unit} de 1RM`;
          const max = estimatedMax(latestSets(state.sessions, row.id));
          const maxLine = row.id === "plancha" || max == null ? "" : ` · Máx. estimado: ${fmtKg(max)} ${unit}`;
          return `<button type="button" class="combo" data-action="prog" data-id="${esc(row.id)}" aria-pressed="${(ui.prog || rank[0].id) === row.id}"><b>${esc(row.name)}</b><span>${esc(change)}${maxLine}</span></button>`;
        })
        .join("")
    : `<p class="muted">Todavía no hay sesiones. Cuando anotes la primera, el ranking aparece acá.</p>`;
  const selected = ui.prog || rank[0]?.id || "prensa";
  const series = exerciseSeries(state.sessions, selected);
  const weeks = weeklyMax(state.sessions, selected);
  const history = series
    .map((row) => {
      const mins = sessionMinutes((state.sessions || []).find((session) => session.date === row.date));
      const day = mins ? `${formatDay(row.date)} · ${mins} min` : formatDay(row.date);
      return `<tr><td>${esc(day)}</td><td>${fmtKg(row.best.kg)}</td><td>${row.best.reps}</td><td>${fmtKg(row.best.e)}</td></tr>`;
    })
    .join("");
  const weekRows = weeks
    .map((row) => `<tr><td>${esc(formatDay(row.week))}</td><td>${fmtKg(row.kg)}</td><td>${row.reps}</td><td>${fmtKg(row.epley)}</td></tr>`)
    .join("");
  const name = rank.find((row) => row.id === selected)?.name || "Ejercicio";
  const unit = kgUnit(EXERCISES[selected]);
  const historyBlock = `${
    weekRows
      ? `<h3 class="small">Por semana</h3><table><thead><tr><th>Semana</th><th>${unit}</th><th>reps</th><th>1RM</th></tr></thead><tbody>${weekRows}</tbody></table>`
      : ""
  }${history ? `<h3 class="small">Días</h3><table><thead><tr><th>Día</th><th>${unit}</th><th>reps</th><th>1RM</th></tr></thead><tbody>${history}</tbody></table>` : ""}`;
  return `<div class="head"><h1>Progreso</h1></div>
    ${ui.note ? `<p class="error">${esc(ui.note)}</p>` : ""}
    <section class="card">
      <h2>Peso</h2>
      <p class="small">${esc(delta)}</p>
      <div class="row weigh">
        <input id="weight-input" class="grow" inputmode="decimal" value="${saved ? esc(fmtKg(saved.kg)) : ""}" placeholder="kg" autocomplete="off" aria-label="Peso en kilos">
        <input id="waist-input" class="grow" inputmode="decimal" value="${ui.waistDraft != null ? esc(ui.waistDraft) : saved?.waist != null ? esc(fmtNum(saved.waist)) : ""}" placeholder="cintura cm" autocomplete="off" aria-label="Cintura en centímetros">
        <button type="button" class="go" data-action="save-weight">Anotar</button>
      </div>
      ${lineChart(trend.rows.map((row) => row.kg))}
    </section>
    <section class="card">
      <h2>Cargas</h2>
      ${rankHtml}
      ${fold("Por qué", "<p>1RM estimado con Epley. El que más subió, arriba.</p>")}
    </section>
    <section class="card">
      <h2>${esc(name)}</h2>
      ${lineChart(series.map((row) => row.best.e))}
      ${historyBlock ? fold("Historial", historyBlock) : `<p class="small muted">Sin cargas todavía.</p>`}
    </section>`;
}

function renderConstancia() {
  const iso = today();
  const info = streakInfo(state, iso);
  const start = state.planStart || PLAN_START;
  const all = plannedDays(start, addDays(iso, 21));
  const found = all.findIndex((day) => day >= iso);
  const idx = found < 0 ? all.length : found;
  const recent = all.slice(Math.max(0, idx - 2), Math.max(0, idx - 2) + 6);
  const letters = { 1: "L", 3: "X", 5: "V" };
  const nodes = recent
    .map((day, index) => {
      const done = info.done.has(day);
      const miss = !info.empty && day < iso && !done;
      const cls = done ? "hit" : miss ? "miss" : day === iso ? "today" : "wait";
      const link =
        index === 0
          ? ""
          : `<i class="chain-link${miss && recent[index - 1] < iso && !info.done.has(recent[index - 1]) ? " gap" : ""}"></i>`;
      return `${link}<div class="node ${cls}"><span>${letters[weekday(day)] || ""}</span></div>`;
    })
    .join("");
  const noun = info.streak === 1 ? "seguida" : "seguidas";
  const warn = info.empty
    ? "Con una sesión arranca."
    : info.missedInARow >= 2
      ? "Van dos seguidos. Hoy no se falta."
      : info.missedInARow === 1
        ? "Faltaste uno. El próximo no."
        : info.streak
          ? "Seguís en ritmo."
          : "Con una sesión arranca.";
  const count = info.empty ? "" : `<b>${info.streak}</b> ${noun}. `;
  const timed = (state.sessions || [])
    .map((session) => ({ session, mins: sessionMinutes(session) }))
    .filter((row) => row.mins)
    .slice(-4)
    .map((row) => `<p class="small">${esc(formatDay(row.session.date))} · ${row.mins} min</p>`)
    .join("");
  return `<div class="head"><h1>Constancia</h1></div>
    <p class="streak-count">${count}${esc(warn)}</p>
    <div class="chain${info.missedInARow >= 2 ? " broke" : ""}" role="img" aria-label="${info.streak} sesiones seguidas">${nodes}</div>
    ${timed}
    <p class="rule-line">${esc(PHRASES.neverTwo)}</p>
    ${fold("Por qué", `<p>${esc(PHRASES.ritual)}</p><p>${esc(PHRASES.minimum)}</p>`)}`;
}

function targetBoard() {
  const train = data.targets.kcal_training;
  const rest = data.targets.kcal_rest;
  const protein = data.targets.protein_g_day;
  const width = Math.round((rest / train) * 100);
  return `<div class="kcal-bars" role="img" aria-label="${fmtInt(train)} en entreno, ${fmtInt(rest)} en descanso, ${protein} gramos de proteína">
    <div class="kcal-row"><span>Entreno</span><div class="track"><i style="width:100%"></i></div><b>${fmtInt(train)}</b></div>
    <div class="kcal-row"><span>Descanso</span><div class="track"><i style="width:${width}%"></i></div><b>${fmtInt(rest)}</b></div>
    <p class="legend">~${protein} g proteína</p>
  </div>`;
}

function portionBoard() {
  const carbs = eslabon(data, "carbohidrato").options.filter((item) => item.portion_training_g && item.portion_rest_g);
  const rows = carbs
    .map((item) => {
      const width = Math.max(8, Math.round((item.portion_rest_g / item.portion_training_g) * 100));
      return `<div class="portion">
        <span class="portion-name">${esc(item.name)}</span>
        <span class="chip-static is-train">${esc(item.portion_training_label)}</span>
        <div class="track"><i style="width:${width}%"></i></div>
        <span class="chip-static is-rest">${esc(item.portion_rest_label)}</span>
      </div>`;
    })
    .join("");
  return `<div class="portions"><p class="legend">Entreno arriba, descanso abajo.</p>${rows}</div>`;
}

function ruleGroups() {
  const order = [];
  const groups = new Map();
  for (const rule of RULES) {
    if (!groups.has(rule.lead)) {
      order.push(rule.lead);
      groups.set(rule.lead, []);
    }
    groups.get(rule.lead).push(rule);
  }
  return order
    .map((lead) => {
      const items = groups
        .get(lead)
        .map((rule) => fold(esc(rule.title), `<p>${esc(rule.detail)}</p>`))
        .join("");
      return `<h2>${esc(lead)}</h2>${items}`;
    })
    .join("");
}

function renderPlan() {
  const iso = today();
  const steps = LOADING.map((step) => `<li>${esc(step)}</li>`).join("");
  return `<div class="head"><h1>Plan</h1></div>
    ${ui.note ? `<p class="banner">${esc(ui.note)}</p>` : ""}
    <p class="lead">Fijo 8 a 12 semanas.</p>
    ${weekStrip(iso, 2)}
    ${ladder()}
    ${data ? targetBoard() : ""}
    ${data ? portionBoard() : ""}
    ${ruleGroups()}
    ${fold("Cómo cargar", `<ul class="clean">${steps}</ul><p>Dolor agudo o en una articulación: cortá ese ejercicio y pasá al siguiente. El ardor en el músculo es normal.</p>`)}
    <p class="small">Lunes en ayunas, después del baño.</p>
    ${fold("Por qué", "<p>La cintura, cada 4 semanas, a la altura del ombligo. Ritmo: entre 0 y 0,3 kg menos por semana.</p>")}
    <section class="stack">
      <label class="field">Inicio del ciclo A-B-A<input id="plan-start" type="date" value="${esc(state.planStart || PLAN_START)}"></label>
      <div class="split">
        <button type="button" class="choice" data-action="export">Exportar</button>
        <button type="button" class="choice" data-action="import">Importar</button>
      </div>
      <input id="import-file" type="file" accept="application/json,.json" hidden>
      <p class="small muted">En este teléfono. El JSON es la copia.</p>
    </section>`;
}

function tick() {
  const label = document.getElementById("rest-count");
  if (!ui.restUntil) return;
  const left = Math.ceil((ui.restUntil - Date.now()) / 1000);
  if (left <= 0) {
    ui.restUntil = 0;
    if (!restGone) {
      restGone = true;
      const wasShowing = Boolean(document.getElementById("rest-count"));
      navigator.vibrate?.(180);
      try {
        const ctx = new AudioContext();
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.frequency.value = 880;
        gain.gain.value = 0.04;
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        osc.stop(ctx.currentTime + 0.12);
      } catch {
        /* sin audio */
      }
      if (wasShowing) render(false);
    }
    return;
  }
  if (label) label.textContent = formatClock(left);
}

document.body.addEventListener("click", onClick);
document.body.addEventListener("change", onChange);
setInterval(tick, 250);

const mealsUrl = new URL("../data/comidas.json", import.meta.url);
fetch(mealsUrl)
  .then((res) => {
    if (!res.ok) throw new Error("comidas");
    return res.json();
  })
  .then((json) => {
    data = json;
    render();
  })
  .catch(() => {
    data = null;
    render();
  });

if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register(new URL("../sw.js", import.meta.url)).catch(() => {});
}

render();
