import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import {
  blankMeals,
  byLastUsed,
  deleteMyItem,
  isEstimated,
  saveMyItem,
  dayKind,
  epley,
  lentilConflict,
  checkBody,
  checkLibre,
  checkSet,
  checkWaist,
  estimatedMax,
  fmtNum,
  mealsKind,
  mealTotals,
  plateTotals,
  pendingMakeup,
  qtyAsk,
  routineIdFor,
  noteSetTime,
  sessionMinutes,
  streakInfo,
  baseLoad,
  suggestion,
} from "../js/logic.js";
import { EXERCISES } from "../js/plan.js";
import { ensureMeals, migrate } from "../js/storage.js";

const data = JSON.parse(fs.readFileSync(new URL("../data/comidas.json", import.meta.url), "utf8"));
const proteina = data.eslabones.proteina;
const carbo = data.eslabones.carbohidrato;

test("el ciclo A-B-A arranca el lunes 7 de diciembre de 2026", () => {
  assert.equal(routineIdFor("2026-12-07"), "A");
  assert.equal(routineIdFor("2026-12-09"), "B");
  assert.equal(routineIdFor("2026-12-11"), "A");
  assert.equal(routineIdFor("2026-12-14"), "B");
  assert.equal(routineIdFor("2026-12-16"), "A");
  assert.equal(routineIdFor("2026-12-18"), "B");
  assert.equal(routineIdFor("2026-12-08"), null);
  assert.equal(routineIdFor("2026-12-07", "2026-12-07", { "2026-12-07": "B" }), "A");
});

test("Epley y la doble progresión", () => {
  assert.equal(epley(40, 12), 56);
  const hit = [
    { kg: 40, reps: 12 },
    { kg: 40, reps: 12 },
    { kg: 40, reps: 12 },
  ];
  assert.match(suggestion(EXERCISES.prensa, hit).text, /5 kg/);
  assert.equal(suggestion(EXERCISES["press-pecho"], hit).addKg, 2.5);
  assert.equal(suggestion(EXERCISES.prensa, [{ kg: 40, reps: 12 }, { kg: 40, reps: 12 }, { kg: 40, reps: 11 }]), null);
  assert.equal(suggestion(EXERCISES.plancha, [{ reps: 30 }, { reps: 30 }]), null);
  assert.match(suggestion(EXERCISES.rdl, hit).text, /5 kg en total/);
});

test("la carga arranca en la serie anterior y sube si cerró el rango", () => {
  assert.equal(baseLoad(EXERCISES.prensa, null, 0).kg, 40);
  assert.equal(baseLoad(EXERCISES.prensa, null, 0).reps, 10);
  assert.equal(baseLoad(EXERCISES.laterales, null, 0).reps, 12);
  const mixed = [{ kg: 40, reps: 12 }, { kg: 40, reps: 11 }, { kg: 42.5, reps: 10 }];
  assert.equal(baseLoad(EXERCISES.prensa, mixed, 1).kg, 40);
  assert.equal(baseLoad(EXERCISES.prensa, mixed, 1).reps, 11);
  assert.equal(baseLoad(EXERCISES.prensa, mixed, 2).kg, 42.5);
  assert.equal(baseLoad(EXERCISES.prensa, mixed, 0).bumped, false);
  const hit = [{ kg: 40, reps: 12 }, { kg: 40, reps: 12 }, { kg: 40, reps: 12 }];
  assert.equal(baseLoad(EXERCISES.prensa, hit, 0).kg, 45);
  assert.equal(baseLoad(EXERCISES.prensa, hit, 0).bumped, true);
  assert.equal(baseLoad(EXERCISES["press-pecho"], hit, 2).kg, 42.5);
  assert.equal(baseLoad(EXERCISES.plancha, [{ reps: 30 }, { reps: 30 }], 1).reps, 30);
  assert.equal(baseLoad(EXERCISES.plancha, null, 0).reps, 30);
});

