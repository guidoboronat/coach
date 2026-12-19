import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { chromium } from "playwright-core";

const base = process.env.BASE_URL || "http://127.0.0.1:8642";
const shots = process.env.SHOTS || "/opt/cursor/artifacts";

const browser = await chromium.launch({ channel: "chrome", headless: true });
const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
await page.clock.install({ time: new Date(2026, 11, 7, 19, 0, 0) });
await page.goto(base);
await page.waitForSelector("[data-current-exercise]");
assert.match(await page.locator("[data-current-set]").innerText(), /Peso/);
assert.doesNotMatch(await page.locator("[data-current-set]").innerText(), /c\/u/);
await page.locator("[data-action=goto][data-index='4']").click();
assert.match(await page.locator("[data-current-set]").innerText(), /Peso \(kg c\/u\)/);
await page.locator("[data-action=goto][data-index='0']").click();
assert.equal(await page.locator("[data-field=kg]").inputValue(), "40");
assert.equal(await page.locator("[data-field=reps]").inputValue(), "10");

async function logSession() {
  for (let guard = 0; guard < 30; guard++) {
    const text = await page.locator("body").innerText();
    if (text.includes("Sesión anotada")) return;
    const card = page.locator("[data-current-exercise]");
    const metric = await card.getAttribute("data-metric");
    const repMax = await card.getAttribute("data-rep-max");
    if (metric !== "sec") await page.locator("[data-field=kg]").fill("40");
    await page.locator("[data-field=reps]").fill(repMax);
    await page.locator("[data-action=confirm-set]").click();
  }
  throw new Error("la sesión no se cerró");
}

await logSession();
let saved = await page.evaluate(() => JSON.parse(localStorage.getItem("coach-entreno-v1")));
assert.equal(saved.sessions[0].date, "2026-12-07");
assert.equal(saved.sessions[0].routine, "A");
assert.equal(saved.sessions[0].exercises.prensa.sets.length, 3);
assert.ok(saved.sessions[0].exercises.prensa.sets.every((set) => set.reps === 12 && set.kg === 40));
assert.equal(saved.sessions[0].exercises.plancha.sets.length, 2);

await page.reload();
await page.waitForSelector("text=Sesión anotada");
saved = await page.evaluate(() => JSON.parse(localStorage.getItem("coach-entreno-v1")));
assert.equal(saved.sessions.length, 1);

await page.clock.setFixedTime(new Date(2026, 11, 11, 19, 0, 0));
await page.reload();
await page.waitForSelector("[data-suggestion]");
const suggestion = await page.locator("[data-suggestion]").innerText();
assert.match(suggestion, /5 kg/);
assert.equal(await page.locator("[data-field=kg]").inputValue(), "45");
assert.match(await page.locator("body").innerText(), /Última vez \(lun 7\/12\): 40 kg · 12\/12\/12/);

await page.locator("[data-action=toggle-routine]").click();
await page.waitForSelector("text=Rutina B");
await page.locator("[data-action=toggle-routine]").click();
await page.waitForSelector("[data-suggestion]");

await mkdir(shots, { recursive: true });
await page.screenshot({ path: `${shots}/screenshot_hoy_viernes.png` });

