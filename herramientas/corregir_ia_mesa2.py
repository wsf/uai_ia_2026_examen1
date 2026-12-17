"""Corrige una entrega del examen de IA mesa 2 (formato ia2026-mesa2).

Calcula la parte automática (A: 4 puntos por acierto, opciones de B: 2 cada una)
y muestra los textos de la Parte B junto con la respuesta esperada para que el
docente los puntúe con la rúbrica (ubicar 1 · explicar 1,5 · corregir 1,5).

Uso:  python3 herramientas/corregir_ia_mesa2.py <entrega.json> [puntajes.txt]
      donde puntajes.txt tiene una línea por ejercicio: P11=4  P12=0  ...
"""
import json
import pathlib
import sys

RAIZ = pathlib.Path(__file__).resolve().parent.parent
CLAVE = json.loads((RAIZ / "docente/clave-mesa2.json").read_text(encoding="utf-8"))
_d = (RAIZ / "docs/mesa2/datos.js").read_text(encoding="utf-8")
DATOS = json.loads(_d[_d.index("{"): _d.rindex("};") + 1].replace("examenId", '"examenId"')) if False else None


def leer_datos():
    import subprocess
    out = subprocess.run(["node", "-e",
                          "global.window={};require('./docs/mesa2/datos.js');process.stdout.write(JSON.stringify(window.EXAM))"],
                         cwd=RAIZ, capture_output=True, text=True, check=True).stdout
    return json.loads(out)


EXAM = leer_datos()


def corregir(ruta, puntajes=None):
    e = json.loads(pathlib.Path(ruta).read_text(encoding="utf-8"))
    alumno = e.get("alumno", {})
    print("=" * 80)
    print(f"ALUMNO: {alumno.get('apellido','')}, {alumno.get('nombre','')}  |  Legajo {alumno.get('legajo','—')}  |  Comisión {alumno.get('comision','—')}")
    print(f"Intento {e.get('intento','—')}  |  entregado {e.get('entregado','—')}")
    falt = e.get("faltantes", {})
    if falt.get("parte_a") or falt.get("parte_b"):
        print(f"Sin completar: {', '.join(falt.get('parte_a',[]) + falt.get('parte_b',[]))}")
    print("=" * 80)

    def letra(valor, qid):
        v = str(valor or "")
        return v[len(qid) + 1:] if v.startswith(qid + "-") else v

    # ---- Parte A
    claveA = CLAVE["parte_a"]["clave"]
    pa = 0
    print(f"\nPARTE A · opción múltiple (4 puntos cada una)")
    print(f"{'#':>3} {'ID':<4} {'Alumno':<7} {'Clave':<6} {'':<5} Tema")
    errA = []
    for i, q in enumerate(EXAM["parteA"], 1):
        r = [x for x in e.get("parte_a", []) if x["id"] == q["id"]]
        al = letra(r[0]["opcion"], q["id"]) if r else ""
        cl = claveA[q["id"]]
        ok = al == cl
        if ok:
            pa += 4
        else:
            errA.append((q["id"], q["tema"], q["clase"], al, cl, (CLAVE["parte_a"]["fundamentos"].get(q["id"], {}) or {}).get("fundamento", "")))
        print(f"{i:>3} {q['id']:<4} {al or '—':<7} {cl:<6} {'OK' if ok else 'MAL':<5} {q['tema']} ({q['clase']})")

    # ---- Parte B (opciones)
    claveB = CLAVE["parte_b"]["clave_opcion"]
    pb = 0
    print(f"\nPARTE B · opciones (2 puntos cada una)")
    print(f"{'#':>3} {'ID':<4} {'Alumno':<7} {'Clave':<6} {'':<5} Tema")
    errB = []
    for i, b in enumerate(EXAM["parteB"], 1):
        r = [x for x in e.get("parte_b", []) if x["id"] == b["id"]]
        al = letra(r[0]["opcion"], b["id"]) if r else ""
        cl = claveB[b["id"]]
        ok = al == cl
        if ok:
            pb += 2
        else:
            errB.append((b["id"], b["tema"], b["clase"], al, cl))
        print(f"{i:>3} {b['id']:<4} {al or '—':<7} {cl:<6} {'OK' if ok else 'MAL':<5} {b['tema']} ({b['clase']})")

    print(f"\nAUTOMÁTICO: Parte A {pa}/40 · opciones B {pb}/20 · total {pa+pb}/60")

    # ---- Parte B (textos)
    print("\n" + "=" * 80)
    print("TEXTOS DE LA PARTE B (los puntúa el docente: ubicar 1 · explicar 1,5 · corregir 1,5)")
    print("=" * 80)
    total_tx = 0
    for b in EXAM["parteB"]:
        r = [x for x in e.get("parte_b", []) if x["id"] == b["id"]]
        texto = (r[0].get("texto") or "").strip() if r else ""
        esp = CLAVE["parte_b"]["esperadas"].get(b["id"], {})
        print(f"\n### {b['id']} · {b['tema']} ({b['clase']}) — clave: {claveB[b['id']]}")
        print(f"  POR QUÉ ESTÁ MAL: {esp.get('por_que','')}")
        print(f"  CORRECCIÓN ESPERADA: {esp.get('correccion','')}")
        print(f"  ESCRIBIÓ ({len(texto.split())} palabras): {texto or '(vacío)'}")
        if puntajes and b["id"] in puntajes:
            total_tx += puntajes[b["id"]]
            print(f"  PUNTAJE: {puntajes[b['id']]}/4")

    if puntajes:
        total = pa + pb + total_tx
        print("\n" + "=" * 80)
        print(f"PARTE A {pa}/40 · OPCIONES B {pb}/20 · EXPLICACIONES {total_tx}/40 · TOTAL {total}/100")
        apr_total = total >= 60
        apr_tx = total_tx >= 16
        if apr_total and apr_tx:
            print("✓ APROBADO (cumple las dos condiciones)")
        elif not apr_tx:
            print(f"✗ NO APROBADO: no alcanza el mínimo en las explicaciones ({total_tx} de 16)")
        else:
            print(f"✗ NO APROBADO: no alcanza los 60 puntos del total ({total})")
        print("=" * 80)
    return {"nombre": f"{alumno.get('apellido','')}, {alumno.get('nombre','')}", "legajo": alumno.get("legajo"),
            "parteA": pa, "opcionesB": pb, "textos": total_tx if puntajes else None,
            "erroresA": errA, "erroresB": errB}


if __name__ == "__main__":
    pts = None
    if len(sys.argv) > 2:
        pts = {}
        for par in pathlib.Path(sys.argv[2]).read_text(encoding="utf-8").split():
            k, v = par.split("=")
            pts[k] = float(v)
    corregir(sys.argv[1], pts)