test("el domingo recupera el viernes A y el lunes sigue en B", () => {
  const monday = routineIdFor("2026-12-14");
  assert.equal(monday, "B");
  const state = { planStart: "2026-12-07", routineOverride: {}, sessions: [] };
  assert.deepEqual(pendingMakeup(state, "2026-12-13"), { date: "2026-12-11", routine: "A" });
  assert.deepEqual(pendingMakeup(state, "2026-12-12"), { date: "2026-12-11", routine: "A" });
  assert.equal(pendingMakeup(state, "2026-12-14"), null);
  state.sessions.push({
    date: "2026-12-13",
    routine: "A",
    makeupFor: "2026-12-11",
    exercises: { prensa: { sets: [{ kg: 40, reps: 10 }] } },
  });
  assert.deepEqual(pendingMakeup(state, "2026-12-13"), { date: "2026-12-09", routine: "B" });
  assert.equal(routineIdFor("2026-12-14", state.planStart, state.routineOverride), monday);
  assert.equal(streakInfo(state, "2026-12-14").done.has("2026-12-11"), true);
  assert.equal(mealsKind("2026-12-13", false, true), "training");
  assert.equal(mealsKind("2026-12-13", false, false), "rest");
  assert.equal(mealsKind("2026-12-12", false, true), "free");
  const logged = { planStart: "2026-12-07", sessions: [{ date: "2026-12-11", exercises: { prensa: { sets: [{ kg: 40, reps: 8 }] } } }] };
  assert.deepEqual(pendingMakeup(logged, "2026-12-13"), { date: "2026-12-09", routine: "B" });
  const old = migrate({ version: 1, sessions: [{ date: "2026-12-07", routine: "A", exercises: { prensa: { sets: [{ kg: 40, reps: 8 }] } } }] });
  assert.equal(old.sessions[0].makeupFor, undefined);
  assert.equal(old.sessions[0].exercises.prensa.sets[0].kg, 40);
});

test("el sábado recupera el turno que falta y Comidas sigue libre", () => {
  const empty = { planStart: "2026-12-07", sessions: [] };
  assert.deepEqual(pendingMakeup(empty, "2026-12-19"), { date: "2026-12-18", routine: "B" });
  const fridayDone = {
    planStart: "2026-12-07",
    sessions: [
      { date: "2026-12-14", exercises: { hack: { sets: [{ kg: 20, reps: 8 }] } } },
      { date: "2026-12-18", exercises: { hack: { sets: [{ kg: 20, reps: 8 }] } } },
    ],
  };
  assert.deepEqual(pendingMakeup(fridayDone, "2026-12-19"), { date: "2026-12-16", routine: "A" });
  assert.equal(mealsKind("2026-12-19", false, true), "free");
  const tuesday = {
    planStart: "2026-12-07",
    sessions: [{ date: "2026-12-14", exercises: { hack: { sets: [{ kg: 20, reps: 8 }] } } }],
  };
  assert.deepEqual(pendingMakeup(tuesday, "2026-12-15"), { date: "2026-12-11", routine: "A" });
  const older = {
    planStart: "2026-12-07",
    sessions: [
      { date: "2026-12-11", exercises: { prensa: { sets: [{ kg: 40, reps: 8 }] } } },
      { date: "2026-12-14", exercises: { hack: { sets: [{ kg: 20, reps: 8 }] } } },
    ],
  };
  assert.equal(pendingMakeup(older, "2026-12-15"), null);
});

test("la duración sale de la primera y la última serie", () => {
  const one = { exercises: { prensa: { sets: [{ kg: 40, reps: 8 }] } }, startedAt: 0, finishedAt: 10 * 60000 };
  assert.equal(sessionMinutes(one), null);
  const short = { exercises: { prensa: { sets: [{ kg: 40, reps: 8 }, { kg: 40, reps: 8 }] } }, startedAt: 0, finishedAt: 20 * 1000 };
  assert.equal(sessionMinutes(short), null);
  const long = { exercises: { prensa: { sets: [{ kg: 40, reps: 8 }, { kg: 40, reps: 8 }] } }, startedAt: 0, finishedAt: 181 * 60000 };
  assert.equal(sessionMinutes(long), null);
  const ok = { exercises: { prensa: { sets: [{ kg: 40, reps: 8 }] }, plancha: { sets: [{ reps: 30 }] } }, startedAt: 1_000, finishedAt: 1_000 + 42.4 * 60000 };
  assert.equal(sessionMinutes(ok), 42);
  const session = { exercises: { prensa: { sets: [{ kg: 40, reps: 8 }, { kg: 40, reps: 8 }] } } };
  noteSetTime(session, 5_000);
  const finished = session.finishedAt;
  noteSetTime(session, 5_000 + 30 * 60000, true);
  assert.equal(session.finishedAt, finished);
  assert.equal(session.startedAt, 5_000);
  const old = migrate({ version: 1, sessions: [{ date: "2026-12-07", routine: "A", exercises: { prensa: { sets: [{ kg: 40, reps: 8 }, { kg: 40, reps: 8 }] } } }] });
  assert.equal(old.sessions[0].startedAt, undefined);
  assert.equal(sessionMinutes(old.sessions[0]), null);
});

