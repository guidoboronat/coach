import { drawing } from "./illustrations.js";
import {
  addDays,
  blankMeals,
  blankPlate,
  dayKind,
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
  formatDay,
  lastSets,
  mealTotals,
  nextTraining,
  parseNum,
  plannedDays,
  prescription,
  progressionRank,
  routineFor,
  sessionCounts,
  streakInfo,
  suggestion,
  targetsFor,
  todayISO,
  weekStart,
  weekday,
  weeklyMax,
  weightTrend,
} from "./logic.js";
import { LOADING, PHRASES, PLAN_START, RULES } from "./plan.js";
import { ensureMeals, loadState, saveState, upsertSession } from "./storage.js";

const app = document.getElementById("app");
const ui = { tab: "hoy", exercise: 0, restUntil: 0, prog: null, note: "", draft: blankPlate() };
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

function currentRoutine(iso = today()) {
  return routineFor(iso, state.planStart || PLAN_START, state.routineOverride);
}

function kindOf(iso = today()) {
  const log = state.meals[iso];
  return dayKind(iso, data, Boolean(log?.asTraining));
}

function onClick(event) {
  const tab = event.target.closest("[data-tab]");
  if (tab) {
    ui.tab = tab.dataset.tab;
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
  else if (name === "confirm-set") confirmSet();
  else if (name === "corregir") corregir(Number(action.dataset.index));
  else if (name === "goto") {
    ui.exercise = Number(action.dataset.index);
    render();
  } else if (name === "skip-rest") {
    ui.restUntil = 0;
    render();
  } else if (name === "apply-suggestion") applySuggestion(action.dataset.kg);
  else if (name === "skip-meal") skipMeal(action.dataset.meal);
  else if (name === "unskip") unskip(action.dataset.meal);
  else if (name === "log-plate") logPlate();
  else if (name === "remove-plate") removePlate(Number(action.dataset.index));
  else if (name === "extra") toggleExtra(action.dataset.id);
  else if (name === "tennis") toggleTennis();
  else if (name === "creatina") toggleCreatina();
  else if (name === "prog") {
    ui.prog = action.dataset.id;
    render();
  } else if (name === "save-weight") saveWeight();
  else if (name === "export") exportJson();
  else if (name === "import") document.getElementById("import-file").click();
}

function onChange(event) {
  if (event.target.id === "plan-start") {
    state.planStart = event.target.value || PLAN_START;
    save();
    render();
  }
  if (event.target.id === "import-file") importFile(event.target.files[0]);
}

function nudge(button) {
  const field = button.dataset.step;
  const dir = Number(button.dataset.dir);
  const input = button.parentElement.querySelector("input");
  const current = parseNum(input.value);
  const base = Number.isFinite(current) ? current : 0;
  const metric = button.dataset.metric;
  const step = field === "kg" ? 2.5 : metric === "sec" ? 5 : 1;
  const next = Math.max(0, Math.round((base + dir * step) * 10) / 10);
  input.value = field === "kg" ? fmtKg(next) : String(Math.round(next));
}

function toggleRoutine() {
  const iso = today();
  const current = currentRoutine(iso);
  if (!current) return;
  const next = current.id === "A" ? "B" : "A";
  state.routineOverride[iso] = state.routineOverride[iso] === next ? undefined : next;
  if (!state.routineOverride[iso]) delete state.routineOverride[iso];
  else state.routineOverride[iso] = next;
  const session = state.sessions.find((s) => s.date === iso);
  if (session) session.routine = currentRoutine(iso).id;
  ui.exercise = 0;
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
  if (!Number.isFinite(reps) || reps <= 0 || (ex.metric !== "sec" && (!Number.isFinite(kg) || kg < 0))) {
    ui.note = ex.metric === "sec" ? "Anotá los segundos." : "Anotá peso y repeticiones.";
    render();
    return;
  }
  ui.note = "";
  let session = state.sessions.find((s) => s.date === iso);
  if (!session) {
    session = { date: iso, routine: routine.id, exercises: {} };
    upsertSession(state, session);
  }
  session.routine = routine.id;
  if (!session.exercises[ex.id]) session.exercises[ex.id] = { sets: [] };
  const sets = session.exercises[ex.id].sets;
  const entry = ex.metric === "sec" ? { reps } : { kg, reps };
  if (sets.length < ex.sets) sets.push(entry);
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
  const iso = today();
  const routine = currentRoutine(iso);
  const ex = routine?.exercises[ui.exercise];
  const session = state.sessions.find((s) => s.date === iso);
  const sets = session?.exercises?.[ex?.id]?.sets;
  if (!sets) return;
  sets.splice(index);
  save();
  render();
}

function applySuggestion(kg) {
  const input = document.querySelector("[data-current-set] [data-field=kg]");
  if (input) input.value = fmtKg(Number(kg));
}

function skipMeal(meal) {
  const day = ensureMeals(state, today());
  day[meal].skipped = true;
  if (meal === "desayuno" || meal === "merienda") day[meal].combo = null;
  save();
  render();
}

function unskip(meal) {
  const day = ensureMeals(state, today());
  day[meal].skipped = false;
  const other = meal === "almuerzo" ? "cena" : meal === "cena" ? "almuerzo" : null;
  if (other) day[other].protein2 = null;
  save();
  render();
}

function pickCombo(node) {
  const day = ensureMeals(state, today());
  const meal = node.dataset.meal;
  day[meal].skipped = false;
  day[meal].combo = day[meal].combo === node.dataset.combo ? null : node.dataset.combo;
  save();
  render();
}

function pickEslabon(node) {
  const group = node.dataset.eslabon;
  const id = node.dataset.id;
  if (group === "extra") ui.draft.extra = id;
  else ui.draft[group] = ui.draft[group] === id ? null : id;
  render(false);
}

function logPlate() {
  const day = ensureMeals(state, today());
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
  day.platos.push({ ...ui.draft });
  ui.draft = blankPlate();
  save();
  render(false);
}

function toggleCreatina() {
  const day = ensureMeals(state, today());
  day.creatina = !day.creatina;
  save();
  render(false);
}

function removePlate(index) {
  const day = ensureMeals(state, today());
  day.platos.splice(index, 1);
  save();
  render(false);
}

function toggleExtra(id) {
  const day = ensureMeals(state, today());
  day.extras = day.extras.includes(id) ? day.extras.filter((x) => x !== id) : [...day.extras, id];
  save();
  render();
}

function toggleTennis() {
  const day = ensureMeals(state, today());
  day.asTraining = !day.asTraining;
  save();
  render();
}

function saveWeight() {
  const input = document.getElementById("weight-input");
  const kg = parseNum(input?.value);
  if (!Number.isFinite(kg) || kg <= 0) {
    ui.note = "Anotá el peso en kilos.";
    render();
    return;
  }
  ui.note = "";
  const week = weekStart(today());
  const row = { week, kg, date: today() };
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
  const y = resetScroll ? 0 : app.scrollTop;
  const tab = ui.tab;
  document.querySelectorAll("[data-tab]").forEach((button) => {
    button.setAttribute("aria-current", button.dataset.tab === tab ? "page" : "false");
  });
  if (tab === "hoy") app.innerHTML = renderHoy();
  else if (tab === "comidas") app.innerHTML = renderComidas();
  else if (tab === "progreso") app.innerHTML = renderProgreso();
  else if (tab === "constancia") app.innerHTML = renderConstancia();
  else app.innerHTML = renderPlan();
  app.scrollTop = y;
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
  const head = `<div class="kicker"><h1>${esc(formatDay(iso))}</h1></div>${renderCreatina(true)}`;
  if (!routine) {
    const next = nextTraining(iso, state.planStart || PLAN_START, state.routineOverride);
    const info = streakInfo(state, iso);
    const warn = info.missedInARow >= 1 ? `<p class="banner">${esc(PHRASES.neverTwo)} ${info.missedInARow >= 2 ? "Van dos seguidos." : "Faltaste uno."}</p>` : "";
    return `${head}${warn}<section class="card"><h2>Hoy descansás</h2><p class="muted">El próximo es el ${esc(formatDay(next.date))}, rutina ${esc(next.routine)}.</p></section>`;
  }
  const session = state.sessions.find((s) => s.date === iso);
  const started = sessionCounts(session);
  if (ui.exercise >= routine.exercises.length) ui.exercise = 0;
  const ex = routine.exercises[ui.exercise];
  const sets = session?.exercises?.[ex.id]?.sets || [];
  const allDone = firstGap(session, routine) == null && started;
  const prev = lastSets(state.sessions, ex.id, iso);
  const hint = suggestion(ex, prev);
  const quote = !started ? `<p class="quote">${esc(PHRASES.ritual)}</p>` : "";
  const dots = routine.exercises
    .map((item, index) => {
      const n = session?.exercises?.[item.id]?.sets?.length || 0;
      const cls = n >= item.sets ? "done" : "";
      return `<button type="button" class="${cls}" data-action="goto" data-index="${index}" aria-current="${index === ui.exercise}" aria-label="${esc(item.name)}">${index + 1}</button>`;
    })
    .join("");
  const doneRows = sets
    .map((set, index) => {
      const label = ex.metric === "sec" ? `${set.reps} s` : `${fmtKg(set.kg)} kg × ${set.reps}`;
      return `<div class="done-set"><span>Serie ${index + 1} · ${label}</span><button type="button" class="text-btn" data-action="corregir" data-index="${index}">Corregir</button></div>`;
    })
    .join("");
  const editorIndex = sets.length;
  const showEditor = editorIndex < ex.sets;
  const prefill = prev?.[editorIndex] || prev?.[prev.length - 1];
  const kgValue = prefill?.kg != null ? fmtKg(prefill.kg) : "";
  const repsValue = prefill?.reps != null ? String(prefill.reps) : "";
  const suggestedKg = prefill?.kg != null && hint ? prefill.kg + hint.addKg : null;
  const banner = hint
    ? `<div class="suggestion" data-suggestion><p>${esc(hint.text)}</p>${
        suggestedKg != null && showEditor
          ? `<button type="button" class="text-btn" data-action="apply-suggestion" data-kg="${suggestedKg}">Usar ${esc(fmtKg(suggestedKg))} kg</button>`
          : ""
      }</div>`
    : "";
  const lastLine = prev
    ? `<p class="small muted">La vez pasada: ${prev
        .map((set) => (ex.metric === "sec" ? `${set.reps} s` : `${fmtKg(set.kg)} × ${set.reps}`))
        .join(", ")}</p>`
    : `<p class="small muted">Primera vez con este ejercicio. Elegí un peso que te deje 2 repeticiones en reserva.</p>`;
  const editor = showEditor
    ? `<div data-current-set>
        <p><strong>Serie ${editorIndex + 1} de ${ex.sets}</strong></p>
        <div class="pads">
          ${
            ex.metric === "sec"
              ? ""
              : `<label class="pad"><span>Peso (kg)</span><div class="pad-row">
                  <button type="button" class="step" data-step="kg" data-dir="-1" aria-label="Bajar 2,5 kilos">−</button>
                  <input data-field="kg" inputmode="decimal" enterkeyhint="done" value="${esc(kgValue)}" autocomplete="off">
                  <button type="button" class="step" data-step="kg" data-dir="1" aria-label="Subir 2,5 kilos">+</button>
                </div></label>`
          }
          <label class="pad"><span>${ex.metric === "sec" ? "Segundos" : "Reps"}</span><div class="pad-row">
            <button type="button" class="step" data-step="reps" data-metric="${ex.metric || "reps"}" data-dir="-1" aria-label="Bajar">−</button>
            <input data-field="reps" inputmode="numeric" enterkeyhint="done" value="${esc(repsValue)}" autocomplete="off">
            <button type="button" class="step" data-step="reps" data-metric="${ex.metric || "reps"}" data-dir="1" aria-label="Subir">+</button>
          </div></label>
        </div>
        <button type="button" class="go" data-action="confirm-set">Listo</button>
        ${ui.note ? `<p class="error">${esc(ui.note)}</p>` : ""}
      </div>`
    : `<p><strong>Ejercicio listo.</strong></p>`;
  const finished = allDone ? `<p class="quote">Sesión anotada. ${esc(PHRASES.minimum)}</p>` : "";
  return `${restBar()}${head}
    <div class="row"><strong>Rutina ${esc(routine.id)}</strong>
      <button type="button" class="text-btn" data-action="toggle-routine">Cambiar a ${routine.id === "A" ? "B" : "A"}</button>
    </div>
    <div class="dots">${dots}</div>
    ${quote}${finished}${banner}
    <section class="card" data-current-exercise="${esc(ex.id)}" data-sets="${ex.sets}" data-metric="${ex.metric || "reps"}" data-rep-max="${ex.repMax}">
      <div class="figure">${drawing(ex.id)}</div>
      <h2>${esc(ex.name)}</h2>
      <p>${esc(prescription(ex))} · descanso ${ex.restSec} s</p>
      <ul class="cues">${ex.cues.map((cue) => `<li>${esc(cue)}</li>`).join("")}</ul>
      ${lastLine}
      ${doneRows}
      ${editor}
    </section>
    ${ui.exercise === 0 && !started ? `<p class="small muted">Entrada en calor: 10 minutos de bici y una serie liviana de 8 antes de cada ejercicio.</p>` : ""}`;
}

function visibleCopy(text) {
  if (!text) return "";
  return String(text)
    .split(/(?<=\.)\s+|\s*;\s*/)
    .filter((part) => !/polvo|whey|scoop/i.test(part))
    .join(". ")
    .replace(/\.\s*\./g, ".")
    .trim();
}

function optionChip(group, option, pressed, portion) {
  const amount = portion || option;
  const zero = !amount.kcal && !amount.p;
  const macros = zero ? esc(amount.porcion) : `${esc(amount.porcion)} · ${fmtInt(amount.kcal)} kcal · ${fmtNum(amount.p)} g`;
  return `<button type="button" class="chip" data-eslabon="${esc(group)}" data-id="${esc(option.id)}" aria-pressed="${pressed}">
    <b>${esc(option.name)}</b>
    <small>${macros}</small>
  </button>`;
}

function renderCreatina(compact) {
  if (!data?.suplementos?.creatina) return "";
  const item = data.suplementos.creatina;
  const day = state.meals[today()] || blankMeals();
  const pressed = day.creatina ? "true" : "false";
  const button = `<button type="button" class="text-btn" id="creatina-check" data-action="creatina" aria-pressed="${pressed}">${day.creatina ? "Hoy la tomé" : "Marcar que la tomé"}</button>`;
  if (compact) {
    return `<section class="card" id="creatina">
      <div class="row"><div><strong>${esc(item.name)}</strong><p class="small muted">${item.dose_g_day[0]} a ${item.dose_g_day[1]} g por día. Recomendado: ${item.recommended_g} g.</p></div>${button}</div>
      <p class="small">${esc(item.blood_test_note)}</p>
    </section>`;
  }
  return `<section class="card" id="creatina">
    <div class="row"><h2>${esc(item.name)}</h2>${button}</div>
    <p>${item.dose_g_day[0]} a ${item.dose_g_day[1]} g por día. Recomendado: ${item.recommended_g} g.</p>
    <p class="small">${esc(item.when)}</p>
    <p class="small">${esc(item.loading_note)}</p>
    <p class="small">${esc(item.blood_test_note)}</p>
    <details><summary>De dónde sale</summary><p class="small">${esc(item.evidence)}</p><p class="small"><a href="${esc(item.source.href)}">${esc(item.source.title)}</a></p></details>
  </section>`;
}

function renderComidas() {
  if (!data) return `<h1>Comidas</h1><p class="error">No pude cargar las comidas. Recargá la página.</p>`;
  const iso = today();
  const kind = kindOf(iso);
  const day = state.meals[iso] ? ensureMeals(state, iso) : blankMeals();
  if (kind === "free") return renderFreeDay(day);
  const totals = mealTotals(day, data, kind);
  const target = targetsFor(kind, data);
  const label = kind === "training" ? "Porciones de entreno" : "Porciones de descanso";
  const tennis = ![1, 3, 5].includes(weekday(iso))
    ? `<p style="margin:8px 0"><button type="button" class="text-btn" data-action="tennis" aria-pressed="${day.asTraining ? "true" : "false"}">${day.asTraining ? "Usando porciones de entreno" : "Hoy jugué tenis o pádel"}</button></p>`
    : "";
  const intro = visibleCopy(data.targets.note);
  return `<section class="score">
      <div class="kicker"><h1>Comidas</h1><span class="muted">${esc(formatDay(iso))}</span></div>
      <p class="small">${esc(label)} · ${totals.eaten} de ${target.meals}</p>
      <div class="meters">
        <div class="meter"><span>Proteína</span><strong id="total-protein">${fmtNum(totals.p)} / ${target.protein} g</strong><div class="bar"><span style="width:${Math.min(100, (totals.p / target.protein) * 100)}%"></span></div></div>
        <div class="meter"><span>Calorías</span><strong id="total-kcal">${fmtInt(totals.kcal)} / ${fmtInt(target.kcal)}</strong><div class="bar"><span style="width:${Math.min(100, (totals.kcal / target.kcal) * 100)}%"></span></div></div>
      </div>
    </section>
    ${renderCreatina(false)}
    <p class="small muted">${esc(intro)}</p>
    ${tennis}
    ${renderBuilder(kind, day)}
    ${renderLoggedPlates(day, kind)}
    ${renderComboMeal("desayuno", "Desayuno", day)}
    ${renderComboMeal("merienda", "Merienda", day)}
    <p class="small muted">${esc(data.assembly.almuerzo_cena.description)} ${esc(data.assembly.desayuno_merienda.description)}</p>
    ${renderReference()}`;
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
      const recipe =
        group.id === "carbohidrato"
          ? group.options
              .filter((option) => option.cooking && option.id === "lentejas")
              .map((option) => `<p class="small" data-recipe="${esc(option.id)}"><strong>${esc(option.name)}.</strong> ${esc(visibleCopy(option.cooking))}</p>`)
              .join("")
          : "";
      const vegNote = group.id === "verdura" ? `<p class="small muted">${esc(group.options[0].note)}</p>` : "";
      return `<h3 class="small">${esc(group.label)}</h3><div class="chips">${chips}</div>${vegNote}${recipe}`;
    })
    .join("");
  const halfNote = live.half ? `<p class="banner">${esc(lentil.protein_rule.note)}</p>` : "";
  const bothNote = blocked
    ? `<p class="banner" id="lentil-warn">${esc(data.rules.lentejas_not_both_meals)} ${esc(lentil.protein_rule.not_both_meals_note)}</p>`
    : "";
  return `<section class="card">
    <h2>Armá un plato</h2>
    <p>${esc(data.assembly.almuerzo_cena.description)} El total de este plato se actualiza al toque.</p>
    ${halfNote}${bothNote}
    ${groups}
    <p id="plate-kcal"><strong>Este plato: ${fmtInt(live.kcal)} kcal · <span id="plate-protein">${fmtNum(live.p)} g</span></strong></p>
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
        .map((id) => eslabon(data, id).options.find((item) => item.id === plate[id])?.name)
        .filter(Boolean)
        .join(" + ");
      return `<div class="done-set"><span>${esc(names)} · ${fmtInt(totals.kcal)} kcal · ${fmtNum(totals.p)} g</span><button type="button" class="text-btn" data-action="remove-plate" data-index="${index}">Sacar</button></div>`;
    })
    .join("");
  return `<section class="card"><h2>Platos de hoy</h2>${rows}</section>`;
}

function renderComboMeal(id, title, day) {
  const entry = day[id] || { combo: null, skipped: false };
  const makeup = skipMakeup(data);
  if (entry.skipped) {
    const on = day.extras?.includes(makeup.id);
    return `<section class="card"><div class="row"><h2>${esc(title)}</h2><button type="button" class="text-btn" data-action="unskip" data-meal="${id}">Elegir</button></div>
      <p>${esc(visibleCopy(data.rules.skip_meal))}</p>
      <button type="button" class="chip" data-action="extra" data-id="${makeup.id}" aria-pressed="${on}"><b>${esc(makeup.name)}</b><small>${fmtInt(makeup.kcal)} kcal · ${fmtNum(makeup.p)} g</small></button>
    </section>`;
  }
  const buttons = combos(data)
    .map((combo) => {
      const cook = visibleCopy(combo.cooking);
      const note = visibleCopy(combo.note);
      return `<button type="button" class="combo" data-meal="${id}" data-combo="${esc(combo.id)}" aria-pressed="${entry.combo === combo.id}">
        <b>${esc(combo.name)}</b>
        <span>${fmtInt(combo.kcal)} kcal · ${fmtNum(combo.protein_g)} g de proteína</span>
        <span class="small">${combo.items.map((item) => esc(item.portion_label)).join(" + ")}</span>
        ${cook ? `<span class="small">${esc(cook)}</span>` : ""}
        ${note ? `<span class="small">${esc(note)}</span>` : ""}
      </button>`;
    })
    .join("");
  return `<section class="card"><div class="row"><h2>${esc(title)}</h2><button type="button" class="text-btn" data-action="skip-meal" data-meal="${id}">Me la salteé</button></div>
    <p class="small muted">${esc(data.assembly.desayuno_merienda.description)}</p>${buttons}</section>`;
}

function renderFreeDay(day) {
  const saved = state.meals[today()] ? ensureMeals(state, today()) : day || blankMeals();
  const combo = saved.desayuno?.combo;
  const buttons = combos(data)
    .map(
      (item) => `<button type="button" class="combo" data-meal="desayuno" data-combo="${esc(item.id)}" aria-pressed="${combo === item.id}">
        <b>${esc(item.name)}</b><span>${fmtInt(item.kcal)} kcal · ${fmtNum(item.protein_g)} g</span><span class="small">${item.items.map((part) => esc(part.portion_label)).join(" + ")}</span></button>`,
    )
    .join("");
  const free = data.rules.free_day;
  return `<div class="kicker"><h1>Sábado</h1></div>
    <p class="quote">Día libre. No pesás ni contás.</p>
    <ul class="clean">
      <li>${esc(free.keep_one_protein_meal)}</li>
      <li>${esc(free.next_day)}</li>
      <li>${esc(free.creatine)}</li>
    </ul>
    ${renderCreatina(false)}
    <section class="card"><h2>Desayuno, si querés</h2>${buttons}</section>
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
          const change = row.delta == null ? "falta otra sesión" : `${row.delta >= 0 ? "+" : "−"}${fmtKg(Math.abs(row.delta))} kg de 1RM`;
          return `<button type="button" class="combo" data-action="prog" data-id="${esc(row.id)}" aria-pressed="${(ui.prog || rank[0].id) === row.id}"><b>${esc(row.name)}</b><span>${esc(change)} · ahora ${fmtKg(row.last)}</span></button>`;
        })
        .join("")
    : `<p class="muted">Todavía no hay sesiones. Cuando anotes la primera, el ranking aparece acá.</p>`;
  const selected = ui.prog || rank[0]?.id || "prensa";
  const series = exerciseSeries(state.sessions, selected);
  const weeks = weeklyMax(state.sessions, selected);
  const history = series
    .map((row) => `<tr><td>${esc(formatDay(row.date))}</td><td>${fmtKg(row.best.kg)}</td><td>${row.best.reps}</td><td>${fmtKg(row.best.e)}</td></tr>`)
    .join("");
  const weekRows = weeks
    .map((row) => `<tr><td>${esc(formatDay(row.week))}</td><td>${fmtKg(row.kg)}</td><td>${row.reps}</td><td>${fmtKg(row.epley)}</td></tr>`)
    .join("");
  const name = rank.find((row) => row.id === selected)?.name || "Ejercicio";
  return `<div class="kicker"><h1>Progreso</h1></div>
    ${ui.note ? `<p class="error">${esc(ui.note)}</p>` : ""}
    <section class="card">
      <h2>Peso en ayunas</h2>
      <p class="small muted">${esc(delta)}</p>
      <div class="row" style="margin-top:8px">
        <input id="weight-input" class="grow" inputmode="decimal" value="${saved ? esc(fmtKg(saved.kg)) : ""}" placeholder="kg" autocomplete="off">
        <button type="button" class="go" style="width:auto;margin:0" data-action="save-weight">Anotar</button>
      </div>
      ${lineChart(trend.rows.map((row) => row.kg))}
    </section>
    <section class="card"><h2>Ranking</h2><p class="small muted">1RM estimado con Epley. El que más subió, arriba.</p>${rankHtml}</section>
    <section class="card">
      <h2>${esc(name)}</h2>
      ${lineChart(series.map((row) => row.best.e))}
      <h3 class="small">Máximo de cada semana</h3>
      ${
        weekRows
          ? `<table><thead><tr><th>Semana</th><th>kg</th><th>reps</th><th>1RM</th></tr></thead><tbody>${weekRows}</tbody></table>`
          : `<p class="small muted">Sin cargas todavía.</p>`
      }
      <h3 class="small">Historial</h3>
      ${
        history
          ? `<table><thead><tr><th>Día</th><th>kg</th><th>reps</th><th>1RM</th></tr></thead><tbody>${history}</tbody></table>`
          : ""
      }
    </section>`;
}

