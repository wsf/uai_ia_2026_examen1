#!/usr/bin/env node
/* ============================================================
   Preguntas orales para alumnos flojos · IA 2026 · mesa 1
   Fuente: herramientas/preguntas-orales.json
   Salida: docente/preguntas-orales.html  (se imprime a PDF desde el navegador)

   MATERIAL DOCENTE: no se publica.
   Uso:  node herramientas/gen_orales.js
   ============================================================ */
const fs = require("fs");
const path = require("path");
const RAIZ = path.resolve(__dirname, "..");
const banco = JSON.parse(fs.readFileSync(path.join(RAIZ, "herramientas/preguntas-orales.json"), "utf8"));

const esc = (s) => String(s == null ? "" : s)
  .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const md = (s) => esc(s)
  .replace(/`([^`]+)`/g, "<code>$1</code>")
  .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
  .replace(/(^|[\s(«"'>])\*([^*]+)\*/g, "$1<em>$2</em>")
  .replace(/«([^»]+)»/g, "«$1»");

const niveles = { basica: "básica", intermedia: "intermedia", "aplicación": "aplicación", aplicacion: "aplicación" };

const temas = banco.temas.map((t) => {
  const preguntas = t.preguntas.map((p) => `
    <div class="pregunta">
      <p class="cab"><span class="num">${esc(p.id)}</span> <span class="nivel ${esc(p.nivel)}">${esc(niveles[p.nivel] || p.nivel)}</span></p>
      <p class="q">${md(p.pregunta)}</p>
      <p class="rotulo">Se espera que diga</p>
      <ul class="esperado">${p.esperado.map((e) => `<li>${md(e)}</li>`).join("")}</ul>
      <p class="rep"><strong>Repregunta:</strong> ${md(p.repregunta)}</p>
      <p class="clave"><strong>Clave:</strong> ${md(p.clave)}</p>
    </div>`).join("");
  return `<section class="tema">
    <h2>${esc(t.id)}. ${esc(t.nombre)} <span class="clase">${esc(t.clase)}</span></h2>
    ${preguntas}
  </section>`;
}).join("");

const mapeo = `<table class="mapa">
  <thead><tr><th>Si falló</th><th>Tema</th><th>Preguntá</th></tr></thead>
  <tbody>${banco.mapeo.map((m) => `<tr><td class="id">${esc(m.examen)}</td><td>${esc(m.tema)}</td><td class="ids">${m.orales.map((o) => `<span class="chip">${esc(o)}</span>`).join(" ")}</td></tr>`).join("")}</tbody>
