#!/usr/bin/env python3
"""
Genera los archivos que lee el bot de Telegram para tomar el examen de IA.

Lee el examen YA COMPUESTO (`app/exam-data.js`, que produce build.js: sólo los ítems que
entran en la toma, con sus puntajes finales) y escribe:

  <skill>/references/parte-a.md            las preguntas de opción múltiple, con tema y clase
  <skill>/references/parte-b.md            el caso y los pasos, con sus campos
  <skill>/references/formato-entrega.md    cómo convertir la respuesta del chat en la entrega

No incluye la clave de respuestas: la corrección la hace el profesor con la clave docente.

Uso:  python3 herramientas/gen_referencias_bot.py [carpeta_de_la_skill]
      (correr después de build.js)
"""

from __future__ import annotations

import json
import pathlib
import sys

RAIZ = pathlib.Path(__file__).resolve().parent.parent
SKILL = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else pathlib.Path(
    "/Users/asartorio/.hermes/profiles/examenes/skills/examen-ia-mesa1")
REF = SKILL / "references"
DATOS = RAIZ / "app" / "exam-data.js"


def cargar_examen() -> dict:
    texto = DATOS.read_text(encoding="utf-8")
    inicio = texto.index("window.EXAMEN")
    return json.loads(texto[inicio:].split("=", 1)[1].strip().rstrip(";"))


def etiqueta_clase(clase: str) -> str:
    """`Clase 1` ya viene con la palabra: no repetirla (`Clase Clase 1`)."""
    c = (clase or "").strip()
    return c if c.lower().startswith("clase") else f"Clase {c}"


