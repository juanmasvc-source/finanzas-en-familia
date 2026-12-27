/*
 * Finanzas en Familia: la parte que trabaja con Google Sheets.
 * Los cálculos están en Logica.js.
 */

var HOJAS = {
  movimientos: { nombre: "Movimientos", columnas: ["Fecha", "Quién", "Tipo", "Monto", "Categoría", "Descripción", "Compartido"] },
  familia: { nombre: "Familia", columnas: ["Nombre", "Correo", "Parte en gastos compartidos"] },
  presupuesto: { nombre: "Presupuesto", columnas: ["Categoría", "Límite mensual"] },
  pagos: { nombre: "Pagos fijos", columnas: ["Nombre", "Día del mes", "Monto"] },
  resumen: { nombre: "Resumen", columnas: [] },
};

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu("Finanzas en familia")
    .addItem("1. Preparar la hoja", "configurar")
    .addItem("Registrar un gasto rápido", "abrirRegistro")
    .addItem("Actualizar el resumen", "actualizarResumen")
    .addItem("Enviar el resumen del mes por correo", "enviarResumen")
    .addItem("Activar avisos automáticos", "activarAvisos")
    .addToUi();
}

function libro_() {
  // En la aplicación web no hay "hoja activa": se usa la que se guardó al preparar la hoja.
  var libro = SpreadsheetApp.getActiveSpreadsheet();
  if (libro) return libro;
  var id = PropertiesService.getScriptProperties().getProperty("ID_HOJA");
  if (!id) throw new Error("Primero abre la hoja y usa el menú Finanzas en familia → Preparar la hoja.");
  return SpreadsheetApp.openById(id);
}

function hoja_(clave) {
  var datos = HOJAS[clave];
  var libro = libro_();
  var hoja = libro.getSheetByName(datos.nombre);
  if (!hoja) {
    hoja = libro.insertSheet(datos.nombre);
    if (datos.columnas.length) {
      hoja.getRange(1, 1, 1, datos.columnas.length).setValues([datos.columnas]).setFontWeight("bold");
      hoja.setFrozenRows(1);
    }
  }
  return hoja;
}

function filas_(clave) {
  var hoja = hoja_(clave);
  var ultima = hoja.getLastRow();
  if (ultima < 2) return [];
  return hoja.getRange(2, 1, ultima - 1, HOJAS[clave].columnas.length).getValues()
    .filter(function (f) { return f.some(function (c) { return c !== "" && c !== null; }); });
}

function zona_() {
  return libro_().getSpreadsheetTimeZone() || Session.getScriptTimeZone();
}

function fechaIso_(valor) {
  if (valor instanceof Date) return Utilities.formatDate(valor, zona_(), "yyyy-MM-dd");
  return String(valor).slice(0, 10);
}

function hoyIso_() {
  return Utilities.formatDate(new Date(), zona_(), "yyyy-MM-dd");
}

/** Crea las hojas, los encabezados y unos valores de ejemplo para empezar. */
function configurar() {
  PropertiesService.getScriptProperties().setProperty("ID_HOJA", libro_().getId());
  Object.keys(HOJAS).forEach(hoja_);
  var presupuesto = hoja_("presupuesto");
  if (presupuesto.getLastRow() < 2) {
    var categorias = Object.keys(CATEGORIAS).concat([CATEGORIA_OTRO]);
    presupuesto.getRange(2, 1, categorias.length, 2).setValues(categorias.map(function (c) { return [c, ""]; }));
  }
  var movimientos = hoja_("movimientos");
  var reglaTipo = SpreadsheetApp.newDataValidation().requireValueInList(["Gasto", "Ingreso"], true).build();
  var reglaCompartido = SpreadsheetApp.newDataValidation().requireValueInList(["Sí", "No"], true).build();
  movimientos.getRange("C2:C").setDataValidation(reglaTipo);
  movimientos.getRange("G2:G").setDataValidation(reglaCompartido);
  movimientos.getRange("D2:D").setNumberFormat("$#,##0.00");
  return "Listo. Escribe los nombres de tu familia en la hoja Familia y, si quieres, los límites en Presupuesto.";
}

