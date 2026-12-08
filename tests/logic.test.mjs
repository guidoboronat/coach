import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import {
  dayKind,
  epley,
  lentilConflict,
  mealTotals,
  plateTotals,
  routineIdFor,
  streakInfo,
  baseLoad,
  suggestion,
} from "../js/logic.js";
import { EXERCISES } from "../js/plan.js";
import { migrate } from "../js/storage.js";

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
  assert.equal(routineIdFor("2026-12-07", "2026-12-07", { "2026-12-07": "B" }), "B");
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

test("racha y dos faltas seguidas", () => {
  const base = { planStart: "2026-12-07", sessions: [{ date: "2026-12-07", exercises: { prensa: { sets: [{ kg: 40, reps: 8 }] } } }] };
  assert.equal(streakInfo(base, "2026-12-07").streak, 1);
  assert.equal(streakInfo(base, "2026-12-09").streak, 1);
  assert.equal(streakInfo(base, "2026-12-09").missedInARow, 0);
  const missed = streakInfo({ planStart: "2026-12-07", sessions: [] }, "2026-12-11");
  assert.equal(missed.streak, 0);
  assert.equal(missed.missedInARow, 2);
});

test("comidas v4: eslabones, cuatro combos, creatina y media porción", () => {
  assert.equal(data.version, 4);
  assert.equal(data.combos_desayuno_merienda.length, 4);
  assert.equal(data.combos_desayuno_merienda.some((item) => /polvo|whey|scoop/i.test(item.name)), false);
  const pollo = proteina.options.find((item) => item.id === "pollo");
  assert.equal(pollo.kcal, 216);
  assert.equal(pollo.protein_g, 40.5);
  assert.equal(pollo.half.portion_g, 90);
  assert.equal(pollo.half.protein_g, 20.3);
  const arroz = carbo.options.find((item) => item.id === "arroz");
  assert.equal(arroz.portion_training_g, 130);
  assert.equal(arroz.training.protein_g, 9.3);
  const lentejas = carbo.options.find((item) => item.id === "lentejas");
  assert.equal(lentejas.protein_rule.type, "media_porcion");
  assert.equal(lentejas.training.kcal, 528);
  assert.equal(lentejas.training.protein_g, 36.9);
  assert.match(lentejas.cooking, /20 a 25 minutos/);
  assert.equal(data.rules.lentejas_not_both_meals.includes("almuerzo"), true);
  assert.equal(data.suplementos.creatina.recommended_g, 5);
  assert.equal(data.targets.kcal_training, 2700);
  assert.equal(data.eslabones.extra.options[0].kcal, 88);
});

test("el día elige entreno, descanso o sábado libre", () => {
  assert.equal(dayKind("2026-12-07", data), "training");
  assert.equal(dayKind("2026-12-08", data), "rest");
  assert.equal(dayKind("2026-12-08", data, true), "training");
  assert.equal(dayKind("2026-12-12", data, true), "free");
});

test("el total suma combo, plato y aceite, y las lentejas bajan la proteína a la mitad", () => {
  const plate = { proteina: "pollo", carbohidrato: "arroz", verdura: "libre", extra: "aceite" };
  const one = plateTotals(plate, data, "training");
  assert.equal(one.kcal, 216 + 475 + 88);
  assert.equal(one.p, 40.5 + 9.3);
  assert.equal(one.half, false);
  const log = {
    desayuno: { combo: "licuado", skipped: false },
    merienda: { combo: null, skipped: false },
    platos: [plate],
    extras: [],
  };
  const totals = mealTotals(log, data, "training");
  assert.equal(totals.kcal, 587 + one.kcal);
  assert.equal(totals.p, 35.9 + one.p);
  assert.equal(totals.eaten, 2);
  const lentils = plateTotals({ ...plate, carbohidrato: "lentejas" }, data, "training");
  assert.equal(lentils.half, true);
  assert.equal(lentils.kcal, 108 + 528 + 88);
  assert.equal(lentils.p, 20.3 + 36.9);
  const rest = plateTotals(plate, data, "rest");
  assert.equal(rest.kcal, 216 + 365 + 88);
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
