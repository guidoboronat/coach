import { EXERCISES, PLAN_START, ROUTINES } from "./plan.js";

export function weekday(iso) {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

export function toISO(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function todayISO(now = new Date()) {
  return toISO(now);
}

export function addDays(iso, n) {
  const [y, m, d] = iso.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  dt.setUTCDate(dt.getUTCDate() + n);
  return dt.toISOString().slice(0, 10);
}

export function dayDiff(a, b) {
  const [ay, am, ad] = a.split("-").map(Number);
  const [by, bm, bd] = b.split("-").map(Number);
  return Math.round((Date.UTC(ay, am - 1, ad) - Date.UTC(by, bm - 1, bd)) / 86400000);
}

export function weekStart(iso) {
  const wd = weekday(iso);
  const back = wd === 0 ? 6 : wd - 1;
  return addDays(iso, -back);
}

const DAY_NAMES = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];
const MONTHS = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];

export function formatDay(iso) {
  const [y, m, d] = iso.split("-").map(Number);
  return `${DAY_NAMES[weekday(iso)]} ${d} ${MONTHS[m - 1]}`;
}

export function routineIdFor(iso, planStart = PLAN_START, _override) {
  const wd = weekday(iso);
  const slot = { 1: 0, 3: 1, 5: 2 }[wd];
  if (slot == null) return null;
  const diff = dayDiff(iso, planStart);
  const week = Math.max(0, Math.floor(diff / 7));
  const pattern = week % 2 === 0 ? ["A", "B", "A"] : ["B", "A", "B"];
  return pattern[slot];
}

export function routineFor(iso, planStart, override) {
  const id = routineIdFor(iso, planStart, override);
  return id ? { id, exercises: ROUTINES[id] } : null;
}

export function routineById(id) {
  if (id !== "A" && id !== "B") return null;
  return { id, exercises: ROUTINES[id] };
}

export function dayKind(iso, _data, asTraining = false) {
  const wd = weekday(iso);
  if (wd === 6) return "free";
  if (wd === 1 || wd === 3 || wd === 5 || asTraining) return "training";
  return "rest";
}

// Un descanso pasa a porciones de entreno solo si ese día tiene una recuperación guardada.
export function mealsKind(iso, asTraining = false, hasSavedMakeup = false) {
  const base = dayKind(iso, null, asTraining);
  if (base === "rest" && hasSavedMakeup) return "training";
  return base;
}

// El turno pendiente es el día de entreno más reciente, anterior a hoy, que todavía no está anotado.
// Martes y jueves miran hasta el viernes anterior. Sábado y domingo miran esta semana.
// Los días de entreno no ofrecen recuperación. El sábado sí.
export function pendingMakeup(state, today) {
  const wd = weekday(today);
  if (wd === 1 || wd === 3 || wd === 5) return null;
  const planStart = state?.planStart || PLAN_START;
  const monday = weekStart(today);
  const floorDate = wd === 0 || wd === 6 ? monday : addDays(monday, -3);
  const floor = floorDate > planStart ? floorDate : planStart;
  for (let cursor = addDays(today, -1); cursor >= floor; cursor = addDays(cursor, -1)) {
    const routine = routineIdFor(cursor, planStart);
    if (!routine) continue;
    const done = (state?.sessions || []).some((session) => sessionCounts(session) && (session.date === cursor || session.makeupFor === cursor));
    if (!done) return { date: cursor, routine };
  }
  return null;
}

export function nextTraining(iso, planStart, override) {
  for (let i = 1; i <= 7; i++) {
    const d = addDays(iso, i);
    const id = routineIdFor(d, planStart, override);
    if (id) return { date: d, routine: id };
  }
  return null;
}

export function epley(kg, reps) {
  if (!kg || !reps) return null;
  return kg * (1 + reps / 30);
}

function groupThousands(whole) {
  return String(whole).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
}

export function fmtKg(n) {
  return fmtNum(n);
}

export function fmtNum(n) {
  if (!Number.isFinite(n)) return "";
  const r = Math.round(n * 10) / 10;
  const sign = r < 0 ? "-" : "";
  const [whole, frac] = Math.abs(r).toFixed(1).split(".");
  const grouped = groupThousands(whole);
  return frac === "0" ? sign + grouped : sign + grouped + "," + frac;
}

