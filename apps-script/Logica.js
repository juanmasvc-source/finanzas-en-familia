/*
 * Lógica de Finanzas en Familia. Funciones puras: no tocan la hoja de cálculo, así que se
 * prueban con Node y se usan igual en Google Apps Script.
 *
 * Un movimiento es: { fecha: "AAAA-MM-DD", quien, tipo: "Gasto" | "Ingreso", monto, categoria,
 * descripcion, compartido: true | false }.
 */

var CATEGORIAS = {
  "Comida y supermercado": ["super", "supermaxi", "megamaxi", "tia", "aki", "santa maria", "mercado", "comida", "almuerzo", "desayuno", "merienda", "cena", "pan", "frutas", "verduras", "restaurante", "pizza", "hamburguesa", "cafe"],
  "Transporte": ["bus", "metro", "trole", "ecovia", "taxi", "uber", "didi", "indrive", "gasolina", "diesel", "pasaje", "parqueadero", "peaje", "mecanico", "matricula"],
  "Servicios básicos": ["luz", "agua", "internet", "celular", "plan", "telefono", "gas", "cable", "netflix", "spotify"],
  "Vivienda": ["arriendo", "alquiler", "renta", "alicuota", "hipoteca", "dividendo"],
  "Educación": ["colegio", "escuela", "pension", "universidad", "matricula escolar", "utiles", "libros", "curso", "uniforme"],
  "Salud": ["farmacia", "medicina", "medico", "doctor", "consulta", "dentista", "seguro medico", "examenes"],
  "Ropa y cuidado personal": ["ropa", "zapatos", "peluqueria", "corte", "shampoo"],
  "Ocio": ["cine", "salida", "fiesta", "juego", "viaje", "paseo", "regalo"],
  "Deudas y ahorro": ["tarjeta", "prestamo", "cuota", "ahorro", "deuda"],
};

var CATEGORIA_OTRO = "Otros";

