#!/usr/bin/env python3
"""
Parsea el markdown del examen de Inteligencia Artificial (mesa 1, 2026) y genera
los datos que consume la app.

Entrada : fuentes/EXAMEN_FINAL_IA_2026_MESA_1.md

Salidas PÚBLICAS (pueden viajar al navegador del alumno):
  banco/meta.json       cabecera, configuración y textos generales
  banco/parte-a.json    las 20 preguntas de opción múltiple
  banco/parte-b.json    el caso y los 9 pasos, con sus bloques y campos

Salida PRIVADA (nunca al navegador del alumno):
  banco/clave-ia.json   clave de la Parte A, campos automáticos de la Parte B,
                        fundamentos y rúbrica

Uso:  python3 herramientas/parsear_ia.py [ruta_del_md]
"""

from __future__ import annotations

import json
import pathlib
import re
import sys

RAIZ = pathlib.Path(__file__).resolve().parent.parent
FUENTE = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else RAIZ / "fuentes" / "EXAMEN_FINAL_IA_2026_MESA_1.md"
BANCO = RAIZ / "banco"

RE_TEMA = re.compile(r"^\*\*Temas?:\*\*\s*(.+?)\s*·\s*\*\*([^*]+)\*\*\s*(.*)$")
RE_OPCION = re.compile(r"^-\s+([A-D])\.\s+(.*)$")
RE_CAMPO = re.compile(r"^-\s+\*\*`\[([^\]]+)\]`\s*\(([\d,.]+)\s*puntos?\)\*\*\s*(.*)$")
RE_SUBITEM = re.compile(r"^\s{2,}-\s+`?\[([^\]]+)\]`?\s*(.*)$")
RE_TABLA_SEP = re.compile(r"^\|[\s:|-]+\|$")


# --------------------------------------------------------------------------- utils

def leer_fuente() -> str:
    return FUENTE.read_text(encoding="utf-8").replace("\r\n", "\n")


def seccion(texto: str, desde: str, hasta: str | None) -> str:
    i = texto.index(desde)
    j = texto.index(hasta, i) if hasta else len(texto)
    return texto[i + len(desde): j]


def trocear_por(texto: str, patron: str) -> list[tuple[re.Match, str]]:
    """Devuelve [(match_del_encabezado, cuerpo)] para cada coincidencia del patrón."""
    coincidencias = list(re.finditer(f"(?m)^{patron}$", texto))
    salida: list[tuple[re.Match, str]] = []
    for k, m in enumerate(coincidencias):
        fin = coincidencias[k + 1].start() if k + 1 < len(coincidencias) else len(texto)
        salida.append((m, texto[m.end():fin]))
    return salida


def numero(s: str) -> float:
    return float(s.replace(".", "").replace(",", "."))


def md_limpio(lineas: list[str]) -> str:
    return "\n".join(lineas).strip()


# --------------------------------------------------------------------------- bloques

