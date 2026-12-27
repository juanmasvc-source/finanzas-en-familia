const test = require("node:test");
const assert = require("node:assert/strict");
const L = require("../apps-script/Logica.js");

test("interpreta mensajes cortos", () => {
  assert.deepEqual(L.interpretarTexto("almuerzo 4,50"),
    { tipo: "Gasto", monto: 4.5, categoria: "Comida y supermercado", descripcion: "almuerzo", compartido: false });
  assert.equal(L.interpretarTexto("Supermaxi $85.30 compartido").compartido, true);
  assert.equal(L.interpretarTexto("Supermaxi $85.30 compartido").monto, 85.3);
  assert.equal(L.interpretarTexto("taxi al aeropuerto 12").categoria, "Transporte");
  assert.equal(L.interpretarTexto("planilla de luz 32.10").categoria, "Servicios básicos");
  assert.equal(L.interpretarTexto("pensión del colegio 180").categoria, "Educación");
});

test("ingresos y miles", () => {
  const sueldo = L.interpretarTexto("+ 1.250,00 sueldo de enero");
  assert.equal(sueldo.tipo, "Ingreso");
  assert.equal(sueldo.monto, 1250);
  assert.equal(sueldo.categoria, "Ingresos");
  assert.equal(L.interpretarTexto("me pagaron 300").tipo, "Ingreso");
});

test("la etiqueta # elige la categoría", () => {
  assert.equal(L.interpretarTexto("regalo para mamá 25 #salud").categoria, "Salud");
  assert.equal(L.interpretarTexto("algo raro 5 #mascotas").categoria, "mascotas");
  assert.equal(L.interpretarTexto("cosa rara 3").categoria, "Otros");
});

test("errores claros", () => {
  assert.throws(() => L.interpretarTexto(""), /Escribe qué gastaste/);
  assert.throws(() => L.interpretarTexto("almuerzo"), /No encontré el monto/);
  assert.throws(() => L.interpretarTexto("almuerzo 0"), /mayor que cero/);
});

const MOVS = [
  { fecha: "2026-12-01", quien: "Ana", tipo: "Ingreso", monto: 1000, categoria: "Ingresos", compartido: false },
  { fecha: "2026-12-02", quien: "Ana", tipo: "Gasto", monto: 90, categoria: "Comida y supermercado", compartido: true },
  { fecha: "2026-12-03", quien: "Luis", tipo: "Gasto", monto: 30, categoria: "Servicios básicos", compartido: true },
  { fecha: "2026-12-04", quien: "Luis", tipo: "Gasto", monto: 15.5, categoria: "Ocio", compartido: false },
  { fecha: "2026-11-30", quien: "Ana", tipo: "Gasto", monto: 999, categoria: "Ocio", compartido: true },
];

test("resumen del mes", () => {
  const r = L.resumenMes(MOVS, "2026-12");
  assert.equal(r.ingresos, 1000);
  assert.equal(r.gastos, 135.5);
  assert.equal(r.balance, 864.5);
  assert.deepEqual(r.porPersona, { Ana: 90, Luis: 45.5 });
  assert.equal(r.porCategoria.Ocio, 15.5);
});

test("alertas de presupuesto", () => {
  const r = L.resumenMes(MOVS, "2026-12");
  const a = L.alertasPresupuesto(r, { "Comida y supermercado": 100, Ocio: 10, Salud: 50 });
  assert.equal(a[0].categoria, "Ocio");
  assert.equal(a[0].estado, "pasado");
  assert.equal(a.find((x) => x.categoria === "Comida y supermercado").estado, "cerca");
  assert.equal(a.find((x) => x.categoria === "Salud").estado, "bien");
});

test("cuentas claras en partes iguales", () => {
  const c = L.cuentasClaras(MOVS, "2026-12", { Ana: 1, Luis: 1 });
  assert.equal(c.total, 120);
  assert.deepEqual(c.transferencias, [{ de: "Luis", para: "Ana", monto: 30 }]);
});

test("cuentas claras con partes distintas y tres personas", () => {
  const movs = [
    { fecha: "2026-12-01", quien: "Ana", tipo: "Gasto", monto: 100, compartido: true },
    { fecha: "2026-12-02", quien: "Luis", tipo: "Gasto", monto: 50, compartido: true },
  ];
  // Ana paga la mitad, Luis y Sofía una cuarta parte cada uno.
  const c = L.cuentasClaras(movs, "2026-12", { Ana: 2, Luis: 1, Sofia: 1 });
  const suma = c.transferencias.reduce((s, t) => s + t.monto, 0);
  assert.deepEqual(c.saldos, { Ana: 25, Luis: 12.5, Sofia: -37.5 });
  assert.equal(suma, 37.5);
  assert.ok(c.transferencias.every((t) => t.de === "Sofia"));
});

