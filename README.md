<p align="center">
  <img src="https://raw.githubusercontent.com/juanmasvc-source/finanzas-en-familia/main/assets/logo.svg" alt="Logo de Finanzas en Familia" width="160" />
</p>

<h1 align="center">Finanzas en Familia</h1>

<p align="center"><b>Las cuentas de la casa en una hoja de Google: anotas un gasto con un mensaje corto y la hoja hace el resumen, el presupuesto y quién le debe a quién.</b></p>

<p align="center">
  <a href="#instalación-10-minutos-sin-programar">Instalación</a> ·
  <a href="#cómo-se-escribe-un-gasto">Cómo se escribe un gasto</a> ·
  <a href="LICENSE">Licencia MIT</a>
</p>

<table>
  <tr>
    <td width="40%" align="center"><img src="https://raw.githubusercontent.com/juanmasvc-source/finanzas-en-familia/main/assets/capturas/registro.png" alt="Formulario en el celular para registrar un gasto con un mensaje corto" /></td>
    <td width="60%"><img src="https://raw.githubusercontent.com/juanmasvc-source/finanzas-en-familia/main/assets/capturas/resumen.png" alt="Hoja Resumen con gastos por categoría, presupuesto y cuentas claras" /></td>
  </tr>
  <tr>
    <td align="center">Registras desde el celular: "super 85,30 compartido"</td>
    <td align="center">La hoja Resumen se calcula sola</td>
  </tr>
</table>

<sub>Capturas con una familia y gastos inventados.</sub>

## Para qué sirve

- **Anotar un gasto en segundos**, como en WhatsApp: "almuerzo 4,50" o "+ 450 sueldo".
- **Resumen del mes** por categoría y por persona, y qué subió frente al mes anterior.
- **Cuentas claras**: quién le pasa cuánto a quién en los gastos compartidos.
- **Presupuesto** con aviso cuando una categoría llega al 80%.
- **Gastos hormiga** y **avisos por correo** antes de cada pago fijo.

Sin servidor, sin hosting y gratis: los datos quedan en tu propio Google Drive.

## Cómo se escribe un gasto

| Mensaje | Se registra como |
|---|---|
| `almuerzo 4,50` | Gasto de $4,50 en Comida y supermercado |
| `taxi al aeropuerto 12` | Gasto de $12 en Transporte |
| `planilla de luz 32.10 compartido` | Gasto compartido de $32,10 en Servicios básicos |
| `+ 1.250,00 sueldo` | Ingreso de $1.250 |
| `regalo 20 #ocio` | Gasto de $20 en la categoría que dice después de `#` |

Reconoce palabras de Ecuador como Supermaxi, Tía, Akí, trole, ecovía, alícuota o pensión.

<p align="center">
  <img src="https://raw.githubusercontent.com/juanmasvc-source/finanzas-en-familia/main/assets/capturas/movimientos.png" alt="Hoja Movimientos con cada gasto registrado y su categoría" width="640" />
  <br><sub>Cada mensaje queda como una fila en la hoja Movimientos.</sub>
</p>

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

<details>
<summary><b>En qué se diferencia de CasaCuenta</b></summary>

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

</details>

<details>
<summary><b>Límites</b></summary>

- Trabaja en dólares.
- La categoría automática se basa en palabras clave; si se equivoca, se corrige en la hoja o se
  usa `#categoría`.
- Los avisos por correo usan la cuota diaria de correos de Google Apps Script de la cuenta.
- No se conecta con bancos.

</details>

<details>
<summary><b>Pruebas</b></summary>

```sh
npm test    # Node 18 o más nuevo, sin instalar nada
```

Prueban la lectura de mensajes, los resúmenes, el presupuesto, las cuentas claras (con partes
iguales y distintas, en centavos para no perder céntimos), los pagos que vienen (cambio de mes y
meses cortos) y el código de la hoja con una imitación de Google Sheets.

</details>

---

Responde al problema ["Sistema de gestión para finanzas familiares"](https://soluciones.redplanettribe.org/problemas/13-sistema-de-gestion-para-finanzas-familiares) de [soluciones.redplanettribe.org](https://soluciones.redplanettribe.org). Licencia [MIT](LICENSE).
