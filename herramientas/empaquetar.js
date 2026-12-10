#!/usr/bin/env node
/* Empaqueta la corrección docente en un único HTML autocontenido.
 *
 * Uso:
 *   node herramientas/empaquetar.js                        → docente/docente.html con la clave real
 *   node herramientas/empaquetar.js --clave "<clave>"       → re-cifra el payload con esa clave
 *   node herramientas/empaquetar.js --clave "<clave>" --salida herramientas/docente-prueba.html
 *
 * El payload docente (clave, rúbrica, fundamentos, items) viaja cifrado con
 * AES-256-GCM + PBKDF2-SHA256 (210000 iteraciones), igual que en build.js.
 * En el HTML nunca se escribe material docente en claro.
 */
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const RAIZ = path.resolve(__dirname, "..");
const PLANTILLA = path.join(RAIZ, "docente", "plantilla.html");
const ITERACIONES = 210000;

const args = process.argv.slice(2);
const arg = (n, d) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : d; };
const CLAVE = arg("--clave", "");
const SALIDA = path.resolve(RAIZ, arg("--salida", "docente/docente.html"));

const leer = (p) => fs.readFileSync(p, "utf8");
const leerJSON = (p) => JSON.parse(leer(p));

/* ---- datos públicos: se toman del build del alumno ---- */
const fuente = leer(path.join(RAIZ, "app", "exam-data.js"));
const publico = JSON.parse(fuente.slice(fuente.indexOf("window.EXAMEN")).replace(/^[^=]*=\s*/, "").replace(/;\s*$/, ""));

/* ---- payload cifrado ---- */
let blob;
if (CLAVE) {
  // Si el build dejó el payload compuesto (con los puntajes reescalados), se usa ése; si no,
  // se arma desde las fuentes del banco.
  const compuesto = path.join(RAIZ, "docente", "payload.json");
  let payload;
  if (fs.existsSync(compuesto)) {
    payload = leerJSON(compuesto);
  } else {
    const clave = leerJSON(path.join(RAIZ, "banco", "clave-ia.json"));
    const items = leerJSON(path.join(RAIZ, "banco", "rubrica-items.json"));
    payload = {
      version: clave.version,
      parte_a: clave.parte_a,
      parte_b_automatica: clave.parte_b_automatica,
      fundamentos: clave.fundamentos,
      rubrica: clave.rubrica,
      notas_material: clave.notas_material,
      items_docente: items,
    };
  }
  const salt = crypto.randomBytes(16);
  const iv = crypto.randomBytes(12);
  const llave = crypto.pbkdf2Sync(CLAVE, salt, ITERACIONES, 32, "sha256");
  const c = crypto.createCipheriv("aes-256-gcm", llave, iv);
  const ct = Buffer.concat([c.update(JSON.stringify(payload), "utf8"), c.final()]);
  blob = {
    formato: "hermes-examen-cifrado/1",
    examen: publico.meta.id,
    kdf: { algoritmo: "PBKDF2-SHA256", iteraciones: ITERACIONES, salt: salt.toString("base64") },
    cifrado: { algoritmo: "AES-256-GCM", iv: iv.toString("base64"), tag: c.getAuthTag().toString("base64") },
    datos: ct.toString("base64"),
  };
} else {
  blob = leerJSON(path.join(RAIZ, "docente", "clave-cifrada.json"));
}

/* ---- verificación: la plantilla no debe traer material docente en claro ---- */
const rubrica = leerJSON(path.join(RAIZ, "banco", "clave-ia.json")).rubrica;
for (const trozo of rubrica.split("\n").map((t) => t.trim()).filter((t) => t.length > 60)) {
  if (leer(PLANTILLA).includes(trozo)) throw new Error("La plantilla contiene un fragmento de la rúbrica en claro");
}

let html = leer(PLANTILLA);
if (!html.includes("__PUBLICO__") || !html.includes("__CIFRADO__")) {
  throw new Error("La plantilla no tiene los marcadores __PUBLICO__ / __CIFRADO__");
}
const sello = (o) => JSON.stringify(o).replace(/<\//g, "<\\/");
html = html.replace("__PUBLICO__", sello(publico)).replace("__CIFRADO__", sello(blob));

fs.mkdirSync(path.dirname(SALIDA), { recursive: true });
fs.writeFileSync(SALIDA, html);
console.log(`  ✓ ${path.relative(RAIZ, SALIDA)}  (${(html.length / 1024).toFixed(1)} KB)`);
console.log(`    examen ${publico.meta.id} · ${publico.parteA.length} preguntas · ${publico.parteB.pasos.length} pasos`);
if (CLAVE) console.log(`    payload re-cifrado con la clave indicada (${ITERACIONES} iteraciones PBKDF2)`);