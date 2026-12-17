#!/usr/bin/env python3
"""
Arma el informe de un coloquio oral: las preguntas, las respuestas TEXTUALES del alumno
y la corrección, en un HTML listo para imprimir a PDF.

Uso:  python3 herramientas/gen_informe_oral.py B00090233-T1 [ruta_de_salida.html]

Lee:
  - entregas/oral-<legajo>.json   (lo escribe el bot al cerrar: preguntas, puntajes, veredicto)
  - state.db                      (las respuestas textuales, en la tabla messages)
"""

from __future__ import annotations

import html
import json
import pathlib
import sqlite3
import sys

RAIZ = pathlib.Path(__file__).resolve().parent.parent
PERFIL = pathlib.Path("/Users/asartorio/.hermes/profiles/examenes")
ENTREGAS = RAIZ / "entregas"


def _sesion_del_legajo(legajo: str) -> str:
    con = sqlite3.connect(PERFIL / "state.db")
    cur = con.cursor()
    fila = cur.execute(
        "SELECT session_id FROM messages WHERE role='user' AND content LIKE ? "
        "ORDER BY id DESC LIMIT 1", (f"%{legajo}%",)).fetchone()
    con.close()
    return fila[0] if fila else ""


def _respuestas(session_id: str) -> list[str]:
    con = sqlite3.connect(PERFIL / "state.db")
    cur = con.cursor()
    filas = [c or "" for (_r, c) in cur.execute(
        "SELECT role, content FROM messages WHERE session_id=? AND role='user' ORDER BY id",
        (session_id,))]
    con.close()
    # las dos primeras no son respuestas: el disparo de la skill (o la clave) y los datos del alumno
    return [f.strip() for f in filas[2:]]


def main(argv: list[str]) -> int:
    if not argv:
        print(__doc__)
        return 1
    legajo = argv[0]
    informe = json.loads((ENTREGAS / f"oral-{legajo}.json").read_text(encoding="utf-8"))
    session_id = _sesion_del_legajo(legajo)
    respuestas = _respuestas(session_id) if session_id else []

    esc = lambda s: html.escape(str(s or "")).replace("\n", "<br>")
    filas = []
    i = 0
    for q in informe.get("preguntas", []):
        propia = respuestas[i] if i < len(respuestas) else ""
        i += 1
        re_resp = ""
        if q.get("repregunta") and i < len(respuestas):
            re_resp = respuestas[i]
            i += 1
        # saltea mensajes que no son respuestas (p. ej. "dame pista")
        while i < len(respuestas) and len(respuestas[i]) < 12:
            i += 1
        filas.append(f"""
        <div class="q">
          <p class="cab"><span class="id">{esc(q.get('id'))}</span> · {esc(q.get('tema'))}
             <span class="nivel">{esc(q.get('nivel'))}</span>
             <span class="pts">{q.get('puntos')}/2</span></p>
          <p class="enunciado">{esc(q.get('pregunta'))}</p>
          <p class="rotulo">Respuesta del alumno</p>
          <p class="respuesta">{esc(propia) or '<em>(sin registro)</em>'}</p>
          {f'''<p class="rotulo">Repregunta</p><p class="enunciado">{esc(q.get("repregunta"))}</p>
               <p class="respuesta">{esc(re_resp) or "<em>(sin registro)</em>"}</p>''' if q.get("repregunta") else ""}
          {f'<p class="falto"><strong>Faltó:</strong> {esc(q.get("falto"))}</p>' if q.get("falto") else ""}
        </div>""")

    a = informe.get("alumno", {})
    temas = "".join(f"<li>{esc(t)}</li>" for t in (informe.get("temas_a_repasar") or []))
    salida_html = f"""<!DOCTYPE html>
<html lang="es"><head><meta charset="utf-8">
<title>Coloquio oral — {esc(a.get('nombre'))}</title>
<link rel="stylesheet" href="../../app/styles.css">
<style>
  @page {{ size: A4; margin: 15mm 14mm; }}
  body {{ background:#fff; font-size:10.5pt; line-height:1.45; }}
  .hoja {{ max-width:none; margin:0; padding:0; border:0; box-shadow:none; }}
  header.doc {{ text-align:center; border-bottom:2px solid #17130f; padding-bottom:.4rem; margin-bottom:.9rem; }}
  header.doc .uni {{ margin:0; font-variant:small-caps; letter-spacing:.06em; font-size:.88rem; }}
  header.doc h1 {{ font-size:1.2rem; margin:.25rem 0; }}
  header.doc p {{ margin:.1rem 0; font-size:.88rem; }}
  .total {{ text-align:center; border:1px solid #17130f; padding:.35rem; margin:.7rem 0 .9rem; }}
  .total .nota {{ font-size:1.5rem; font-weight:700; }}
  .q {{ break-inside:avoid; margin:0 0 .8rem; padding-left:.5rem; border-left:3px solid #e3ded4; }}
  .cab {{ margin:0 0 .15rem; font-size:.85rem; color:#5c554d; }}
  .id {{ font-family:var(--mono); font-weight:700; color:#7a1f2b; }}
  .nivel {{ font-variant:small-caps; letter-spacing:.04em; }}
  .pts {{ float:right; font-weight:700; }}
  .enunciado {{ margin:.15rem 0 .3rem; font-weight:600; }}
  .rotulo {{ margin:.3rem 0 .05rem; font-size:.75rem; font-variant:small-caps; letter-spacing:.05em; color:#6b645c; }}
  .respuesta {{ margin:0; background:#fbfaf6; border:1px solid #e3ded4; padding:.3rem .5rem; }}
  .falto {{ margin:.3rem 0 0; font-size:.93rem; border-left:3px solid #7a1f2b; background:#f8eeee; padding:.25rem .5rem; }}
  h2 {{ font-size:1rem; margin:.9rem 0 .3rem; border-bottom:1px solid #c8c1b6; }}
  ul {{ margin:.2rem 0 .4rem 1.1rem; }}
  .pie {{ margin-top:.8rem; border-top:1px solid #c8c1b6; padding-top:.25rem; font-size:.72rem; color:#8a8279; text-align:center; }}
</style></head>
<body><main class="hoja">
  <header class="doc">
    <p class="uni">Universidad Abierta Interamericana · Facultad de Tecnología Informática</p>
    <h1>Coloquio oral de Inteligencia Artificial — {esc(a.get('nombre'))}</h1>
    <p>Legajo {esc(a.get('legajo'))} · Comisión {esc(a.get('comision'))} · {esc(informe.get('fecha',''))}</p>
  </header>
  <div class="total">
    <span class="nota">{informe.get('total')}/{informe.get('sobre')}</span><br>
    <strong>{esc(informe.get('veredicto'))}</strong>
  </div>
  <h2>Preguntas, respuestas y corrección</h2>
  {''.join(filas)}
  {f'<h2>Temas a repasar</h2><ul>{temas}</ul>' if temas else ''}
  <p class="pie">Coloquio oral · insumo para el profesor · no reemplaza la nota del final</p>
</main></body></html>"""

    destino = pathlib.Path(argv[1]) if len(argv) > 1 else RAIZ / "docente" / f"informe-oral-{legajo}.html"
    destino.parent.mkdir(parents=True, exist_ok=True)
    destino.write_text(salida_html, encoding="utf-8")
    print(f"  ✓ {destino}")
    print(f"    sesión: {session_id} · {len(respuestas)} mensajes del alumno")
    return 0


if __name__ == "__main__":
    raise SystemExit(main(sys.argv[1:]))
