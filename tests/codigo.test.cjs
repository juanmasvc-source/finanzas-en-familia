// Prueba Codigo.js con una imitación de Google Sheets, sin cuenta de Google.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

function hojaFalsa(nombre) {
  const h = {
    nombre, celdas: [], validaciones: {},
    getLastRow() { return h.celdas.length; },
    getRange(a, b, c, d) {
      if (typeof a === "string") return { setDataValidation: (r) => { h.validaciones[a] = r; }, setNumberFormat() {} };
      const fila = a, col = b, filas = c || 1, cols = d || 1;
      return {
        setValues(valores) {
          valores.forEach((v, i) => { h.celdas[fila - 1 + i] = h.celdas[fila - 1 + i] || []; v.forEach((x, j) => { h.celdas[fila - 1 + i][col - 1 + j] = x; }); });
          return this;
        },
        getValues() {
          return Array.from({ length: filas }, (_, i) => Array.from({ length: cols }, (_, j) => (h.celdas[fila - 1 + i] || [])[col - 1 + j] ?? ""));
        },
        setFontWeight() { return this; },
      };
    },
    appendRow(v) { h.celdas.push(v); },
    setFrozenRows() {},
    clear() { h.celdas = []; },
  };
  return h;
}

function entorno({ correo = "ana@ejemplo.ec" } = {}) {
  const hojas = {};
  const enviados = [];
  const disparadores = [];
  const propiedades = {};
  const libro = {
    getSheetByName: (n) => hojas[n] || null,
    insertSheet: (n) => (hojas[n] = hojaFalsa(n)),
    getSpreadsheetTimeZone: () => "America/Guayaquil",
    getId: () => "hoja-123",
  };
  const ctx = vm.createContext({
    console,
    SpreadsheetApp: {
      getActiveSpreadsheet: () => libro,
      newDataValidation: () => ({ requireValueInList() { return this; }, build: () => "regla" }),
      getUi: () => ({ createMenu: () => ({ addItem() { return this; }, addToUi() {} }) }),
    },
    Session: { getActiveUser: () => ({ getEmail: () => correo }), getScriptTimeZone: () => "America/Guayaquil" },
    Utilities: { formatDate: () => "2026-12-27" },
    MailApp: { sendEmail: (para, asunto, cuerpo) => enviados.push({ para, asunto, cuerpo }) },
    PropertiesService: { getScriptProperties: () => ({ setProperty: (k, v) => { propiedades[k] = v; }, getProperty: (k) => propiedades[k] }) },
    ScriptApp: {
      getProjectTriggers: () => [...disparadores],
      deleteTrigger: (t) => disparadores.splice(disparadores.indexOf(t), 1),
      newTrigger: (fn) => {
        const t = { fn, getHandlerFunction: () => fn };
        const encadenar = { timeBased() { return this; }, everyDays() { return this; }, onMonthDay() { return this; }, atHour() { return this; }, create() { disparadores.push(t); return t; } };
        return encadenar;
      },
    },
  });
  for (const archivo of ["Logica.js", "Codigo.js"]) {
    vm.runInContext(fs.readFileSync(path.join(__dirname, "..", "apps-script", archivo), "utf8"), ctx);
  }
  return { ctx, hojas, enviados, disparadores, propiedades };
}

function preparar(e) {
  e.ctx.configurar();
  e.hojas.Familia.celdas.push(["Ana", "ana@ejemplo.ec", 1], ["Luis", "luis@ejemplo.ec", 1]);
  e.hojas["Pagos fijos"].celdas.push(["Luz", 29, 30]);
  e.hojas.Presupuesto.celdas[1][1] = 50; // Comida y supermercado
}

test("preparar la hoja crea todo", () => {
  const e = entorno();
  assert.match(e.ctx.configurar(), /Listo/);
  assert.deepEqual(Object.keys(e.hojas).sort(), ["Familia", "Movimientos", "Pagos fijos", "Presupuesto", "Resumen"]);
  assert.deepEqual(e.hojas.Movimientos.celdas[0], ["Fecha", "Quién", "Tipo", "Monto", "Categoría", "Descripción", "Compartido"]);
  assert.equal(e.hojas.Presupuesto.celdas[1][0], "Comida y supermercado");
  assert.equal(e.propiedades.ID_HOJA, "hoja-123");
  e.ctx.configurar(); // dos veces no duplica
  assert.equal(e.hojas.Presupuesto.celdas.length, 11);
});

test("registrar por texto reconoce a quien escribe", () => {
  const e = entorno();
  preparar(e);
  assert.equal(e.ctx.registrarTexto("super 60 compartido"), "Gasto de $60.00 en Comida y supermercado (compartido) registrado para Ana.");
  assert.deepEqual(JSON.parse(JSON.stringify(e.hojas.Movimientos.celdas[1])), ["2026-12-27", "Ana", "Gasto", 60, "Comida y supermercado", "super", "Sí"]);
  e.ctx.registrarTexto("luz 20 compartido", "Luis");
  assert.equal(e.hojas.Movimientos.celdas[2][1], "Luis");
  assert.deepEqual(JSON.parse(JSON.stringify(e.ctx.datosRegistro())), { familia: ["Ana", "Luis"], yo: "Ana" });
});

test("el resumen calcula cuentas claras y alertas", () => {
  const e = entorno();
  preparar(e);
  e.ctx.registrarTexto("super 60 compartido");
  e.ctx.registrarTexto("luz 20 compartido", "Luis");
  e.ctx.actualizarResumen();
  const texto = e.hojas.Resumen.celdas.map((f) => f.join(" | ")).join("\n");
  assert.match(texto, /Gastos \| 80/);
  assert.match(texto, /Luis le pasa a Ana \| 20/);
  assert.match(texto, /Comida y supermercado \(se pasó\) \| 1\.2/);
  assert.match(texto, /Luz \(2026-12-29\) \| 30/);
});

test("enviar el resumen por correo a la familia", () => {
  const e = entorno();
  preparar(e);
  e.ctx.registrarTexto("super 60 compartido");
  assert.match(e.ctx.enviarResumen(), /2 correos/);
  assert.equal(e.enviados[0].para, "ana@ejemplo.ec,luis@ejemplo.ec");
  assert.match(e.enviados[0].cuerpo, /Luis le pasa \$30\.00 a Ana/);
});

test("aviso diario de pagos y activación de avisos sin repetir", () => {
  const e = entorno();
  preparar(e);
  assert.equal(e.ctx.avisoDiario(), "Aviso enviado.");
  assert.match(e.enviados[0].cuerpo, /Luz: \$30\.00 en 2 días/);
  e.ctx.activarAvisos();
  e.ctx.activarAvisos();
  assert.deepEqual(e.disparadores.map((t) => t.fn).sort(), ["avisoDiario", "resumenMensual"]);
});

test("sin correos no envía nada", () => {
  const e = entorno();
  e.ctx.configurar();
  assert.match(e.ctx.enviarResumen(), /Agrega al menos un correo/);
  assert.equal(e.enviados.length, 0);
});

test("el resumen de la hoja muestra los gastos hormiga", () => {
  const e = entorno();
  preparar(e);
  for (let i = 0; i < 5; i++) e.ctx.registrarTexto("café 1,50");
  e.ctx.actualizarResumen();
  const texto = e.hojas.Resumen.celdas.map((f) => f.join(" | ")).join("\n");
  assert.match(texto, /Gastos hormiga/);
  assert.match(texto, /cafe: 5 veces, \$7\.50 este mes \| 90/);
});