function leerMovimientos_() {
  return filas_("movimientos").map(function (f) {
    return {
      fecha: fechaIso_(f[0]),
      quien: String(f[1]),
      tipo: f[2] === "Ingreso" ? "Ingreso" : "Gasto",
      monto: Number(f[3]) || 0,
      categoria: String(f[4] || CATEGORIA_OTRO),
      descripcion: String(f[5] || ""),
      compartido: String(f[6]).toLowerCase().indexOf("s") === 0,
    };
  });
}

function leerFamilia_() {
  return filas_("familia").map(function (f) {
    return { nombre: String(f[0]).trim(), correo: String(f[1]).trim(), parte: f[2] === "" ? 1 : Number(f[2]) };
  }).filter(function (p) { return p.nombre; });
}

function leerPresupuesto_() {
  var r = {};
  filas_("presupuesto").forEach(function (f) { if (f[0] && Number(f[1]) > 0) r[String(f[0])] = Number(f[1]); });
  return r;
}

function leerPagos_() {
  return filas_("pagos").filter(function (f) { return f[0]; })
    .map(function (f) { return { nombre: String(f[0]), dia: Number(f[1]), monto: Number(f[2]) || 0 }; });
}

/** Quién está usando la hoja, según su correo en la hoja Familia. */
function quienSoy_() {
  var correo = "";
  try { correo = Session.getActiveUser().getEmail().toLowerCase(); } catch (e) { correo = ""; }
  var persona = leerFamilia_().filter(function (p) { return p.correo.toLowerCase() === correo && correo; })[0];
  return persona ? persona.nombre : "";
}

/** Lo usa la ventana de registro: nombres de la familia y quién está escribiendo. */
function datosRegistro() {
  return { familia: leerFamilia_().map(function (p) { return p.nombre; }), yo: quienSoy_() };
}

/** Registra un movimiento escrito como mensaje corto, por ejemplo "almuerzo 4,50". */
function registrarTexto(texto, quien) {
  var m = interpretarTexto(texto);
  var persona = String(quien || quienSoy_() || "Sin nombre").trim();
  hoja_("movimientos").appendRow([hoyIso_(), persona, m.tipo, m.monto, m.categoria, m.descripcion, m.compartido ? "Sí" : "No"]);
  return (m.tipo === "Ingreso" ? "Ingreso" : "Gasto") + " de " + dolares(m.monto) + " en " + m.categoria
    + (m.compartido ? " (compartido)" : "") + " registrado para " + persona + ".";
}

function abrirRegistro() {
  var html = HtmlService.createHtmlOutputFromFile("Registro").setWidth(360).setHeight(330);
  SpreadsheetApp.getUi().showModalDialog(html, "Registrar un gasto");
}

/** Versión web para el celular: Implementar → Nueva implementación → Aplicación web. */
function doGet() {
  return HtmlService.createHtmlOutputFromFile("Registro")
    .setTitle("Registrar un gasto")
    .addMetaTag("viewport", "width=device-width, initial-scale=1");
}

function calcular_(mes) {
  var movimientos = leerMovimientos_();
  var familia = leerFamilia_();
  var partes = {};
  familia.forEach(function (p) { partes[p.nombre] = p.parte; });
  var resumen = resumenMes(movimientos, mes);
  return {
    resumen: resumen,
    alertas: alertasPresupuesto(resumen, leerPresupuesto_()),
    cuentas: cuentasClaras(movimientos, mes, partes),
    pagos: proximosPagos(leerPagos_(), hoyIso_(), 7),
    comparacion: compararConMesAnterior(movimientos, mes),
    hormiga: gastosHormiga(movimientos, mes),
    familia: familia,
  };
}