test("racha y dos faltas seguidas", () => {
  const base = { planStart: "2026-12-07", sessions: [{ date: "2026-12-07", exercises: { prensa: { sets: [{ kg: 40, reps: 8 }] } } }] };
  assert.equal(streakInfo(base, "2026-12-07").streak, 1);
  assert.equal(streakInfo(base, "2026-12-09").streak, 1);
  assert.equal(streakInfo(base, "2026-12-09").missedInARow, 0);
  const missed = streakInfo({ planStart: "2026-12-07", sessions: [] }, "2026-12-11");
  assert.equal(missed.streak, 0);
  assert.equal(missed.missedInARow, 0);
  assert.equal(missed.empty, true);
});

test("validación, plural y máximo estimado", () => {
  assert.equal(checkSet({ metric: "reps" }, 0, 10), "El peso va de 0,5 a 400 kg, de a 0,5.");
  assert.equal(checkSet({ metric: "reps" }, 40.3, 10), "El peso va de 0,5 a 400 kg, de a 0,5.");
  assert.equal(checkSet({ metric: "reps" }, 99999, 500), "El peso va de 0,5 a 400 kg, de a 0,5.");
  assert.equal(checkSet({ metric: "reps" }, 40.5, 10.5), "Las repeticiones van de 1 a 100.");
  assert.equal(checkSet({ metric: "reps" }, 40, 10), "");
  assert.equal(checkSet({ metric: "sec" }, null, 4), "Los segundos van de 5 a 600.");
  assert.equal(checkSet({ metric: "sec" }, null, 30), "");
  assert.equal(checkLibre("-20", "10").ok, false);
  assert.deepEqual(checkLibre("120", ""), { ok: true, kcal: 120, p: 0 });
  assert.equal(checkBody("860").ok, false);
  assert.equal(checkBody("86,5").n, 86.5);
  assert.equal(checkWaist("").n, null);
  assert.equal(checkWaist("49").ok, false);
  assert.equal(checkWaist("80").n, 80);
  assert.equal(qtyAsk("taza"), "¿cuántas tazas?");
  assert.equal(qtyAsk("unidad"), "¿cuántas unidades?");
  assert.equal(estimatedMax([{ kg: 40, reps: 10 }, { kg: 100, reps: 13 }]), 53.5);
  assert.equal(estimatedMax([{ reps: 45 }]), null);
  assert.equal(fmtNum(100000.349), "100.000,3");
  assert.equal(routineIdFor("2026-12-14", "2026-12-07", { "2026-12-14": "A" }), "B");
});

test("comidas v5: carne 130 a 150 g, scoop y piso de proteína", () => {
  assert.equal(data.version, 5);
  assert.equal(data.combos_desayuno_merienda.length, 4);
  assert.ok(data.combos_desayuno_merienda.some((item) => item.id === "lacteo"));
  assert.ok(data.legacy_combos.some((item) => item.id === "licuado"));
  for (const option of proteina.options) {
    assert.ok(option.portion_g >= 130 && option.portion_g <= 150, option.id);
  }
  const pollo = proteina.options.find((item) => item.id === "pollo");
  assert.equal(pollo.portion_g, 140);
  assert.equal(pollo.kcal, 168);
  assert.equal(pollo.protein_g, 31.5);
  assert.equal(pollo.half.portion_g, 70);
  const arroz = carbo.options.find((item) => item.id === "arroz");
  assert.equal(arroz.portion_training_g, 155);
  assert.equal(arroz.portion_rest_g, 120);
  assert.equal(arroz.training.kcal, 566);
  assert.equal(arroz.rest.kcal, 438);
  const lentejas = carbo.options.find((item) => item.id === "lentejas");
  assert.equal(lentejas.protein_rule.type, "media_porcion");
  assert.match(lentejas.cooking, /20 a 25 minutos/);
  assert.equal(data.rules.lentejas_not_both_meals.includes("almuerzo"), true);
  assert.equal(data.rules.no_protein_powder, undefined);
  assert.match(data.rules.protein_powder, /1 scoop/);
  assert.equal(data.suplementos.creatina.recommended_g, 5);
  assert.equal(data.suplementos.scoop.protein_g, 24);
  assert.equal(data.suplementos.scoop.kcal, 120);
  assert.equal(data.targets.kcal_training, 2700);
  assert.equal(data.targets.kcal_rest, 2450);
  assert.equal(data.targets.protein_g_day, 170);
  assert.equal(data.targets.protein_floor_g, 140);
  assert.equal(data.targets.example.training.kcal, 2697);
  assert.equal(data.targets.example.training.protein_g, 176.8);
  assert.equal(data.targets.example.rest.kcal, 2441);
  assert.equal(data.targets.example.rest.protein_g, 171.8);
  assert.equal(data.eslabones.extra.options[0].kcal, 88);
});

