#!/usr/bin/env node
/* Verificación de la corrección docente de IA 2026 mesa 1.
 *
 *   node herramientas/test_correccion.js
 *
 * Comprueba, con node:crypto y sin navegador:
 *   1. que el cifrado del payload (PBKDF2 210000 + AES-256-GCM) ida y vuelta
 *      produce exactamente los datos del banco;
 *   2. que el HTML empaquetado descifra bien con la clave correcta y falla con
 *      una incorrecta;
 *   3. que la corrección automática da EXACTAMENTE 55 puntos con el fixture;
 *   4. que docente/docente.html no filtra rúbrica, fundamentos ni respuestas.
 */
"use strict";
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const assert = require("assert");

const RAIZ = path.resolve(__dirname, "..");
const ITER = 210000;
let ok = 0;
const check = (nombre, fn) => { fn(); ok++; console.log(`  ✓ ${nombre}`); };

const leer = (p) => fs.readFileSync(path.join(RAIZ, p), "utf8");
const json = (p) => JSON.parse(leer(p));

/* ---------------- descifrado, igual que el navegador ---------------- */
const b64 = (s) => Buffer.from(s, "base64");
function descifrar(blob, clave) {
  const llave = crypto.pbkdf2Sync(clave, b64(blob.kdf.salt), blob.kdf.iteraciones, 32, "sha256");
  const d = crypto.createDecipheriv("aes-256-gcm", llave, b64(blob.cifrado.iv));
  d.setAuthTag(b64(blob.cifrado.tag));
  return JSON.parse(Buffer.concat([d.update(b64(blob.datos)), d.final()]).toString("utf8"));
}
function cifrar(payload, clave) {
  const salt = crypto.randomBytes(16), iv = crypto.randomBytes(12);
  const llave = crypto.pbkdf2Sync(clave, salt, ITER, 32, "sha256");
  const c = crypto.createCipheriv("aes-256-gcm", llave, iv);
  const ct = Buffer.concat([c.update(JSON.stringify(payload), "utf8"), c.final()]);
  return {
    formato: "hermes-examen-cifrado/1", examen: "ia2026-mesa1",
    kdf: { algoritmo: "PBKDF2-SHA256", iteraciones: ITER, salt: salt.toString("base64") },
    cifrado: { algoritmo: "AES-256-GCM", iv: iv.toString("base64"), tag: c.getAuthTag().toString("base64") },
    datos: ct.toString("base64"),
  };
}
function extraer(html, id) {
  const re = new RegExp(`<script id="${id}" type="application/json">([\\s\\S]*?)</script>`);
  const m = html.match(re);
  assert(m, `no se encontró el bloque ${id} en el HTML`);
  return JSON.parse(m[1]);
}

