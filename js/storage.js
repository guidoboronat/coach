import { PLAN_START, STORAGE_KEY } from "./plan.js";
import { blankMeals, normalizeScale } from "./logic.js";

export { STORAGE_KEY };

export function freshState() {
  return {
    version: 1,
    planStart: PLAN_START,
    routineOverride: {},
    sessions: [],
    weights: [],
    meals: {},
    myItems: [],
  };
}

function num(value) {
  if (typeof value === "number") return value;
  if (typeof value !== "string") return null;
  const n = Number(value.replace(",", "."));
  return Number.isFinite(n) ? n : null;
}

function normalizeSet(raw) {
  if (!raw || typeof raw !== "object") return null;
  const kg = num(raw.kg ?? raw.weight ?? raw.peso);
  const reps = num(raw.reps ?? raw.repeticiones ?? raw.rep ?? raw.seg ?? raw.seconds);
  if (reps == null && kg == null) return null;
  const set = {};
  if (kg != null) set.kg = kg;
  if (reps != null) set.reps = reps;
  return set;
}

function normalizeSession(raw) {
  if (!raw || typeof raw !== "object") return null;
  const date = raw.date || raw.fecha || raw.day;
  if (typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
  const exercises = {};
  const source = raw.exercises || raw.ejercicios || {};
  if (Array.isArray(source)) {
    for (const item of source) {
      const id = item?.id || item?.exerciseId;
      if (!id) continue;
      const sets = (item.sets || item.series || []).map(normalizeSet).filter(Boolean);
      if (sets.length) exercises[id] = { sets };
    }
  } else if (source && typeof source === "object") {
    for (const [id, value] of Object.entries(source)) {
      const sets = (value?.sets || value?.series || (Array.isArray(value) ? value : [])).map(normalizeSet).filter(Boolean);
      if (sets.length) exercises[id] = { sets };
    }
  }
  const session = {
    date,
    routine: raw.routine === "B" ? "B" : raw.routine === "A" ? "A" : raw.routine || null,
    exercises,
  };
  if (typeof raw.makeupFor === "string" && /^\d{4}-\d{2}-\d{2}$/.test(raw.makeupFor)) session.makeupFor = raw.makeupFor;
  if (Number.isFinite(raw.startedAt)) session.startedAt = raw.startedAt;
  if (Number.isFinite(raw.finishedAt)) session.finishedAt = raw.finishedAt;
  return session;
}

function normalizeWeights(list) {
  if (!Array.isArray(list)) return [];
  return list
    .map((row) => {
      const kg = num(row?.kg ?? row?.peso);
      const week = row?.week || row?.date || row?.fecha;
      if (kg == null || typeof week !== "string") return null;
      const out = { week: week.slice(0, 10), kg, date: row.date || week.slice(0, 10) };
      const waist = num(row?.waist ?? row?.cintura);
      if (waist != null) out.waist = waist;
      return out;
    })
    .filter(Boolean);
}

function normalizeScoopBrand(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const out = {};
  for (const key of ["kcal", "protein_g", "powder_g"]) {
    const n = num(raw[key]);
    if (n != null && n >= 0) out[key] = n;
  }
  return Object.keys(out).length ? out : null;
}

// "Mis ítems": comidas propias que Guido crea una vez. kcal y p son por unidad y pueden faltar (null).
export function normalizeItems(list) {
  if (!Array.isArray(list)) return [];
  const seen = new Set();
  const out = [];
  for (const raw of list) {
    if (!raw || typeof raw !== "object") continue;
    const name = typeof raw.name === "string" ? raw.name.trim() : "";
    const id = typeof raw.id === "string" && raw.id ? raw.id : "";
    if (!name || !id || seen.has(id)) continue;
    seen.add(id);
    const kcal = num(raw.kcal);
    const p = num(raw.p);
    const lastUsed = num(raw.lastUsed);
    out.push({
      id,
      name,
      unit: typeof raw.unit === "string" && raw.unit.trim() ? raw.unit.trim() : "unidad",
      kcal: kcal != null && kcal >= 0 ? kcal : null,
      p: p != null && p >= 0 ? p : null,
      lastUsed: lastUsed != null ? lastUsed : 0,
    });
  }
  return out;
}

// Cada registro de un ítem propio guarda una copia de sus valores: editar el ítem no cambia días pasados.
export function normalizeCustom(list) {
  if (!Array.isArray(list)) return [];
  const out = [];
  for (const raw of list) {
    if (!raw || typeof raw !== "object") continue;
    const qty = num(raw.qty);
    const name = typeof raw.name === "string" ? raw.name.trim() : "";
    if (!name || qty == null || qty <= 0) continue;
    const kcal = num(raw.kcal);
    const p = num(raw.p);
    out.push({
      itemId: typeof raw.itemId === "string" ? raw.itemId : "",
      name,
      unit: typeof raw.unit === "string" && raw.unit.trim() ? raw.unit.trim() : "unidad",
      kcal: kcal != null && kcal >= 0 ? kcal : null,
      p: p != null && p >= 0 ? p : null,
      qty,
    });
  }
  return out;
}

export function migrate(raw) {
  const next = freshState();
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return next;
  if (typeof raw.planStart === "string") next.planStart = raw.planStart;
  if (raw.routineOverride && typeof raw.routineOverride === "object") next.routineOverride = { ...raw.routineOverride };
  const sessions = raw.sessions || raw.entrenos || raw.workouts || raw.logs;
  if (Array.isArray(sessions)) next.sessions = sessions.map(normalizeSession).filter(Boolean);
  next.weights = normalizeWeights(raw.weights || raw.pesos || raw.bodyweight);
  if (raw.meals && typeof raw.meals === "object" && !Array.isArray(raw.meals)) {
    next.meals = raw.meals;
  }
  const brand = normalizeScoopBrand(raw.scoopBrand);
  if (brand) next.scoopBrand = brand;
  next.myItems = normalizeItems(raw.myItems);
  if (raw.version !== 1) next.legacy = raw;
  next.version = 1;
  return next;
}

export function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return freshState();
    return migrate(JSON.parse(raw));
  } catch {
    return freshState();
  }
}

