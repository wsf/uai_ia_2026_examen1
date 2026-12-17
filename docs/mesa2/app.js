/* Inteligencia Artificial 2026 · Examen mesa 2 · vista del alumno
   - Parte A: 10 de opción múltiple (4 puntos cada una)
   - Parte B: 10 ejercicios con error grosero: opción (2) + texto libre (4)
   - Un solo formulario: todo en la misma página.
   Guarda por ID original (P11-B) y exporta el JSON para la herramienta docente. */
(function () {
  "use strict";
  var EXAM = window.EXAM, cfg = EXAM.config;
  var LS = "ia-mesa2:estado";
  var LETRAS = ["A", "B", "C", "D"];
  var APP_VERSION = "m2-4";
  var TOTAL = EXAM.parteA.length + EXAM.parteB.length;
  var SECRETO = null;

  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function hash32(str) {
    var h = 2166136261, i;
    for (i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = (h * 16777619) >>> 0; }
    return h >>> 0;
  }
  function rng(seed) { var s = seed >>> 0; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  function barajar(arr, seed) {
    var a = arr.slice(), r = rng(seed), i, j, t;
    for (i = a.length - 1; i > 0; i--) { j = Math.floor(r() * (i + 1)); t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }
  function ahora() { return new Date().toISOString(); }
  function palabras(t) { return (t || "").trim() ? (t || "").trim().split(/\s+/).length : 0; }
  function tieneTexto(t) { return !!(t || "").replace(/\s+/g, "").length; }

  /* ---------- estado ---------- */
  function nuevo() {
    return {
      intento: "IA2-" + Date.now().toString(36).toUpperCase(),
      iniciado: ahora(), limite: null,
      alumno: { nombre: "", apellido: "", legajo: "", comision: "" },
      respuestas: {},   // A y B: id de pregunta -> ID original de la opción (P11-B)
      textos: {},       // B: id -> texto libre
      entregado: null
    };
  }
  function cargar() { try { var v = localStorage.getItem(LS); return v ? JSON.parse(v) : null; } catch (e) { return null; } }
  /* El estado guardado puede venir de una versión anterior: se fusiona con los valores
     por defecto para que ninguna clave nueva falte. */
  var estado = (function () {
    var base = nuevo(), guardado = cargar();
    if (!guardado) return base;
    for (var k in guardado) if (Object.prototype.hasOwnProperty.call(guardado, k)) base[k] = guardado[k];
    return base;
  })();
  function persistir() {
    try {
      localStorage.setItem(LS, JSON.stringify(estado));
      var c = $("#chipGuardado");
      if (c) c.textContent = "Guardado " + new Date().toLocaleTimeString("es-AR");
    } catch (e) {}
  }

  /* ---------- orden de opciones (estable por intento) ---------- */
  function ordenOpciones(id) {
    return barajar(LETRAS, hash32(estado.intento + ":" + id));
  }

  /* ---------- avance ---------- */
  function respondidaA(q) { return !!estado.respuestas[q.id]; }
  function respondidaB(b) { return !!estado.respuestas[b.id] && tieneTexto(estado.textos[b.id]); }
  function respondidas() {
    return EXAM.parteA.filter(respondidaA).length + EXAM.parteB.filter(respondidaB).length;
  }
  function actualizarAvance() {
    var n = respondidas();
    $("#chipAvance").textContent = n + " de " + TOTAL + " respondidas";
    $("#progBar").style.width = (n / TOTAL * 100) + "%";
    var bar = $(".prog"); if (bar) bar.setAttribute("aria-valuenow", String(n));
    $("#chipA").textContent = EXAM.parteA.filter(respondidaA).length + "/" + EXAM.parteA.length;
    $("#chipB").textContent = EXAM.parteB.filter(respondidaB).length + "/" + EXAM.parteB.length;
  }

  /* ---------- reloj ---------- */
  function pintarReloj() {
    var el = $("#chipReloj");
    if (!el) return;
    if (!estado.limite) { el.textContent = "Sin comenzar"; return; }
    var falta = Math.max(0, Math.floor((estado.limite - Date.now()) / 1000));
    var m = Math.floor(falta / 60), s = falta % 60;
    el.textContent = "Restan " + m + ":" + (s < 10 ? "0" : "") + s;
    if (falta <= 0 && !estado.entregado) { entregarPorTiempo(); }
  }
  setInterval(pintarReloj, 1000);

  /* ---------- cabecera ---------- */
  function pintarCabecera() {
    var m = EXAM.meta || {};
    $("#sub").textContent = (m.institucion || "") + " · " + (m.asignatura || "");
    var filas = [["Examen", m.examen], ["Curso", m.curso], ["Profesor", m.profesor],
      ["Fecha", cfg.fecha], ["Duración", cfg.duracion_min + " min"],
      ["Total", cfg.total + " puntos"], ["Aprobación", cfg.aprueba_total + " puntos y " + cfg.aprueba_textos + " en las explicaciones"]];
    $("#meta").innerHTML = filas.filter(function (f) { return f[1]; }).map(function (f) {
      return "<div><dt>" + esc(f[0]) + "</dt><dd>" + esc(f[1]) + "</dd></div>";
    }).join("");
    $("#consignaTxt").textContent = EXAM.consigna || "";
    $("#partesResumen").innerHTML = EXAM.partes.map(function (p) {
      return '<div class="banco"><b>' + esc(p.titulo) + "</b> — " + p.puntos + " puntos<br>" +
        '<span class="hint">' + esc(p.ayuda) + "</span></div>";
    }).join("");
    $("#ayudaA").textContent = EXAM.partes[0].ayuda;
    $("#ayudaB").textContent = EXAM.partes[1].ayuda;
    $("#pieTexto").textContent = EXAM.titulo + " · Prof. " + (m.profesor || "") + " · versión " + APP_VERSION;
  }

  /* ---------- bloques de la resolución ---------- */
  function pintarResolucion(bloques) {
    return (bloques || []).map(function (b) {
      if (b.tipo === "subtitulo") return "<p><b>" + esc(b.texto) + "</b></p>";
      if (b.tipo === "parrafo") return "<p>" + esc(b.texto).replace(/`([^`]+)`/g, "<code>$1</code>") + "</p>";
      if (b.tipo === "arbol") return '<pre class="arbol">' + esc(b.texto) + "</pre>";
      if (b.tipo === "codigo") return '<pre class="codigo"><code>' + esc(b.texto) + "</code></pre>";
      if (b.tipo === "pasos") {
        return "<ol" + (b.desde ? ' start="' + b.desde + '"' : "") + ">" +
          b.items.map(function (x) { return "<li>" + esc(x) + "</li>"; }).join("") + "</ol>";
      }
      if (b.tipo === "tabla") {
        return (b.titulo ? "<p><b>" + esc(b.titulo) + "</b></p>" : "") +
          '<div class="tabla-scroll"><table class="tabla' + (b.numeros ? " nums" : "") + '"><thead><tr>' +
          b.encabezados.map(function (h) { return "<th>" + esc(h) + "</th>"; }).join("") +
          "</tr></thead><tbody>" +
          b.filas.map(function (f) { return "<tr>" + f.map(function (c) { return "<td>" + esc(c) + "</td>"; }).join("") + "</tr>"; }).join("") +
          "</tbody></table></div>";
      }
      return "";
    }).join("");
  }

  /* ---------- parte A ---------- */
  function pintarA() {
    $("#itemsA").innerHTML = EXAM.parteA.map(function (q) {
      var orden = ordenOpciones(q.id);
      return '<div class="card item" id="item-' + q.id + '" tabindex="0" data-parte="A">' +
        '<div class="encabezado"><span class="idq">' + esc(q.id) + "</span>" +
        '<span class="chip">' + esc(q.tema) + " · " + esc(q.clase) + "</span>" +
        '<span class="chip pts">4 puntos</span></div>' +
        '<p class="enunciado">' + esc(q.texto) + "</p>" +
        (q.resolucion ? pintarResolucion(q.resolucion) : "") +
        '<fieldset class="opciones" data-id="' + esc(q.id) + '"><legend class="oculto">Opciones</legend>' +
        orden.map(function (orig, pos) {
          var val = q.id + "-" + orig;
          var el = estado.respuestas[q.id] === val;
          return '<label class="opcion' + (el ? " elegida" : "") + '" data-val="' + val + '">' +
            '<input type="radio" name="' + esc(q.id) + '" value="' + val + '"' + (el ? " checked" : "") + ">" +
            '<span class="marca">' + LETRAS[pos] + ')</span><span>' + esc(q.opciones[orig]) + "</span></label>";
        }).join("") + "</fieldset></div>";
    }).join("");

    $$("#itemsA .opciones input").forEach(function (inp) {
      inp.addEventListener("change", function () {
        var box = inp.closest(".opciones");
        estado.respuestas[box.dataset.id] = inp.value;
        persistir();
        $$(".opcion", box).forEach(function (l) { l.classList.toggle("elegida", l.dataset.val === inp.value); });
        actualizarAvance();
      });
    });
  }

  /* ---------- parte B ---------- */
  function pintarB() {
    $("#itemsB").innerHTML = EXAM.parteB.map(function (b) {
      var orden = ordenOpciones(b.id);
      var t = estado.textos[b.id] || "";
      return '<div class="card item" id="item-' + b.id + '" tabindex="0" data-parte="B">' +
        '<div class="encabezado"><span class="idq">' + esc(b.id) + "</span>" +
        '<span class="chip">' + esc(b.tema) + " · " + esc(b.clase) + "</span>" +
        '<span class="chip pts">6 puntos</span></div>' +
        '<div class="banco"><b>Problema.</b> ' + esc(b.problema) + "</div>" +
        pintarResolucion(b.resolucion) +
        '<p class="pregunta"><b>¿Cuál es el error?</b></p>' +
        '<fieldset class="opciones" data-id="' + esc(b.id) + '"><legend class="oculto">Opciones</legend>' +
        orden.map(function (orig, pos) {
          var val = b.id + "-" + orig;
          var el = estado.respuestas[b.id] === val;
          return '<label class="opcion' + (el ? " elegida" : "") + '" data-val="' + val + '">' +
            '<input type="radio" name="' + esc(b.id) + '" value="' + val + '"' + (el ? " checked" : "") + ">" +
            '<span class="marca">' + LETRAS[pos] + ')</span><span>' + esc(b.opciones[orig]) + "</span></label>";
        }).join("") + "</fieldset>" +
        '<label class="field">Explicá el error con tus palabras' +
        '<textarea rows="6" data-texto="' + esc(b.id) + '" placeholder="Indicá en qué paso está el error, por qué está mal y cómo se corrige, usando los datos del ejercicio.">' +
        esc(t) + "</textarea></label>" +
        '<p class="hint"><span data-cont="' + esc(b.id) + '">' + palabras(t) + " palabras</span> · " +
        "extensión orientativa: " + cfg.palabras_min + " a " + cfg.palabras_max + " palabras. Copiar la opción no alcanza.</p>" +
        "</div>";
    }).join("");

    $$("#itemsB .opciones input").forEach(function (inp) {
      inp.addEventListener("change", function () {
        var box = inp.closest(".opciones");
        estado.respuestas[box.dataset.id] = inp.value;
        persistir();
        $$(".opcion", box).forEach(function (l) { l.classList.toggle("elegida", l.dataset.val === inp.value); });
        actualizarAvance();
      });
    });
    $$("#itemsB textarea[data-texto]").forEach(function (ta) {
      ta.addEventListener("input", function () {
        var id = ta.dataset.texto;
        estado.textos[id] = ta.value;
        var c = document.querySelector('#itemsB [data-cont="' + id + '"]');
        if (c) c.textContent = palabras(ta.value) + " palabras";
        persistir(); actualizarAvance();
      });
    });
  }

  /* ---------- vistas ---------- */
  function vista(nombre) {
    ["portada", "examen", "resumen", "entrega"].forEach(function (v) {
      var el = $("#vista-" + v); if (el) el.hidden = (v !== nombre);
    });
    window.scrollTo(0, 0);
  }

  /* ---------- resumen ---------- */
  function pintarResumen() {
    var filas = [], faltaA = [], faltaB = [];
    EXAM.parteA.forEach(function (q) {
      var ok = respondidaA(q); if (!ok) faltaA.push(q.id);
      filas.push({ id: q.id, parte: "A · múltiple", ok: ok });
    });
    EXAM.parteB.forEach(function (b) {
      var ok = respondidaB(b); if (!ok) faltaB.push(b.id);
      filas.push({ id: b.id, parte: "B · error", ok: ok });
    });
    var box = $("#blancos");
    box.hidden = false;
    if (faltaB.length || faltaA.length) {
      box.className = "aviso";
      var partes = [];
      if (faltaA.length) partes.push("Parte A sin responder: <b>" + faltaA.join(", ") + "</b>");
      if (faltaB.length) partes.push("Parte B incompletos (falta la opción o el texto): <b>" + faltaB.join(", ") + "</b>");
      box.innerHTML = "○ Quedan " + (faltaA.length + faltaB.length) + " ítem(s) sin completar. " + partes.join(" · ") +
        ". <b>Podés entregar igual</b>: quedan marcados para la revisión del profesor. Los ítems sin responder no suman puntos.";
    } else {
      box.className = "aviso calmo";
      box.innerHTML = "✓ Los " + TOTAL + " ítems están completos.";
    }
    $("#tablaResumen").innerHTML = filas.map(function (f, i) {
      return "<tr><td>" + (i + 1) + "</td><td>" + esc(f.id) + "</td><td>" + esc(f.parte) + "</td>" +
        '<td class="estado ' + (f.ok ? "respondida" : "blanco") + '">' + (f.ok ? "✓ Completo" : "○ Incompleto") + "</td>" +
        '<td><button type="button" data-id="' + esc(f.id) + '">Ir</button></td></tr>';
    }).join("");
    $$("#tablaResumen button").forEach(function (b) {
      b.addEventListener("click", function () {
        vista("examen");
        var el = document.getElementById("item-" + b.dataset.id);
        if (el) { try { el.scrollIntoView({ behavior: "smooth", block: "start" }); } catch (e) { el.scrollIntoView(); }
          el.classList.add("destello"); setTimeout(function () { el.classList.remove("destello"); }, 1500); }
      });
    });
  }

  /* ---------- entrega ---------- */
  function b64(str) { return btoa(unescape(encodeURIComponent(str))).replace(/=+$/, ""); }

  function armarPayload() {
    var faltaA = EXAM.parteA.filter(function (q) { return !respondidaA(q); }).map(function (q) { return q.id; });
    var faltaB = EXAM.parteB.filter(function (b) { return !respondidaB(b); }).map(function (b) { return b.id; });
    var parteB = EXAM.parteB.map(function (b) {
      return { id: b.id, opcion: estado.respuestas[b.id] || "", texto: estado.textos[b.id] || "" };
    });
    return {
      v: 2, examen: EXAM.examenId, titulo: EXAM.titulo, version: APP_VERSION,
      intento: estado.intento, alumno: estado.alumno, iniciado: estado.iniciado,
      entregado: estado.entregado || ahora(),
      parte_a: EXAM.parteA.map(function (q) { return { id: q.id, opcion: estado.respuestas[q.id] || "" }; }),
      parte_b: parteB,
      faltantes: { parte_a: faltaA, parte_b: faltaB },
      orden_opciones: (function () {
        var o = {};
        EXAM.parteA.concat(EXAM.parteB).forEach(function (q) { o[q.id] = ordenOpciones(q.id); });
        return o;
      })()
    };
  }

  function codigoDe(p) {
    return "IA2-" + b64(JSON.stringify({
      v: 2, examen: p.examen, alumno: p.alumno, intento: p.intento, fecha: (p.entregado || "").slice(0, 10),
      parte_a: p.parte_a, parte_b: p.parte_b
    }));
  }

  function confirmar() {
    var p = armarPayload();
    var faltan = p.faltantes.parte_a.concat(p.faltantes.parte_b);
    if (faltan.length) {
      var detalle = "";
      if (p.faltantes.parte_a.length) detalle += "\n· Parte A sin responder: " + p.faltantes.parte_a.join(", ");
      if (p.faltantes.parte_b.length) detalle += "\n· Parte B incompletos (falta la opción o el texto): " + p.faltantes.parte_b.join(", ");
      if (!window.confirm("Quedan " + faltan.length + " ítem(s) sin completar:" + detalle +
        "\n\nSe entrega igual y quedan marcados para la revisión del profesor. ¿Confirmás la entrega?")) {
        pintarResumen(); return;
      }
    }
    cerrar(p);
    /* al confirmar, se pide la clave y se muestra la corrección */
    var el = $("#claveDocente");
    if (el) { try { el.scrollIntoView({ behavior: "smooth", block: "center" }); } catch (e) {} el.focus(); }
  }

  function entregarPorTiempo() {
    var p = armarPayload();
    p.entregado_por_tiempo = true;
    cerrar(p);
    window.alert("Se terminó el tiempo. Se entregó lo que estaba guardado. " +
      (p.faltantes.parte_a.length + p.faltantes.parte_b.length
        ? "Quedaron " + (p.faltantes.parte_a.length + p.faltantes.parte_b.length) + " ítem(s) sin completar, marcados para la revisión docente."
        : ""));
  }

  function cerrar(p) {
    if (!estado.entregado) estado.entregado = p.entregado;
    p.entregado = estado.entregado;
    estado.payload = p;
    estado.codigo = codigoDe(p);
    persistir();
    pintarEntrega(p);
    vista("entrega");
  }

  function pintarEntrega(p) {
    p = p || estado.payload || armarPayload();
    var c = estado.codigo || codigoDe(p);
    $("#comprobante").innerHTML = '<div class="comp"><span class="sello">✓ ENTREGA CONFIRMADA</span><dl>' +
      "<div><dt>Intento</dt><dd><code>" + esc(p.intento) + "</code></dd></div>" +
      "<div><dt>Alumno/a</dt><dd>" + esc((p.alumno.apellido || "") + (p.alumno.apellido && p.alumno.nombre ? ", " : "") + (p.alumno.nombre || "")) + "</dd></div>" +
      "<div><dt>Legajo</dt><dd>" + esc(p.alumno.legajo || "—") + "</dd></div>" +
      "<div><dt>Comisión</dt><dd>" + esc(p.alumno.comision || "—") + "</dd></div>" +
      "<div><dt>Entregado</dt><dd>" + esc(new Date(p.entregado).toLocaleString("es-AR")) + (p.entregado_por_tiempo ? " (por tiempo)" : "") + "</dd></div>" +
      "<div><dt>Sin completar</dt><dd>" + (p.faltantes.parte_a.length + p.faltantes.parte_b.length || "ninguno") + "</dd></div>" +
      "</dl></div>";
    var box = $("#codigoEntrega");
    box.hidden = false;
    box.innerHTML = "<b>Código de entrega</b> (el profesor lo usa para corregir):<br>" +
      '<code style="word-break:break-all">' + esc(c) + "</code>";
    $("#notaEntrega").innerHTML = "<b>Importante:</b> descargá el <b>JSON</b> o copiá el <b>código</b> y " +
      "envialo por el medio que indique la cátedra. El comprobante solo no alcanza.";
    var faltan = p.faltantes.parte_a.concat(p.faltantes.parte_b);
    $("#detalleEntrega").innerHTML = faltan.length
      ? '<div class="aviso">Quedaron sin completar: <b>' + faltan.join(", ") + "</b>.</div>"
      : "";
  }

  /* ---------- imprimir (con salida cuando el diálogo está bloqueado) ---------- */
  function enIframe() {
    try { return window.self !== window.top; } catch (e) { return true; }
  }
  function bajarArchivo(nombre, contenido, tipo) {
    var a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([contenido], { type: tipo || "text/html;charset=utf-8" }));
    a.download = nombre;
    document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 400);
  }
  function imprimirPagina() {
    if (!enIframe()) { window.print(); return; }
    var cuerpo = ($("#comprobante") ? $("#comprobante").outerHTML : "") +
      ($("#codigoEntrega") && !$("#codigoEntrega").hidden ? $("#codigoEntrega").outerHTML : "") +
      ($("#cardCorreccion") && !$("#cardCorreccion").hidden ? $("#cardCorreccion").outerHTML : "");
    var css = "body{font:13px/1.5 Helvetica,Arial,sans-serif;color:#16202b;margin:22px}" +
      "h1{font-size:18px;margin:0 0 4px}h2{font-size:15px;margin:16px 0 6px;color:#12496b}" +
      "h3{font-size:13px;margin:12px 0 4px}table{border-collapse:collapse;width:100%;font-size:12px;margin:6px 0}" +
      "th,td{border:1px solid #d6dee7;padding:4px 6px;text-align:left}th{background:#f1f6fa}" +
      "td.c{text-align:center}.ok{color:#14683c;font-weight:700}.bad{color:#8c1c2b;font-weight:700}" +
      ".nota{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin:12px 0}" +
      ".nota>div{background:#f6fafd;border:1px solid #d9e8f4;border-radius:8px;padding:8px;text-align:center}" +
      ".nota .big{font-size:20px;font-weight:700;color:#12496b}.nota .lbl{font-size:11px;color:#5b6a79}" +
      ".aviso{border-radius:6px;padding:8px 10px;margin:8px 0;background:#f2f7fb;border:1px solid #d9e8f4}" +
      ".aviso.calmo{background:#eef8f1;border-color:#bfe3cc}.aviso.fuerte{background:#fdecef;border-color:#f3c3cc}" +
      "code{font-family:ui-monospace,Menlo,monospace;word-break:break-all}" +
      "@media print{body{margin:12mm}}";
    var p = estado.payload || armarPayload();
    var html = "<!DOCTYPE html><html lang='es'><head><meta charset='utf-8'><title>" + esc(EXAM.titulo) +
      "</title><style>" + css + "</style></head><body><h1>" + esc(EXAM.titulo) + "</h1>" + cuerpo + "</body></html>";
    bajarArchivo("entrega-ia-mesa2-" + ((p.alumno && p.alumno.legajo) || "s-legajo") + ".html", html, "text/html;charset=utf-8");
    var av = $("#avisoImpresion");
    if (av) { av.hidden = false; av.textContent = "⚠ El panel de vista previa bloquea el diálogo de impresión. " +
      "Descargué el documento en HTML: abrilo y usá Imprimir → Guardar como PDF."; }
    else { window.alert("El panel de vista previa bloquea el diálogo de impresión. Descargué el documento en HTML: abrilo y usá Imprimir → Guardar como PDF."); }
  }

  /* ---------- bloqueo de pegado ---------- */
  var PEGADO_OK = false;
  var CLAVE_PEGADO_HASH = window.CLAVE_PEGADO_HASH || "05a785a3";   // ia2026ia
  function hashPegado(t) {
    var h = 5381;
    for (var i = 0; i < t.length; i++) h = ((h << 5) + h + t.charCodeAt(i)) >>> 0;
    return ("0000000" + h.toString(16)).slice(-8);
  }
  function montarBloqueoPegado() {
    var aviso = document.createElement("div");
    aviso.id = "avisoPegado";
    aviso.setAttribute("role", "alert");
    aviso.style.cssText = "display:none;position:fixed;left:50%;bottom:20px;transform:translateX(-50%);z-index:99999;" +
      "background:#8c1c2b;color:#fff;padding:14px 18px;border-radius:10px;max-width:560px;" +
      "box-shadow:0 8px 24px rgba(0,0,0,.35);font:15px/1.45 system-ui,-apple-system,sans-serif";
    aviso.innerHTML = "<b>\uD83D\uDEAB No se puede pegar texto.</b><br>En esta instancia las explicaciones se escriben a mano.<br>" +
      "<span style='font-size:.9em;opacity:.9'>Solo se saca con la clave del profesor.</span>" +
      '<div style="margin-top:10px;display:flex;gap:8px;flex-wrap:wrap">' +
      '<input id="clavePegado" type="password" placeholder="Clave del profesor" ' +
      'style="flex:1;min-width:180px;padding:7px 9px;border-radius:6px;border:0;font:inherit;color:#222">' +
      '<button id="btnClavePegado" type="button" style="padding:7px 12px;border:0;border-radius:6px;background:#fff;' +
      'color:#8c1c2b;font-weight:600;cursor:pointer">Habilitar pegado</button>' +
      '</div><div id="msgPegado" style="margin-top:8px;font-size:.9em"></div>';
    document.body.appendChild(aviso);
    try { if (localStorage.getItem("pegadoAviso") === "1") mostrar(); } catch (e) {}
    function mostrar() {
      try { localStorage.setItem("pegadoAviso", "1"); } catch (e) {}
      aviso.style.display = "block";
      var m = document.getElementById("msgPegado"); if (m) m.textContent = "";
      var c = document.getElementById("clavePegado"); if (c) { c.value = ""; c.focus(); }
    }
    document.getElementById("clavePegado").addEventListener("keydown", function (e) {
      if (e.key === "Enter") document.getElementById("btnClavePegado").click();
    });
    document.getElementById("btnClavePegado").addEventListener("click", function () {
      if (hashPegado(document.getElementById("clavePegado").value) === CLAVE_PEGADO_HASH) {
        PEGADO_OK = true;
        try { localStorage.removeItem("pegadoAviso"); } catch (e) {}
        aviso.style.display = "none";
      } else {
        document.getElementById("msgPegado").textContent = "Clave incorrecta.";
      }
    });
    document.addEventListener("paste", function (ev) {
      if (PEGADO_OK) return;
      var t = ev.target || {};
      if (["claveDocente", "clavePegado"].indexOf(t.id || "") >= 0) return;
      if (t.tagName === "TEXTAREA" || (t.tagName === "INPUT" && (t.type === "text" || t.type === "search"))) {
        ev.preventDefault(); ev.stopPropagation(); mostrar();
      }
    }, true);
    document.addEventListener("drop", function (ev) {
      if (PEGADO_OK) return;
      var t = ev.target || {};
      if (t.tagName === "TEXTAREA" || (t.tagName === "INPUT" && t.type === "text")) { ev.preventDefault(); mostrar(); }
    }, true);
  }

  /* ---------- inicio ---------- */
  function datosAlumno() {
    return {
      nombre: $("#alumnoNombre").value.trim(),
      apellido: $("#alumnoApellido").value.trim(),
      legajo: $("#alumnoLegajo").value.trim(),
      comision: $("#alumnoComision").value.trim()
    };
  }

  function iniciar() {
    pintarCabecera();
    ["nombre", "apellido", "legajo", "comision"].forEach(function (k) {
      var el = $("#alumno" + k.charAt(0).toUpperCase() + k.slice(1));
      if (el) {
        el.value = estado.alumno[k] || "";
        el.addEventListener("change", function () { estado.alumno = datosAlumno(); persistir(); });
      }
    });
    pintarA(); pintarB(); montarBloqueoPegado(); actualizarAvance(); pintarReloj();

    if (respondidas() > 0 || estado.entregado) {
      $("#avisoReanudar").textContent = "Hay un intento en curso (" + respondidas() + " de " + TOTAL + " respondidas).";
      $("#btnEmpezar").textContent = "Reanudar el examen";
      $("#btnDatos").hidden = false;
    }
    if (estado.entregado) { pintarEntrega(estado.payload); vista("entrega"); }

    $("#btnEmpezar").addEventListener("click", function () {
      estado.alumno = datosAlumno();
      if (!estado.limite) estado.limite = Date.now() + (cfg.duracion_min || 120) * 60000;
      $("#btnDatos").hidden = false;
      persistir(); vista("examen"); pintarReloj();
    });
    $("#btnDatos").addEventListener("click", function () {
      $("#btnEmpezar").textContent = (respondidas() > 0 || estado.entregado) ? "Reanudar el examen" : "Comenzar el examen";
      vista("portada");
    });
    $("#btnResumen").addEventListener("click", function () { vista("resumen"); pintarResumen(); });
    $("#btnDesbloquear").addEventListener("click", intentarDesbloqueo);
    $("#claveDocente").addEventListener("keydown", function (e) { if (e.key === "Enter") intentarDesbloqueo(); });
    $("#btnVolverExamen").addEventListener("click", function () { vista("examen"); });
    $("#btnConfirmar").addEventListener("click", confirmar);
    $("#btnDescargarJson").addEventListener("click", function () {
      var p = estado.payload || armarPayload();
      var a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob([JSON.stringify(p, null, 2)], { type: "application/json" }));
      a.download = "entrega-ia-mesa2-" + (p.alumno.legajo || "s-legajo") + ".json";
      document.body.appendChild(a); a.click();
      setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 400);
    });
    $("#btnCopiarCodigo").addEventListener("click", function () {
      var p = estado.payload || armarPayload();
      var c = estado.codigo || codigoDe(p);
      if (navigator.clipboard) navigator.clipboard.writeText(c).then(function () { alert("Código copiado."); },
        function () { window.prompt("Copiá el código:", c); });
      else window.prompt("Copiá el código:", c);
    });
    $("#btnImprimir").addEventListener("click", imprimirPagina);
    $("#btnReiniciar").addEventListener("click", function () {
      if (!window.confirm("¿Borrar el borrador de este navegador y empezar un intento nuevo?")) return;
      localStorage.removeItem(LS);
      location.reload();
    });
  }

  /* ---------- corrección con la clave docente ---------- */
  function b64bytes(b64) {
    var bin = atob(b64), out = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }
  function desbloquear(clave) {
    if (!window.crypto || !window.crypto.subtle) {
      return Promise.reject(new Error("Este navegador no permite descifrar en este contexto (necesita https o localhost)."));
    }
    return fetch("clave-cifrada.json", { cache: "no-store" })
      .then(function (r) { if (!r.ok) throw new Error("No pude leer la clave cifrada."); return r.json(); })
      .then(function (blob) {
        var enc = new TextEncoder();
        return crypto.subtle.importKey("raw", enc.encode(clave), "PBKDF2", false, ["deriveKey"]).then(function (base) {
          return crypto.subtle.deriveKey(
            { name: "PBKDF2", salt: b64bytes(blob.salt), iterations: blob.iter, hash: "SHA-256" },
            base, { name: "AES-GCM", length: 256 }, false, ["decrypt"]);
        }).then(function (k) {
          var ct = b64bytes(blob.ct), tag = b64bytes(blob.tag), j = new Uint8Array(ct.length + tag.length);
          j.set(ct); j.set(tag, ct.length);
          return crypto.subtle.decrypt({ name: "AES-GCM", iv: b64bytes(blob.iv), tagLength: 128 }, k, j);
        }).then(function (plano) { return JSON.parse(new TextDecoder().decode(plano)); });
      })
      .catch(function (e) {
        throw new Error(e && e.name === "OperationError" ? "Clave docente incorrecta." : (e.message || "No pude desbloquear."));
      });
  }

  function intentarDesbloqueo() {
    var clave = $("#claveDocente").value, msg = $("#gateMsg");
    if (!clave) { msg.className = "hint aviso-rojo"; msg.textContent = "Ingresá la clave docente."; return; }
    msg.className = "hint"; msg.textContent = "Verificando…";
    desbloquear(clave).then(function (sec) {
      SECRETO = sec;
      $("#claveDocente").value = "";
      msg.className = "hint"; msg.textContent = "✓ Clave correcta.";
      $("#cardClave").hidden = true;
      pintarCorreccion(estado.payload || armarPayload());
    }).catch(function (e) {
      msg.className = "hint aviso-rojo";
      msg.textContent = "✗ " + (e.message || "No pude desbloquear.");
    });
  }

  function pintarCorreccion(p) {
    var A = EXAM.parteA.map(function (q) {
      var alumno = (p.parte_a.filter(function (x) { return x.id === q.id; })[0] || {}).opcion || "";
      alumno = String(alumno).indexOf(q.id + "-") === 0 ? String(alumno).slice(q.id.length + 1) : alumno;
      var correcta = (SECRETO.parte_a.clave || {})[q.id] || "";
      return { id: q.id, tema: q.tema, clase: q.clase, alumno: alumno, correcta: correcta, ok: alumno === correcta,
               fuente: ((SECRETO.parte_a.fundamentos || {})[q.id] || {}).fundamento || "" };
    });
    var B = EXAM.parteB.map(function (b) {
      var r = p.parte_b.filter(function (x) { return x.id === b.id; })[0] || {};
      var alumno = String(r.opcion || "");
      alumno = alumno.indexOf(b.id + "-") === 0 ? alumno.slice(b.id.length + 1) : alumno;
      var correcta = (SECRETO.parte_b.clave_opcion || {})[b.id] || "";
      return { id: b.id, tema: b.tema, clase: b.clase, alumno: alumno, correcta: correcta, ok: alumno === correcta,
               texto: r.texto || "" };
    });
    var puntosA = A.filter(function (d) { return d.ok; }).length * 4;
    var puntosB = B.filter(function (d) { return d.ok; }).length * 2;
    var html = '<div class="nota">' +
      "<div><div class=\"big\">" + puntosA + " / 40</div><div class=\"lbl\">Parte A</div></div>" +
      "<div><div class=\"big\">" + puntosB + " / 20</div><div class=\"lbl\">Opciones Parte B</div></div>" +
      "<div><div class=\"big\">" + (puntosA + puntosB) + " / 60</div><div class=\"lbl\">Automático</div></div>" +
      "<div><div class=\"big\">— / 40</div><div class=\"lbl\">Explicaciones (las corrige el profesor)</div></div>" +
      "</div>";
    html += '<div class="aviso info">El total sobre 100 y el veredicto se cierran cuando el profesor corrija las 10 explicaciones. ' +
      "Para aprobar hacen falta 60 puntos y al menos 16 de los 40 puntos de las explicaciones.</div>";
    html += "<h3>Parte A</h3><div class=\"tabla-scroll\"><table class=\"tabla\"><thead><tr><th>#</th><th>Ítem</th><th>Tema</th>" +
      "<th class='c'>Tu respuesta</th><th class='c'>Clave</th><th class='c'>Resultado</th><th>Fundamento</th></tr></thead><tbody>" +
      A.map(function (d, i) {
        return "<tr><td>" + (i + 1) + "</td><td>" + esc(d.id) + "</td><td>" + esc(d.tema) + "</td>" +
          "<td class='c'>" + (d.alumno || "—") + "</td><td class='c'>" + esc(d.correcta) + "</td>" +
          "<td class='c " + (d.ok ? "ok" : "bad") + "'>" + (!d.alumno ? "en blanco" : (d.ok ? "✓ acierto" : "✗ error")) + "</td>" +
          "<td>" + esc(d.fuente) + "</td></tr>";
      }).join("") + "</tbody></table></div>";
    html += "<h3>Parte B · opción</h3><div class=\"tabla-scroll\"><table class=\"tabla\"><thead><tr><th>#</th><th>Ítem</th><th>Tema</th>" +
      "<th class='c'>Tu opción</th><th class='c'>Clave</th><th class='c'>Resultado</th><th class='c'>Texto</th></tr></thead><tbody>" +
      B.map(function (d, i) {
        return "<tr><td>" + (i + 1) + "</td><td>" + esc(d.id) + "</td><td>" + esc(d.tema) + "</td>" +
          "<td class='c'>" + (d.alumno || "—") + "</td><td class='c'>" + esc(d.correcta) + "</td>" +
          "<td class='c " + (d.ok ? "ok" : "bad") + "'>" + (!d.alumno ? "en blanco" : (d.ok ? "✓ 2 pts" : "✗ 0")) + "</td>" +
          "<td class='c'>" + (d.texto.replace(/\s+/g, "").length ? "escrito" : "sin texto") + "</td></tr>";
      }).join("") + "</tbody></table></div>";
    var faltan = (p.faltantes.parte_a || []).concat(p.faltantes.parte_b || []);
    if (faltan.length) html += '<div class="aviso fuerte">Quedaron sin completar: <b>' + esc(faltan.join(", ")) + "</b>.</div>";
    html += '<div class="acciones"><button class="btn ghost" id="btnImprimirCorr">Imprimir / PDF</button></div>';
    $("#correccion").innerHTML = html;
    $("#cardCorreccion").hidden = false;
    var b = $("#btnImprimirCorr"); if (b) b.addEventListener("click", imprimirPagina);
  }

  document.addEventListener("DOMContentLoaded", iniciar);
})();