/* ---------------- corrección automática, igual que la app ---------------- */
const norm = (s) => String(s == null ? "" : s)
  .normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
  .replace(/[“”„«»"'`´‘’]/g, "").replace(/\s+/g, " ").trim();
const aNumero = (v) => {
  if (typeof v === "number") return v;
  let t = String(v == null ? "" : v).trim().replace(/\s/g, "").replace(/[−–—]/g, "-").replace(/(\d),(\d)/g, "$1.$2");
  const pct = t.endsWith("%");
  if (pct) t = t.slice(0, -1);
  if (!/^-?\d*\.?\d+$/.test(t)) return NaN;
  const n = parseFloat(t);
  return pct ? n / 100 : n;
};
const aLista = (v) => Array.isArray(v)
  ? v.map((x) => String(x).trim()).filter(Boolean)
  : String(v == null ? "" : v).split(/[;\n]|,(?!\d)/).map((x) => x.trim()).filter(Boolean);

function corregir(regla, valor) {
  const vacia = valor === undefined || valor === null || valor === "" ||
    (Array.isArray(valor) && !valor.filter(Boolean).length) ||
    (typeof valor === "object" && !Array.isArray(valor) && !Object.keys(valor).length);
  if (vacia) return { ok: false, vacia: true };
  if (Array.isArray(regla.acepta)) return { ok: regla.acepta.some((a) => norm(a) === norm(valor)) };
  if ("numero" in regla) { const n = aNumero(valor); return { ok: Number.isFinite(n) && Math.abs(n - regla.numero) < 1e-9 }; }
  if (Array.isArray(regla.orden)) {
    const d = Array.isArray(valor) ? valor : [];
    return { ok: d.length === regla.orden.length && regla.orden.every((e, i) => norm(d[i]) === norm(e)) };
  }
  if (Array.isArray(regla.conjunto)) {
    const d = aLista(valor).map(norm), e = regla.conjunto.map(norm);
    return { ok: d.length === e.length && e.every((x) => d.includes(x)) && d.every((x) => e.includes(x)) };
  }
  if (Array.isArray(regla.valores)) {
    const n = aNumero(valor);
    return { ok: Number.isFinite(n) && regla.valores.some((v) => Math.abs(aNumero(v) - n) < 1e-9) };
  }
  throw new Error("regla desconocida: " + JSON.stringify(regla));
}

/* ---------------- ejecución ---------------- */
const clave = json("banco/clave-ia.json");
const items = json("banco/rubrica-items.json");
const entrega = json("herramientas/fixture-entrega.json");
const htmlReal = leer("docente/docente.html");

console.log("\nIA 2026 · mesa 1 · verificación de la corrección docente\n");

check("el fixture declara el formato de entrega", () => {
  assert.strictEqual(entrega.formato, "uai-examen-entrega/1");
  assert.strictEqual(entrega.examen, "ia2026-mesa1");
});

check("el cifrado ida y vuelta reproduce el payload del banco", () => {
  const payload = {
    version: clave.version, parte_a: clave.parte_a, parte_b_automatica: clave.parte_b_automatica,
    fundamentos: clave.fundamentos, rubrica: clave.rubrica, notas_material: clave.notas_material,
    items_docente: items,
  };
  const blob = cifrar(payload, "clave-de-prueba-2026");
  assert.deepStrictEqual(descifrar(blob, "clave-de-prueba-2026"), payload);
  assert.throws(() => descifrar(blob, "clave-equivocada"), /unable to authenticate|bad decrypt/i);
});

check("el HTML empaquetado lleva los datos públicos completos", () => {
  const pub = extraer(htmlReal, "datos-publicos");
  assert.strictEqual(pub.parteA.length, 20);
  assert.strictEqual(pub.parteB.pasos.length, 9);
  assert.ok(pub.meta.id === "ia2026-mesa1");
  // no debe haber clave ni rúbrica en el bloque público
  assert.ok(!("rubrica" in pub) && !("fundamentos" in pub) && !("parte_b_automatica" in pub));
});

check("el blob embebido es el de docente/clave-cifrada.json", () => {
  const emb = extraer(htmlReal, "clave-cifrada");
  const arch = json("docente/clave-cifrada.json");
  assert.strictEqual(emb.datos, arch.datos);
  assert.strictEqual(emb.kdf.salt, arch.kdf.salt);
  assert.strictEqual(emb.kdf.iteraciones, 210000);
  assert.strictEqual(emb.cifrado.algoritmo, "AES-256-GCM");
});

check("la clave de prueba descifra el payload completo (55 automáticos)", () => {
  const blob = extraer(leer("herramientas/docente-prueba.html"), "clave-cifrada");
  const p = descifrar(blob, "prueba-docente-2026");
  assert.strictEqual(p.version, "IA-2026-MESA-1");
  assert.strictEqual(Object.keys(p.parte_a.clave).length, 20);
  assert.strictEqual(p.items_docente.length, 30);
  assert.ok(p.rubrica.includes("### B9 (6)"));
  assert.throws(() => descifrar(blob, "otra-clave"), /unable to authenticate|bad decrypt/i);
});

check("una entrega con todo lo automático correcto suma exactamente 55", () => {
  const r = entrega.respuestas;
  const detalle = [];
  let parteA = 0;
  for (const [pid, letra] of Object.entries(clave.parte_a.clave)) {
    const dada = String(r[pid] || "").split("-").pop();
    const bien = dada === letra;
    if (bien) parteA += 2;
    detalle.push([pid, dada, letra, bien ? 2 : 0]);
  }
  assert.strictEqual(parteA, 40, "Parte A debe sumar 40");

  let parteB = 0;
  for (const [cid, regla] of Object.entries(clave.parte_b_automatica)) {
    const c = corregir(regla, r[cid]);
    assert.ok(c.ok, `el fixture debía acertar ${cid} (respuesta: ${JSON.stringify(r[cid])})`);
    parteB += regla.puntos;
  }
  parteB = Math.round(parteB * 100) / 100;
  assert.strictEqual(parteB, 15, "los campos automáticos de B deben sumar 15");
  assert.strictEqual(parteA + parteB, 55);
  console.log(`      Parte A ${parteA}/40 · Parte B automática ${parteB}/15 · automático ${parteA + parteB}/55`);
});

check("los 30 ítems del docente suman 45", () => {
  const total = items.reduce((s, i) => s + i.puntos, 0);
  assert.strictEqual(total, 45);
  const pasos = new Set(items.map((i) => i.paso));
  assert.deepStrictEqual([...pasos].sort(), ["B1", "B2", "B3", "B4", "B5", "B6", "B7", "B8", "B9"]);
});

check("normalización: acentos, mayúsculas, comillas, coma decimal y porcentaje", () => {
  const r = entrega.respuestas;
  const igual = (regla, valor) => assert.ok(corregir(regla, valor).ok, `${JSON.stringify(valor)} debería aceptarse`);
  igual(clave.parte_b_automatica["B4.2.t"], "  PROGRAMACIÓN LÓGICA ");
  igual(clave.parte_b_automatica["B4.1.t"], "«algoritmo convencional»");
  igual(clave.parte_b_automatica["B6.b2"], "8,0");
  igual(clave.parte_b_automatica["B7.c2"], "448.0");
  igual(clave.parte_b_automatica["B8.c1"], "0,8875");
  igual(clave.parte_b_automatica["B8.c1"], "89 %");
  igual(clave.parte_b_automatica["B8.c4"], "66,67 %");
  assert.ok(!corregir(clave.parte_b_automatica["B8.c4"], "0,666").ok, "sin tolerancia: 0,666 no es 0,67");
  assert.ok(corregir(clave.parte_b_automatica["B6.b1"], ["Inicio", "Guía", "Simulacro", "Listo"]).ok);
  assert.ok(!corregir(clave.parte_b_automatica["B6.b1"], ["Inicio", "Lectura", "Simulacro", "Listo"]).ok);
  igual(clave.parte_b_automatica["B5.c3"], "algoritmos; objetos; arquitectura");
  assert.ok(!corregir(clave.parte_b_automatica["B5.c3"], "arquitectura; objetos").ok);
  assert.ok(corregir(clave.parte_b_automatica["B5.c1"], "M = ia").ok);
});

check("una entrega vacía no regala puntos automáticos", () => {
  let total = 0;
  for (const [cid, regla] of Object.entries(clave.parte_b_automatica)) if (corregir(regla, null).ok) total += regla.puntos;
  assert.strictEqual(total, 0);
});

check("docente/docente.html no contiene la rúbrica ni las respuestas en claro", () => {
  const html = htmlReal;
  const publicoTexto = JSON.stringify(extraer(htmlReal, "datos-publicos"));
  const fugas = [];
  const trozos = clave.rubrica.split("\n").map((t) => t.trim()).filter((t) => t.length > 60);
  trozos.forEach((t) => { if (html.includes(t)) fugas.push("rúbrica: " + t.slice(0, 50)); });
  Object.entries(clave.fundamentos).forEach(([id, f]) => {
    if (f.fundamento.length > 40 && html.includes(f.fundamento)) fugas.push("fundamento " + id);
  });
  // una respuesta automática solo es fuga si NO es texto que ya publica el enunciado
  Object.entries(clave.parte_b_automatica).forEach(([id, regla]) => {
    (regla.acepta || []).filter((a) => a.length > 14 && !publicoTexto.includes(a))
      .forEach((a) => { if (html.includes(a)) fugas.push("acepta " + id); });
  });
  // la clave de respuestas de la Parte A no debe aparecer como mapa
  if (html.includes(JSON.stringify(clave.parte_a.clave))) fugas.push("mapa de la Parte A");
  ["rubrica", "fundamentos", "parte_b_automatica", "items_docente", "notas_material"]
    .forEach((k) => { if (new RegExp('"' + k + '"\\s*:').test(html)) fugas.push("bloque privado " + k + " en claro"); });
  assert.deepStrictEqual(fugas, [], "fugas detectadas: " + fugas.join(" | "));
  console.log(`      ${trozos.length} fragmentos de rúbrica, ${Object.keys(clave.fundamentos).length} fundamentos y ${Object.keys(clave.parte_b_automatica).length} reglas buscados: 0 coincidencias`);
});

console.log(`\n  ${ok} verificaciones OK\n`);