def parsear_bloques(lineas: list[str]) -> list[dict]:
    """Convierte líneas de markdown en bloques: parrafo, codigo, tabla, campo, item, lista."""
    bloques: list[dict] = []
    i = 0
    while i < len(lineas):
        linea = lineas[i]

        if not linea.strip():
            i += 1
            continue

        # --- código
        if linea.strip().startswith("```"):
            lang = linea.strip()[3:].strip()
            i += 1
            cuerpo = []
            while i < len(lineas) and not lineas[i].strip().startswith("```"):
                cuerpo.append(lineas[i])
                i += 1
            i += 1
            bloques.append({"tipo": "codigo", "lang": lang, "code": md_limpio(cuerpo)})
            continue

        # --- tabla
        if linea.lstrip().startswith("|"):
            filas = []
            while i < len(lineas) and lineas[i].lstrip().startswith("|"):
                filas.append(lineas[i].strip())
                i += 1
            filas = [f for f in filas if not RE_TABLA_SEP.match(f)]
            celdas = [[c.strip() for c in f.strip("|").split("|")] for f in filas]
            bloques.append({"tipo": "tabla", "headers": celdas[0], "filas": celdas[1:]})
            continue

        # --- campo con ID y puntaje
        m = RE_CAMPO.match(linea)
        if m:
            espec, puntos, enunciado = m.group(1), numero(m.group(2)), m.group(3).strip()
            partes = [p.strip() for p in espec.split("·")]
            cuerpo: list[dict] = []
            i += 1
            # lo que sigue indentado o en tabla/código pertenece al campo
            while i < len(lineas) and (lineas[i].startswith(("  ", "\t", "|")) or
                                       (lineas[i].strip() == "" and i + 1 < len(lineas)
                                        and (lineas[i + 1].startswith(("  ", "\t", "|"))
                                             or RE_SUBITEM.match(lineas[i + 1])))):
                if lineas[i].strip() == "":
                    i += 1
                    continue
                sub = RE_SUBITEM.match(lineas[i])
                if sub:
                    cuerpo.append({"tipo": "item", "id": sub.group(1).strip(),
                                   "texto": sub.group(2).strip()})
                    i += 1
                    continue
                resto = []
                while i < len(lineas) and (lineas[i].startswith(("  ", "\t", "|")) or lineas[i].strip() == ""):
                    resto.append(lineas[i])
                    i += 1
                    if i < len(lineas) and not lineas[i].startswith(("  ", "\t", "|")) and lineas[i].strip():
                        break
                cuerpo.extend(parsear_bloques(resto))
            bloques.append({
                "tipo": "campo",
                "id": partes[0],
                "tipo_campo": partes[1] if len(partes) > 1 else "texto",
                "extras": partes[2:],
                "puntos": puntos,
                "enunciado": enunciado,
                "cuerpo": cuerpo,
            })
            continue

        # --- item suelto (sub-consigna)
        m = RE_SUBITEM.match(linea)
        if m:
            bloques.append({"tipo": "item", "id": m.group(1).strip(), "texto": m.group(2).strip()})
            i += 1
            continue

        # --- lista simple
        if re.match(r"^\s*[-*]\s+", linea):
            items = []
            while i < len(lineas) and re.match(r"^\s*[-*]\s+", lineas[i]):
                items.append(re.sub(r"^\s*[-*]\s+", "", lineas[i]).strip())
                i += 1
            bloques.append({"tipo": "lista", "items": items})
            continue

        # --- párrafo
        parrafo = []
        while (i < len(lineas) and lineas[i].strip()
               and not lineas[i].lstrip().startswith(("|", "```", "- "))
               and not RE_CAMPO.match(lineas[i])):
            parrafo.append(lineas[i])
            i += 1
        if parrafo:
            bloques.append({"tipo": "parrafo", "md": md_limpio(parrafo)})
        continue

    return bloques


# --------------------------------------------------------------------------- partes

def parsear_parte_a(texto: str) -> list[dict]:
    preguntas = []
    for m, cuerpo in trocear_por(texto, r"### (A\d{2})\s*"):
        encabezado = m.group(1)
        lineas = cuerpo.strip("\n").split("\n")
        tema = clase = extra = ""
        resto: list[str] = []
        for linea in lineas:
            m = RE_TEMA.match(linea.strip())
            if m and not tema:
                tema, clase, extra = m.group(1), m.group(2), m.group(3).strip(" ()")
                continue
            resto.append(linea)
        enunciado, opciones = [], []
        for linea in resto:
            m = RE_OPCION.match(linea.strip())
            if m:
                opciones.append({"id": f"{encabezado}-{m.group(1)}", "letra": m.group(1),
                                 "texto": m.group(2).strip()})
            else:
                enunciado.append(linea)
        preguntas.append({
            "id": encabezado,
            "tema": tema,
            "clase": clase,
            "extra": extra,
            "enunciado": md_limpio(enunciado),
            "opciones": opciones,
        })
    return preguntas


def parsear_parte_b(texto: str) -> dict:
    corte = texto.index("### Paso B1")
    caso_txt, pasos_txt = texto[:corte], texto[corte:]

    caso_lineas = caso_txt.strip("\n").split("\n")
    m_caso = re.search(r"### Caso:\s*(.+)", caso_txt)
    caso_titulo = m_caso.group(1).strip() if m_caso else "Caso"
    cuerpo_caso = caso_txt[m_caso.end():] if m_caso else caso_txt
    caso = {"titulo": caso_titulo, "bloques": parsear_bloques(cuerpo_caso.strip("\n").split("\n"))}

    pasos = []
    for m, cuerpo in trocear_por(pasos_txt, r"### Paso (B\d) · (.+?)\s*\(([\d,]+) puntos?\)"):
        pid, titulo, puntos = m.group(1), m.group(2).strip(), numero(m.group(3))
        lineas = cuerpo.strip("\n").split("\n")
        temas = clase = extra = ""
        m2 = RE_TEMA.match(lineas[0].strip()) if lineas else None
        if m2:
            temas, clase, extra = m2.group(1), m2.group(2), m2.group(3).strip(" ()")
            lineas = lineas[1:]
        pasos.append({
            "id": pid,
            "titulo": titulo,
            "puntos": puntos,
            "temas": temas,
            "clase": clase,
            "extra": extra,
            "bloques": parsear_bloques(lineas),
        })
    return {"caso": caso, "pasos": pasos}