test("cuentas claras sin gastos compartidos", () => {
  assert.deepEqual(L.cuentasClaras([], "2026-12", {}), { total: 0, saldos: {}, transferencias: [] });
});

test("próximos pagos, con cambio de mes y meses cortos", () => {
  const pagos = [{ nombre: "Luz", dia: 29, monto: 30 }, { nombre: "Arriendo", dia: 1, monto: 400 }, { nombre: "Internet", dia: 15, monto: 25 }];
  const p = L.proximosPagos(pagos, "2026-12-27", 5);
  assert.deepEqual(p.map((x) => [x.nombre, x.vence, x.faltan]), [["Luz", "2026-12-29", 2], ["Arriendo", "2027-01-01", 5]]);
  const febrero = L.proximosPagos([{ nombre: "Agua", dia: 31, monto: 10 }], "2027-02-20", 10);
  assert.equal(febrero[0].vence, "2027-02-28");
});

test("texto del resumen", () => {
  const r = L.resumenMes(MOVS, "2026-12");
  const texto = L.textoResumen(r, L.alertasPresupuesto(r, { Ocio: 10 }), L.cuentasClaras(MOVS, "2026-12", { Ana: 1, Luis: 1 }),
    [{ nombre: "Luz", monto: 30, vence: "2026-12-29", faltan: 2 }]);
  assert.match(texto, /Balance: \$864\.50/);
  assert.match(texto, /Ocio: 155% usado/);
  assert.match(texto, /Luis le pasa \$30\.00 a Ana/);
  assert.match(texto, /Luz: \$30\.00 el 2026-12-29 \(en 2 días\)/);
});

test("comparación con el mes anterior", () => {
  const movs = [
    { fecha: "2026-11-05", quien: "Ana", tipo: "Gasto", monto: 100, categoria: "Comida y supermercado" },
    { fecha: "2026-11-06", quien: "Ana", tipo: "Gasto", monto: 50, categoria: "Ocio" },
    { fecha: "2026-12-05", quien: "Ana", tipo: "Gasto", monto: 160, categoria: "Comida y supermercado" },
    { fecha: "2026-12-06", quien: "Ana", tipo: "Gasto", monto: 20, categoria: "Ocio" },
    { fecha: "2026-12-07", quien: "Ana", tipo: "Gasto", monto: 15, categoria: "Salud" },
  ];
  const c = L.compararConMesAnterior(movs, "2026-12");
  assert.equal(c.mesAnterior, "2026-11");
  assert.equal(c.diferencia, 45);
  assert.deepEqual(c.cambios[0], { categoria: "Comida y supermercado", ahora: 160, antes: 100, diferencia: 60, porcentaje: 60 });
  assert.equal(c.cambios.find((x) => x.categoria === "Salud").porcentaje, null);
  assert.equal(L.compararConMesAnterior(movs, "2026-01").mesAnterior, "2025-12");
});

test("gastos hormiga", () => {
  const movs = [];
  for (let d = 1; d <= 6; d++) movs.push({ fecha: `2026-12-0${d}`, quien: "Luis", tipo: "Gasto", monto: 1.75, categoria: "Comida y supermercado", descripcion: "café de la tarde" });
  movs.push({ fecha: "2026-12-07", quien: "Luis", tipo: "Gasto", monto: 300, categoria: "Vivienda", descripcion: "arriendo" });
  movs.push({ fecha: "2026-12-08", quien: "Luis", tipo: "Gasto", monto: 2, categoria: "Transporte", descripcion: "bus" });
  const h = L.gastosHormiga(movs, "2026-12");
  assert.deepEqual(h, [{ nombre: "cafe", categoria: "Comida y supermercado", veces: 6, total: 10.5, alAnio: 126 }]);
});

test("el resumen incluye la comparación y los gastos hormiga", () => {
  const r = L.resumenMes(MOVS, "2026-12");
  const comparacion = { mesAnterior: "2026-11", gastosAntes: 100, diferencia: 35.5, cambios: [{ categoria: "Ocio", diferencia: 15.5, porcentaje: null }] };
  const texto = L.textoResumen(r, [], null, [], comparacion, [{ nombre: "cafe", veces: 6, total: 10.5, alAnio: 126 }]);
  assert.match(texto, /Frente a 2026-11: gastaron \$35\.50 más/);
  assert.match(texto, /cafe: 6 veces, \$10\.50 este mes \(unos \$126\.00 al año\)/);
});
