#!/usr/bin/env node
/* ============================================================
   Build del examen de Inteligencia Artificial (mesa 1, 2026)
   ------------------------------------------------------------
   Fuentes (editar SOLO estas):
     banco/meta.json          cabecera del examen                       [PÚBLICO]
     banco/parte-a.json       20 preguntas de opción múltiple            [PÚBLICO]
     banco/parte-b.json       caso + 9 pasos con sus campos              [PÚBLICO]
     examenes/ia2026-mesa1.json  configuración y especificación de campos [PÚBLICO]
     banco/clave-ia.json      clave, automáticos, fundamentos y rúbrica  [PRIVADO]
     banco/rubrica-items.json items que corrige el docente               [PRIVADO]

   Salidas:
     app/exam-data.js             datos del alumno (SIN clave, SIN rúbrica)
     docente/clave-cifrada.json   clave + rúbrica cifradas (AES-256-GCM, PBKDF2-SHA256)

   Uso:
     node build.js [--examen ia2026-mesa1] [--clave-docente '<clave>']
   La clave docente NO se guarda en el repo: se pasa por parámetro (o IA_DOCENTE_CLAVE).
   ============================================================ */
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const args = process.argv.slice(2);
const arg = (n, d) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : d; };
const EXAMEN = arg("--examen", "ia2026-mesa1");
const CLAVE_DOCENTE = arg("--clave-docente", process.env.IA_DOCENTE_CLAVE || "");
const ITERACIONES = 210000;

const leer = (p) => JSON.parse(fs.readFileSync(p, "utf8"));
const escribir = (p, txt) => {
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(p, txt);
  console.log(`  ✓ ${p}  (${(txt.length / 1024).toFixed(1)} KB)`);
};

const examen = leer(path.join("examenes", `${EXAMEN}.json`));
const meta = leer(examen.fuentes.meta);
const parteA = leer(examen.fuentes.parte_a);
const parteB = leer(examen.fuentes.parte_b);

// ---------------------------------------------------------------- validaciones
const errores = [];
if (parteA.length !== examen.config.parte_a.preguntas) {
  errores.push(`Parte A: ${parteA.length} preguntas, se esperaban ${examen.config.parte_a.preguntas}`);
}
parteA.forEach((p) => {
  if (p.opciones.length !== 4) errores.push(`${p.id}: ${p.opciones.length} opciones`);
  if (!p.tema || !p.clase) errores.push(`${p.id}: falta tema o clase`);
  if (!p.enunciado) errores.push(`${p.id}: sin enunciado`);
});
const sumaB = parteB.pasos.reduce((s, p) => s + p.puntos, 0);
if (Math.abs(sumaB - examen.config.puntos.parte_b) > 1e-9) {
  errores.push(`Parte B suma ${sumaB}, se esperaban ${examen.config.puntos.parte_b}`);
}
if (parteB.pasos.length !== 9) errores.push(`Parte B: ${parteB.pasos.length} pasos, se esperaban 9`);
if (errores.length) {
  console.error("✗ El examen no valida:\n  - " + errores.join("\n  - "));
  process.exit(1);
}

// ---------------------------------------------------------------- salida pública
const publico = {
  meta: {
    ...meta,
    id: examen.id,
    titulo: examen.titulo,
    mesa: examen.mesa,
  },
  config: examen.config,
  campos: examen.campos,
  parteA,
  parteB,
};

const jsonPublico = JSON.stringify(publico);
const js = `/* Generado por build.js — no editar a mano.
   Examen: ${examen.id} · ${new Date().toISOString().slice(0, 10)}
   Este archivo NO contiene la clave de respuestas ni el material docente. */
window.EXAMEN = ${JSON.stringify(publico, null, 2)};
`;

// ---------------------------------------------------------------- sitio publicado
// GitHub Pages sirve la carpeta docs/: el sitio es sólo el examen del alumno.
const SITIO = "docs";
fs.mkdirSync(SITIO, { recursive: true });
["index.html", "app.js", "styles.css"].forEach((f) => {
  const origen = path.join("app", f);
  if (fs.existsSync(origen)) fs.copyFileSync(origen, path.join(SITIO, f));
});
escribir(path.join(SITIO, "exam-data.js"), js);
escribir(path.join("app", "exam-data.js"), js);   // copia para probar la app en local