def parsear_meta(texto: str, parte_b_txt: str) -> dict:
    lineas = [l.strip() for l in texto.strip("\n").split("\n") if l.strip()]
    intro = [l for l in lineas
             if not l.startswith("**Universidad") and not l.startswith("**Inteligencia Artificial")]
    return {
        "universidad": "Universidad Abierta Interamericana",
        "facultad": "Facultad de Tecnología Informática",
        "materia": "Inteligencia Artificial",
        "codigo_materia": "T123-40",
        "titulo": "Examen final",
        "mesa": "Primera mesa 2026",
        "intro": intro[0] if intro else "",
        "intro2": intro[1] if len(intro) > 1 else "",
    }


def parsear_clave(seccion3: str) -> dict:
    clave: dict = {}
    bloque = re.search(r"```json\s*(\{.*?\})\s*```", seccion3, re.S)
    if bloque:
        clave = json.loads(bloque.group(1))

    # fundamentos: tabla de la sección 3.2
    fundamentos = {}
    for linea in seccion3.split("\n"):
        if not linea.strip().startswith("|"):
            continue
        celdas = [c.strip() for c in linea.strip().strip("|").split("|")]
        if len(celdas) >= 4 and re.match(r"^A\d{2}$", celdas[0]):
            fundamentos[celdas[0]] = {"clave": celdas[1], "fundamento": celdas[2], "fuente": celdas[3]}

    # rúbrica: texto crudo de 3.3 (lo usa el docente)
    i = seccion3.index("## 3.3")
    j = seccion3.index("## 3.4")
    rubrica = seccion3[i:j].strip()

    notas = ""
    if "## 3.5" in seccion3:
        i5 = seccion3.index("## 3.5")
        j5 = seccion3.index("## 3.6") if "## 3.6" in seccion3 else len(seccion3)
        notas = seccion3[i5:j5].strip()

    clave["fundamentos"] = fundamentos
    clave["rubrica"] = rubrica
    clave["notas_material"] = notas
    return clave


# --------------------------------------------------------------------------- main

def main() -> int:
    texto = leer_fuente()
    s2 = seccion(texto, "# SECCIÓN 2 · EXAMEN", "# SECCIÓN 3 · BLOQUE DOCENTE")
    s3 = seccion(texto, "# SECCIÓN 3 · BLOQUE DOCENTE", None)

    parte_a_txt = seccion(s2, "## PARTE A", "## PARTE B")
    parte_b_txt = seccion(s2, "## PARTE B", None)

    parte_a = parsear_parte_a(parte_a_txt)
    parte_b = parsear_parte_b(parte_b_txt)
    meta = parsear_meta(s2, parte_b_txt)
    clave = parsear_clave(s3)

    BANCO.mkdir(exist_ok=True)
    (BANCO / "meta.json").write_text(json.dumps(meta, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    (BANCO / "parte-a.json").write_text(json.dumps(parte_a, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    (BANCO / "parte-b.json").write_text(json.dumps(parte_b, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    (BANCO / "clave-ia.json").write_text(json.dumps(clave, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

    # ---------------- verificación
    print("== PARTE A ==")
    print(f"preguntas: {len(parte_a)}  (esperado 20)")
    malas = [p["id"] for p in parte_a if len(p["opciones"]) != 4 or not p["tema"] or not p["enunciado"]]
    print("con problemas:", malas or "ninguna")
    print("puntaje total:", sum(1 for _ in parte_a) * 2, "(esperado 40)")

    print("\n== PARTE B ==")
    print(f"pasos: {len(parte_b['pasos'])}  (esperado 9)")
    print("puntaje total:", sum(p["puntos"] for p in parte_b["pasos"]), "(esperado 60)")
    for p in parte_b["pasos"]:
        campos = [b for b in p["bloques"] if b["tipo"] == "campo"]
        items = [i for b in p["bloques"] for i in b.get("cuerpo", []) if i["tipo"] == "item"]
        print(f"  {p['id']}: {p['puntos']:>4} pts · {p['titulo'][:44]:<44} campos={len(campos)} items={len(items)}")

    print("\n== CLAVE ==")
    print("A:", len(clave.get("parte_a", {}).get("clave", {})), "respuestas (esperado 20)")
    auto = clave.get("parte_b_automatica", {})
    print("campos automáticos B:", len(auto), "· puntaje:", round(sum(v["puntos"] for v in auto.values()), 2), "(esperado 15)")
    print("automático total:", 40 + round(sum(v["puntos"] for v in auto.values()), 2), "(esperado 55)")
    print("fundamentos:", len(clave.get("fundamentos", {})), "(esperado 20)")
    print("rúbrica:", len(clave.get("rubrica", "")), "caracteres")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