test("el día elige entreno, descanso o sábado libre", () => {
  assert.equal(dayKind("2026-12-07", data), "training");
  assert.equal(dayKind("2026-12-08", data), "rest");
  assert.equal(dayKind("2026-12-08", data, true), "training");
  assert.equal(dayKind("2026-12-12", data, true), "free");
});

test("el total suma combo, plato, scoop y escala, y las lentejas bajan la proteína a la mitad", () => {
  const plate = { proteina: "pollo", carbohidrato: "arroz", verdura: "libre", extra: "aceite" };
  const one = plateTotals(plate, data, "training");
  assert.equal(one.kcal, 168 + 566 + 88);
  assert.equal(one.p, 31.5 + 11.1);
  assert.equal(one.half, false);
  const halfPlate = plateTotals({ ...plate, scale: 0.5 }, data, "training");
  assert.equal(halfPlate.kcal, one.kcal / 2);
  assert.equal(halfPlate.p, one.p / 2);
  const log = {
    desayuno: { items: ["huevos"], skipped: false, scale: 1 },
    merienda: { items: [], skipped: false },
    platos: [plate],
    extras: [],
    scoop: true,
  };
  const totals = mealTotals(log, data, "training");
  assert.equal(totals.kcal, 534 + one.kcal + 120);
  assert.equal(totals.p, 33.7 + one.p + 24);
  assert.equal(totals.eaten, 2);
  const legacy = mealTotals({ desayuno: { combo: "licuado" }, platos: [], extras: [] }, data, "training");
  assert.equal(legacy.kcal, 587);
  assert.equal(legacy.p, 35.9);
  const lentils = plateTotals({ ...plate, carbohidrato: "lentejas" }, data, "training");
  assert.equal(lentils.half, true);
  assert.equal(lentils.kcal, 84 + 563 + 88);
  assert.equal(lentils.p, 15.7 + 39.4);
  const rest = plateTotals(plate, data, "rest");
  assert.equal(rest.kcal, 168 + 438 + 88);
  assert.equal(lentilConflict([{ carbohidrato: "lentejas" }], { carbohidrato: "lentejas" }), true);
  assert.equal(lentilConflict([{ carbohidrato: "arroz" }], { carbohidrato: "lentejas" }), false);
});

test("migra un registro viejo sin borrar las sesiones", () => {
  const next = migrate({
    entrenos: [{ fecha: "2026-12-07", ejercicios: [{ id: "prensa", series: [{ peso: "40", repeticiones: "12" }] }] }],
    pesos: [{ fecha: "2026-12-07", peso: "86,5" }],
  });
  assert.equal(next.version, 1);
  assert.equal(next.sessions[0].exercises.prensa.sets[0].kg, 40);
  assert.equal(next.sessions[0].exercises.prensa.sets[0].reps, 12);
  assert.equal(next.weights[0].kg, 86.5);
  assert.ok(next.legacy);
});

test("migrate conserva la marca del scoop y Mis ítems", () => {
  const next = migrate({
    version: 1,
    planStart: "2026-12-07",
    sessions: [],
    weights: [],
    meals: {},
    scoopBrand: { kcal: 110, protein_g: 25, powder_g: 30 },
    myItems: [{ id: "oreo", name: "Oreo", unit: "galletita", kcal: 53, p: null, lastUsed: 5 }, { nope: true }],
  });
  assert.deepEqual(next.scoopBrand, { kcal: 110, protein_g: 25, powder_g: 30 });
  assert.equal(next.myItems.length, 1);
  assert.deepEqual(next.myItems[0], { id: "oreo", name: "Oreo", unit: "galletita", kcal: 53, p: null, lastUsed: 5 });
  assert.deepEqual(migrate({ version: 1 }).myItems, []);
  assert.equal(migrate({ version: 1 }).scoopBrand, undefined);
});

test("el scoop arranca apagado en días nuevos y los días viejos no se tocan", () => {
  assert.equal(blankMeals().scoop, false);
  const state = { meals: { "2026-12-07": { scoop: true, creatina: true }, "2026-12-06": { creatina: true } } };
  assert.equal(ensureMeals(state, "2026-12-07").scoop, true);
  assert.equal(ensureMeals(state, "2026-12-06").scoop, false);
  assert.equal(ensureMeals(state, "2026-12-09").scoop, false);
});