function renderConstancia() {
  const iso = today();
  const info = streakInfo(state, iso);
  const start = state.planStart || PLAN_START;
  const from = start > addDays(iso, -21) ? start : addDays(iso, -21);
  const recent = plannedDays(from, iso).slice(-6);
  const pills = recent
    .map((day) => {
      const status = info.done.has(day) ? "Hecho" : day === iso ? "Hoy" : day > iso ? "Viene" : "Falta";
      return `<div class="card" style="margin:0;padding:8px"><strong>${esc(formatDay(day).split(" ")[0])}</strong><div class="small">${status}</div></div>`;
    })
    .join("");
  const warn =
    info.missedInARow >= 2
      ? "Van dos seguidos. Hoy no se falta."
      : info.missedInARow === 1
        ? "Faltaste uno. El próximo no."
        : info.streak
          ? "Seguís en ritmo."
          : "Con una sesión arranca.";
  return `<div class="kicker"><h1>Constancia</h1></div>
    <p class="big-num">${info.streak}</p>
    <p>sesiones seguidas. ${esc(warn)}</p>
    <p class="phrase">${esc(PHRASES.ritual)}</p>
    <p class="quote">${esc(PHRASES.neverTwo)}</p>
    <p class="quote">${esc(PHRASES.minimum)}</p>
    <div class="chips">${pills}</div>`;
}

