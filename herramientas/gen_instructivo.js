#!/usr/bin/env node
/* ============================================================
   Instructivo para alumnos → HTML → PDF
   Lee INSTRUCTIVO-ALUMNOS.md y escribe docente/instructivo.html
   (el PDF se imprime desde el navegador: Page.printToPDF)

   Uso:  node herramientas/gen_instructivo.js
   ============================================================ */
const fs = require("fs");
const path = require("path");
const RAIZ = path.resolve(__dirname, "..");
const md = (() => {
  const crudo = fs.readFileSync(path.join(RAIZ, "INSTRUCTIVO-ALUMNOS.md"), "utf8");
  // el título y el subtítulo ya van en el encabezado de la hoja: se saltea el bloque inicial
  const i = crudo.search(/^-{3,}\s*$/m);
  return i >= 0 ? crudo.slice(i).replace(/^-{3,}\s*$/m, "") : crudo;
})();

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const enLinea = (s) => esc(s)
  .replace(/`([^`]+)`/g, "<code>$1</code>")
  .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
  .replace(/(^|[\s(«"'>])\*([^*]+)\*/g, "$1<em>$2</em>")
  .replace(/\[([^\]]+)\]\((https?:[^)\s]+)\)/g, '<a href="$2">$1</a>')
  .replace(/(^|[\s(])(https?:\/\/[^\s<)]+)/g, '$1<a href="$2">$2</a>');

const lineas = md.split("\n");
let html = [];
let i = 0;
const cierra = () => { if (html.length && /^<(ul|ol|blockquote|table)/.test(html[html.length - 1])) { } };

while (i < lineas.length) {
  const l = lineas[i];
  const t = l.trim();

  if (!t) { i++; continue; }
  if (/^-{3,}$/.test(t)) { html.push('<hr>'); i++; continue; }

  // tablas
  if (/^\|/.test(t)) {
    const filas = [];
    while (i < lineas.length && /^\s*\|/.test(lineas[i])) {
      const f = lineas[i].trim();
      if (!/^\|[\s:|-]+\|$/.test(f)) filas.push(f.replace(/^\|/, "").replace(/\|$/, "").split("|").map((c) => c.trim()));
      i++;
    }
    const [cab, ...cuerpo] = filas;
    html.push('<table><thead><tr>' + cab.map((c) => `<th>${enLinea(c)}</th>`).join("") + "</tr></thead><tbody>" +
      cuerpo.map((f) => "<tr>" + f.map((c) => `<td>${enLinea(c)}</td>`).join("") + "</tr>").join("") + "</tbody></table>");
    continue;
  }

  // listas
  if (/^[-*]\s+/.test(t)) {
    const items = [];
    while (i < lineas.length && /^\s*[-*]\s+/.test(lineas[i])) { items.push(enLinea(lineas[i].trim().replace(/^[-*]\s+/, ""))); i++; }
    html.push("<ul>" + items.map((x) => `<li>${x}</li>`).join("") + "</ul>");
    continue;
  }
  if (/^\d+[.)]\s+/.test(t)) {
    const items = [];
    while (i < lineas.length && /^\s*\d+[.)]\s+/.test(lineas[i])) { items.push(enLinea(lineas[i].trim().replace(/^\d+[.)]\s+/, ""))); i++; }
    html.push("<ol>" + items.map((x) => `<li>${x}</li>`).join("") + "</ol>");
    continue;
  }

  // citas
  if (/^>/.test(t)) {
    const cuerpo = [];
    while (i < lineas.length && /^\s*>/.test(lineas[i])) { cuerpo.push(enLinea(lineas[i].trim().replace(/^>\s?/, ""))); i++; }
    html.push("<blockquote>" + cuerpo.map((c) => `<p>${c}</p>`).join("") + "</blockquote>");
    continue;
  }

  // títulos
  const h = t.match(/^(#{1,4})\s+(.*)$/);
  if (h) { const n = h[1].length; html.push(`<h${n}>${enLinea(h[2])}</h${n}>`); i++; continue; }

  // párrafo (junta líneas seguidas)
  const parr = [];
  while (i < lineas.length && lineas[i].trim() && !/^(\||[-*]\s|\d+[.)]\s|>|#{1,4}\s|-{3,}$)/.test(lineas[i].trim())) {
    parr.push(lineas[i].trim()); i++;
  }
  if (parr.length) html.push(`<p>${enLinea(parr.join(" "))}</p>`);
  else i++;
}

const salida = `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="utf-8">
<title>Cómo rendir con el bot de Telegram · Inteligencia Artificial 2026</title>
<link rel="stylesheet" href="../app/styles.css">
<style>
  @page { size: A4; margin: 15mm 14mm; }
  body { background: #fff; font-size: 10.5pt; line-height: 1.45; }
  .hoja { max-width: none; margin: 0; padding: 0; border: 0; box-shadow: none; }
  header.doc { text-align: center; border-bottom: 2px solid #17130f; padding-bottom: .4rem; margin-bottom: .9rem; }
  header.doc .uni { margin: 0; font-variant: small-caps; letter-spacing: .06em; font-size: .88rem; }
  header.doc h1 { font-size: 1.3rem; margin: .25rem 0; }
  header.doc p { margin: .1rem 0; font-size: .88rem; }
  h2 { font-size: 1.02rem; margin: 1rem 0 .35rem; padding-bottom: .1rem; border-bottom: 1px solid #c8c1b6; break-after: avoid; }
  h3 { font-size: .95rem; margin: .7rem 0 .3rem; }
  p { margin: .3rem 0; text-align: justify; }
  ul, ol { margin: .25rem 0 .4rem 1.15rem; padding: 0; }
  li { margin: .16rem 0; }
  table { width: 100%; border-collapse: collapse; font-size: .9rem; margin: .35rem 0 .6rem; break-inside: avoid; }
  th { text-align: left; border-bottom: 1px solid #17130f; padding: .2rem .45rem; font-variant: small-caps; }
  td { padding: .18rem .45rem; border-bottom: 1px solid #eee9e0; vertical-align: top; }
  blockquote { margin: .45rem 0; border-left: 4px solid #7a1f2b; background: #f8eeee; padding: .4rem .6rem; }
  blockquote p { margin: .15rem 0; }
  code { font-family: var(--mono); background: #f2efe8; padding: 0 .2rem; border-radius: 3px; }
  a { color: #17130f; text-decoration: underline; word-break: break-all; }
  hr { border: 0; border-top: 1px solid #ddd6c9; margin: .8rem 0; }
  .pie-doc { margin-top: 1rem; border-top: 1px solid #c8c1b6; padding-top: .3rem; font-size: .72rem; color: #8a8279; text-align: center; }
</style>
</head>
<body>
<main class="hoja">
  <header class="doc">
    <p class="uni">Universidad Abierta Interamericana · Facultad de Tecnología Informática</p>
    <h1>Cómo rendir con el bot de Telegram</h1>
    <p>Inteligencia Artificial (T123-40) · Examen final · Primera mesa 2026</p>
  </header>
  ${html.join("\n  ")}
  <p class="pie-doc">Para pegar en el aula virtual o compartir con los alumnos · ${new Date().toLocaleDateString("es-AR")}</p>
</main>
</body>
</html>
`;

const destino = path.join(RAIZ, "docente", "instructivo.html");
fs.mkdirSync(path.dirname(destino), { recursive: true });
fs.writeFileSync(destino, salida);
console.log(`  ✓ docente/instructivo.html (${(salida.length / 1024).toFixed(1)} KB)`);