export function saveState(state) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

export function ensureMeals(state, iso) {
  if (!state.meals[iso]) state.meals[iso] = blankMeals();
  const day = state.meals[iso];
  for (const slot of ["desayuno", "merienda"]) {
    const prev = day[slot] && typeof day[slot] === "object" ? day[slot] : {};
    const items = Array.isArray(prev.items) ? prev.items.filter((id) => typeof id === "string") : [];
    day[slot] = {
      combo: prev.combo || null,
      items,
      custom: normalizeCustom(prev.custom),
      skipped: Boolean(prev.skipped),
      scale: normalizeScale(prev.scale),
    };
  }
  if (!Array.isArray(day.platos)) {
    day.platos = [];
    for (const slot of ["almuerzo", "cena"]) {
      const old = day[slot];
      if (old?.protein && old?.carb && !old.skipped) {
        day.platos.push({
          proteina: old.protein,
          carbohidrato: old.carb,
          verdura: "libre",
          extra: old.fat === "mani" ? "mani" : "aceite",
        });
      }
    }
  }
  delete day.almuerzo;
  delete day.cena;
  if (!Array.isArray(day.extras)) day.extras = [];
  if (!Array.isArray(day.colaciones)) day.colaciones = [];
  day.colaciones = day.colaciones
    .filter((item) => item && typeof item === "object")
    .map((item) => ({ ...item, scale: normalizeScale(item.scale) }));
  day.asTraining = Boolean(day.asTraining);
  day.creatina = Boolean(day.creatina);
  day.scoop = Boolean(day.scoop);
  day.platos = day.platos.map((plate) => {
    const next = {
      ...plate,
      verdura: plate.verdura || "libre",
      extra: plate.extra || "aceite",
      scale: normalizeScale(plate.scale),
    };
    const g = Number(plate.grams?.proteina);
    if (Number.isFinite(g) && g > 0) next.grams = { proteina: g };
    else delete next.grams;
    return next;
  });
  return day;
}

export function upsertSession(state, session) {
  const idx = state.sessions.findIndex((s) => s.date === session.date);
  if (idx >= 0) state.sessions[idx] = session;
  else state.sessions.push(session);
  state.sessions.sort((a, b) => (a.date < b.date ? -1 : 1));
}