await page.locator("[data-tab=comidas]").click();
await page.waitForSelector("#plate-kcal");
// bloque Hoy: 3 interruptores juntos, el scoop arranca apagado y tenis aparece también en día de gym
assert.equal(await page.locator("#creatina [role=switch]").count(), 3);
assert.equal(await page.locator("#scoop-check").getAttribute("aria-checked"), "false");
assert.equal(await page.locator("#tennis-check").count(), 1);
await page.locator("#scoop-check").click();
assert.equal(await page.locator("#scoop-check").getAttribute("aria-checked"), "true");
await page.locator("[data-eslabon=proteina][data-id=pollo]").click();
await page.locator("[data-eslabon=carbohidrato][data-id=arroz]").click();
await page.locator("[data-eslabon=verdura][data-id=libre]").click();
await page.waitForFunction(() => document.querySelector("#plate-kcal")?.textContent?.includes("822"));
assert.match(await page.locator("#plate-protein").innerText(), /42,6/);
await page.locator("[data-action=log-plate]").click();
await page.locator("[data-meal=desayuno][data-combo=huevos]").click();
await page.waitForFunction(() => document.querySelector("#total-kcal")?.textContent?.includes("1.476"));
assert.match(await page.locator("#total-protein").innerText(), /100,3/);
await page.locator("#creatina-check").click();
await page.waitForSelector("#creatina-check[aria-checked=true]");
await page.locator("#creatina").scrollIntoViewIfNeeded();
await page.screenshot({ path: `${shots}/screenshot_comidas_creatina.png` });
await page.locator("[data-eslabon=proteina][data-id=pollo]").click();
await page.locator("[data-eslabon=carbohidrato][data-id=lentejas]").click();
await page.locator("[data-eslabon=verdura][data-id=libre]").click();
await page.waitForSelector("text=20 a 25 minutos");
await page.waitForSelector("text=70 g");
await page.locator("[data-action=log-plate]").click();
await page.locator("[data-eslabon=carbohidrato][data-id=lentejas]").click();
await page.waitForSelector("#lentil-warn");
await page.locator("#lentil-warn").scrollIntoViewIfNeeded();
await page.screenshot({ path: `${shots}/screenshot_comidas_lentejas_regla.png` });
const foodText = await page.locator("body").innerText();
assert.match(foodText, /Scoop/);
assert.doesNotMatch(foodText, /no entra proteína en polvo/i);
await page.screenshot({ path: `${shots}/screenshot_hoy_creatina.png` });

await page.reload();
await page.locator("[data-tab=comidas]").click();
await page.waitForFunction(() => document.querySelector("#total-kcal")?.textContent?.includes("2.211"));

// días anteriores: mirar un día vacío no crea registro; editar sí; "Volver a hoy" regresa
await page.locator("[data-action=day-prev]").click();
await page.waitForSelector("text=No es hoy");
assert.match(await page.locator("h1").innerText(), /jueves 10 dic/);
assert.match(await page.locator("#total-protein").innerText(), /^0 \/ 170/);
saved = await page.evaluate(() => JSON.parse(localStorage.getItem("coach-entreno-v1")));
assert.equal(saved.meals["2026-12-10"], undefined);
await page.locator("#scoop-check").click();
saved = await page.evaluate(() => JSON.parse(localStorage.getItem("coach-entreno-v1")));
assert.equal(saved.meals["2026-12-10"].scoop, true);
assert.equal(saved.meals["2026-12-11"].platos.length, 2);
await page.locator("[data-action=go-today]").click();
await page.waitForFunction(() => document.querySelector("#total-kcal")?.textContent?.includes("2.211"));
assert.equal(await page.locator("[data-action=day-next]").isDisabled(), true);