export function fmtInt(n) {
  if (!Number.isFinite(n)) return "";
  const r = Math.round(n);
  const sign = r < 0 ? "-" : "";
  return sign + groupThousands(Math.abs(r));
}

function halfKg(kg) {
  return Math.abs(kg * 2 - Math.round(kg * 2)) < 1e-6;
}

export function checkSet(ex, kg, reps) {
  if (ex?.metric === "sec") {
    if (!Number.isInteger(reps) || reps < 5 || reps > 600) return "Los segundos van de 5 a 600.";
    return "";
  }
  if (!Number.isFinite(kg) || kg < 0.5 || kg > 400 || !halfKg(kg)) return "El peso va de 0,5 a 400 kg, de a 0,5.";
  if (!Number.isInteger(reps) || reps < 1 || reps > 100) return "Las repeticiones van de 1 a 100.";
  return "";
}

export function checkRange(value, min, max, empty, message) {
  const raw = String(value ?? "").trim();
  if (!raw) return empty;
  const n = parseNum(raw);
  if (!Number.isFinite(n) || n < min || n > max) return { ok: false, message };
  return { ok: true, n };
}

export function checkBody(value) {
  return checkRange(value, 40, 200, { ok: false, message: "Anotá el peso en kilos." }, "El peso va de 40 a 200 kg.");
}

export function checkWaist(value) {
  return checkRange(value, 50, 150, { ok: true, n: null }, "La cintura va de 50 a 150 cm.");
}

export function checkLibre(kcalRaw, pRaw) {
  const kcal = checkRange(kcalRaw, 0, 3000, { ok: true, n: 0 }, "Las kcal van de 0 a 3.000.");
  if (!kcal.ok) return kcal;
  const p = checkRange(pRaw, 0, 300, { ok: true, n: 0 }, "La proteína va de 0 a 300 g.");
  if (!p.ok) return p;
  return { ok: true, kcal: kcal.n, p: p.n };
}

// Epley solo con series de 12 o menos. Se redondea a 0,5 kg. La plancha no tiene peso.
export function estimatedMax(sets) {
  let best = null;
  for (const set of sets || []) {
    const reps = Number(set?.reps);
    const kg = Number(set?.kg);
    if (!Number.isFinite(kg) || kg <= 0 || !Number.isFinite(reps) || reps <= 0 || reps > 12) continue;
    const e = epley(kg, reps);
    if (best == null || e > best) best = e;
  }
  if (best == null) return null;
  return Math.round(best * 2) / 2;
}

export function qtyAsk(unit) {
  const raw = String(unit || "unidad").trim().toLowerCase() || "unidad";
  const feminine = /(a|as|ión|ciones|dad|tad|tud)$/i.test(raw);
  let plural = raw;
  if (!/(s|x)$/i.test(raw)) {
    if (/z$/i.test(raw)) plural = raw.slice(0, -1) + "ces";
    else if (/[aeiouáéíóú]$/i.test(raw)) plural = raw + "s";
    else plural = raw + "es";
  }
  return `¿${feminine ? "cuántas" : "cuántos"} ${plural}?`;
}

export function parseNum(value) {
  if (value == null) return NaN;
  const t = String(value).trim().replace(",", ".");
  if (!t) return NaN;
  const n = Number(t);
  return Number.isFinite(n) ? n : NaN;
}

export function prescription(ex) {
  if (ex.metric === "sec") return `${ex.sets} × ${ex.repMax} s`;
  if (ex.repMin === ex.repMax) return `${ex.sets} × ${ex.repMax}`;
  return `${ex.sets} × ${ex.repMin}-${ex.repMax}`;
}