test("gramos propios de la proteína: kcal y proteína base × g / g base, sin escala", () => {
  const plate = { proteina: "pollo", carbohidrato: "arroz", verdura: "libre", extra: "aceite" };
  const base = plateTotals(plate, data, "training");
  assert.equal(base.grams, 140);
  assert.equal(base.adjusted, false);
  const adj = plateTotals({ ...plate, grams: { proteina: 100 } }, data, "training");
  assert.ok(Math.abs(adj.kcal - (120 + 566 + 88)) < 1e-9);
  assert.ok(Math.abs(adj.p - (22.5 + 11.1)) < 1e-9);
  assert.equal(adj.grams, 100);
  assert.equal(adj.adjusted, true);
  // la escala sigue valiendo para carbo y aceite, no para la carne con gramos propios
  const halfCarb = plateTotals({ ...plate, scale: 0.5, grams: { proteina: 100 } }, data, "training");
  assert.ok(Math.abs(halfCarb.kcal - (120 + (566 + 88) / 2)) < 1e-9);
  // sin gramos propios los gramos que se muestran siguen a la escala
  assert.equal(plateTotals({ ...plate, scale: 0.5 }, data, "training").grams, 70);
  // con lentejas la base es la media porción (70 g de pollo)
  const lentils = plateTotals({ ...plate, carbohidrato: "lentejas" }, data, "training");
  assert.equal(lentils.baseGrams, 70);
  const same = plateTotals({ ...plate, carbohidrato: "lentejas", grams: { proteina: 70 } }, data, "training");
  assert.ok(Math.abs(same.kcal - lentils.kcal) < 1e-9);
  const stored = ensureMeals({ meals: { d: { platos: [{ ...plate, grams: { proteina: "90" } }, { ...plate, grams: { proteina: 0 } }] } } }, "d");
  assert.deepEqual(stored.platos[0].grams, { proteina: 90 });
  assert.equal(stored.platos[1].grams, undefined);
});

test("Mis ítems: cantidad × valores por unidad, lo que falta cuenta 0 y se marca estimado", () => {
  const oreo = { kind: "mio", itemId: "a", name: "Oreo", unit: "galletita", kcal: 53, p: null, qty: 3 };
  const fit = { itemId: "b", name: "Fit", unit: "galletita", kcal: 30, p: 0.5, qty: 2 };
  assert.equal(isEstimated(oreo), true);
  assert.equal(isEstimated(fit), false);
  assert.equal(isEstimated({ kcal: null, p: null }), true);
  const log = { desayuno: { items: [], custom: [fit], skipped: false }, merienda: { items: [], skipped: false }, platos: [], colaciones: [oreo], extras: [] };
  const totals = mealTotals(log, data, "rest");
  assert.equal(totals.kcal, 3 * 53 + 2 * 30);
  assert.equal(totals.p, 0 + 2 * 0.5);
  assert.equal(totals.eaten, 1);
  assert.deepEqual(byLastUsed([{ id: "x", lastUsed: 1 }, { id: "y", lastUsed: 9 }, { id: "z" }]).map((i) => i.id), ["y", "x", "z"]);
  const day = ensureMeals({ meals: { d: { desayuno: { items: [], custom: [{ ...fit, qty: "2" }, { name: "", qty: 1 }] } } } }, "d");
  assert.equal(day.desayuno.custom.length, 1);
  assert.equal(day.desayuno.custom[0].qty, 2);
});

test("editar o borrar un ítem no cambia el total de lo ya anotado", () => {
  const entry = { kind: "mio", itemId: "oreo", name: "Oreo", unit: "galletita", kcal: 53, p: 1, qty: 2 };
  const log = {
    desayuno: { items: [], custom: [], skipped: false },
    merienda: { items: [], custom: [], skipped: false },
    platos: [],
    colaciones: [entry],
    extras: [],
  };
  const before = mealTotals(log, data, "rest");
  let items = [{ id: "oreo", name: "Oreo", unit: "galletita", kcal: 53, p: 1, lastUsed: 1 }];
  items = saveMyItem(items, { name: "Oreo light", unit: "unidad", kcal: "10", p: "0" }, "oreo").items;
  assert.equal(items[0].kcal, 10);
  assert.equal(items[0].name, "Oreo light");
  const edited = mealTotals(log, data, "rest");
  assert.equal(edited.kcal, before.kcal);
  assert.equal(edited.p, before.p);
  assert.deepEqual(log.colaciones[0], entry);
  items = deleteMyItem(items, "oreo");
  assert.equal(items.length, 0);
  const gone = mealTotals(log, data, "rest");
  assert.equal(gone.kcal, before.kcal);
  assert.equal(gone.p, before.p);
  assert.equal(log.colaciones[0].kcal, 53);
  assert.equal(log.colaciones[0].name, "Oreo");
});