</table>`;

const total = banco.temas.reduce((a, t) => a + t.preguntas.length, 0);

const html = `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="utf-8">
<title>${esc(banco.titulo)} · preguntas orales</title>
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/katex@0.16.11/dist/katex.min.css">
<link rel="stylesheet" href="../app/styles.css">
<style>
  @page { size: A4; margin: 14mm 13mm; }
  body { background: #fff; font-size: 10.5pt; line-height: 1.42; }
  .hoja { max-width: none; margin: 0; padding: 0; border: 0; box-shadow: none; }
  header.doc { text-align: center; border-bottom: 2px solid #17130f; padding-bottom: .4rem; margin-bottom: .8rem; }
  header.doc .uni { margin: 0; font-variant: small-caps; letter-spacing: .06em; font-size: .9rem; }
  header.doc h1 { font-size: 1.2rem; margin: .25rem 0; }
  header.doc p { margin: .1rem 0; font-size: .88rem; }
  header.doc .aviso { border: 1px solid #7a1f2b; background: #f8eeee; color: #7a1f2b;
    padding: .25rem .5rem; display: inline-block; margin-top: .35rem; font-size: .82rem; }
  h2.bloque { font-variant: small-caps; letter-spacing: .05em; text-align: center; font-size: 1rem;
    border-top: 1px solid #17130f; border-bottom: 1px solid #17130f; padding: .2rem 0; margin: 1rem 0 .5rem; }
  .intro { border: 1px solid #ddd6c9; background: #fbfaf6; padding: .5rem .7rem; margin-bottom: .7rem; }
  .intro ul { margin: .2rem 0 .4rem 1.1rem; padding: 0; }
  .intro li { margin: .12rem 0; }
  .intro p { margin: .2rem 0; }
  table.mapa { width: 100%; border-collapse: collapse; font-size: .86rem; margin: .2rem 0 .8rem; }
  table.mapa th { text-align: left; border-bottom: 1px solid #17130f; padding: .18rem .4rem; font-variant: small-caps; }
  table.mapa td { padding: .15rem .4rem; border-bottom: 1px solid #eee9e0; vertical-align: top; }
  table.mapa td.id { font-family: var(--mono); font-weight: 700; color: #7a1f2b; white-space: nowrap; }
  .chip { font-family: var(--mono); font-size: .8rem; border: 1px solid #c8c1b6; border-radius: 3px; padding: 0 .22rem; }
  section.tema { break-inside: auto; margin-bottom: .5rem; }
  section.tema h2 { font-size: 1rem; margin: .9rem 0 .35rem; padding-bottom: .1rem; border-bottom: 1px solid #c8c1b6; break-after: avoid; }
  section.tema h2 .clase { font-size: .78rem; font-variant: small-caps; color: #6b645c; letter-spacing: .04em; }
  .pregunta { break-inside: avoid; margin: 0 0 .6rem; padding-left: .5rem; border-left: 2px solid #e3ded4; }
  .pregunta .cab { margin: 0; }
  .pregunta .num { font-family: var(--mono); font-weight: 700; color: #7a1f2b; }
  .nivel { font-size: .72rem; font-variant: small-caps; letter-spacing: .05em; border: 1px solid #c8c1b6;
    border-radius: 3px; padding: 0 .25rem; color: #5c554d; }
  .nivel.basica { border-color: #1c6b3a; color: #1c6b3a; }
  .nivel.aplicación { border-color: #7a1f2b; color: #7a1f2b; }
  .pregunta .q { margin: .12rem 0 .25rem; font-weight: 600; }
  .rotulo { margin: .2rem 0 .05rem; font-size: .78rem; font-variant: small-caps; letter-spacing: .05em; color: #6b645c; }
  ul.esperado { margin: 0 0 .2rem 1.05rem; padding: 0; font-size: .93rem; }
  ul.esperado li { margin: .06rem 0; }
  .rep { margin: .15rem 0; font-size: .93rem; }
  .clave { margin: .1rem 0 0; font-size: .93rem; border-left: 3px solid #1c6b3a; background: #f3f8f4; padding: .2rem .45rem; }
  .pie-doc { margin-top: .9rem; border-top: 1px solid #c8c1b6; padding-top: .25rem; font-size: .7rem; color: #8a8279; text-align: center; }
</style>
</head>
<body>
<main class="hoja">
  <header class="doc">
    <p class="uni">Universidad Abierta Interamericana · Facultad de Tecnología Informática</p>
    <h1>${esc(banco.titulo)}</h1>
    <p>${esc(banco.subtitulo)}</p>
    <p>${total} preguntas · ${banco.temas.length} temas · con lo que se espera de cada respuesta</p>
    <p class="aviso">Material docente — no se entrega a los alumnos.</p>
  </header>

  <h2 class="bloque">Cómo usarlas</h2>
  <div class="intro">
    <p><strong>Protocolo</strong></p>
    <ul>${banco.como_usarlas.protocolo.map((p) => `<li>${md(p)}</li>`).join("")}</ul>
    <p><strong>Criterios</strong></p>
    <ul>${banco.como_usarlas.criterios.map((p) => `<li>${md(p)}</li>`).join("")}</ul>
    <p>${md(banco.como_usarlas.consejo)}</p>
  </div>

  <h2 class="bloque">Qué preguntar según lo que falló</h2>
  ${mapeo}

  <h2 class="bloque">Banco de preguntas</h2>
  ${temas}

  <p class="pie-doc">Inteligencia Artificial · Examen final 2026 · primera mesa · preguntas orales · ${new Date().toLocaleDateString("es-AR")}</p>
</main>
</body>
</html>
`;

const salida = path.join(RAIZ, "docente", "preguntas-orales.html");
fs.mkdirSync(path.dirname(salida), { recursive: true });
fs.writeFileSync(salida, html);
console.log(`  ✓ docente/preguntas-orales.html  (${(html.length / 1024).toFixed(1)} KB)`);
console.log(`    ${total} preguntas en ${banco.temas.length} temas · ${banco.mapeo.length} filas de mapeo`);
