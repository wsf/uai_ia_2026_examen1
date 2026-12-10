#!/usr/bin/env node
/* ============================================================
   Solucionario del examen de IA (mesa 1) en HTML, listo para imprimir a PDF.
   Incluye: enunciados, respuestas correctas, fundamentos, fuentes, valores
   esperados de los campos automáticos y la rúbrica de cada paso.

   MATERIAL DOCENTE: no se publica en el sitio.

   Uso:  node herramientas/gen_solucionario.js     (después de build.js --clave-docente)
   Salida: docente/solucionario.html
   ============================================================ */
const fs = require("fs");
const path = require("path");

const RAIZ = path.resolve(__dirname, "..");
const leer = (p) => fs.readFileSync(path.join(RAIZ, p), "utf8");

const fuente = leer("app/exam-data.js");
const inicio = fuente.indexOf("window.EXAMEN");
const pub = JSON.parse(fuente.slice(inicio).split("=").slice(1).join("=").trim().replace(/;\s*$/, ""));
const payload = JSON.parse(leer("docente/payload.json"));

const esc = (s) => String(s == null ? "" : s)
  .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const enLinea = (s) => esc(s)
  .replace(/`([^`]+)`/g, "<code>$1</code>")
  .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
  .replace(/(^|[\s(«"'>])\*([^*]+)\*/g, "$1<em>$2</em>")
  .replace(/\[([^\]]+)\]\((https?:[^)\s]+)\)/g, '<a href="$2">$1</a>');

const esTabla = (b) => /^\|/.test(b.trim());
const tabla = (md) => {
  const filas = md.trim().split("\n").filter((l) => /^\|/.test(l.trim()))
    .filter((l) => !/^\|[\s:|-]+\|$/.test(l.trim()))
    .map((f) => f.trim().replace(/^\|/, "").replace(/\|$/, "").split("|").map((c) => c.trim()));
  if (!filas.length) return "";
  const [cab, ...cuerpo] = filas;
  return "<table><thead><tr>" + cab.map((c) => `<th>${enLinea(c)}</th>`).join("") +
    "</tr></thead><tbody>" + cuerpo.map((f) => "<tr>" + f.map((c) => `<td>${enLinea(c)}</td>`).join("") + "</tr>").join("") +
    "</tbody></table>";
};

const md = (texto) => String(texto == null ? "" : texto).split(/\n{2,}/).map((b) => {
  b = b.trim();
  if (!b) return "";
  const cod = b.match(/^```(\w*)\n?([\s\S]*?)```$/);
  if (cod) return `<pre class="codigo">${esc(cod[2].replace(/\n$/, ""))}</pre>`;
  if (esTabla(b)) return tabla(b);
  const lineas = b.split("\n");
  if (lineas.every((l) => /^\s*[-*]\s+/.test(l))) {
    return "<ul>" + lineas.map((l) => `<li>${enLinea(l.replace(/^\s*[-*]\s+/, ""))}</li>`).join("") + "</ul>";
  }
  if (lineas.every((l) => /^\s*\d+\.\s+/.test(l))) {
    return "<ol>" + lineas.map((l) => `<li>${enLinea(l.replace(/^\s*\d+\.\s+/, ""))}</li>`).join("") + "</ol>";
  }
  return "<p>" + enLinea(lineas.join(" ")) + "</p>";
}).join("");

const valorEsperado = (s) => {
  if (s.acepta) return s.acepta.join(" · ");
  if (s.numero !== undefined) return String(s.numero);
  if (s.valores) return s.valores.join(" · ");
  if (s.orden) return s.orden.join(" → ");
  if (s.conjunto) return s.conjunto.join(", ");
  return "";
};

/* ---- rúbrica por paso ---- */
const rubrica = {};
String(payload.rubrica || "").split(/\n(?=###\s*B\d)/).forEach((t) => {
  const m = t.match(/^###\s*(B\d)/);
  if (m) rubrica[m[1]] = t.replace(/^###\s*B\d[^\n]*\n?/, "").trim();
});
const escala = (String(payload.rubrica || "").match(/\*\*Escala[^\n]*\n/) || [""])[0];

/* ---- Parte A ---- */
const parteA = pub.parteA.map((p) => {
  const letra = (payload.parte_a.clave || {})[p.id] || "";
  const f = (payload.fundamentos || {})[p.id] || {};
  const opciones = p.opciones.map((o) => {
    const l = o.id.split("-").pop();
    const ok = l === letra;
    return `<li class="opcion${ok ? " correcta" : ""}"><span class="letra">${l}.</span> ${enLinea(o.texto)}` +
      (ok ? ' <span class="tilde">✓ correcta</span>' : "") + "</li>";
  }).join("");
  return `<section class="pregunta">
    <h3><span class="id">${esc(p.id)}</span> ${enLinea(p.tema)} <span class="clase">· ${esc(p.clase)}</span></h3>
    <div class="enunciado">${md(p.enunciado)}</div>
    <ul class="opciones">${opciones}</ul>
    <div class="solucion">
      <p><strong>Respuesta correcta: ${esc(letra)}</strong></p>
      <p><strong>Fundamento.</strong> ${enLinea(f.fundamento || "")}</p>
      <p class="fuente"><strong>Fuente.</strong> ${esc(f.fuente || "")}</p>
    </div>
  </section>`;
}).join("");

/* ---- Parte B ---- */
const caso = `<div class="caso"><h3>Caso · ${enLinea(pub.parteB.caso.titulo)}</h3>` +
  pub.parteB.caso.bloques.map((b) => {
    if (b.tipo === "parrafo") return md(b.md);
    if (b.tipo === "lista") return "<ul>" + b.items.map((i) => `<li>${enLinea(i)}</li>`).join("") + "</ul>";
    if (b.tipo === "codigo") return `<pre class="codigo">${esc(b.code)}</pre>`;
    if (b.tipo === "tabla") return tabla("| " + b.headers.join(" | ") + " |\n|" + b.headers.map(() => "---").join("|") + "|\n" +
      b.filas.map((f) => "| " + f.join(" | ") + " |").join("\n"));
    return "";
  }).join("") + "</div>";

const parteB = pub.parteB.pasos.map((paso) => {
  const auto = Object.keys(payload.parte_b_automatica || {}).filter((id) => id.indexOf(paso.id + ".") === 0);
  const items = (payload.items_docente || []).filter((i) => i.paso === paso.id);
  const cuerpo = paso.bloques.map((b) => {
    if (b.tipo === "parrafo") return md(b.md);
    if (b.tipo === "lista") return "<ul>" + b.items.map((i) => `<li>${enLinea(i)}</li>`).join("") + "</ul>";
    if (b.tipo === "codigo") return `<pre class="codigo">${esc(b.code)}</pre>`;
    if (b.tipo === "tabla") return tabla("| " + b.headers.join(" | ") + " |\n|" + b.headers.map(() => "---").join("|") + "|\n" +
      b.filas.map((f) => "| " + f.join(" | ") + " |").join("\n"));
    if (b.tipo === "campo") {
      const sub = (b.cuerpo || []).map((x) => {
        if (x.tipo === "tabla") return tabla("| " + x.headers.join(" | ") + " |\n|" + x.headers.map(() => "---").join("|") + "|\n" +
          x.filas.map((f) => "| " + f.join(" | ") + " |").join("\n"));
        if (x.tipo === "codigo") return `<pre class="codigo">${esc(x.code)}</pre>`;
        if (x.tipo === "item") return `<div class="item-campo"><code>${esc(x.id)}</code> ${enLinea(x.texto)}</div>`;
        return "";
      }).join("");
      return `<div class="campo"><p class="campo-cab"><code>${esc(b.id)}</code> · ${esc(b.tipo_campo)} · ` +
        `${String(b.puntos).replace(".", ",")} puntos</p><p>${enLinea(b.enunciado)}</p>${sub}</div>`;
    }
    if (b.tipo === "item") return `<div class="item-campo"><code>${esc(b.id)}</code> ${enLinea(b.texto)}</div>`;
    return "";
  }).join("");

  const tablaAuto = auto.length ? `<table class="auto"><thead><tr><th>Campo</th><th>Respuesta esperada</th><th>Puntos</th></tr></thead><tbody>` +
    auto.map((id) => `<tr><td><code>${esc(id)}</code></td><td>${esc(valorEsperado(payload.parte_b_automatica[id]))}</td>` +
      `<td class="num">${String(payload.parte_b_automatica[id].puntos).replace(".", ",")}</td></tr>`).join("") +
    "</tbody></table>" : "";

  const tablaItems = items.length ? `<table class="items"><thead><tr><th>Ítem que corrige el docente</th><th>Puntos</th></tr></thead><tbody>` +
    items.map((i) => `<tr><td>${enLinea(i.label)}</td><td class="num">${String(i.puntos).replace(".", ",")}</td></tr>`).join("") +
    "</tbody></table>" : "";

  return `<section class="paso">
    <h3><span class="id">Paso ${esc(paso.id)}</span> ${enLinea(paso.titulo)}
      <span class="puntos">${String(paso.puntos).replace(".", ",")} puntos</span></h3>
    <p class="materia">Temas: ${enLinea(paso.temas)} · ${esc(paso.clase)}${paso.extra ? " · " + enLinea(paso.extra) : ""}</p>
    ${cuerpo}
    ${tablaAuto}
    ${tablaItems}
    ${rubrica[paso.id] ? `<div class="rubrica"><h4>Rúbrica y respuestas esperadas</h4>${md(rubrica[paso.id])}</div>` : ""}
  </section>`;
}).join("");

/* ---- documento ---- */
const html = `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="utf-8">
<title>Solucionario · ${esc(pub.meta.titulo)}</title>
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/katex@0.16.11/dist/katex.min.css">
<link rel="stylesheet" href="../app/styles.css">
<style>
  @page { size: A4; margin: 15mm 14mm; }
  body { background: #fff; font-size: 10.5pt; line-height: 1.45; }
  .hoja { max-width: none; margin: 0; padding: 0; border: 0; box-shadow: none; }
  header.doc { text-align: center; border-bottom: 2px solid #17130f; padding-bottom: .5rem; margin-bottom: 1rem; }
  header.doc .uni { margin: 0; font-variant: small-caps; letter-spacing: .07em; }
  header.doc h1 { font-size: 1.3rem; margin: .3rem 0; }
  header.doc .aviso { border: 1px solid #7a1f2b; background: #f8eeee; color: #7a1f2b;
    padding: .35rem .6rem; margin: .5rem auto 0; max-width: 32rem; font-size: .85rem; }
  h2.parte { font-variant: small-caps; letter-spacing: .06em; text-align: center; font-size: 1.1rem;
    border-top: 1px solid #17130f; border-bottom: 1px solid #17130f; padding: .25rem 0; margin: 1.4rem 0 .9rem; }
  h2.parte { break-before: page; }
  section.pregunta { break-inside: avoid; margin: 0 0 1.1rem; }
  section.paso { break-inside: auto; margin: 0 0 1.1rem; }
  h3, h4 { break-after: avoid; }
  table { break-inside: avoid; }
  section.pregunta h3, section.paso h3 { font-size: 1rem; margin: 0 0 .2rem; border-bottom: 1px solid #c8c1b6; padding-bottom: .15rem; }
  .id { font-family: var(--mono); color: #7a1f2b; }
  .clase, .materia { font-size: .8rem; color: #5c554d; }
  .puntos { float: right; font-size: .8rem; color: #5c554d; font-variant: small-caps; }
  ul.opciones { list-style: none; padding: 0; margin: .4rem 0 .5rem; }
  ul.opciones li { padding: .12rem .3rem; border-left: 3px solid transparent; }
  ul.opciones li.correcta { border-left-color: #1c6b3a; background: #f2f8f4; font-weight: 600; }
  ul.opciones .letra { font-weight: 700; }
  .tilde { color: #1c6b3a; font-size: .82rem; font-weight: 700; white-space: nowrap; }
  .solucion { border-left: 3px solid #7a1f2b; background: #faf7f2; padding: .45rem .7rem; margin: .4rem 0 0; font-size: .92rem; }
  .solucion p { margin: .18rem 0; }
  .solucion .fuente { color: #5c554d; font-style: italic; }
  .campo { border-left: 3px solid #c8c1b6; padding-left: .6rem; margin: .5rem 0; }
  .campo-cab { font-size: .82rem; color: #5c554d; margin: .2rem 0; }
  .item-campo { font-size: .9rem; margin: .15rem 0; }
  table { border-collapse: collapse; width: 100%; font-size: .85rem; margin: .5rem 0;
    border-top: 1.5px solid #17130f; border-bottom: 1.5px solid #17130f; }
  table th { text-align: left; border-bottom: 1px solid #17130f; padding: .25rem .4rem;
    font-variant: small-caps; letter-spacing: .04em; }
  table td { padding: .22rem .4rem; border-bottom: 1px solid #e3ded4; vertical-align: top; }
  table td.num { text-align: right; font-variant-numeric: tabular-nums; }
  .rubrica { border-left: 3px solid #7a1f2b; background: #fbfaf6; padding: .5rem .7rem; margin-top: .6rem; font-size: .9rem; }
  .rubrica h4 { margin: 0 0 .3rem; font-size: .9rem; font-variant: small-caps; letter-spacing: .05em; }
  .caso { border: 1px solid #7a1f2b; border-left: 5px solid #7a1f2b; background: #f8eeee; padding: .6rem .9rem; margin-bottom: .8rem; }
  pre.codigo { font-size: .8rem; background: #fbfaf6; border: 1px solid #e3ded4; padding: .5rem .7rem; overflow: visible; white-space: pre-wrap; }
  .pie-doc { margin-top: 1.2rem; border-top: 1px solid #c8c1b6; padding-top: .3rem; font-size: .72rem; color: #8a8279; text-align: center; }
</style>
</head>
<body>
<main class="hoja">
  <header class="doc">
    <p class="uni">Universidad Abierta Interamericana · Facultad de Tecnología Informática</p>
    <h1>${esc(pub.meta.titulo)}</h1>
    <p>${esc(pub.meta.materia)} · ${esc(pub.meta.codigo_materia || "T123-40")} · Solucionario</p>
    <p class="aviso">Material docente — respuestas correctas, fundamentos y rúbrica. No se entrega a los alumnos.</p>
  </header>

  <h2 class="parte">Parte A · ${pub.parteA.length} preguntas de opción múltiple · ${pub.config.puntos.parte_a} puntos</h2>
  ${parteA}

  <h2 class="parte">Parte B · ejercicio integrador · ${pub.config.puntos.parte_b} puntos</h2>
  ${caso}
  ${escala ? `<p class="materia">${enLinea(escala.trim())}</p>` : ""}
  ${parteB}

  <p class="pie-doc">${esc(pub.meta.universidad || "")} · ${esc(pub.meta.titulo)} · solucionario generado el ${new Date().toLocaleDateString("es-AR")}</p>
</main>
</body>
</html>
`;

const salida = path.join(RAIZ, "docente", "solucionario.html");
fs.mkdirSync(path.dirname(salida), { recursive: true });
fs.writeFileSync(salida, html);
console.log(`  ✓ docente/solucionario.html  (${(html.length / 1024).toFixed(1)} KB)`);
console.log(`    ${pub.parteA.length} preguntas con respuesta y fundamento · ` +
  `${pub.parteB.pasos.length} pasos con rúbrica`);
