# UAI · Inteligencia Artificial (T123-40) · Examen final 2026 · Primera mesa

Aplicación web para rendir y corregir el examen final de **Inteligencia Artificial** de la
Universidad Abierta Interamericana (Facultad de Tecnología Informática).

- **Sitio del alumno:** https://wsf.github.io/uai_ia_2026_examen1/
- **Composición (simplificada):** Parte A · **10 preguntas** de opción múltiple (40 puntos, 4 por
  acierto, sin descuento) · Parte B · **5 pasos** del ejercicio integrador (60 puntos): B2 el agente y
  su entorno, B3 el harness, B4 elegir la técnica, B5 Prolog y B7 la red neuronal.
- **Configuración:** 90 minutos · aprueba con el 60 % · material permitido: el TP del propio alumno y
  calculadora · asistentes de IA no permitidos.
- **Corrección:** 55,27 puntos automáticos (Parte A + campos automáticos de B) y 44,73 del docente.

### Composición configurable

Los ítems que entran y sus puntajes salen de `composicion` en `examenes/ia2026-mesa1.json`; el
compilado del profesor (`fuentes/`) nunca se toca. Para rearmar el examen alcanza con cambiar las
listas y volver a correr el build:

```json
"composicion": {
  "parte_a": ["A01", "A02", "..."],            // qué preguntas entran
  "parte_b": ["B2", "B3", "B4", "B5", "B7"],   // qué pasos entran
  "puntos_pasos_b": {"B2": 11, "B3": 14, "B4": 12, "B5": 9, "B7": 14},
  "puntos_por_pregunta_a": 4,
  "puntos_parte_b": 60
}
```

El build reescala en bloque los puntajes de la Parte B y, con el mismo factor por paso, los campos
automáticos y los ítems que corrige el docente; si algo no cuadra, **aborta**.

## Cómo está armado

```
fuentes/          markdown original del profesor (PRIVADO: trae el bloque docente)
herramientas/     parsear_ia.py  → markdown a JSON
                  parsear_fuentes.py (proyecto hermano), pruebas
banco/            meta.json, parte-a.json, parte-b.json   [públicos]
                  clave-ia.json, rubrica-items.json        [PRIVADOS]
examenes/         ia2026-mesa1.json: configuración, composición y tipos de campo
app/              index.html, app.js, styles.css (fuente de la vista del alumno)
docs/             sitio publicado en GitHub Pages (lo genera build.js)
docente/          docente.html: corrección del profesor (PRIVADO, no se publica)
build.js          compila los datos, controla fugas y cifra el bloque docente
```

### Construir

```bash
python3 herramientas/parsear_ia.py                      # markdown → banco/*.json
node build.js --examen ia2026-mesa1 --clave-docente '<clave docente>'
```

`build.js`:

1. valida que estén las 20 preguntas, los 9 pasos y que la Parte B sume 60 puntos;
2. escribe `docs/` (el sitio: `index.html`, `app.js`, `styles.css`, `exam-data.js`);
3. **aborta** si encuentra la clave, la rúbrica o los fundamentos en la salida pública;
4. escribe `docente/clave-cifrada.json` con la clave y la rúbrica cifradas
   (AES-256-GCM con PBKDF2-SHA256, 210.000 iteraciones);
5. empaqueta `docente/docente.html` con la plantilla, los datos públicos y el payload cifrado
   (`herramientas/empaquetar.js`). Si cambiás la clave docente, alcanza con volver a correr el build.

La clave docente **no** se guarda en el repositorio: se pasa por parámetro o por la variable
`IA_DOCENTE_CLAVE`.

### Probar en local

```bash
cd docs && python3 -m http.server 8799    # http://localhost:8799/
```

Para dejar el navegador limpio entre alumnos (equipos compartidos):
`http://localhost:8799/?reiniciar=1` (también sirve en el sitio publicado).

## Toma por Telegram

El examen también se rinde por el bot (`@uai2026_asartorio_bot`), con la clave de acceso **`IA2026`**
(la genérica `UAI2026IR` muestra el menú con las dos mesas). El flujo y el formato de entrega están en
la skill `examen-ia-mesa1`; las referencias que lee el bot se regeneran con:

```bash
python3 herramientas/gen_referencias_bot.py    # → skills/examen-ia-mesa1/references/*.md
```

La entrega que produce el bot tiene el mismo formato que la de la web, así que se corrige con la
misma herramienta docente.

## Corrección

Hay dos caminos, los dos con la **clave docente**:

**1. Botón «Corregir» en la app del alumno.** En cualquier momento (incluso después de entregar) el
profesor toca **Corregir**, escribe la clave y la página muestra la corrección de ese intento:
aciertos y errores de la Parte A con el fundamento y la fuente de cada pregunta, los campos
automáticos de la Parte B y el total automático sobre 55. Desde ahí, **«Abrir la corrección
completa»** pasa a la herramienta docente con el intento ya cargado.

**2. Herramienta docente completa** (`docente/docente.html` local, o `docs/correccion.html` en el
sitio): carga cualquier entrega en JSON (archivo, arrastrar y soltar o pegar), corrige los 55 puntos
automáticos y deja los 45 restantes con la rúbrica al lado, puntaje editable y comentario. Totales,
porcentaje, aprobado/no aprobado, desglose por paso y por clase, exportación a CSV y PDF, planilla
imprimible y **Confirmar nota**.

La clave viaja cifrada en el sitio (AES-256-GCM + PBKDF2 210.000 iteraciones): sin la clave no se
puede descifrar nada, y el build verifica que no haya material docente en claro.

## Seguridad

- Lo que descarga el navegador del alumno (`docs/`) no contiene la clave, la rúbrica ni los
  fundamentos: `build.js` lo verifica y aborta si aparecen.
- `fuentes/`, `banco/clave-ia.json`, `banco/rubrica-items.json` y `docente/` están en `.gitignore`:
  nunca van al repositorio público.
- La corrección no se muestra en el navegador del alumno.

## Verificación hecha

- 20 preguntas y 9 pasos parseados; Parte A = 40 puntos, Parte B = 60; automático = 55.
- Una entrega con todo lo automático correcto suma exactamente **55** puntos antes de la corrección
  docente (ver `herramientas/test_correccion.js`).
- Recargar conserva respuestas, orden de opciones y tiempo restante; el envío no se duplica.
- Sin coincidencias de la clave en `docs/`.

## Nota: purgar un archivo del historial público sin permiso de borrado

Si alguna vez se publica por error un archivo con material docente (por ejemplo un fixture con las
respuestas) y la cuenta no tiene el permiso `delete_repo`, se puede cerrar igual sin borrar el repo:

```bash
# 1. el repo con la fuga se renombra y se vuelve privado (deja de ser visible y de servir Pages)
gh api -X PATCH repos/wsf/<repo> -f name=<repo>-viejo
gh repo edit wsf/<repo>-viejo --visibility private --accept-visibility-change-consequences
# 2. se crea de nuevo el repo con el nombre original y se sube la historia limpia
gh repo create wsf/<repo> --public
git remote set-url origin https://github.com/wsf/<repo>.git && git push -u origin main
# 3. se reactiva Pages
gh api -X POST repos/wsf/<repo>/pages -f "source[branch]=main" -f "source[path]=/docs"
```

Verificación: `curl` sin autenticación al contenido del commit viejo debe devolver **404**.