// La corrección viaja también al sitio, pero sólo cifrada: sin la clave docente no revela nada.
// (El HTML de corrección se empaqueta más abajo, cuando ya existe el payload cifrado.)
const publicarCorreccion = () => {
  const origen = path.join("docente", "docente.html");
  if (fs.existsSync(origen)) {
    fs.copyFileSync(origen, path.join(SITIO, "correccion.html"));
    console.log(`  ✓ ${path.join(SITIO, "correccion.html")}  (corrección docente, sólo cifrada)`);
  }
  const blob = path.join("docente", "clave-cifrada.json");
  if (fs.existsSync(blob)) {
    fs.copyFileSync(blob, path.join(SITIO, "correccion-cifrada.json"));
    console.log(`  ✓ ${path.join(SITIO, "correccion-cifrada.json")}  (payload cifrado para validar la clave)`);
  }
};

// ---------------------------------------------------------------- control de fuga
const clave = leer(examen.privado.clave);
const items = fs.existsSync("banco/rubrica-items.json") ? leer("banco/rubrica-items.json") : [];
const fugas = [];
const secretos = [
  ["rúbrica", clave.rubrica || ""],
  ["notas", clave.notas_material || ""],
  ...Object.entries(clave.fundamentos || {}).map(([id, f]) => [`fundamento ${id}`, f.fundamento]),
  ...(clave.parte_b_automatica ? Object.entries(clave.parte_b_automatica).map(
    ([id, v]) => [`acepta ${id}`, (v.acepta || []).filter((a) => a.length > 12).join(" | ")]) : []),
];
for (const [etiqueta, texto] of secretos) {
  for (const trozo of String(texto).split("\n").map((t) => t.trim()).filter((t) => t.length > 40)) {
    if (jsonPublico.includes(trozo)) fugas.push(`${etiqueta}: "${trozo.slice(0, 60)}…"`);
  }
}
// las letras correctas no deben aparecer en un campo que las delate
if (/"correcta"\s*:/.test(jsonPublico) || /"clave"\s*:/.test(jsonPublico)) {
  fugas.push("aparece una propiedad 'correcta' o 'clave' en la salida pública");
}
if (fugas.length) {
  console.error("✗ Fuga de material docente en la salida pública:\n  - " + fugas.join("\n  - "));
  process.exit(1);
}
console.log(`  ✓ control de fuga: sin clave, sin rúbrica, sin fundamentos en app/exam-data.js`);

// ---------------------------------------------------------------- salida docente
if (!CLAVE_DOCENTE) {
  console.log("  ! sin --clave-docente: no se generó docente/clave-cifrada.json");
} else {
  const payload = {
    version: clave.version || examen.id,
    parte_a: clave.parte_a,
    parte_b_automatica: clave.parte_b_automatica,
    fundamentos: clave.fundamentos,
    rubrica: clave.rubrica,
    notas_material: clave.notas_material,
    items_docente: items,
  };
  const salt = crypto.randomBytes(16);
  const iv = crypto.randomBytes(12);
  const llave = crypto.pbkdf2Sync(CLAVE_DOCENTE, salt, ITERACIONES, 32, "sha256");
  const cipher = crypto.createCipheriv("aes-256-gcm", llave, iv);
  const ct = Buffer.concat([cipher.update(JSON.stringify(payload), "utf8"), cipher.final()]);
  const salida = {
    formato: "hermes-examen-cifrado/1",
    examen: examen.id,
    kdf: { algoritmo: "PBKDF2-SHA256", iteraciones: ITERACIONES, salt: salt.toString("base64") },
    cifrado: { algoritmo: "AES-256-GCM", iv: iv.toString("base64"), tag: cipher.getAuthTag().toString("base64") },
    datos: ct.toString("base64"),
  };
  escribir(path.join("docente", "clave-cifrada.json"), JSON.stringify(salida, null, 2) + "\n");

  // La herramienta docente es un HTML autocontenido: se empaqueta con la plantilla,
  // los datos públicos y el payload cifrado recién generado.
  const plantilla = path.join("docente", "plantilla.html");
  if (fs.existsSync(plantilla)) {
    try {
      const salidaPaquete = require("child_process").execFileSync(
        "node", [path.join("herramientas", "empaquetar.js")], { encoding: "utf8" });
      process.stdout.write(salidaPaquete);
    } catch (e) {
      console.error("  ! no se pudo empaquetar docente.html:", (e.stdout || "") + (e.stderr || e.message));
    }
  }
  publicarCorreccion();
}

console.log(`\nListo: ${parteA.length} preguntas + ${parteB.pasos.length} pasos (${sumaB} puntos).`);