export function suggestion(ex, lastSets) {
  if (!ex || ex.metric === "sec" || !ex.increment) return null;
  const done = (lastSets || []).filter(Boolean);
  if (done.length < ex.sets) return null;
  const hit = done.slice(0, ex.sets).every((s) => s.reps >= ex.repMax);
  if (!hit) return null;
  const top = `${ex.sets}×${ex.repMax}`;
  if (ex.dumbbell && ex.load === "legs") {
    return {
      addKg: ex.increment,
      text: `La vez pasada cerraste ${top}. Hoy sumá ${fmtKg(ex.increment)} kg en cada mancuerna (5 kg en total).`,
    };
  }
  if (ex.dumbbell) {
    return {
      addKg: ex.increment,
      text: `La vez pasada cerraste ${top}. Hoy sumá ${fmtKg(ex.increment)} kg en cada mancuerna.`,
    };
  }
  return {
    addKg: ex.increment,
    text: `La vez pasada cerraste ${top}. Hoy sumá ${fmtKg(ex.increment)} kg.`,
  };
}

export function lastSets(sessions, exerciseId, today) {
  const prev = (sessions || [])
    .filter((s) => s.date < today && s.exercises?.[exerciseId]?.sets?.some(Boolean))
    .sort((a, b) => (a.date < b.date ? 1 : -1));
  return prev[0] ? prev[0].exercises[exerciseId].sets.filter(Boolean) : null;
}

export function lastWork(sessions, exerciseId, today) {
  const prev = (sessions || [])
    .filter((s) => s.date < today && s.exercises?.[exerciseId]?.sets?.some(Boolean))
    .sort((a, b) => (a.date < b.date ? 1 : -1))[0];
  if (!prev) return null;
  return { date: prev.date, sets: prev.exercises[exerciseId].sets.filter(Boolean) };
}

// Peso para precargar la serie cuando todavía no hay historial. No cambia la progresión.
export const START_KG = {
  prensa: 40,
  "press-pecho": 15,
  remo: 20,
  hombros: 10,
  rdl: 8,
  hack: 20,
  "press-mancuernas": 8,
  jalon: 20,
  "hombros-mancuernas": 6,
  laterales: 4,
};

export function baseLoad(ex, sets, index) {
  const prev = (sets || []).filter(Boolean);
  const row = prev[index] || prev[prev.length - 1] || null;
  const hint = suggestion(ex, prev.length ? prev : null);
  if (ex.metric === "sec") {
    return { reps: row?.reps ?? ex.repMin, bumped: false, addKg: 0 };
  }
  if (row && Number.isFinite(row.kg)) {
    return {
      kg: hint ? row.kg + hint.addKg : row.kg,
      reps: row.reps,
      bumped: Boolean(hint),
      addKg: hint?.addKg || 0,
    };
  }
  const reps = ex.repMin <= 10 && ex.repMax >= 10 ? 10 : ex.repMin;
  return { kg: START_KG[ex.id] ?? 10, reps, bumped: false, addKg: 0 };
}

export function sessionCounts(session) {
  if (!session?.exercises) return false;
  return Object.values(session.exercises).some((ex) => (ex?.sets || []).some((s) => s && s.reps > 0));
}

export function loggedSetCount(session) {
  let n = 0;
  for (const ex of Object.values(session?.exercises || {})) n += (ex?.sets || []).filter(Boolean).length;
  return n;
}

// La primera serie nueva marca el inicio. Corregir una serie ya guardada no mueve el reloj.
export function noteSetTime(session, now = Date.now(), correcting = false) {
  if (!session || correcting) return session;
  if (!Number.isFinite(session.startedAt)) session.startedAt = now;
  session.finishedAt = now;
  return session;
}

export function sessionMinutes(session) {
  if (loggedSetCount(session) < 2) return null;
  const start = session?.startedAt;
  const end = session?.finishedAt;
  if (!Number.isFinite(start) || !Number.isFinite(end) || end < start) return null;
  const minutes = Math.round((end - start) / 60000);
  if (minutes < 1 || minutes > 180) return null;
  return minutes;
}

export function plannedDays(fromISO, toISO) {
  if (fromISO > toISO) return [];
  const out = [];
  let cursor = fromISO;
  while (cursor <= toISO) {
    const wd = weekday(cursor);
    if (wd === 1 || wd === 3 || wd === 5) out.push(cursor);
    cursor = addDays(cursor, 1);
  }
  return out;
}