function renderPlan() {
  const rules = RULES.map((rule) => `<p><strong>${esc(rule.lead)} · ${esc(rule.title)}.</strong> ${esc(rule.detail)}</p>`).join("");
  const steps = LOADING.map((step) => `<li>${esc(step)}</li>`).join("");
  return `<div class="kicker"><h1>Plan</h1></div>
    ${ui.note ? `<p class="banner">${esc(ui.note)}</p>` : ""}
    <section class="card"><p class="quote">El plan queda fijo 8 a 12 semanas. Los ajustes salen de los números, no del ánimo.</p>${rules}</section>
    <section class="card"><h2>Cómo cargar</h2><ul class="clean">${steps}</ul>
      <p class="small muted">Dolor agudo o en una articulación: cortá ese ejercicio y pasá al siguiente. El ardor en el músculo es normal.</p>
    </section>
    <section class="card"><h2>Pesarte</h2><p>El lunes, en ayunas y después de ir al baño. La cintura, cada 4 semanas, a la altura del ombligo. Ritmo esperado: entre 0 y 0,3 kg menos por semana.</p></section>
    <section class="card stack">
      <label class="field">Inicio del ciclo A-B-A<input id="plan-start" type="date" value="${esc(state.planStart || PLAN_START)}"></label>
      <div class="split">
        <button type="button" class="choice" data-action="export">Exportar</button>
        <button type="button" class="choice" data-action="import">Importar</button>
      </div>
      <input id="import-file" type="file" accept="application/json,.json" hidden>
      <p class="small muted">Todo queda en este teléfono, en la clave coach-entreno-v1. El archivo JSON es la copia.</p>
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
