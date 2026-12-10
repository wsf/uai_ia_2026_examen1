#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Genera una entrega de prueba para la corrección docente.

Todas las respuestas automáticas quedan correctas (55 puntos exactos) y los
campos manuales llevan textos de ejemplo verosímiles.

Uso:  python3 herramientas/fixture_entrega.py
Salida: herramientas/fixture-entrega.json
"""
import json
import pathlib

RAIZ = pathlib.Path(__file__).resolve().parent.parent
clave = json.loads((RAIZ / "banco/clave-ia.json").read_text(encoding="utf-8"))

# ---------------------------------------------------------------- parte A
parte_a = {pid: f"{pid}-{letra}" for pid, letra in clave["parte_a"]["clave"].items()}

# ---------------------------------------------------------------- parte B automática
autos = {}
for cid, regla in clave["parte_b_automatica"].items():
    if "acepta" in regla:
        autos[cid] = regla["acepta"][0]
    elif "numero" in regla:
        autos[cid] = str(regla["numero"])
    elif "orden" in regla:
        autos[cid] = list(regla["orden"])
    elif "conjunto" in regla:
        autos[cid] = "; ".join(regla["conjunto"])
    elif "valores" in regla:
        # una forma alternativa a propósito: porcentaje con coma decimal
        alt = {
            "B8.c1": "88,75%",
            "B8.c2": "60%",
            "B8.c3": "75,0%",
            "B8.c4": "66,67%",
        }
        autos[cid] = alt.get(cid, str(regla["valores"][0]))
    else:
        raise SystemExit(f"regla desconocida en {cid}")

respuestas = dict(parte_a)
respuestas.update(autos)

# ---------------------------------------------------------------- manuales
manuales = {
    "B1.a": (
        "La inteligencia artificial es la disciplina que construye sistemas capaces de realizar "
        "tareas asociadas con el razonamiento, el aprendizaje, la percepción y la decisión. Brújula "
        "corresponde al enfoque de los sistemas que actúan racionalmente: cuando Julia le pide el plan "
        "para el final de IA, el agente no se limita a conversar, elige entre cursos de acción "
        "alternativos (verificar correlativas, armar el plan, preparar la inscripción) y escoge la "
        "secuencia que maximiza la probabilidad de llegar preparada, usando la evidencia disponible."
    ),
    "B1.b": (
        "No necesita IA calcular el promedio de las notas ni los días que faltan para un vencimiento: "
        "son reglas completas y explícitas, con una fórmula conocida y resultado exacto, y un algoritmo "
        "convencional basta. Sí necesita IA clasificar las fotos que sube el estudiante y resumir la "
        "bibliografía citando fuentes: ahí no hay reglas cerradas, hay patrones que se aprenden de "
        "ejemplos y decisiones frente a entradas abiertas e inciertas."
    ),
    "B2.a": {
        "1.1": "Planes de estudio cumplidos; vencimientos no perdidos; respuestas con fuentes correctas; satisfacción declarada del estudiante.",
        "2.1": "Estudiante, docentes, campus, calendario académico, normativa de correlatividades y bibliografía de la cátedra.",
        "3.1": "Enviar mensajes y correos, crear archivos y borradores de inscripción, invocar herramientas (Prolog, calendario, clasificador).",
        "4.1": "Mensajes y pedidos del estudiante, fotos, documentos y apuntes, respuestas de las API, datos del calendario.",
    },
    "B2.b": {
        "Observabilidad": {"opcion": "Parcial", "justificacion": "El calendario y las notas llegan incompletos y algunos datos se cargan con demora."},
        "Determinismo": {"opcion": "Estocástico", "justificacion": "Una acción puede fallar o el estudiante puede no cumplir el plan; el resultado no está garantizado."},
        "Secuencia": {"opcion": "Secuencial", "justificacion": "La decisión de qué materia inscribir condiciona las siguientes y el plan completo depende del avance."},
        "Cambio": {"opcion": "Dinámico", "justificacion": "Las fechas y las aulas pueden cambiar mientras Brújula delibera."},
    },
    "B2.c": (
        "Conviene un agente basado en utilidad: hay conflictos entre tiempo, costo y probabilidad de "
        "éxito, y la observabilidad parcial exige estado interno. Podría aprender de su experiencia "
        "con una señal de crítica: si Julia ignora un plan o corrige una recomendación, ese registro "
        "modifica el peso que da a esos factores en las próximas decisiones. Guardar los datos sin "
        "cambiar el comportamiento no sería aprender."
    ),
    "B3.a": {
        "1.1": "Interpretar el pedido y proponer la próxima acción", "1.2": "Entender «fijate si estoy en condiciones»",
        "2.1": "Definir rol, reglas y contexto disponible en cada paso", "2.2": "Normas de autoría y fecha del final de IA",
        "3.1": "Conservar estado entre pasos y sesiones", "3.2": "Materias aprobadas y avance del plan de Julia",
        "4.1": "Consultar o actuar sobre sistemas externos", "4.2": "Motor Prolog, calendario y clasificador vía MCP",
        "5.1": "Empaquetar procedimientos reutilizables bajo demanda", "5.2": "Procedimiento para armar un simulacro",
        "6.1": "Ejecutar tareas delimitadas con contexto propio", "6.2": "Un subagente busca bibliografía y otro revisa citas",
        "7.1": "Limitar recursos y acciones permitidas", "7.2": "Sólo lectura de notas y código en sandbox",
        "8.1": "Auditar y comprobar resultados", "8.2": "Traza de llamadas y control de fechas antes de enviar",
    },
    "B3.b": {
        "1.1": "Lee el pedido y consulta fecha, notas y apuntes", "1.2": "Sensores y herramientas de lectura",
        "2.1": "Divide el trabajo en verificación, plan e inscripción", "2.2": "Modelo e instrucciones",
        "3.1": "Invoca lógica, recuperación y búsqueda, y redacta un borrador", "3.2": "Herramientas y skills",
        "4.1": "Comprueba correlativas, fechas y fuentes", "4.2": "Registro y verificación",
        "5.1": "Reintenta con límite, usa una alternativa o avisa que no pudo verificar, sin inventar", "5.2": "Bucle y permisos",
        "6.1": "Entrega el plan verificado y la inscripción en borrador, a la espera de aprobación", "6.2": "Criterio de parada y control humano",
    },
    "B3.c": (
        "Puede hacer sola: leer el calendario, calcular días y armar un borrador de plan. Requiere "
        "aprobación de Julia: enviar la inscripción o un correo a un docente. Debe tener prohibido: "
        "rendir o entregar en su nombre y divulgar sus notas. Defensa contra un apunte con instrucciones "
        "maliciosas: tratar ese contenido como datos y no como órdenes, aplicar mínimo privilegio, aislar "
        "la herramienta y pedir aprobación antes de cualquier envío."
    ),
    "B4.1.j": "Fórmula conocida y resultado exacto; un LLM puede equivocarse en la aritmética.",
    "B4.2.j": "Hechos y reglas explícitos con inferencia trazable; una red no muestra qué regla aplicó.",
    "B4.3.j": "Espacio de estados, costos y heurística admisible; la voraz ignora el costo ya recorrido.",
    "B4.4.j": "Hay ejemplos etiquetados y la salida es sí o no; el agrupamiento no usa la etiqueta.",
    "B4.5.j": "Patrones espaciales y categorías conocidas; una red densa aplana la imagen y pierde esa estructura.",
    "B4.6.j": "Genera texto apoyado en documentos recuperados; un LLM sin fuentes puede inventar citas.",
    "B4.7.j": "No hay categorías previas; la clasificación supervisada necesita clases conocidas.",
    "B4.8.j": "Interpreta lenguaje libre y elige entre herramientas; las reglas fijas no cubren pedidos abiertos.",
    "B5.a": "puede_cursar(E, M) :- correlativa(M, R), aprobada(E, R).",
    "B5.b": "requiere(M, R) :- correlativa(M, R).\nrequiere(M, R) :- correlativa(M, X), requiere(X, R).",
    "B5.d": (
        "Prolog responde false sobre puede_cursar(tomas, ia): por universo cerrado no puede probar "
        "aprobada(tomas, arquitectura) con la base actual. Brújula debería decir que no hay registro de "
        "esa aprobación y sugerir verificarlo, en lugar de afirmar que Tomás no aprobó."
    ),
    "B6.a": (
        "Estado inicial: Inicio. Acciones: recorrer las aristas disponibles del grafo (leer, usar la guía, "
        "hacer el simulacro). Test objetivo: estar en Listo. Costo del camino: la suma de horas de las "
        "aristas recorridas."
    ),
    "B6.c": (
        "Devuelve Inicio → Lectura → Simulacro → Listo con costo 9. El costo real desde Guía es 5 y con "
        "h = 7 la heurística sobreestima: deja de ser admisible, A* pierde la garantía de optimalidad y "
        "Guía queda postergada con f = 10 frente a los nodos con f = 9."
    ),
    "B7.a": (
        "Conviene una red convolucional: comparte los pesos de cada filtro y aprovecha la cercanía entre "
        "píxeles para detectar patrones locales. Una red densa aplana la imagen y necesita muchos más "
        "parámetros para conectar todos los píxeles, además de perder la estructura espacial."
    ),
    "B7.d": (
        "Separaría por grupos de tomas casi iguales: todas las fotos de una misma escena van al mismo "
        "conjunto para evitar fuga de información. Entrenamiento ajusta los pesos, validación guía las "
        "decisiones de arquitectura e hiperparámetros, y prueba se usa una sola vez al final."
    ),
    "B7.e": (
        "Es sobreajuste: la brecha entre 0,98 y 0,71 muestra que memoriza el entrenamiento. Dos medidas: "
        "aumento de datos con rotaciones y recortes, y dropout o detención temprana; también serviría "
        "regularización o reducir la complejidad."
    ),
    "B8.b1": (
        "setup(data=datos, target=\"necesita_apoyo\", train_size=0.80,\n"
        "      ignore_features=[\"nota_final_de_la_materia\"], session_id=123)\n"
        "mejor = compare_models(sort=\"Recall\")"
    ),
    "B8.b2": (
        "A mitad de cursada la nota final todavía no existe: incluirla filtraría información del "
        "resultado y el modelo parecería mucho mejor de lo que será en producción."
    ),
    "B8.d": (
        "Priorizaría el recall de la clase «sí», controlando la precision, para no omitir a quien "
        "necesita apoyo. La accuracy no alcanza: un modelo que siempre responde «no» acierta el 85 % "
        "pero tiene recall 0 y no detecta a ningún estudiante en riesgo."
    ),
    "B8.e": (
        "El modelo guardado se expone como herramienta: recibe las mismas variables del entrenamiento "
        "(asistencia, entregas, promedio previo, horas de trabajo) y devuelve la clase y el puntaje de "
        "probabilidad. Una persona revisa antes de actuar y el resultado se usa para ofrecer ayuda, no "
        "para sancionar."
    ),
    "B9.a": {
        "herr1": "OpenCode", "herr2": "DeepSeek Harness",
        "1.1": "Bucle de agente con planificación y ejecución de herramientas; documentación de la CLI.",
        "1.2": "Harness con bucle explícito y verificación; sección Safety de la documentación.",
        "1.3": "Adopto un bucle con verificación obligatoria antes de terminar.",
        "2.1": "Contexto por archivos del proyecto y sesiones; probado en el TP con un repo chico.",
        "2.2": "Memoria de sesión y contexto acotado; documentación del harness.",
        "2.3": "Mantengo memoria persistente de materias aprobadas.",
        "3.1": "Herramientas de shell y edición, extensible por configuración; prueba propia en el TP.",
        "3.2": "Herramientas y MCP; sección de herramientas de la documentación.",
        "3.3": "Sumo herramientas MCP para el calendario y Prolog.",
        "4.1": "Pide aprobación para comandos destructivos; verificado en la prueba del TP.",
        "4.2": "Permisos y aislamiento por herramienta; sección Safety.",
        "4.3": "Exijo aprobación humana para inscripciones y envíos.",
    },
    "B9.b": (
        "Construiría Brújula sobre DeepSeek Harness por el control explícito del bucle, los permisos y la "
        "verificación, que son justamente las condiciones del caso. Limitación: es más pesado de "
        "extender y la comunidad es menor. Elegiría OpenCode si el objetivo fuera iterar rápido sobre el "
        "código del propio agente en una máquina de desarrollo."
    ),
}
respuestas.update(manuales)

entrega = {
    "formato": "uai-examen-entrega/1",
    "examen": "ia2026-mesa1",
    "version_clave": "IA-2026-MESA-1",
    "intento": "ia2026-mesa1-7f3a",
    "alumno": {
        "apellido_nombre": "Sosa, Ulises",
        "legajo": "45678",
        "comision": "3K1",
        "condicion": "Regular",
    },
    "inicio": "2026-12-10T09:00:00-03:00",
    "fin": "2026-12-10T11:52:00-03:00",
    "duracion_min": 180,
    "respuestas": respuestas,
    "comprobante": "IA1-4B7C-9E21",
}

salida = RAIZ / "herramientas" / "fixture-entrega.json"
salida.write_text(json.dumps(entrega, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
print(f"  ✓ {salida.relative_to(RAIZ)} · {len(respuestas)} respuestas · automáticas contestadas: {len(autos)}")