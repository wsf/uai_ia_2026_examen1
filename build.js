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
let parteA = leer(examen.fuentes.parte_a);
let parteB = leer(examen.fuentes.parte_b);
const clave = leer(examen.privado.clave);
const items = fs.existsSync("banco/rubrica-items.json") ? leer("banco/rubrica-items.json") : [];

const red = (n) => Math.round(n * 100) / 100;

// ---------------------------------------------------------------- composición
// La composición elige qué ítems del compilado del profesor entran y con qué puntaje; el compilado
// no se toca. Los puntos de la Parte B se reescalan en bloque y, con el mismo factor por paso, los
// campos automáticos y los ítems que corrige el docente, de modo que cada paso siga cuadrando.
const comp = examen.composicion || {};
const seleccionA = comp.parte_a || null;
const seleccionB = comp.parte_b || null;

if (seleccionA) {
  const faltan = seleccionA.filter((id) => !parteA.some((p) => p.id === id));
  if (faltan.length) {
    console.error(`✗ La composición pide preguntas que no existen en el banco: ${faltan.join(", ")}`);
    process.exit(1);
  }
  parteA = seleccionA.map((id) => parteA.find((p) => p.id === id));
}
if (seleccionB) {
  const faltan = seleccionB.filter((id) => !parteB.pasos.some((p) => p.id === id));
  if (faltan.length) {
    console.error(`✗ La composición pide pasos que no existen en el banco: ${faltan.join(", ")}`);
    process.exit(1);
  }
  parteB.pasos = seleccionB.map((id) => parteB.pasos.find((p) => p.id === id));
}

const PUNTOS_A = comp.puntos_por_pregunta_a || examen.config.parte_a.puntos_por_pregunta || 2;
const PUNTOS_B = comp.puntos_parte_b || examen.config.puntos.parte_b || 60;

/** Escala los ítems {puntos} para que sumen `total`, ajustando el mayor para cerrar la cuenta. */
const escalar = (lista, total) => {
  const suma = lista.reduce((s, it) => s + (it.puntos || 0), 0);
  if (!suma) return;
  const f = total / suma;
  lista.forEach((it) => { it.puntos = red((it.puntos || 0) * f); });
  const dif = red(total - lista.reduce((s, it) => s + it.puntos, 0));
  if (dif) {
    const mayor = lista.reduce((a, b) => (b.puntos > a.puntos ? b : a));
    mayor.puntos = red(mayor.puntos + dif);
  }
};

const originales = Object.fromEntries(leer(examen.fuentes.parte_b).pasos.map((p) => [p.id, p.puntos]));
const sumaOriginalB = parteB.pasos.reduce((s, p) => s + originales[p.id], 0);
// puntajes por paso: los que fija la composición (redondos) o el reparto proporcional
const puntosPaso = comp.puntos_pasos_b || null;
if (puntosPaso) {
  const sumaFijada = red(Object.values(puntosPaso).reduce((s, n) => s + n, 0));
  if (Math.abs(sumaFijada - PUNTOS_B) > 1e-9) {
    console.error(`✗ puntos_pasos_b suma ${sumaFijada} y la Parte B vale ${PUNTOS_B}`);
    process.exit(1);
  }
}
let acumulado = 0;
parteB.pasos.forEach((paso, i) => {
  const nuevo = puntosPaso
    ? red(puntosPaso[paso.id])
    : (i === parteB.pasos.length - 1
      ? red(PUNTOS_B - acumulado)
      : red(originales[paso.id] * PUNTOS_B / sumaOriginalB));
  const factor = nuevo / originales[paso.id];
  let autoPaso = 0;
  Object.keys(clave.parte_b_automatica || {}).forEach((id) => {
    if (id.startsWith(paso.id + ".")) {
      clave.parte_b_automatica[id].puntos = red(clave.parte_b_automatica[id].puntos * factor);
      autoPaso = red(autoPaso + clave.parte_b_automatica[id].puntos);
    }
  });
  // los ítems del docente se escalan a lo que queda del paso después de los automáticos
  escalar(items.filter((it) => it.paso === paso.id), red(nuevo - autoPaso));
  paso.puntos = nuevo;
  acumulado = red(acumulado + nuevo);
});

const autoB = red(Object.entries(clave.parte_b_automatica || {})
  .filter(([id]) => parteB.pasos.some((p) => id.startsWith(p.id + ".")))
  .reduce((s, [, v]) => s + v.puntos, 0));
const puntosA = red(PUNTOS_A * parteA.length);
examen.config.parte_a.preguntas = parteA.length;
examen.config.parte_a.puntos_por_pregunta = PUNTOS_A;
examen.config.puntos = {
  parte_a: puntosA,
  parte_b: PUNTOS_B,
  automatico: red(puntosA + autoB),
  docente: red(100 - puntosA - autoB),
};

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
const sumaB = red(parteB.pasos.reduce((s, p) => s + p.puntos, 0));
if (Math.abs(sumaB - PUNTOS_B) > 1e-9) errores.push(`Parte B suma ${sumaB}, se esperaban ${PUNTOS_B}`);
if (seleccionB && parteB.pasos.length !== seleccionB.length) {
  errores.push(`Parte B: ${parteB.pasos.length} pasos, la composición pide ${seleccionB.length}`);
}
parteB.pasos.forEach((paso) => {
  const auto = Object.entries(clave.parte_b_automatica || {})
    .filter(([id]) => id.startsWith(paso.id + ".")).reduce((s, [, v]) => s + v.puntos, 0);
  const doc = items.filter((it) => it.paso === paso.id).reduce((s, it) => s + it.puntos, 0);
  if (Math.abs(auto + doc - paso.puntos) > 0.03) {
    errores.push(`Paso ${paso.id}: automático ${auto} + docente ${doc} ≠ ${paso.puntos}`);
  }
});
if (Math.abs(examen.config.puntos.automatico + examen.config.puntos.docente - 100) > 0.03) {
  errores.push(`Automático + docente = ${examen.config.puntos.automatico + examen.config.puntos.docente}, debería ser 100`);
}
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
  const pasosSel = new Set(parteB.pasos.map((p) => p.id));
  const idsA = new Set(parteA.map((p) => p.id));
  const payload = {
    version: clave.version || examen.id,
    parte_a: { ...clave.parte_a, clave: Object.fromEntries(
      Object.entries((clave.parte_a || {}).clave || {}).filter(([id]) => idsA.has(id))) },
    // sólo los campos automáticos de los pasos que entran, con los puntos ya reescalados
    parte_b_automatica: Object.fromEntries(
      Object.entries(clave.parte_b_automatica || {}).filter(([id]) => pasosSel.has(id.split(".")[0]))),
    fundamentos: Object.fromEntries(
      Object.entries(clave.fundamentos || {}).filter(([id]) => idsA.has(id))),
    rubrica: clave.rubrica,
    notas_material: clave.notas_material,
    items_docente: items.filter((it) => pasosSel.has(it.paso)),
  };
  const salt = crypto.randomBytes(16);
  const iv = crypto.randomBytes(12);
  // el payload compuesto (con los puntajes reescalados) queda también en claro, local y gitignoreado,
  // para que el empaquetador y las pruebas trabajen siempre sobre la misma versión.
  escribir(path.join("docente", "payload.json"), JSON.stringify(payload, null, 2) + "\n");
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