def main() -> int:
    ex = cargar_examen()
    meta, cfg, campos = ex["meta"], ex["config"], ex["campos"]
    parte_a, parte_b = ex["parteA"], ex["parteB"]
    REF.mkdir(parents=True, exist_ok=True)

    # ---------------------------------------------------------- parte A
    lineas = [
        f"# {meta['titulo']} · Parte A · {len(parte_a)} preguntas de opción múltiple",
        "",
        f"Cada pregunta vale {cfg['parte_a']['puntos_por_pregunta']} puntos "
        f"({cfg['puntos']['parte_a']} en total). Las incorrectas no descuentan.",
        "La letra que ves acá es la misma que ve el alumno: guardá la respuesta como `A01-C`.",
        "",
    ]
    for p in parte_a:
        lineas += [f"## {p['id']}",
                   f"**Tema:** {p['tema']} · **{etiqueta_clase(p['clase'])}**" + (f" · {p['extra']}" if p.get("extra") else ""),
                   "", p["enunciado"], ""]
        for op in p["opciones"]:
            lineas.append(f"- {op['id'].split('-')[-1]}. {op['texto']}")
        lineas.append("")
    (REF / "parte-a.md").write_text("\n".join(lineas), encoding="utf-8")

    # ---------------------------------------------------------- parte B
    lineas = [
        f"# {meta['titulo']} · Parte B · ejercicio integrador "
        f"({cfg['puntos']['parte_b']} puntos, {len(parte_b['pasos'])} pasos)",
        "",
        "El caso se muestra una vez y sigue disponible en todos los pasos.",
        "",
        "## Caso · " + parte_b["caso"]["titulo"],
        "",
    ]
    for b in parte_b["caso"]["bloques"]:
        if b["tipo"] == "parrafo":
            lineas += [b["md"], ""]
        elif b["tipo"] == "lista":
            lineas += [f"- {i}" for i in b["items"]] + [""]

    for paso in parte_b["pasos"]:
        lineas += [
            f"## Paso {paso['id']} · {paso['titulo']} ({paso['puntos']} puntos)",
            f"**Temas:** {paso['temas']} · **{etiqueta_clase(paso['clase'])}**" +
            (f" · {paso['extra']}" if paso.get("extra") else ""),
            "",
        ]
        for b in paso["bloques"]:
            tipo_bloque = b["tipo"]
            if tipo_bloque == "parrafo":
                lineas += [b["md"], ""]
            elif tipo_bloque == "lista":
                lineas += [f"- {i}" for i in b["items"]] + [""]
            elif tipo_bloque == "codigo":
                lineas += ["```" + (b.get("lang") or ""), b["code"], "```", ""]
            elif tipo_bloque == "tabla":
                lineas += ["| " + " | ".join(b["headers"]) + " |",
                           "|" + "|".join(["---"] * len(b["headers"])) + "|"]
                lineas += ["| " + " | ".join(f) + " |" for f in b["filas"]]
                lineas.append("")
            elif tipo_bloque == "campo":
                spec = campos.get(b["id"], {})
                tipo = spec.get("render") or b["tipo_campo"]
                extra = f" · {', '.join(b['extras'])}" if b.get("extras") else ""
                lineas += [f"### Campo `{b['id']}` · {tipo}{extra} · {b['puntos']} puntos",
                           b["enunciado"], ""]
                if tipo == "tabla_b4":
                    lineas += ["Pedí las 8 técnicas (`B4.1.t` … `B4.8.t`) y las 8 justificaciones "
                               "(`B4.1.j` … `B4.8.j`, 35 palabras cada una). Opciones: " +
                               " · ".join(spec.get("opciones", [])) + ".", ""]
                if tipo == "tabla_editable":
                    lineas += ["Es una tabla: pedí una línea por fila y guardá cada celda como "
                               f"`{{\"fila.columna\": \"texto\"}}` (columnas {spec.get('columnas_editables', [])}, "
                               "1-based).", ""]
                if tipo == "tabla_select":
                    lineas += ["Pedí, por cada fila, la opción y una justificación.", ""]
                if tipo in ("codigo_huecos", "respuestas_cortas", "codigo_y_texto", "numeros",
                            "ordenar", "ordenar_con_exclusion"):
                    lineas += ["Campos que tenés que pedir: " +
                               ", ".join(f"`{i}`" for i in spec.get("ids", [])) + ".", ""]
                for sub in b.get("cuerpo", []):
                    if sub["tipo"] == "tabla":
                        lineas += ["| " + " | ".join(sub["headers"]) + " |",
                                   "|" + "|".join(["---"] * len(sub["headers"])) + "|"]
                        lineas += ["| " + " | ".join(f) + " |" for f in sub["filas"]]
                        lineas.append("")
                    elif sub["tipo"] == "codigo":
                        lineas += ["```" + (sub.get("lang") or ""), sub["code"], "```", ""]
                    elif sub["tipo"] == "item":
                        lineas += [f"- `{sub['id']}` {sub['texto']}", ""]
    (REF / "parte-b.md").write_text("\n".join(lineas), encoding="utf-8")

    # ---------------------------------------------------------- formato de entrega
    formato = f"""# Entrega del examen de IA por Telegram

Guardá la entrega en `{RAIZ}/entregas/tg-<chat_id>-<legajo>.json`, con **exactamente** este formato
(el mismo que produce la web, para que el profesor la corrija con la clave docente):

```json
{{
  "formato": "uai-examen-entrega/1",
  "examen": "{meta['id']}",
  "version_clave": "{cfg.get('version_clave', '')}",
  "canal": "telegram",
  "intento": "{meta['id']}-tg<chat_id>",
  "alumno": {{"apellido_nombre": "...", "legajo": "...", "comision": "..."}},
  "inicio": "2026-12-09T14:00:00.000Z",
  "fin": "2026-12-09T17:00:00.000Z",
  "duracion_min": {cfg['duracion_min']},
  "auto_entrega": false,
  "comprobante": "IA1-XXXX-XXXX",
  "respuestas": {{ ... }},
  "resumen": {{"parte_a_respondidas": 0, "campos_respondidos": 0, "campos_totales": 0}}
}}
```

## Cómo se guarda cada tipo de campo

| Tipo | Forma en `respuestas` | Ejemplo |
|---|---|---|
| Opción múltiple | el ID original de la opción | `"A01": "A01-C"` |
| Texto, código, respuesta corta, número | texto tal como lo escribió | `"B1.a": "..."` |
| Tabla con celdas | objeto `{{"fila.columna": "texto"}}`, filas y columnas desde 1 | `"B2.a": {{"1.1": "Planes cumplidos"}}` |
| Tabla con selección | una entrada por fila, con la etiqueta de la primera columna | `"B2.b": {{"Observabilidad": {{"opcion": "Parcial", "justificacion": "..."}}}}` |
| B4 | una clave por técnica y otra por justificación | `"B4.1.t": "Búsqueda A*"`, `"B4.1.j": "..."` |
| B6.b | el orden de expansión como lista y el costo aparte | `"B6.b1": ["Inicio","Guía","Simulacro","Listo"]`, `"B6.b2": "8"` |
| B8.a | el orden de los pasos como lista | `"B8.a": ["setup","compare_models","tune_model","predict_model","finalize_model","save_model"]` |
| B8.c | cuatro claves separadas | `"B8.c1": "0,89"`, `"B8.c2": "0,60"`, `"B8.c3": "0,75"`, `"B8.c4": "0,67"` |
| B9.a | las dos herramientas y una celda por criterio y columna | `"B9.a": {{"herr1": "Pi CLI", "herr2": "Buzz", "1.1": "...", "1.2": "...", "1.3": "..."}}` |

Al cerrar, contá cuántos campos quedaron con respuesta y anotalo en `resumen`
(`campos_totales` es la cantidad de campos del examen compuesto).

## Cierre

1. El alumno dice que terminó (o el profesor lo cierra con la clave docente).
2. Escribí el archivo y **mandáselo al chat del profesor** (`telegram:dm:1007231414`) como adjunto,
   con un resumen: alumno, legajo, comisión, cuántos campos respondió y cuántos quedaron en blanco.
3. Al alumno dale el **comprobante** (`IA1-XXXX-XXXX`) y la dirección de la web.
4. **Vos no corregís**: la corrección ({cfg['puntos']['automatico']} puntos automáticos + {cfg['puntos']['docente']} del
   docente) la hace el profesor con su clave en la web o en la herramienta de corrección. No inventes
   notas ni aciertos.
"""
    (REF / "formato-entrega.md").write_text(formato, encoding="utf-8")

    for f in ("parte-a.md", "parte-b.md", "formato-entrega.md"):
        print(f"  ✓ {REF / f}  ({(REF / f).stat().st_size // 1024} KB)")
    print(f"    examen compuesto: {len(parte_a)} preguntas + {len(parte_b['pasos'])} pasos "
          f"({cfg['puntos']['parte_a']} + {cfg['puntos']['parte_b']} puntos)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