export function streakInfo(state, today) {
  const start = state.planStart || PLAN_START;
  const days = plannedDays(start, today);
  const done = new Set();
  for (const session of (state.sessions || []).filter(sessionCounts)) {
    done.add(session.date);
    if (session.makeupFor) done.add(session.makeupFor);
  }
  const logged = (state.sessions || []).some(sessionCounts);
  if (!logged) return { streak: 0, missedInARow: 0, days, done, empty: true };
  const due = days.filter((d) => d < today);
  if (days.includes(today) && done.has(today)) due.push(today);
  let streak = 0;
  for (let i = due.length - 1; i >= 0; i--) {
    if (done.has(due[i])) streak += 1;
    else break;
  }
  const past = days.filter((d) => d < today);
  let missedInARow = 0;
  for (let i = past.length - 1; i >= 0; i--) {
    if (!done.has(past[i])) missedInARow += 1;
    else break;
  }
  return { streak, missedInARow, days, done };
}

export const SCALES = [0.5, 0.75, 1, 1.5];

export function normalizeScale(value) {
  const n = Number(value);
  return SCALES.includes(n) ? n : 1;
}

export function blankMeals() {
  return {
    asTraining: false,
    creatina: false,
    scoop: false,
    desayuno: { items: [], custom: [], skipped: false, scale: 1 },
    merienda: { items: [], custom: [], skipped: false, scale: 1 },
    platos: [],
    colaciones: [],
    extras: [],
  };
}

export function blankPlate() {
  return { proteina: null, carbohidrato: null, verdura: null, extra: "aceite", scale: 1 };
}

export function eslabon(data, id) {
  return data.eslabones[id];
}

export function eslabonList(data) {
  return ["proteina", "carbohidrato", "verdura", "extra"].map((id) => data.eslabones[id]);
}

export function combos(data) {
  return data.combos_desayuno_merienda || [];
}

export function findCombo(data, id) {
  return combos(data).find((item) => item.id === id) || (data.legacy_combos || []).find((item) => item.id === id) || null;
}

export function scoopOf(data, override) {
  const base = data?.suplementos?.scoop || { kcal: 120, protein_g: 24, powder_g: 30 };
  const kcal = Number(override?.kcal);
  const protein = Number(override?.protein_g);
  const powder = Number(override?.powder_g);
  return {
    kcal: Number.isFinite(kcal) && kcal >= 0 ? kcal : base.kcal,
    p: Number.isFinite(protein) && protein >= 0 ? protein : base.protein_g,
    powder_g: Number.isFinite(powder) && powder > 0 ? powder : base.powder_g,
  };
}

export function portionOf(option, kind, half) {
  if (!option) return null;
  if (half && option.half) {
    return { porcion: `${option.half.portion_g} g`, kcal: option.half.kcal, p: option.half.protein_g };
  }
  if (option.training && option.rest) {
    const block = kind === "rest" ? option.rest : option.training;
    const label = kind === "rest" ? option.portion_rest_label : option.portion_training_label;
    return { porcion: label, kcal: block.kcal, p: block.protein_g };
  }
  return { porcion: option.portion_label, kcal: option.kcal || 0, p: option.protein_g || 0 };
}

export const GRAMS_STEP = 10;

export function clampGrams(value) {
  const g = Math.round(Number(value));
  if (!Number.isFinite(g)) return null;
  return Math.min(500, Math.max(10, g));
}

// Gramos propios de la proteína del plato (opcional). Sin esto, manda la escala.
export function adjustedGrams(selection) {
  const g = Number(selection?.grams?.proteina);
  return Number.isFinite(g) && g > 0 ? g : null;
}

