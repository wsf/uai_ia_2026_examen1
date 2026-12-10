#!/usr/bin/env node
/* ============================================================
   Verificación del examen de IA (mesa 1) y de su corrección.
   Se adapta a la composición vigente: lee el examen ya compuesto
   (app/exam-data.js) y los puntajes reescalados que quedaron en el
   payload docente cifrado.

   Uso:  node herramientas/test_correccion.js
   ============================================================ */
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const assert = require("assert");
const { execFileSync } = require("child_process");

const RAIZ = path.resolve(__dirname, "..");
const leer = (p) => fs.readFileSync(path.join(RAIZ, p), "utf8");
const json = (p) => JSON.parse(leer(p));
const red = (n) => Math.round(n * 100) / 100;

let fallas = 0;
const check = (titulo, fn) => {
  try {
    fn();
    console.log(`  ✓ ${titulo}`);
  } catch (e) {
    fallas++;
    console.log(`  ✗ ${titulo}\n      ${e.message}`);
  }
};

/* ---- datos públicos y fuentes ---- */
const fuente = leer("app/exam-data.js");
const pub = JSON.parse(fuente.slice(fuente.indexOf("window.EXAMEN")).replace(/^[^=]*=\s*/, "").replace(/;\s*$/, ""));
const examen = json("examenes/ia2026-mesa1.json");
const clave = json("banco/clave-ia.json");

const pasosSel = pub.parteB.pasos.map((p) => p.id);
const idsA = pub.parteA.map((p) => p.id);