// gramos de la carne: "Ajustar" plegado, −10 cuatro veces (140 → 100 g), y también en un plato ya anotado
await page.locator("[data-eslabon=proteina][data-id=pollo]").click();
await page.locator("[data-eslabon=carbohidrato][data-id=arroz]").click();
await page.locator("[data-eslabon=verdura][data-id=libre]").click();
assert.equal(await page.locator(".grams-row").count(), 0);
await page.locator("[data-action=adjust][data-target=draft]").click();
for (let i = 0; i < 4; i++) await page.locator("[data-action=grams][data-target=draft][data-delta='-10']").click();
assert.equal(await page.locator("[data-grams-target=draft]").inputValue(), "100");
await page.waitForFunction(() => document.querySelector("#plate-kcal")?.textContent?.includes("774"));
assert.match(await page.locator("#plate-protein").innerText(), /33,6/);
await page.locator("[data-action=log-plate]").click();
assert.match(await page.locator("body").innerText(), /Pechuga de pollo 100 g/);
saved = await page.evaluate(() => JSON.parse(localStorage.getItem("coach-entreno-v1")));
assert.deepEqual(saved.meals["2026-12-11"].platos[2].grams, { proteina: 100 });
await page.locator("[data-action=adjust][data-target='2']").click();
await page.locator("[data-action=grams][data-target='2'][data-delta='10']").click();
saved = await page.evaluate(() => JSON.parse(localStorage.getItem("coach-entreno-v1")));
assert.deepEqual(saved.meals["2026-12-11"].platos[2].grams, { proteina: 110 });
// Mis ítems: crear "Oreo" sin proteína, anotar 2 con un toque en la cantidad y 6 con "Más"
await page.locator("[data-action=mine-new][data-slot=colacion]").click();
await page.locator("#mine-name").fill("Oreo");
await page.locator("#mine-unit").fill("galletita");
await page.locator("#mine-kcal").fill("53");
await page.locator("[data-action=mine-save]").click();
await page.locator("[data-action=mine-qty][data-qty='2']").click();
let col = await page.locator("#colaciones").innerText();
assert.match(col, /Oreo · 2 × galletita · 106 kcal · 0 g/);
assert.match(col, /estimado/);
await page.locator("[data-action=mine-pick][data-slot=colacion]").click();
await page.locator("[data-action=mine-more]").click();
await page.locator("[data-action=mine-step][data-delta='1']").click();
assert.equal(await page.locator("#mine-qty-num").innerText(), "6");
await page.locator("[data-action=mine-qty][data-qty='6']").click();
saved = await page.evaluate(() => JSON.parse(localStorage.getItem("coach-entreno-v1")));
assert.equal(saved.myItems.length, 1);
const mine = saved.meals["2026-12-11"].colaciones.filter((c) => c.kind === "mio");
assert.deepEqual(mine.map((c) => [c.name, c.qty, c.kcal, c.p]), [["Oreo", 2, 53, null], ["Oreo", 6, 53, null]]);

await page.locator("[data-tab=progreso]").click();
await page.locator("#weight-input").fill("86,5");
await page.locator("[data-action=save-weight]").click();
await page.waitForSelector("text=Prensa de piernas");
assert.match(await page.locator("[data-action=prog][data-id=prensa]").innerText(), /Máx\. estimado: .* kg/);
assert.doesNotMatch(await page.locator("[data-action=prog][data-id=prensa]").innerText(), /c\/u/);
await page.locator("[data-action=prog][data-id=rdl]").click();
assert.match(await page.locator("[data-action=prog][data-id=rdl]").innerText(), /Máx\. estimado: .* kg c\/u/);
await page.locator("summary", { hasText: "Historial" }).click();
assert.match(await page.locator("table").first().innerText(), /kg c\/u/);
await page.screenshot({ path: `${shots}/screenshot_progreso_ranking.png` });

await page.locator("[data-tab=constancia]").click();
await page.waitForSelector("text=Nunca faltar dos seguidos");
await page.screenshot({ path: `${shots}/screenshot_constancia_racha.png` });

await page.locator("[data-tab=plan]").click();
await page.waitForSelector("text=8 a 12 semanas");
await page.screenshot({ path: `${shots}/screenshot_plan_reglas.png` });

await page.clock.setFixedTime(new Date(2026, 11, 8, 19, 0, 0));
await page.reload();
await page.locator("[data-tab=comidas]").click();
await page.waitForSelector("text=Porciones de descanso");
const restText = await page.locator("body").innerText();
assert.match(restText, /2\.450/);
assert.match(restText, /120 g crudos/);
assert.doesNotMatch(restText, /155 g crudos/);

await page.clock.setFixedTime(new Date(2026, 11, 12, 12, 0, 0));
await page.reload();
await page.locator("[data-tab=comidas]").click();
await page.waitForSelector("text=Día libre");
assert.equal(await page.locator("[data-meal=almuerzo]").count(), 0);
await page.locator("[data-tab=hoy]").click();
assert.equal(await page.locator("[data-action=start-makeup]").innerText(), "Hacer la rutina pendiente (A)");

await page.clock.setFixedTime(new Date(2026, 11, 13, 10, 0, 0));
await page.reload();
const makeup = page.locator("[data-action=start-makeup]");
await makeup.waitFor();
assert.equal(await makeup.innerText(), "Hacer la rutina pendiente (A)");
await makeup.click();
await page.waitForSelector("[data-current-exercise]");
assert.match(await page.locator("body").innerText(), /Rutina A/);
assert.match(await page.locator("body").innerText(), /Última vez \(lun 7\/12\)/);

await browser.close();
console.log("e2e ok");