/** Escribe la hoja Resumen del mes actual. */
function actualizarResumen() {
  var mes = hoyIso_().slice(0, 7);
  var c = calcular_(mes);
  var hoja = hoja_("resumen");
  hoja.clear();
  var filas = [["Resumen de " + mes, ""], ["Ingresos", c.resumen.ingresos], ["Gastos", c.resumen.gastos], ["Balance", c.resumen.balance], ["", ""],
    ["Gasto por categoría", ""]];
  Object.keys(c.resumen.porCategoria).sort(function (a, b) { return c.resumen.porCategoria[b] - c.resumen.porCategoria[a]; })
    .forEach(function (k) { filas.push([k, c.resumen.porCategoria[k]]); });
  filas.push(["", ""], ["Gasto por persona", ""]);
  Object.keys(c.resumen.porPersona).forEach(function (k) { filas.push([k, c.resumen.porPersona[k]]); });
  if (c.comparacion.gastosAntes) {
    filas.push(["", ""], ["Frente a " + c.comparacion.mesAnterior, c.comparacion.diferencia]);
    c.comparacion.cambios.filter(function (x) { return x.diferencia > 0; }).slice(0, 3)
      .forEach(function (x) { filas.push([x.categoria + " subió", x.diferencia]); });
  }
  if (c.hormiga.length) {
    filas.push(["", ""], ["Gastos hormiga (chicos pero frecuentes)", "Al año"]);
    c.hormiga.slice(0, 5).forEach(function (g) { filas.push([g.nombre + ": " + g.veces + " veces, " + dolares(g.total) + " este mes", g.alAnio]); });
  }
  filas.push(["", ""], ["Presupuesto", "% usado"]);
  c.alertas.forEach(function (a) { filas.push([a.categoria + (a.estado === "pasado" ? " (se pasó)" : a.estado === "cerca" ? " (cerca)" : ""), a.porcentaje === null ? "" : a.porcentaje / 100]); });
  filas.push(["", ""], ["Cuentas claras (gastos compartidos)", c.cuentas.total]);
  if (!c.cuentas.transferencias.length) filas.push(["Están a mano", ""]);
  c.cuentas.transferencias.forEach(function (t) { filas.push([t.de + " le pasa a " + t.para, t.monto]); });
  filas.push(["", ""], ["Pagos de los próximos 7 días", ""]);
  if (!c.pagos.length) filas.push(["Ninguno", ""]);
  c.pagos.forEach(function (p) { filas.push([p.nombre + " (" + p.vence + ")", p.monto]); });
  hoja.getRange(1, 1, filas.length, 2).setValues(filas);
  hoja.getRange(1, 1).setFontWeight("bold");
  return "Resumen actualizado.";
}

function correos_(familia) {
  return familia.map(function (p) { return p.correo; }).filter(function (c) { return /@/.test(c); });
}

/** Envía por correo el resumen del mes (por defecto, el actual) a la familia. */
function enviarResumen(mes) {
  mes = typeof mes === "string" ? mes : hoyIso_().slice(0, 7);
  var c = calcular_(mes);
  var destinos = correos_(c.familia);
  if (!destinos.length) return "Agrega al menos un correo en la hoja Familia.";
  MailApp.sendEmail(destinos.join(","), "Finanzas en familia: resumen de " + mes, textoResumen(c.resumen, c.alertas, c.cuentas, c.pagos, c.comparacion, c.hormiga));
  return "Resumen enviado a " + destinos.length + " correos.";
}

/** Crea dos avisos: uno diario por los pagos que vencen y el resumen el día 1 de cada mes. */
function activarAvisos() {
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (["avisoDiario", "resumenMensual"].indexOf(t.getHandlerFunction()) >= 0) ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger("avisoDiario").timeBased().everyDays(1).atHour(8).create();
  ScriptApp.newTrigger("resumenMensual").timeBased().onMonthDay(1).atHour(8).create();
  return "Avisos activados: pagos cada mañana y resumen el día 1 de cada mes.";
}

function avisoDiario() {
  var pagos = proximosPagos(leerPagos_(), hoyIso_(), 2);
  var destinos = correos_(leerFamilia_());
  if (!pagos.length || !destinos.length) return "Sin avisos hoy.";
  var texto = "Pagos que vienen:\n" + pagos.map(function (p) {
    return "- " + p.nombre + ": " + dolares(p.monto) + (p.faltan === 0 ? " hoy" : " en " + p.faltan + " días (" + p.vence + ")");
  }).join("\n");
  MailApp.sendEmail(destinos.join(","), "Finanzas en familia: pagos que vienen", texto);
  return "Aviso enviado.";
}

function resumenMensual() {
  var hoy = hoyIso_().split("-").map(Number);
  var anterior = new Date(Date.UTC(hoy[0], hoy[1] - 2, 1)).toISOString().slice(0, 7);
  return enviarResumen(anterior);
}