export function plateTotals(selection, data, kind) {
  const carb = eslabon(data, "carbohidrato")?.options.find((item) => item.id === selection?.carbohidrato);
  const half = carb?.protein_rule?.type === "media_porcion";
  const scale = normalizeScale(selection?.scale);
  const own = adjustedGrams(selection);
  let kcal = 0;
  let p = 0;
  let ownKcal = 0;
  let ownP = 0;
  let baseGrams = null;
  let ready = true;
  for (const id of ["proteina", "carbohidrato", "verdura", "extra"]) {
    const option = eslabon(data, id)?.options.find((item) => item.id === selection?.[id]);
    if (!option) {
      ready = false;
      continue;
    }
    const portion = portionOf(option, kind, id === "proteina" && half);
    if (id === "proteina") {
      baseGrams = half && option.half ? option.half.portion_g : option.portion_g;
      if (own != null && baseGrams) {
        // proteína con gramos propios: kcal y proteína base × g / g base, sin escala
        ownKcal = ((portion.kcal || 0) * own) / baseGrams;
        ownP = ((portion.p || 0) * own) / baseGrams;
        continue;
      }
    }
    kcal += portion.kcal || 0;
    p += portion.p || 0;
  }
  const grams = baseGrams == null ? null : own != null ? own : baseGrams * scale;
  return { kcal: kcal * scale + ownKcal, p: p * scale + ownP, ready, half, scale, grams, baseGrams, adjusted: own != null };
}

export function lentilConflict(platos, draft) {
  if (draft?.carbohidrato !== "lentejas") return false;
  return (platos || []).some((plate) => plate.carbohidrato === "lentejas");
}

export function skipMakeup(data) {
  const yogurt = data.usda_per_100g.griego;
  const ham = data.usda_per_100g.jamon;
  return {
    id: "yogur-jamon",
    name: "Yogur 250 g y jamón 40 g",
    kcal: yogurt.kcal * 2.5 + ham.kcal * 0.4,
    p: yogurt.protein_g * 2.5 + ham.protein_g * 0.4,
  };
}

// Mis ítems: kcal y p son por unidad y pueden faltar. Lo que falta cuenta 0 y se marca "estimado".
export function isEstimated(item) {
  return !Number.isFinite(Number(item?.kcal)) || item?.kcal == null || !Number.isFinite(Number(item?.p)) || item?.p == null;
}

export function customTotals(entry) {
  const qty = Number(entry?.qty) || 0;
  return { kcal: qty * (Number(entry?.kcal) || 0), p: qty * (Number(entry?.p) || 0) };
}

export function byLastUsed(items) {
  return [...(items || [])].sort((a, b) => (b.lastUsed || 0) - (a.lastUsed || 0));
}

// El catálogo se edita o se borra. Lo ya anotado guarda su propia copia y no entra acá.
export function saveMyItem(items, draft, editingId) {
  const list = (items || []).map((row) => ({ ...row }));
  const name = String(draft?.name || "").trim();
  if (!name) return { items: list, item: null };
  const kcal = parseNum(draft.kcal);
  const p = parseNum(draft.p);
  if (String(draft.kcal ?? "").trim() && Number.isFinite(kcal) && kcal < 0) return { items: list, item: null, error: "Las kcal no pueden ser negativas." };
  if (String(draft.p ?? "").trim() && Number.isFinite(p) && p < 0) return { items: list, item: null, error: "La proteína no puede ser negativa." };
  const fields = {
    name,
    unit: String(draft?.unit || "").trim() || "unidad",
    kcal: Number.isFinite(kcal) && kcal >= 0 ? kcal : null,
    p: Number.isFinite(p) && p >= 0 ? p : null,
  };
  if (editingId) {
    const prev = list.find((row) => row.id === editingId);
    if (!prev) return { items: list, item: null };
    const item = { ...prev, ...fields };
    return { items: list.map((row) => (row.id === editingId ? item : row)), item };
  }
  const item = { id: draft.id, ...fields, lastUsed: Date.now() };
  return { items: [...list, item], item };
}

export function deleteMyItem(items, id) {
  return (items || []).filter((row) => row && row.id !== id);
}

function slotMacros(entry, data) {
  if (!entry || entry.skipped) return null;
  const ids = Array.isArray(entry.items) && entry.items.length ? entry.items : entry.combo ? [entry.combo] : [];
  let kcal = 0;
  let p = 0;
  let count = 0;
  for (const id of ids) {
    const combo = findCombo(data, id);
    if (!combo) continue;
    kcal += combo.kcal;
    p += combo.protein_g;
    count += 1;
  }
  const scale = normalizeScale(entry.scale);
  kcal *= scale;
  p *= scale;
  for (const item of entry.custom || []) {
    const got = customTotals(item);
    kcal += got.kcal;
    p += got.p;
    count += 1;
  }
  if (!count) return null;
  return { kcal, p };
}

