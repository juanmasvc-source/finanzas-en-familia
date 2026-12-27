# Finanzas en Familia

Las cuentas de la casa en una hoja de Google que toda la familia comparte. Cada persona registra
un gasto escribiendo un mensaje corto desde el celular, como en WhatsApp ("almuerzo 4,50"), y la
hoja calcula el resumen del mes, el presupuesto, **quién le debe a quién** en los gastos
compartidos y avisa por correo antes de cada pago fijo.

Responde al problema
["Sistema de gestión para finanzas familiares"](https://soluciones.redplanettribe.org/problemas/13-sistema-de-gestion-para-finanzas-familiares)
publicado en [soluciones.redplanettribe.org](https://soluciones.redplanettribe.org).

## Qué tiene de distinto

Para este problema ya existe [CasaCuenta](https://github.com/LeandroRubio-73456/finanzas-familiares),
una aplicación web completa con hogares, integrantes y presupuestos. Finanzas en Familia toma otro
camino, pensado para familias que no quieren instalar ni mantener nada:

| CasaCuenta | Finanzas en Familia |
|---|---|
| Aplicación web con servidor y base de datos | Una hoja de Google: sin servidor, sin hosting, gratis |
| Cada integrante crea una cuenta | Cada integrante usa su cuenta de Google y la hoja compartida |
| Formulario de movimientos | **Mensaje corto**: "super 85,30 compartido", "+ 450 sueldo" |
| Balance y gastos por categoría | Lo mismo, más **cuentas claras**: quién le pasa cuánto a quién |
| Presupuesto mensual | Presupuesto con aviso cuando una categoría llega al 80% |
| — | **Avisos por correo** de pagos fijos (arriendo, luz, pensión) y resumen el día 1 |
| — | **Gastos hormiga**: detecta los gastos chicos que se repiten y cuánto suman al año |
| — | **Comparación con el mes anterior**: qué categorías subieron y cuánto |

Los datos quedan en tu propio Google Drive y los puedes ver, editar o exportar como cualquier hoja.

## Cómo se escribe un gasto

| Mensaje | Se registra como |
|---|---|
| `almuerzo 4,50` | Gasto de $4,50 en Comida y supermercado |
| `taxi al aeropuerto 12` | Gasto de $12 en Transporte |
| `planilla de luz 32.10 compartido` | Gasto compartido de $32,10 en Servicios básicos |
| `+ 1.250,00 sueldo` | Ingreso de $1.250 |
| `regalo 20 #ocio` | Gasto de $20 en la categoría que dice después de `#` |

Reconoce palabras de Ecuador como Supermaxi, Tía, Akí, trole, ecovía, alícuota o pensión.

## Instalación (10 minutos, sin programar)

1. Crea una hoja nueva en [Google Sheets](https://sheets.new).
2. Abre **Extensiones → Apps Script**.
3. Crea estos archivos y pega el contenido de la carpeta `apps-script/`:
   - `Logica.gs` con el contenido de `Logica.js`
   - `Codigo.gs` con el contenido de `Codigo.js` (reemplaza el que viene)
   - Un archivo HTML llamado `Registro` con el contenido de `Registro.html`
4. En **Configuración del proyecto**, marca "Mostrar el archivo de manifiesto appsscript.json" y
   reemplaza su contenido por el de `apps-script/appsscript.json`.
5. Guarda, vuelve a la hoja y recárgala. Aparece el menú **Finanzas en familia**. Elige
   **Preparar la hoja** y acepta los permisos.
6. En la hoja **Familia** escribe el nombre y el correo de cada integrante y, si los gastos
   compartidos no se dividen en partes iguales, cuánto le toca a cada uno (por ejemplo 2 y 1).
7. Comparte la hoja con tu familia como editores.
8. Opcional: llena **Presupuesto** y **Pagos fijos**, y elige **Activar avisos automáticos**.

### En el celular

En Apps Script: **Implementar → Nueva implementación → Aplicación web**. Ejecutar como "El usuario
que accede a la aplicación web" y acceso para "Cualquier usuario con una cuenta de Google". Copia
el enlace y guárdalo en la pantalla de inicio del celular. Solo puede registrar quien tenga
permiso para editar la hoja.

Quienes programan pueden subir los archivos con [`clasp`](https://github.com/google/clasp)
(`clasp push` desde la carpeta `apps-script/`).

## Pruebas

```sh
npm test    # Node 18 o más nuevo, sin instalar nada
```

Prueban la lectura de mensajes, los resúmenes, el presupuesto, las cuentas claras (con partes
iguales y distintas, en centavos para no perder céntimos), los pagos que vienen (cambio de mes y
meses cortos) y el código de la hoja con una imitación de Google Sheets.

## Límites

- Trabaja en dólares.
- La categoría automática se basa en palabras clave; si se equivoca, se corrige en la hoja o se
  usa `#categoría`.
- Los avisos por correo usan la cuota diaria de correos de Google Apps Script de la cuenta.
- No se conecta con bancos.

## Licencia

[MIT](LICENSE).
