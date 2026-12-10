#!/usr/bin/env node
/* ============================================================
   Solucionario SIMPLE: para cada ítem, la pregunta concreta y la respuesta esperada.
   Sin fundamentos, sin fuentes y sin la rúbrica completa.

   MATERIAL DOCENTE: no se publica.

   Uso:  node herramientas/gen_solucionario_simple.js     (después de build.js --clave-docente)
   Salida: docente/solucionario-simple.html
   ============================================================ */
const fs = require("fs");
const path = require("path");

const RAIZ = path.resolve(__dirname, "..");
const leer = (p) => fs.readFileSync(path.join(RAIZ, p), "utf8");
const fuente = leer("app/exam-data.js");
const pub = JSON.parse(fuente.slice(fuente.indexOf("window.EXAMEN")).split("=").slice(1).join("=").trim().replace(/;\s*$/, ""));
const payload = JSON.parse(leer("docente/payload.json"));

const esc = (s) => String(s == null ? "" : s)
  .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const enLinea = (s) => esc(s)
  .replace(/`([^`]+)`/g, "<code>$1</code>")
  .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
  .replace(/(^|[\s(«"'>])\*([^*]+)\*/g, "$1<em>$2</em>")
  .replace(/\[([^\]]+)\]\((https?:[^)\s]+)\)/g, "$1");
const n2 = (x) => String(x).replace(".", ",");
const pts = (x) => n2(x) + " pts";

/* ---- enunciados: párrafos, código y tablas chicas ---- */
const tablaSimple = (md) => {
  const filas = md.trim().split("\n").filter((l) => /^\|/.test(l.trim()))
    .filter((l) => !/^\|[\s:|-]+\|$/.test(l.trim()))
    .map((f) => f.trim().replace(/^\|/, "").replace(/\|$/, "").split("|").map((c) => c.trim()));
  if (!filas.length) return "";
  const [cab, ...cuerpo] = filas;
  return `<table class="mini"><thead><tr>` + cab.map((c) => `<th>${enLinea(c)}</th>`).join("") +
    `</tr></thead><tbody>` + cuerpo.map((f) => "<tr>" + f.map((c) => `<td>${enLinea(c)}</td>`).join("") + "</tr>").join("") +
    `</tbody></table>`;
};

const renderEnunciado = (texto) => String(texto == null ? "" : texto)
  .replace(/^\s*-{3,}\s*$/gm, "")
  .split(/\n{2,}/).map((b) => {
  b = b.trim();
  if (!b) return "";
  const cod = b.match(/^```(\w*)\n?([\s\S]*?)```$/);
  if (cod) return `<pre class="cod">${esc(cod[2].replace(/\n$/, ""))}</pre>`;
  if (/^\|/.test(b)) return tablaSimple(b);
  return `<p class="preg">${enLinea(b.replace(/\n+/g, " "))}</p>`;
}).join("");

/* ---- rúbrica partida por paso, en viñetas por letra y tablas ---- */
const parsearRubrica = (texto) => {
  const salida = { bullets: {}, tablas: [], texto: "" };
  const lineas = String(texto || "").split("\n");
  let i = 0, otros = [];
  while (i < lineas.length) {
    const l = lineas[i];
    const m = l.match(/^\s*-\s*\*\*([a-z])\s*\(([\d,]+)\)\.?\*\*\s*(.*)$/i);
    if (m) {
      let cuerpo = m[3].trim();
      i++;
      while (i < lineas.length && lineas[i].trim() && !/^\s*-\s*\*\*/.test(lineas[i]) && !/^\s*\|/.test(lineas[i])) {
        cuerpo += " " + lineas[i].trim();
        i++;
      }
      salida.bullets[m[1].toLowerCase()] = cuerpo;
      continue;
    }
    if (/^\s*\|/.test(l)) {
      const t = [];
      while (i < lineas.length && /^\s*\|/.test(lineas[i])) { t.push(lineas[i].trim()); i++; }
      salida.tablas.push(t.filter((x) => !/^\|[\s:|-]+\|$/.test(x))
        .map((x) => x.replace(/^\|/, "").replace(/\|$/, "").split("|").map((c) => c.trim())));
      continue;
    }
    otros.push(l);
    i++;
  }
  salida.texto = otros.join("\n").replace(/\*\*Escala[^\n]*\n?/, "").trim();
  return salida;
};

const rubrica = {};
String(payload.rubrica || "").split(/\n(?=###\s*B\d)/).forEach((t) => {
  const m = t.match(/^###\s*(B\d)/);
  if (m) rubrica[m[1]] = parsearRubrica(t.replace(/^###\s*B\d[^\n]*\n?/, ""));
});

const valorEsperado = (s) => {
  if (s.acepta) return s.acepta.join(" · ");
  if (s.numero !== undefined) return String(s.numero);
  if (s.valores) return s.valores.join(" · ");
  if (s.orden) return s.orden.join(" → ");
  if (s.conjunto) return s.conjunto.join(", ");
  return "";
};

/* ---- Parte A ---- */
const parteA = pub.parteA.map((p) => {
  const letra = (payload.parte_a.clave || {})[p.id] || "";
  const op = p.opciones.filter((o) => o.id === p.id + "-" + letra)[0];
  return `<div class="item">
    <p class="q"><span class="id">${esc(p.id)}</span> <span class="pts">${pts(pub.config.parte_a.puntos_por_pregunta)}</span>
      <span class="tema">${enLinea(p.tema)} · ${esc(p.clase)}</span></p>
    ${renderEnunciado(p.enunciado)}
    <p class="resp"><strong>Respuesta esperada:</strong> <span class="clave">${esc(letra)}</span> — ${op ? enLinea(op.texto) : ""}</p>
  </div>`;
}).join("");

/* ---- Parte B ---- */
const codigoConHuecos = (paso) => {
  let cod = "";
  paso.bloques.forEach((b) => {
    if (b.tipo === "codigo" && /_{2,}\s*b\d+\s*_{2,}/.test(b.code)) cod = b.code;
  });
  const mapa = {};
  cod.split("\n").forEach((l) => {
    const m = l.match(/_{2,}\s*(b\d+)\s*_{2,}/);
    if (m) mapa[m[1]] = l.trim();
  });
  return mapa;
};

const parteB = pub.parteB.pasos.map((paso) => {
  const rub = rubrica[paso.id] || { bullets: {}, tablas: [], texto: "" };
  const auto = Object.keys(payload.parte_b_automatica || {}).filter((id) => id.indexOf(paso.id + ".") === 0);
  const manuales = (payload.items_docente || []).filter((i) => i.paso === paso.id);
  const tablaPaso = (paso.bloques.filter((b) => b.tipo === "tabla")[0] || { filas: [] }).filas;
  const campos = paso.bloques.filter((b) => b.tipo === "campo");
  const huecos = codigoConHuecos(paso);

  const filas = [];
  const renderizados = new Set();

  const itemAuto = (id) => {
    const spec = payload.parte_b_automatica[id];
    let pregunta = "";
    const sufijo = id.slice(paso.id.length + 1);
    const num = (sufijo.match(/^(\d+)/) || [])[1];
    if (num && tablaPaso[Number(num) - 1]) pregunta = tablaPaso[Number(num) - 1][1];
    else if (huecos[sufijo]) pregunta = huecos[sufijo];
    else {
      const item = campos.reduce((a, c) => a.concat((c.cuerpo || []).filter((x) => x.tipo === "item")), [])
        .filter((x) => x.id === id)[0];
      const campo = campos.filter((c) => id.indexOf(c.id) === 0)[0];
      pregunta = item ? item.texto : (campo ? campo.enunciado : (paso.bloques.filter((b) => b.tipo === "campo")[0] || {}).enunciado || "");
    }
    let esperado = valorEsperado(spec);
    // las justificaciones de B4 salen de la tabla de la rúbrica
    if (/\.j$/.test(id) && num && rub.tablas[0] && rub.tablas[0][Number(num)]) {
      esperado = rub.tablas[0][Number(num)].slice(1).filter(Boolean).join(" · ");
    }
    renderizados.add(id);
    filas.push(`<div class="item">
      <p class="q"><span class="id">${esc(id)}</span> <span class="pts">${pts(spec.puntos)}</span></p>
      <p class="preg">${enLinea(pregunta)}</p>
      <p class="resp"><strong>Respuesta esperada:</strong> ${esperado ? enLinea(esperado) : "<em>ver rúbrica</em>"}</p>
    </div>`);
  };

  campos.forEach((campo) => {
    const itemsCampo = (campo.cuerpo || []).filter((x) => x.tipo === "item");
    // ítems del docente del campo (por letra de la rúbrica)
    manuales.filter((m) => m.campos && m.campos.some((c) => c.indexOf(campo.id) === 0)).forEach((m) => {
      const letra = (m.campos[0].split(".").pop() || "").toLowerCase();
      const esperado = rub.bullets[letra] || "";
      renderizados.add(m.campos[0]);
      filas.push(`<div class="item">
        <p class="q"><span class="id">${esc(m.campos[0])}</span> <span class="pts">${pts(m.puntos)}</span></p>
        <p class="preg">${enLinea(campo.enunciado)}</p>
        <p class="resp"><strong>Respuesta esperada:</strong> ${esperado ? enLinea(esperado) : "<em>ver rúbrica</em>"}</p>
      </div>`);
    });
    // campos automáticos que pertenecen a este campo
    auto.filter((id) => id.indexOf(campo.id + ".") === 0).forEach(itemAuto);
    if (itemsCampo.length && auto.some((id) => itemsCampo.some((x) => x.id === id))) {
      itemsCampo.filter((x) => auto.indexOf(x.id) >= 0).forEach((x) => itemAuto(x.id));
    }
  });

  // lo que quedó sin campo propio (B4, que se enuncia en prosa)
  auto.filter((id) => !renderizados.has(id)).forEach(itemAuto);
  manuales.filter((m) => !renderizados.has(m.campos[0])).forEach((m) => {
    const idItem = m.campos[0];
    const letra = (idItem.split(".").pop() || "").toLowerCase();
    const num = (idItem.match(/\.(\d+)\./) || [])[1];
    let esperado = rub.bullets[letra] || "";
    if (!esperado && num && rub.tablas[0] && rub.tablas[0][Number(num)]) {
      esperado = rub.tablas[0][Number(num)].slice(1).filter(Boolean).join(" · ");
    }
    const pregunta = num && tablaPaso[Number(num) - 1]
      ? "Justificá la técnica elegida para " + tablaPaso[Number(num) - 1][1].toLowerCase() + " y decí por qué descartás otra."
      : enLinea(m.label);
    renderizados.add(idItem);
    filas.push(`<div class="item">
      <p class="q"><span class="id">${esc(idItem)}</span> <span class="pts">${pts(m.puntos)}</span></p>
      <p class="preg">${enLinea(pregunta)}</p>
      <p class="resp"><strong>Respuesta esperada:</strong> ${esperado ? enLinea(esperado) : "<em>ver rúbrica</em>"}</p>
    </div>`);
  });

  return `<h3>Paso ${esc(paso.id)} · ${enLinea(paso.titulo)} <span class="pts">${pts(paso.puntos)}</span></h3>
    <p class="tema">${enLinea(paso.temas)} · ${esc(paso.clase)}</p>
    ${filas.join("")}`;
}).join("");

const html = `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="utf-8">
<title>Solucionario simple · ${esc(pub.meta.titulo)}</title>
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/katex@0.16.11/dist/katex.min.css">
<link rel="stylesheet" href="../app/styles.css">
<style>
  @page { size: A4; margin: 14mm 13mm; }
  body { background: #fff; font-size: 10.5pt; line-height: 1.4; }
  .hoja { max-width: none; margin: 0; padding: 0; border: 0; box-shadow: none; }
  header.doc { text-align: center; border-bottom: 2px solid #17130f; padding-bottom: .4rem; margin-bottom: .8rem; }
  header.doc .uni { margin: 0; font-variant: small-caps; letter-spacing: .06em; font-size: .9rem; }
  header.doc h1 { font-size: 1.15rem; margin: .25rem 0; }
  header.doc p { margin: .1rem 0; font-size: .85rem; }
  header.doc .aviso { border: 1px solid #7a1f2b; background: #f8eeee; color: #7a1f2b; padding: .25rem .5rem;
    display: inline-block; margin-top: .35rem; }
  h2.parte { font-variant: small-caps; letter-spacing: .05em; text-align: center; font-size: 1rem;
    border-top: 1px solid #17130f; border-bottom: 1px solid #17130f; padding: .2rem 0; margin: 1.1rem 0 .6rem; }
  h2.parte { break-before: page; }
  h3 { font-size: .98rem; margin: .9rem 0 .3rem; padding-bottom: .1rem; border-bottom: 1px solid #c8c1b6; break-after: avoid; }
  .item { margin: 0 0 .55rem; break-inside: avoid; }
  .q { margin: 0; font-size: .82rem; color: #5c554d; }
  .id { font-family: var(--mono); color: #7a1f2b; font-weight: 700; }
  .pts { font-variant: small-caps; letter-spacing: .04em; }
  .tema { font-style: italic; }
  .preg { margin: .1rem 0 .15rem; text-align: justify; }
  pre.cod { font-family: var(--mono); font-size: .82rem; background: #fbfaf6; border: 1px solid #e3ded4;
    padding: .3rem .5rem; margin: .15rem 0; white-space: pre-wrap; }
  table.mini { border-collapse: collapse; font-size: .8rem; margin: .2rem 0; }
  table.mini th { text-align: left; border-bottom: 1px solid #17130f; padding: .1rem .4rem; }
  table.mini td { padding: .08rem .4rem; border-bottom: 1px solid #eee9e0; }
  .resp { margin: 0; border-left: 3px solid #1c6b3a; background: #f3f8f4; padding: .2rem .5rem; }
  .clave { font-family: var(--mono); font-weight: 700; color: #1c6b3a; }
  .pie-doc { margin-top: .9rem; border-top: 1px solid #c8c1b6; padding-top: .25rem; font-size: .7rem; color: #8a8279; text-align: center; }
</style>
</head>
<body>
<main class="hoja">
  <header class="doc">
    <p class="uni">Universidad Abierta Interamericana · Facultad de Tecnología Informática</p>
    <h1>${esc(pub.meta.titulo)} — solucionario</h1>
    <p>Pregunta concreta y respuesta esperada · ${pub.parteA.length} de opción múltiple y ${pub.parteB.pasos.length} pasos · ${pub.config.duracion_min} minutos</p>
    <p class="aviso">Material docente — no se entrega a los alumnos.</p>
  </header>

  <h2 class="parte">Parte A · opción múltiple (${pub.config.puntos.parte_a} puntos)</h2>
  ${parteA}

  <h2 class="parte">Parte B · ejercicio integrador (${pub.config.puntos.parte_b} puntos)</h2>
  ${parteB}

  <p class="pie-doc">${esc(pub.meta.universidad || "")} · ${esc(pub.meta.titulo)} · solucionario simple · ${new Date().toLocaleDateString("es-AR")}</p>
</main>
</body>
</html>
`;

const salida = path.join(RAIZ, "docente", "solucionario-simple.html");
fs.mkdirSync(path.dirname(salida), { recursive: true });
fs.writeFileSync(salida, html);
console.log(`  ✓ docente/solucionario-simple.html  (${(html.length / 1024).toFixed(1)} KB)`);
console.log(`    ${pub.parteA.length} preguntas · ${pub.parteB.pasos.length} pasos con respuestas esperadas`);