function sinTildes_(texto) {
  return String(texto || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

/** Adivina la categoría de un gasto por sus palabras. */
function adivinarCategoria(texto) {
  var plano = " " + sinTildes_(texto).replace(/[^a-z0-9 ]/g, " ") + " ";
  var mejor = null;
  var largo = 0;
  Object.keys(CATEGORIAS).forEach(function (categoria) {
    CATEGORIAS[categoria].forEach(function (palabra) {
      if (plano.indexOf(" " + palabra + " ") >= 0 && palabra.length > largo) {
        mejor = categoria;
        largo = palabra.length;
      }
    });
  });
  return mejor || CATEGORIA_OTRO;
}

/**
 * Interpreta un mensaje corto, como en WhatsApp:
 *   "almuerzo 4,50"            -> gasto de 4.50 en Comida
 *   "+ 450 sueldo"             -> ingreso de 450
 *   "luz 32.10 compartido"     -> gasto compartido
 *   "$12 taxi #transporte"     -> la categoría después de # manda
 */
function interpretarTexto(texto) {
  var original = String(texto || "").trim();
  if (!original) throw new Error("Escribe qué gastaste y cuánto, por ejemplo: almuerzo 4,50");
  var numero = original.match(/(\d{1,3}(?:[.\s]\d{3})+(?:,\d{1,2})?|\d+(?:[.,]\d{1,2})?)/);
  if (!numero) throw new Error("No encontré el monto. Ejemplo: almuerzo 4,50");
  var cifra = numero[1];
  if (/^\d{1,3}([.\s]\d{3})+(,\d{1,2})?$/.test(cifra)) cifra = cifra.replace(/[.\s]/g, "").replace(",", ".");
  else cifra = cifra.replace(",", ".");
  var monto = Math.round(parseFloat(cifra) * 100) / 100;
  if (!(monto > 0)) throw new Error("El monto debe ser mayor que cero.");

  var esIngreso = /^\s*\+/.test(original) || /\b(sueldo|salario|ingreso|pago recibido|me pagaron|bono|venta)\b/i.test(sinTildes_(original));
  var compartido = /\b(compartido|entre todos|a medias|mitad)\b/i.test(sinTildes_(original));
  var etiqueta = original.match(/#([^\s#]+)/);
  var descripcion = original
    .replace(numero[0], " ")
    .replace(/#[^\s#]+/g, " ")
    .replace(/\b(compartido|entre todos|a medias)\b/gi, " ")
    .replace(/^\s*[+\-]/, " ")
    .replace(/\$/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  var categoria;
  if (etiqueta) {
    var buscada = sinTildes_(etiqueta[1]);
    categoria = Object.keys(CATEGORIAS).filter(function (c) { return sinTildes_(c).indexOf(buscada) === 0; })[0] || etiqueta[1];
  } else {
    categoria = esIngreso ? "Ingresos" : adivinarCategoria(descripcion);
  }
  return {
    tipo: esIngreso ? "Ingreso" : "Gasto",
    monto: monto,
    categoria: categoria,
    descripcion: descripcion || categoria,
    compartido: compartido,
  };
}

function redondear_(n) {
  return Math.round(n * 100) / 100;
}

/** Totales de un mes (AAAA-MM): por categoría, por persona, y balance. */
function resumenMes(movimientos, mes) {
  var r = { mes: mes, ingresos: 0, gastos: 0, balance: 0, porCategoria: {}, porPersona: {} };
  movimientos.forEach(function (m) {
    if (String(m.fecha).slice(0, 7) !== mes) return;
    var monto = Number(m.monto) || 0;
    if (m.tipo === "Ingreso") {
      r.ingresos += monto;
      return;
    }
    r.gastos += monto;
    r.porCategoria[m.categoria] = (r.porCategoria[m.categoria] || 0) + monto;
    r.porPersona[m.quien] = (r.porPersona[m.quien] || 0) + monto;
  });
  r.ingresos = redondear_(r.ingresos);
  r.gastos = redondear_(r.gastos);
  r.balance = redondear_(r.ingresos - r.gastos);
  Object.keys(r.porCategoria).forEach(function (k) { r.porCategoria[k] = redondear_(r.porCategoria[k]); });
  Object.keys(r.porPersona).forEach(function (k) { r.porPersona[k] = redondear_(r.porPersona[k]); });
  return r;
}

/**
 * Compara el gasto de cada categoría con su presupuesto mensual.
 * presupuestos: { "Comida y supermercado": 400, ... }
 */
function alertasPresupuesto(resumen, presupuestos) {
  return Object.keys(presupuestos)
    .map(function (categoria) {
      var limite = Number(presupuestos[categoria]) || 0;
      var gastado = resumen.porCategoria[categoria] || 0;
      var pct = limite ? Math.round((gastado / limite) * 100) : null;
      var estado = pct === null ? "sin límite" : pct >= 100 ? "pasado" : pct >= 80 ? "cerca" : "bien";
      return { categoria: categoria, limite: limite, gastado: gastado, porcentaje: pct, estado: estado, queda: redondear_(limite - gastado) };
    })
    .sort(function (a, b) { return (b.porcentaje || 0) - (a.porcentaje || 0); });
}

/**
 * "Cuentas claras": quién le debe a quién por los gastos compartidos del mes.
 * partes: { "Ana": 1, "Luis": 1 } (cuánto le toca a cada uno; por defecto partes iguales).
 * Devuelve las transferencias mínimas para quedar a mano.
 */
function cuentasClaras(movimientos, mes, partes) {
  var compartidos = movimientos.filter(function (m) {
    return m.compartido && m.tipo !== "Ingreso" && String(m.fecha).slice(0, 7) === mes;
  });
  var personas = partes && Object.keys(partes).length ? Object.keys(partes) : [];
  compartidos.forEach(function (m) { if (personas.indexOf(m.quien) < 0) personas.push(m.quien); });
  if (!personas.length) return { total: 0, saldos: {}, transferencias: [] };
  var pesos = {};
  var sumaPesos = 0;
  personas.forEach(function (p) { pesos[p] = partes && partes[p] !== undefined ? Number(partes[p]) : 1; sumaPesos += pesos[p]; });

  var total = 0;
  var pagado = {};
  personas.forEach(function (p) { pagado[p] = 0; });
  compartidos.forEach(function (m) { pagado[m.quien] += Number(m.monto) || 0; total += Number(m.monto) || 0; });

  // Se trabaja en centavos para no perder céntimos al redondear.
  var saldos = {};
  personas.forEach(function (p) { saldos[p] = Math.round(pagado[p] * 100) - Math.round((total * 100 * pesos[p]) / sumaPesos); });
  var deudores = personas.filter(function (p) { return saldos[p] < 0; }).map(function (p) { return { p: p, c: -saldos[p] }; });
  var acreedores = personas.filter(function (p) { return saldos[p] > 0; }).map(function (p) { return { p: p, c: saldos[p] }; });
  deudores.sort(function (a, b) { return b.c - a.c; });
  acreedores.sort(function (a, b) { return b.c - a.c; });
  var transferencias = [];
  var i = 0;
  var j = 0;
  while (i < deudores.length && j < acreedores.length) {
    var c = Math.min(deudores[i].c, acreedores[j].c);
    if (c > 1) transferencias.push({ de: deudores[i].p, para: acreedores[j].p, monto: c / 100 });
    deudores[i].c -= c;
    acreedores[j].c -= c;
    if (deudores[i].c <= 1) i++;
    if (acreedores[j].c <= 1) j++;
  }
  var saldosDolares = {};
  personas.forEach(function (p) { saldosDolares[p] = saldos[p] / 100; });
  return { total: redondear_(total), saldos: saldosDolares, transferencias: transferencias };
}

/**
 * Pagos fijos que vencen pronto.
 * pagos: [{ nombre: "Luz", dia: 15, monto: 30 }]; hoy: "AAAA-MM-DD".
 */
function proximosPagos(pagos, hoy, diasAviso) {
  diasAviso = diasAviso === undefined ? 5 : diasAviso;
  var partes = hoy.split("-").map(Number);
  var fechaHoy = Date.UTC(partes[0], partes[1] - 1, partes[2]);
  return pagos
    .map(function (p) {
      var dia = Math.min(Math.max(1, Number(p.dia) || 1), 31);
      var vence = null;
      for (var desfase = 0; desfase <= 1 && vence === null; desfase++) {
        var anio = partes[0];
        var mes = partes[1] - 1 + desfase;
        var ultimo = new Date(Date.UTC(anio, mes + 1, 0)).getUTCDate();
        var candidato = Date.UTC(anio, mes, Math.min(dia, ultimo));
        if (candidato >= fechaHoy) vence = candidato;
      }
      var faltan = Math.round((vence - fechaHoy) / 86400000);
      return { nombre: p.nombre, monto: Number(p.monto) || 0, vence: new Date(vence).toISOString().slice(0, 10), faltan: faltan };
    })
    .filter(function (p) { return p.faltan <= diasAviso; })
    .sort(function (a, b) { return a.faltan - b.faltan; });
}

function mesAnterior_(mes) {
  var partes = mes.split("-").map(Number);
  return new Date(Date.UTC(partes[0], partes[1] - 2, 1)).toISOString().slice(0, 7);
}

/** Cómo cambió cada categoría frente al mes anterior, de mayor a menor subida en dólares. */
function compararConMesAnterior(movimientos, mes) {
  var actual = resumenMes(movimientos, mes);
  var anterior = resumenMes(movimientos, mesAnterior_(mes));
  var categorias = {};
  Object.keys(actual.porCategoria).concat(Object.keys(anterior.porCategoria)).forEach(function (c) { categorias[c] = true; });
  var cambios = Object.keys(categorias).map(function (c) {
    var ahora = actual.porCategoria[c] || 0;
    var antes = anterior.porCategoria[c] || 0;
    return { categoria: c, ahora: ahora, antes: antes, diferencia: redondear_(ahora - antes),
      porcentaje: antes ? Math.round(((ahora - antes) / antes) * 100) : null };
  }).sort(function (a, b) { return b.diferencia - a.diferencia; });
  return {
    mesAnterior: anterior.mes,
    gastosAntes: anterior.gastos,
    gastosAhora: actual.gastos,
    diferencia: redondear_(actual.gastos - anterior.gastos),
    cambios: cambios,
  };
}

/**
 * "Gastos hormiga": gastos chicos que se repiten y, juntos, pesan. Agrupa por descripción
 * parecida los gastos de hasta `montoMaximo` y devuelve los que se repiten al menos `veces`.
 */
function gastosHormiga(movimientos, mes, montoMaximo, veces) {
  montoMaximo = montoMaximo === undefined ? 10 : montoMaximo;
  veces = veces === undefined ? 4 : veces;
  var grupos = {};
  movimientos.forEach(function (m) {
    if (m.tipo === "Ingreso" || String(m.fecha).slice(0, 7) !== mes) return;
    var monto = Number(m.monto) || 0;
    if (monto <= 0 || monto > montoMaximo) return;
    var clave = sinTildes_(m.descripcion || m.categoria).replace(/[^a-z ]/g, " ").trim().split(/\s+/)[0] || "otros";
    if (!grupos[clave]) grupos[clave] = { nombre: clave, veces: 0, total: 0, categoria: m.categoria };
    grupos[clave].veces++;
    grupos[clave].total += monto;
  });
  return Object.keys(grupos)
    .map(function (k) {
      var g = grupos[k];
      return { nombre: g.nombre, categoria: g.categoria, veces: g.veces, total: redondear_(g.total), alAnio: redondear_(g.total * 12) };
    })
    .filter(function (g) { return g.veces >= veces; })
    .sort(function (a, b) { return b.total - a.total; });
}

function dolares(n) {
  return "$" + (Number(n) || 0).toFixed(2);
}

/** Texto del resumen del mes, para el correo a la familia. */
function textoResumen(resumen, alertas, cuentas, pagos, comparacion, hormiga) {
  var l = [];
  l.push("Resumen de " + resumen.mes);
  l.push("");
  l.push("Ingresos: " + dolares(resumen.ingresos) + " · Gastos: " + dolares(resumen.gastos) + " · Balance: " + dolares(resumen.balance));
  var categorias = Object.keys(resumen.porCategoria).sort(function (a, b) { return resumen.porCategoria[b] - resumen.porCategoria[a]; });
  if (categorias.length) {
    l.push("");
    l.push("En qué se fue el dinero:");
    categorias.forEach(function (c) { l.push("- " + c + ": " + dolares(resumen.porCategoria[c])); });
  }
  if (comparacion && comparacion.gastosAntes) {
    var sube = comparacion.diferencia > 0;
    l.push("");
    l.push("Frente a " + comparacion.mesAnterior + ": gastaron " + dolares(Math.abs(comparacion.diferencia)) + (sube ? " más" : " menos") + ".");
    comparacion.cambios.filter(function (c) { return c.diferencia > 0; }).slice(0, 3).forEach(function (c) {
      l.push("- " + c.categoria + " subió " + dolares(c.diferencia) + (c.porcentaje !== null ? " (" + c.porcentaje + "%)" : ""));
    });
  }
  if (hormiga && hormiga.length) {
    l.push("");
    l.push("Gastos hormiga (chicos pero frecuentes):");
    hormiga.slice(0, 3).forEach(function (g) {
      l.push("- " + g.nombre + ": " + g.veces + " veces, " + dolares(g.total) + " este mes (unos " + dolares(g.alAnio) + " al año)");
    });
  }
  var avisos = (alertas || []).filter(function (a) { return a.estado === "pasado" || a.estado === "cerca"; });
  if (avisos.length) {
    l.push("");
    l.push("Presupuesto:");
    avisos.forEach(function (a) {
      l.push("- " + a.categoria + ": " + a.porcentaje + "% usado (" + dolares(a.gastado) + " de " + dolares(a.limite) + ")" + (a.estado === "pasado" ? ", se pasó" : ""));
    });
  }
  if (cuentas && cuentas.transferencias.length) {
    l.push("");
    l.push("Cuentas claras de los gastos compartidos (" + dolares(cuentas.total) + "):");
    cuentas.transferencias.forEach(function (t) { l.push("- " + t.de + " le pasa " + dolares(t.monto) + " a " + t.para); });
  }
  if (pagos && pagos.length) {
    l.push("");
    l.push("Pagos que vienen:");
    pagos.forEach(function (p) { l.push("- " + p.nombre + ": " + dolares(p.monto) + " el " + p.vence + (p.faltan === 0 ? " (hoy)" : " (en " + p.faltan + " días)")); });
  }
  return l.join("\n");
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = {
    CATEGORIAS: CATEGORIAS, adivinarCategoria: adivinarCategoria, interpretarTexto: interpretarTexto,
    resumenMes: resumenMes, alertasPresupuesto: alertasPresupuesto, cuentasClaras: cuentasClaras,
    proximosPagos: proximosPagos, textoResumen: textoResumen,
    compararConMesAnterior: compararConMesAnterior, gastosHormiga: gastosHormiga,
  };
}