export function mealTotals(log, data, kind, scoopOverride) {
  let kcal = 0;
  let p = 0;
  let eaten = 0;
  if (!log || kind === "free") {
    const breakfast = slotMacros(log?.desayuno, data);
    if (breakfast && kind === "free") return { kcal: breakfast.kcal, p: breakfast.p, eaten: 1 };
    return { kcal: 0, p: 0, eaten: 0 };
  }
  for (const slot of ["desayuno", "merienda"]) {
    const got = slotMacros(log[slot], data);
    if (!got) continue;
    kcal += got.kcal;
    p += got.p;
    eaten += 1;
  }
  for (const plate of log.platos || []) {
    const totals = plateTotals(plate, data, kind);
    if (!totals.ready) continue;
    kcal += totals.kcal;
    p += totals.p;
    eaten += 1;
  }
  for (const item of log.colaciones || []) {
    const scale = normalizeScale(item.scale);
    if (item.kind === "mio") {
      const got = customTotals(item);
      kcal += got.kcal;
      p += got.p;
    } else if (item.kind === "libre") {
      kcal += (Number(item.kcal) || 0) * scale;
      p += (Number(item.p) || 0) * scale;
    } else {
      const preset = (data.colaciones || []).find((row) => row.id === item.id);
      if (!preset) continue;
      kcal += preset.kcal * scale;
      p += preset.protein_g * scale;
    }
  }
  if (log.scoop) {
    const scoop = scoopOf(data, scoopOverride);
    kcal += scoop.kcal;
    p += scoop.p;
  }
  if ((log.extras || []).includes("yogur-jamon")) {
    const extra = skipMakeup(data);
    kcal += extra.kcal;
    p += extra.p;
  }
  return { kcal, p, eaten };
}

export function targetsFor(kind, data) {
  return {
    protein: data.targets.protein_g_day,
    kcal: kind === "training" ? data.targets.kcal_training : data.targets.kcal_rest,
    meals: data.targets.meals,
  };
}

function bestEpley(sets) {
  let best = null;
  for (const set of sets || []) {
    if (!set?.kg || !set.reps) continue;
    const e = epley(set.kg, set.reps);
    if (best == null || e > best.e) best = { e, kg: set.kg, reps: set.reps };
  }
  return best;
}

export function exerciseSeries(sessions, exerciseId) {
  return (sessions || [])
    .map((s) => ({ date: s.date, best: bestEpley(s.exercises?.[exerciseId]?.sets) }))
    .filter((row) => row.best)
    .sort((a, b) => (a.date < b.date ? -1 : 1));
}

export function progressionRank(sessions) {
  return Object.values(EXERCISES)
    .filter((ex) => ex.metric !== "sec")
    .map((ex) => {
      const series = exerciseSeries(sessions, ex.id);
      if (!series.length) return null;
      const first = series[0].best.e;
      const last = series[series.length - 1].best.e;
      return {
        id: ex.id,
        name: ex.name,
        first,
        last,
        delta: series.length > 1 ? last - first : null,
        sessions: series.length,
      };
    })
    .filter(Boolean)
    .sort((a, b) => (b.delta ?? -Infinity) - (a.delta ?? -Infinity));
}

export function weeklyMax(sessions, exerciseId) {
  const buckets = new Map();
  for (const session of sessions || []) {
    const best = bestEpley(session.exercises?.[exerciseId]?.sets);
    if (!best) continue;
    const week = weekStart(session.makeupFor || session.date);
    const prev = buckets.get(week);
    if (!prev || best.kg > prev.kg || (best.kg === prev.kg && best.reps > prev.reps)) {
      buckets.set(week, { week, kg: best.kg, reps: best.reps, epley: best.e });
    }
  }
  return [...buckets.values()].sort((a, b) => (a.week < b.week ? -1 : 1));
}

export function weightTrend(weights) {
  const rows = [...(weights || [])].filter((w) => Number.isFinite(w.kg)).sort((a, b) => (a.week < b.week ? -1 : 1));
  if (rows.length < 2) return { rows, delta: null };
  const delta = rows[rows.length - 1].kg - rows[rows.length - 2].kg;
  return { rows, delta };
}
