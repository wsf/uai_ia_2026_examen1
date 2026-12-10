#!/usr/bin/env python3
"""
Genera los archivos que lee el bot de Telegram para tomar el examen de IA:
  <skill>/references/parte-a.md            las 20 preguntas, con tema y clase
  <skill>/references/parte-b.md            el caso y los 9 pasos, con sus campos
  <skill>/references/formato-entrega.md    cómo convertir la respuesta del chat en la entrega

No incluye la clave de respuestas: la corrección la hace el docente con docente.html.

Uso: python3 herramientas/gen_referencias_bot.py [carpeta_de_la_skill]
"""

from __future__ import annotations

import json
import pathlib
import sys

RAIZ = pathlib.Path(__file__).resolve().parent.parent
SKILL = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else pathlib.Path(
    "/Users/asartorio/.hermes/profiles/examenes/skills/examen-ia-mesa1")
REF = SKILL / "references"

LETRAS = ["A", "B", "C", "D"]
BANCO = RAIZ / "banco"


def leer(nombre):
    return json.loads((BANCO / nombre).read_text(encoding="utf-8"))


def main() -> int:
    meta = leer("meta.json")
    parte_a = leer("parte-a.json")
    parte_b = leer("parte-b.json")
    campos = json.loads((RAIZ / "examenes" / "ia2026-mesa1.json").read_text(encoding="utf-8"))["campos"]

    REF.mkdir(parents=True, exist_ok=True)

    # ---------------------------------------------------------- parte A
    lineas = [
        "# Examen de IA · Parte A · 20 preguntas de opción múltiple",
        "",
        "Cada pregunta vale 2 puntos (40 en total). Las incorrectas no descuentan.",
        "La letra que ves acá es la misma que ve el alumno: guardá la respuesta como `A01-C`.",
        "",
    ]
    for p in parte_a:
        lineas.append(f"## {p['id']}")
        lineas.append(f"**Tema:** {p['tema']} · **Clase {p['clase']}**" + (f" · {p['extra']}" if p.get("extra") else ""))
        lineas.append("")
        lineas.append(p["enunciado"])
        lineas.append("")
        for op in p["opciones"]:
            letra = op["id"].split("-")[-1]
            lineas.append(f"- {letra}. {op['texto']}")
        lineas.append("")
    (REF / "parte-a.md").write_text("\n".join(lineas), encoding="utf-8")

    # ---------------------------------------------------------- parte B
    lineas = [
        "# Examen de IA · Parte B · ejercicio integrador (60 puntos)",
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
            f"**Temas:** {paso['temas']} · **Clase {paso['clase']}**" + (f" · {paso['extra']}" if paso.get("extra") else ""),
            "",
        ]
        for b in paso["bloques"]:
            if b["tipo"] == "parrafo":
                lineas += [b["md"], ""]
            elif b["tipo"] == "lista":
                lineas += [f"- {i}" for i in b["items"]] + [""]
            elif b["tipo"] == "codigo":
                lineas += ["```" + (b.get("lang") or ""), b["code"], "```", ""]
            elif b["tipo"] == "tabla":
                lineas += ["| " + " | ".join(b["headers"]) + " |",
                           "|" + "|".join(["---"] * len(b["headers"])) + "|"]
                lineas += ["| " + " | ".join(f) + " |" for f in b["filas"]]
                lineas.append("")
            elif b["tipo"] == "campo":
                spec = campos.get(b["id"], {})
                tipo = spec.get("render") or b["tipo_campo"]
                extra = f" · {', '.join(b['extras'])}" if b.get("extras") else ""
                lineas.append(f"### Campo `{b['id']}` · {tipo}{extra} · {b['puntos']} puntos")
                lineas.append(b["enunciado"])
                lineas.append("")
                if tipo == "tabla_b4":
                    lineas.append("Pedí las 8 técnicas (`B4.1.t` … `B4.8.t`) y las 8 justificaciones "
                                  "(`B4.1.j` … `B4.8.j`, 35 palabras cada una). Opciones: " +
                                  " · ".join(spec.get("opciones", [])) + ".")
                    lineas.append("")
                if tipo == "tabla_editable":
                    cols = spec.get("columnas_editables", [])
                    lineas.append("Es una tabla: pedí una línea por fila y guardá cada celda como "
                                  f"`{{\"fila.columna\": \"texto\"}}` (columnas {cols}, 1-based).")
                    lineas.append("")
                if tipo == "tabla_select":
                    lineas.append("Pedí, por cada fila, la opción y una justificación.")
                    lineas.append("")
                if tipo in ("codigo_huecos", "respuestas_cortas", "codigo_y_texto", "numeros", "ordenar",
                            "ordenar_con_exclusion"):
                    lineas.append("Campos que tenés que pedir: " + ", ".join(f"`{i}`" for i in spec.get("ids", [])) + ".")
                    lineas.append("")
                for sub in b.get("cuerpo", []):
                    if sub["tipo"] == "tabla":
                        lineas += ["| " + " | ".join(sub["headers"]) + " |",
                                   "|" + "|".join(["---"] * len(sub["headers"])) + "|"]
                        lineas += ["| " + " | ".join(f) + " |" for f in sub["filas"]]
                        lineas.append("")
                    elif sub["tipo"] == "codigo":
                        lineas += ["```" + (sub.get("lang") or ""), sub["code"], "```", ""]
                    elif sub["tipo"] == "item":
                        lineas.append(f"- `{sub['id']}` {sub['texto']}")
                    lineas.append("") if sub["tipo"] == "item" else None
    (REF / "parte-b.md").write_text("\n".join(lineas), encoding="utf-8")

    # ---------------------------------------------------------- formato de entrega
    formato = f"""# Entrega del examen de IA por Telegram

Guardá la entrega en `{RAIZ}/entregas/tg-<chat_id>-<legajo>.json`, con **exactamente** este formato
(el mismo que produce la web, para que el docente lo pueda corregir con `docente.html`):

```json
{{
  "formato": "uai-examen-entrega/1",
  "examen": "ia2026-mesa1",
  "version_clave": "IA-2026-MESA-1",
  "canal": "telegram",
  "intento": "ia2026-mesa1-tg<chat_id>",
  "alumno": {{"apellido_nombre": "...", "legajo": "...", "comision": "..."}},
  "inicio": "2026-12-09T14:00:00.000Z",
  "fin": "2026-12-09T17:00:00.000Z",
  "duracion_min": 180,
  "auto_entrega": false,
  "comprobante": "IA1-XXXX-XXXX",
  "respuestas": {{ ... }},
  "resumen": {{"parte_a_respondidas": 0, "campos_respondidos": 0, "campos_totales": 122}}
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

`campos_totales` es 122 (20 de la Parte A + 102 de la Parte B). Al cerrar, contá cuántos quedaron con
respuesta y anotalo en `resumen`.

## Cierre

1. El alumno dice que terminó (o el profesor lo cierra con la clave docente `ia2026ia`).
2. Escribí el archivo y **mandáselo al chat del profesor** (`telegram:dm:1007231414`) como adjunto,
   con un resumen: alumno, legajo, comisión, cuántos campos respondió y cuántos quedaron en blanco.
3. Al alumno dale el **comprobante** (`IA1-XXXX-XXXX`) y la dirección de la web.
4. **Vos no corregís**: la corrección (55 puntos automáticos + 45 del docente) la hace el profesor
   con `docente/docente.html`. No inventes notas ni aciertos.
"""
    (REF / "formato-entrega.md").write_text(formato, encoding="utf-8")

    for f in ("parte-a.md", "parte-b.md", "formato-entrega.md"):
        print(f"  ✓ {REF / f}  ({(REF / f).stat().st_size // 1024} KB)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