/* ---- payload docente: se empaqueta una copia con clave de prueba y se descifra ---- */
const extraerBlob = (html) => {
  const marca = '{"formato":"hermes-examen-cifrado/1"';
  const inicio = html.indexOf(marca);
  if (inicio < 0) throw new Error("no se encontró el payload cifrado en el HTML");
  let nivel = 0, enTexto = false, escape = false;
  for (let i = inicio; i < html.length; i++) {
    const c = html[i];
    if (enTexto) {
      if (escape) escape = false;
      else if (c === "\\") escape = true;
      else if (c === '"') enTexto = false;
      continue;
    }
    if (c === '"') enTexto = true;
    else if (c === "{") nivel++;
    else if (c === "}") { nivel--; if (!nivel) return JSON.parse(html.slice(inicio, i + 1).replace(/<\\\//g, "</")); }
  }
  throw new Error("payload cifrado incompleto");
};

const CLAVE_PRUEBA = "prueba-docente-2026";
execFileSync("node", [path.join("herramientas", "empaquetar.js"),
  "--clave", CLAVE_PRUEBA, "--salida", "herramientas/docente-prueba.html"], { cwd: RAIZ, stdio: "pipe" });
const blobPrueba = extraerBlob(leer("herramientas/docente-prueba.html"));
const llave = crypto.pbkdf2Sync(CLAVE_PRUEBA, Buffer.from(blobPrueba.kdf.salt, "base64"),
  blobPrueba.kdf.iteraciones, 32, "sha256");
const descifrador = crypto.createDecipheriv("aes-256-gcm", llave, Buffer.from(blobPrueba.cifrado.iv, "base64"));
descifrador.setAuthTag(Buffer.from(blobPrueba.cifrado.tag, "base64"));
const payload = JSON.parse(Buffer.concat([
  descifrador.update(Buffer.from(blobPrueba.datos, "base64")), descifrador.final()]).toString());

const autoSel = payload.parte_b_automatica;               // con los puntos reescalados
const itemsSel = payload.items_docente;
const publicoCrudo = JSON.stringify(pub);

/* ---- reglas de corrección (las mismas de la app y de la herramienta docente) ---- */
const norm = (s) => String(s == null ? "" : s).normalize("NFD").replace(/[\u0300-\u036f]/g, "")
  .toLowerCase().replace(/["'`´”“«»]/g, "").replace(/\s+/g, " ").trim();
const aNumero = (s) => {
  let t = String(s == null ? "" : s).replace(/\s|%/g, "");
  if (!t) return null;
  if (/^-?\d{1,3}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, ""); else t = t.replace(",", ".");
  const n = parseFloat(t);
  return isNaN(n) ? null : n;
};
const corregir = (spec, valor) => {
  const vacio = valor == null || (typeof valor === "string" && !valor.trim()) ||
    (Array.isArray(valor) && !valor.length);
  if (vacio) return false;
  if (spec.acepta) return spec.acepta.some((a) => norm(a) === norm(valor));
  if (spec.numero !== undefined) return aNumero(valor) === spec.numero;
  if (spec.valores) return spec.valores.some((v) => {
    if (typeof v === "number") return aNumero(valor) === v;
    if (String(v).endsWith("%")) {
      const p = parseFloat(v), n = aNumero(valor);
      return n !== null && (Math.abs(n - p) < 1e-9 || Math.abs(n * 100 - p) < 1e-9);
    }
    return norm(v) === norm(valor);
  });
  if (spec.orden) {
    const arr = Array.isArray(valor) ? valor : String(valor).split(/[;,]/).map((s) => s.trim()).filter(Boolean);
    return arr.length === spec.orden.length && spec.orden.every((x, i) => norm(x) === norm(arr[i]));
  }
  if (spec.conjunto) {
    const partes = (Array.isArray(valor) ? valor : String(valor).split(/[;,\n]/)).map(norm).filter(Boolean);
    const esp = spec.conjunto.map(norm);
    return esp.length === partes.length && esp.every((x) => partes.includes(x));
  }
  return false;
};

/* ---- entrega de prueba: todo lo automático correcto ---- */
const perfecta = {};
pub.parteA.forEach((p) => {
  const letra = payload.parte_a.clave[p.id];
  if (letra) perfecta[p.id] = `${p.id}-${letra}`;
});
Object.entries(autoSel).forEach(([id, spec]) => {
  if (spec.acepta) perfecta[id] = spec.acepta[0];
  else if (spec.numero !== undefined) perfecta[id] = String(spec.numero);
  else if (spec.valores) perfecta[id] = String(spec.valores[0]);
  else if (spec.orden) perfecta[id] = spec.orden.slice();
  else if (spec.conjunto) perfecta[id] = spec.conjunto.join("; ");
});

console.log("\nIA 2026 · mesa 1 · verificación de la composición y la corrección\n");

check(`el examen compuesto tiene ${pub.parteA.length} preguntas y ${pasosSel.length} pasos`, () => {
  assert.deepStrictEqual(idsA, examen.composicion.parte_a);
  assert.deepStrictEqual(pasosSel, examen.composicion.parte_b);
});

check("la Parte A y la Parte B suman lo que dice la configuración", () => {
  assert.strictEqual(pub.config.puntos.parte_a, 40, "Parte A debe sumar 40");
  assert.strictEqual(pub.config.puntos.parte_b, 60, "Parte B debe sumar 60");
  const suma = red(pub.parteB.pasos.reduce((s, p) => s + p.puntos, 0));
  assert.strictEqual(suma, 60, `los pasos suman ${suma}`);
});

check("en cada paso, automático + docente da el puntaje del paso", () => {
  pub.parteB.pasos.forEach((paso) => {
    const auto = red(Object.entries(autoSel).filter(([id]) => id.startsWith(paso.id + "."))
      .reduce((s, [, v]) => s + v.puntos, 0));
    const doc = red(itemsSel.filter((i) => i.paso === paso.id).reduce((s, i) => s + i.puntos, 0));
    assert.ok(Math.abs(auto + doc - paso.puntos) <= 0.02, `${paso.id}: ${auto} + ${doc} ≠ ${paso.puntos}`);
  });
});

check("el bloque público no trae clave, rúbrica ni fundamentos", () => {
  assert.ok(!("rubrica" in pub) && !("fundamentos" in pub) && !("parte_b_automatica" in pub));
  clave.rubrica.split("\n").map((t) => t.trim()).filter((t) => t.length > 60)
    .forEach((t) => assert.ok(!publicoCrudo.includes(t), `fragmento de rúbrica: ${t.slice(0, 40)}…`));
  Object.values(payload.fundamentos).forEach((f) =>
    assert.ok(!publicoCrudo.includes(f.fundamento.slice(0, 50)), "fundamento en lo público"));
  assert.ok(!/"correcta"\s*:/.test(publicoCrudo), "hay una propiedad 'correcta' en lo público");
});

check("el cifrado ida y vuelta reproduce el payload (y otra clave no descifra)", () => {
  const blob = json("docente/clave-cifrada.json");
  assert.strictEqual(blob.kdf.iteraciones, 210000);
  assert.strictEqual(blob.cifrado.algoritmo, "AES-256-GCM");
  assert.strictEqual(Object.keys(payload.parte_a.clave).length, idsA.length, "la clave de A trae sólo las preguntas compuestas");
  assert.strictEqual(Object.keys(payload.fundamentos).length, idsA.length);
  assert.strictEqual(Object.keys(autoSel).length,
    Object.keys(clave.parte_b_automatica).filter((id) => pasosSel.includes(id.split(".")[0])).length);
  assert.strictEqual(itemsSel.length,
    json("banco/rubrica-items.json").filter((i) => pasosSel.includes(i.paso)).length);
  assert.throws(() => {
    const k2 = crypto.pbkdf2Sync("otra-clave", Buffer.from(blobPrueba.kdf.salt, "base64"), blobPrueba.kdf.iteraciones, 32, "sha256");
    const d2 = crypto.createDecipheriv("aes-256-gcm", k2, Buffer.from(blobPrueba.cifrado.iv, "base64"));
    d2.setAuthTag(Buffer.from(blobPrueba.cifrado.tag, "base64"));
    d2.update(Buffer.from(blobPrueba.datos, "base64"));
    d2.final();
  }, /unable to authenticate|bad decrypt/i);
});

check("una entrega con todo lo automático correcto suma el total automático", () => {
  let parteA = 0;
  pub.parteA.forEach((p) => {
    if (String(perfecta[p.id] || "").split("-").pop() === payload.parte_a.clave[p.id]) {
      parteA += pub.config.parte_a.puntos_por_pregunta;
    }
  });
  assert.strictEqual(parteA, pub.config.puntos.parte_a, `Parte A dio ${parteA}`);
  let parteB = 0;
  Object.entries(autoSel).forEach(([id, spec]) => {
    assert.ok(corregir(spec, perfecta[id]), `la entrega debía acertar ${id}`);
    parteB += spec.puntos;
  });
  parteB = red(parteB);
  const total = red(parteA + parteB);
  assert.strictEqual(total, pub.config.puntos.automatico, `automático ${total} ≠ ${pub.config.puntos.automatico}`);
  console.log(`      Parte A ${parteA}/${pub.config.puntos.parte_a} · B automática ${parteB} · ` +
    `automático ${total}/${pub.config.puntos.automatico} · docente ${pub.config.puntos.docente}`);
});

check("los ítems del docente suman lo que falta para 100", () => {
  const total = red(itemsSel.reduce((s, i) => s + i.puntos, 0));
  assert.strictEqual(total, pub.config.puntos.docente, `${total} ≠ ${pub.config.puntos.docente}`);
});

check("normalización: acentos, mayúsculas, comillas, coma decimal y porcentaje", () => {
  if (autoSel["B4.2.t"]) {
    assert.ok(corregir(autoSel["B4.2.t"], "  PROGRAMACIÓN LÓGICA "));
    assert.ok(corregir(autoSel["B4.1.t"], "«algoritmo convencional»"));
  }
  if (autoSel["B5.c2"]) assert.ok(corregir(autoSel["B5.c2"], "FALSO"));
  if (autoSel["B7.c2"]) assert.ok(corregir(autoSel["B7.c2"], "448,0"));
  if (autoSel["B7.c3"]) assert.ok(!corregir(autoSel["B7.c3"], "260,4"), "sin tolerancia");
  if (autoSel["B5.c3"]) assert.ok(corregir(autoSel["B5.c3"], "algoritmos; objetos; arquitectura"));
});

check("una entrega vacía no regala puntos automáticos", () => {
  let puntos = 0;
  Object.values(autoSel).forEach((spec) => { if (corregir(spec, "")) puntos += spec.puntos; });
  assert.strictEqual(puntos, 0);
});

check("la herramienta docente no contiene la rúbrica ni las respuestas en claro", () => {
  const html = leer("docente/docente.html");
  clave.rubrica.split("\n").map((t) => t.trim()).filter((t) => t.length > 60)
    .forEach((t) => assert.ok(!html.includes(t), `rúbrica en claro: ${t.slice(0, 40)}…`));
  Object.values(clave.fundamentos).forEach((f) =>
    assert.ok(!html.includes(f.fundamento.slice(0, 50)), "fundamento en claro"));
  Object.values(autoSel).forEach((v) =>
    (v.acepta || []).filter((a) => a.length > 12 && !publicoCrudo.includes(a))
      .forEach((a) => assert.ok(!html.includes(a), `respuesta en claro: ${a}`)));
});

console.log(fallas ? `\n  ${fallas} verificación(es) con problemas\n` : `\n  11 verificaciones OK\n`);
process.exit(fallas ? 1 : 0);
