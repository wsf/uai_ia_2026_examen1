/* ============================================================
   Examen de Inteligencia Artificial · UAI · primera mesa 2026
   Vista del alumno. Sin clave, sin respuestas, sin devolución.
   Lee los datos de exam-data.js (generado por build.js).
   ============================================================ */
(function () {
  "use strict";

  var EX = window.EXAMEN;
  if (!EX) { document.body.innerHTML = "<p>No se pudieron cargar los datos del examen.</p>"; return; }
  var CFG = EX.config;
  var ALMACEN = "uai-ia-2026-mesa1";

  /* ---------------------------------------------------------- utilidades */

  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function enLinea(s) {
    var t = esc(s);
    t = t.replace(/`([^`]+)`/g, "<code>$1</code>");
    t = t.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
    t = t.replace(/(^|[\s(«"'>])\*([^*]+)\*/g, "$1<em>$2</em>");
    t = t.replace(/\[([^\]]+)\]\((https?:[^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>');
    return t;
  }

  function esTabla(b) { return /^\|/.test(b.trim()); }

  function tablaEstatica(md) {
    var filas = md.trim().split("\n").filter(function (l) { return /^\|/.test(l.trim()); });
    filas = filas.filter(function (l) { return !/^\|[\s:|-]+\|$/.test(l.trim()); });
    var celdas = filas.map(function (f) {
      return f.trim().replace(/^\|/, "").replace(/\|$/, "").split("|").map(function (c) { return c.trim(); });
    });
    if (!celdas.length) return "";
    var cab = celdas[0], cuerpo = celdas.slice(1);
    var h = "<div class='tabla-scroll'><table class='tabla'><thead><tr>" +
      cab.map(function (c) { return "<th>" + enLinea(c) + "</th>"; }).join("") + "</tr></thead><tbody>" +
      cuerpo.map(function (f) {
        return "<tr>" + f.map(function (c) {
          var clase = /^[\d.,]+$/.test(c) ? " class='num'" : "";
          return "<td" + clase + ">" + enLinea(c) + "</td>";
        }).join("") + "</tr>";
      }).join("") + "</tbody></table></div>";
    return h;
  }

  /* markdown mínimo: párrafos, listas, código, tablas, énfasis y enlaces */
  function md(texto) {
    var bloques = String(texto == null ? "" : texto).split(/\n{2,}/);
    return bloques.map(function (b) {
      b = b.trim();
      if (!b) return "";
      var cod = b.match(/^```(\w*)\n?([\s\S]*?)```$/);
      if (cod) return "<pre class='codigo'><code>" + esc(cod[2].replace(/\n$/, "")) + "</code></pre>";
      if (esTabla(b)) return tablaEstatica(b);
      var lineas = b.split("\n");
      if (lineas.every(function (l) { return /^\s*[-*]\s+/.test(l); })) {
        return "<ul>" + lineas.map(function (l) {
          return "<li>" + enLinea(l.replace(/^\s*[-*]\s+/, "")) + "</li>";
        }).join("") + "</ul>";
      }
      if (lineas.every(function (l) { return /^\s*\d+\.\s+/.test(l); })) {
        return "<ol>" + lineas.map(function (l) {
          return "<li>" + enLinea(l.replace(/^\s*\d+\.\s+/, "")) + "</li>";
        }).join("") + "</ol>";
      }
      return "<p>" + enLinea(lineas.join(" ")) + "</p>";
    }).join("");
  }

  function palabras(s) {
    var t = String(s == null ? "" : s).trim();
    return t ? t.split(/\s+/).length : 0;
  }

  function vacio(v) {
    if (v == null) return true;
    if (typeof v === "string") return !v.trim();
    if (Array.isArray(v)) return v.length === 0;
    if (typeof v === "object") return Object.keys(v).every(function (k) {
      var x = v[k];
      if (x && typeof x === "object") return vacio(x);
      return !String(x == null ? "" : x).trim();
    });
    return false;
  }

  function clave32(s) {
    var h = 2166136261;
    for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    var h2 = 5381;
    for (var j = s.length - 1; j >= 0; j--) { h2 = (h2 * 33) ^ s.charCodeAt(j); }
    var hex = (h >>> 0).toString(16).toUpperCase() + (h2 >>> 0).toString(16).toUpperCase();
    return hex.replace(/[^0-9A-F]/g, "").slice(0, 8).padEnd(8, "0");
  }

  function azar(semilla) {
    var s = 0;
    for (var i = 0; i < semilla.length; i++) s = (s * 31 + semilla.charCodeAt(i)) >>> 0;
    return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  }

  function mezclar(lista, rnd) {
    var a = lista.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(rnd() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }

  /* ---------------------------------------------------------- estado */

  function nuevoEstado() {
    var rnd = azar(String(Date.now()) + Math.random());
    return {
      formato: "uai-examen-entrega/1",
      examen: EX.meta.id,
      version_clave: CFG.version_clave || "",
      intento: EX.meta.id + "-" + Math.floor(rnd() * 0xffff).toString(16).padStart(4, "0"),
      alumno: { apellido_nombre: "", legajo: "", comision: "" },
      respuestas: {},
      orden: {},
      marcas: {},
      tocados: {},
      inicio: null,
      fin: null,
      entregado: false,
      auto_entrega: false,
      comprobante: "",
      pantalla: 0
    };
  }

  function cargar() {
    try {
      var crudo = localStorage.getItem(ALMACEN);
      if (!crudo) return null;
      var d = JSON.parse(crudo);
      if (!d || d.examen !== EX.meta.id) return null;
      d.respuestas = d.respuestas || {}; d.orden = d.orden || {};
      d.marcas = d.marcas || {}; d.tocados = d.tocados || {};
      return d;
    } catch (e) { return null; }
  }

  var estado = cargar() || nuevoEstado();

  // Reinicio para equipos compartidos: abrir con ?reiniciar=1 borra el intento anterior.
  if (/[?&]reiniciar=1/.test(location.search)) {
    try { localStorage.removeItem(ALMACEN); } catch (e) {}
    estado = nuevoEstado();
    try { history.replaceState(null, "", location.pathname); } catch (e) {}
  }
  var guardadoPendiente = null;

  function guardar(inmediato) {
    try {
      localStorage.setItem(ALMACEN, JSON.stringify(estado));
      if (inmediato) { marcarGuardado(); return; }
      if (guardadoPendiente) return;
      guardadoPendiente = setTimeout(function () {
        guardadoPendiente = null;
        try { localStorage.setItem(ALMACEN, JSON.stringify(estado)); } catch (e) {}
        marcarGuardado();
      }, 500);
    } catch (e) {
      var s = document.getElementById("estado-guardado");
      if (s) s.textContent = "no se pudo guardar en este navegador";
    }
  }

  var ultimoGuardado = null;
  function marcarGuardado() {
    ultimoGuardado = Date.now();
    var s = document.getElementById("estado-guardado");
    if (s) s.textContent = "guardado " + hora(ultimoGuardado);
  }
  function hora(ts) {
    var d = new Date(ts);
    return String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0") +
      ":" + String(d.getSeconds()).padStart(2, "0");
  }

  /* ---------------------------------------------------------- campos del examen */

  var camposTodos = [];   // ids de todos los campos respondibles, en orden
  var campoInfo = {};     // id -> {pantalla, etiqueta, paso}

  function registrar(id, pantalla, etiqueta, paso) {
    if (!id) return;
    if (!campoInfo[id]) {
      campoInfo[id] = { pantalla: pantalla, etiqueta: etiqueta, paso: paso || "" };
      camposTodos.push(id);
    }
  }

  EX.parteA.forEach(function (p, i) { registrar(p.id, i + 1, p.id, ""); });

  function specDe(bloque) {
    return (EX.campos && EX.campos[bloque.id]) || null;
  }

  function idsDeCampo(bloque, pantalla, paso) {
    var spec = specDe(bloque) || {};
    var render = spec.render || "";
    var id = bloque.id;
    var etiqueta = id + (bloque.enunciado ? " · " + bloque.enunciado.slice(0, 60) : "");
    if (render === "tabla_editable") {
      var t = tablaDe(bloque);
      if (t) {
        if (spec.encabezados_editables) {
          (spec.ids_encabezado || []).forEach(function (hid) { registrar(hid, pantalla, hid, paso); });
        }
        t.filas.forEach(function (fila, r) {
          (spec.columnas_editables || []).forEach(function (c) {
            registrar(id + "." + (r + 1) + "." + c, pantalla, id + " fila " + (r + 1) + ", columna " + (c + 1), paso);
          });
        });
      }
      return;
    }
    if (render === "tabla_select") {
      var t2 = tablaDe(bloque);
      if (t2) t2.filas.forEach(function (fila) { registrar(id + "::" + fila[0], pantalla, id + " · " + fila[0], paso); });
      return;
    }
    if (render === "tabla_b4") {
      for (var n = 1; n <= (spec.filas || 8); n++) {
        registrar(spec.id_tecnica.replace("{n}", n), pantalla, "B4." + n + " · técnica", paso);
        registrar(spec.id_justifica.replace("{n}", n), pantalla, "B4." + n + " · justificación", paso);
      }
      return;
    }
    if (render === "codigo_huecos" || render === "respuestas_cortas" || render === "codigo_y_texto" || render === "numeros") {
      (spec.ids || []).forEach(function (x, k) { registrar(x, pantalla, x, paso); });
      return;
    }
    if (render === "ordenar" || render === "ordenar_con_exclusion") {
      (spec.ids || []).forEach(function (x, k) {
        registrar(x, pantalla, x + (k === 1 ? " · costo de la solución" : " · orden"), paso);
      });
      return;
    }
    if (bloque.tipo_campo === "respuesta corta" && bloque.cuerpo && bloque.cuerpo.length) {
      bloque.cuerpo.forEach(function (sub) {
        if (sub.tipo === "item") registrar(sub.id, pantalla, sub.id + " · " + sub.texto.slice(0, 50), paso);
      });
      return;
    }
    registrar(id, pantalla, etiqueta, paso);
  }

  function tablaDe(bloque) {
    for (var i = 0; i < (bloque.cuerpo || []).length; i++) {
      if (bloque.cuerpo[i].tipo === "tabla") return bloque.cuerpo[i];
    }
    return null;
  }

  var pantallas = [{ tipo: "datos" }];
  EX.parteA.forEach(function (p, i) { pantallas.push({ tipo: "A", i: i }); });
  EX.parteB.pasos.forEach(function (p, i) {
    pantallas.push({ tipo: "B", i: i });
    var n = pantallas.length - 1;
    p.bloques.forEach(function (b) {
      if (b.tipo === "campo") idsDeCampo(b, n, p.id);
    });
    // especificaciones a nivel del paso (por ejemplo B4, que se enuncia en prosa)
    var specPaso = EX.campos && EX.campos[p.id];
    if (specPaso && specPaso.render === "tabla_b4") {
      idsDeCampo({ id: p.id, tipo_campo: "tabla", enunciado: "Técnica y justificación", cuerpo: [], puntos: 0 }, n, p.id);
    }
  });
  pantallas.push({ tipo: "resumen" });
  pantallas.push({ tipo: "comprobante" });

  var pantallaResumen = pantallas.length - 2;
  var pantallaComprobante = pantallas.length - 1;

  /* ---------------------------------------------------------- widgets */

  function valorDe(id) { return estado.respuestas[id]; }

  function limitePalabras(bloque) {
    var txt = (bloque.extras || []).join(" ");
    var m = String(txt).match(/(\d+)\s*palabras?/i);
    return m ? parseInt(m[1], 10) : 0;
  }

  function cajaCampo(bloque, contenido) {
    return "<div class='campo' data-bloque='" + esc(bloque.id) + "'>" +
      "<div class='campo-cabecera'><span class='campo-id'>" + esc(bloque.id) + "</span>" +
      "<span class='campo-puntos'>" + fmtPuntos(bloque.puntos) + "</span></div>" +
      (bloque.enunciado ? "<div class='campo-enunciado'>" + enLinea(bloque.enunciado) + "</div>" : "") +
      contenido + "</div>";
  }

  function fmtPuntos(p) {
    var n = Number(p) || 0;
    return (n === 1 ? "1 punto" : String(n).replace(".", ",") + " puntos");
  }

  function textoConContador(id, valor, limite, mono) {
    var v = typeof valor === "string" ? valor : "";
    return "<textarea class='" + (mono ? "mono" : "") + "' data-campo='" + esc(id) + "' rows='6'" +
      " aria-label='" + esc(id) + "'>" + esc(v) + "</textarea>" +
      "<div class='campo-pie'><span class='contador' data-contador='" + esc(id) + "'>" +
      contadorTexto(v, limite) + "</span><span>Los límites son orientativos: no se corta el texto.</span></div>";
  }

  function contadorTexto(v, limite) {
    var n = palabras(v);
    if (!limite) return n + " palabra" + (n === 1 ? "" : "s");
    var sobra = n - limite;
    return n + " / " + limite + " palabras" + (sobra > 0 ? " <span class='excede'>(" + sobra + " de más)</span>" : "");
  }

  function widget(bloque) {
    var id = bloque.id, spec = specDe(bloque) || {}, render = spec.render || "";
    var v = valorDe(id);

    if (render === "tabla_editable") return tablaEditable(bloque, spec);
    if (render === "tabla_select") return tablaSelect(bloque);
    if (render === "tabla_b4") return tablaB4(bloque, spec);
    if (render === "ordenar_con_exclusion") return ordenarConExclusion(bloque, spec);
    if (render === "codigo_huecos") return codigoHuecos(bloque, spec);
    if (render === "respuestas_cortas") return respuestasCortas(bloque, spec);
    if (render === "ordenar") return listaOrdenar(id, spec.items || [], spec);
    if (render === "codigo_y_texto") return codigoYTexto(bloque, spec);
    if (render === "numeros") return numeros(bloque, spec);

    var tipo = bloque.tipo_campo || "texto";
    if (tipo === "respuesta corta" && bloque.cuerpo && bloque.cuerpo.length) return respuestasCortas(bloque, spec);
    if (tipo === "respuesta corta") {
      return "<input type='text' class='campo-respuesta-corta' data-campo='" + esc(id) + "' value='" +
        esc(typeof v === "string" ? v : "") + "' aria-label='" + esc(id) + "'>";
    }
    if (tipo === "número" || tipo === "numero") {
      return "<input type='number' step='any' data-campo='" + esc(id) + "' value='" +
        esc(typeof v === "string" ? v : "") + "' aria-label='" + esc(id) + "'>";
    }
    if (tipo === "selección" || tipo === "seleccion") {
      var ops = spec.opciones || [];
      var lista = Array.isArray(ops) ? ops : [];
      return "<select data-campo='" + esc(id) + "' aria-label='" + esc(id) + "'><option value=''>— elegí una opción —</option>" +
        lista.map(function (o) {
          return "<option value='" + esc(o) + "'" + (v === o ? " selected" : "") + ">" + esc(o) + "</option>";
        }).join("") + "</select>";
    }
    if (tipo === "código" || tipo === "codigo") return textoConContador(id, v, 0, true);
    return textoConContador(id, v, limitePalabras(bloque), false);
  }

  function tablaEditable(bloque, spec) {
    var t = tablaDe(bloque);
    if (!t) return "";
    var vals = valorDe(bloque.id) || {};
    var editables = spec.columnas_editables || [1];
    var cab = t.headers.map(function (h, c) {
      if (spec.encabezados_editables && spec.encabezados_editables.indexOf(c) >= 0) {
        var hid = (spec.ids_encabezado || [])[spec.encabezados_editables.indexOf(c)] || (bloque.id + ".h" + c);
        return "<th><input class='celda' type='text' data-campo='" + esc(hid) + "' value='" +
          esc(estado.respuestas[hid] || "") + "' placeholder='herramienta' aria-label='" + esc(hid) + "'></th>";
      }
      return "<th>" + enLinea(h) + "</th>";
    }).join("");
    var filas = t.filas.map(function (fila, r) {
      return "<tr>" + fila.map(function (c, col) {
        if (editables.indexOf(col) >= 0) {
          var clave = (r + 1) + "." + col;
          var val = vals[clave] || "";
          var esLarga = String(c).length > 24 || editables.length > 2;
          return "<td>" + (esLarga
            ? "<textarea class='celda' data-campo='" + esc(bloque.id) + "' data-clave='" + clave + "' aria-label='" +
              esc(bloque.id + " fila " + (r + 1)) + "'>" + esc(val) + "</textarea>"
            : "<input class='celda' type='text' data-campo='" + esc(bloque.id) + "' data-clave='" + clave +
              "' value='" + esc(val) + "' aria-label='" + esc(bloque.id + " fila " + (r + 1)) + "'>") + "</td>";
        }
        return "<td>" + enLinea(c) + "</td>";
      }).join("") + "</tr>";
    }).join("");
    return "<div class='tabla-scroll'><table class='tabla'><thead><tr>" + cab + "</tr></thead><tbody>" + filas + "</tbody></table></div>";
  }

  function tablaSelect(bloque) {
    var t = tablaDe(bloque);
    if (!t) return "";
    var vals = valorDe(bloque.id) || {};
    var spec = specDe(bloque) || {};
    var ops = spec.opciones || {};
    var filas = t.filas.map(function (fila) {
      var etiqueta = fila[0];
      var opciones = ops[etiqueta] || String(fila[1] || "").split("/").map(function (s) { return s.trim(); });
      var actual = (vals[etiqueta] || {}).opcion || "";
      var just = (vals[etiqueta] || {}).justificacion || "";
      return "<tr><td>" + enLinea(etiqueta) + "</td><td>" +
        "<select class='celda' data-campo='" + esc(bloque.id) + "' data-clave='" + esc(etiqueta) + "' data-sub='opcion' aria-label='" +
        esc(etiqueta) + "'>" +
        "<option value=''>—</option>" + opciones.map(function (o) {
          return "<option value='" + esc(o) + "'" + (actual === o ? " selected" : "") + ">" + esc(o) + "</option>";
        }).join("") + "</select></td>" +
        "<td><textarea class='celda' data-campo='" + esc(bloque.id) + "' data-clave='" + esc(etiqueta) +
        "' data-sub='justificacion' aria-label='Justificación de " + esc(etiqueta) + "'>" + esc(just) + "</textarea></td></tr>";
    }).join("");
    return "<div class='tabla-scroll'><table class='tabla'><thead><tr>" +
      t.headers.map(function (h) { return "<th>" + enLinea(h) + "</th>"; }).join("") +
      "</tr></thead><tbody>" + filas + "</tbody></table></div>";
  }

  function tablaB4(bloque, spec) {
    var t = bloque.tipo === "tabla" ? bloque : tablaDe(bloque);
    var vals = {};
    (spec.filas ? [] : []).forEach(function () {});
    var filas = (t ? t.filas : []).slice(0, spec.filas || 8).map(function (fila, k) {
      var n = k + 1;
      var idT = spec.id_tecnica.replace("{n}", n);
      var idJ = spec.id_justifica.replace("{n}", n);
      var vt = estado.respuestas[idT] || "";
      var vj = estado.respuestas[idJ] || "";
      return "<tr><td class='num'>" + n + "</td><td>" + enLinea(fila[1] || "") + "</td>" +
        "<td><select class='celda' data-campo='" + esc(idT) + "' aria-label='" + esc(idT) + "'>" +
        "<option value=''>— elegí —</option>" + (spec.opciones || []).map(function (o) {
          return "<option value='" + esc(o) + "'" + (vt === o ? " selected" : "") + ">" + esc(o) + "</option>";
        }).join("") + "</select></td>" +
        "<td><textarea class='celda' data-campo='" + esc(idJ) + "' aria-label='" + esc(idJ) + "'>" + esc(vj) + "</textarea>" +
        "<div class='campo-pie'><span class='contador' data-contador='" + esc(idJ) + "'>" + contadorTexto(vj, 35) + "</span></div></td></tr>";
    }).join("");
    return "<div class='tabla-scroll'><table class='tabla'><thead><tr><th>N.º</th><th>Función de Brújula</th>" +
      "<th>Técnica</th><th>Justificación y descarte (35 palabras)</th></tr></thead><tbody>" + filas + "</tbody></table></div>";
  }

  function codigoHuecos(bloque, spec) {
    var codigo = "";
    for (var i = 0; i < (bloque.cuerpo || []).length; i++) {
      if (bloque.cuerpo[i].tipo === "codigo") codigo = bloque.cuerpo[i].code;
    }
    return codigoConHuecos(codigo, spec.ids || []);
  }

  function codigoConHuecos(codigo, ids) {
    var html = esc(codigo);
    ids.forEach(function (id) {
      var patron = new RegExp("_{2,}\\s*" + id.replace(".", "\\.") + "\\s*_{2,}|_{2,}\\s*b" + id.split("b")[1] + "\\s*_{2,}", "g");
      var valor = estado.respuestas[id] || "";
      html = html.replace(patron, "<input class='hueco' type='text' data-campo='" + esc(id) + "' value='" +
        esc(valor) + "' size='14' aria-label='" + esc(id) + "'>");
    });
    // huecos sin id explícito: ____bN____
    html = html.replace(/_{2,}\s*(b\d+)\s*_{2,}/g, function (todo, b) {
      var id = "B7." + b;
      if (!ids.length) return todo;
      return "<input class='hueco' type='text' data-campo='" + esc(id) + "' value='" +
        esc(estado.respuestas[id] || "") + "' size='14' aria-label='" + esc(id) + "'>";
    });
    return "<pre class='codigo'><code>" + html + "</code></pre>";
  }

  function respuestasCortas(bloque, spec) {
    var ids = spec.ids || (bloque.cuerpo || []).filter(function (b) { return b.tipo === "item"; }).map(function (b) { return b.id; });
    var textos = {};
    (bloque.cuerpo || []).forEach(function (b) { if (b.tipo === "item") textos[b.id] = b.texto; });
    return "<div class='respuestas-cortas'>" + ids.map(function (id) {
      var v = estado.respuestas[id] || "";
      return "<div class='campo-fila' style='margin:.4rem 0'><label style='display:block;font-size:.82rem;color:var(--tinta-suave)'>" +
        "<span class='campo-id'>" + esc(id) + "</span> " + enLinea(textos[id] || "") + "</label>" +
        "<input type='text' class='campo-respuesta-corta' data-campo='" + esc(id) + "' value='" + esc(v) +
        "' aria-label='" + esc(id) + "'></div>";
    }).join("") + "</div>";
  }

  function codigoYTexto(bloque, spec) {
    var ids = spec.ids || [];
    var idCod = ids[0] || (bloque.id + ".1");
    var idTxt = ids[1] || (bloque.id + ".2");
    return "<div><div class='campo-pie' style='justify-content:flex-start'><span class='campo-id'>" + esc(idCod) + " · código</span></div>" +
      textoConContador(idCod, estado.respuestas[idCod], 0, true) +
      "<div class='campo-pie' style='justify-content:flex-start'><span class='campo-id'>" + esc(idTxt) + " · texto</span></div>" +
      textoConContador(idTxt, estado.respuestas[idTxt], 50, false) + "</div>";
  }

  function numeros(bloque, spec) {
    var ids = spec.ids || [];
    var etiquetas = spec.etiquetas || [];
    return "<div class='numeros-grid'>" + ids.map(function (id, k) {
      var v = estado.respuestas[id] || "";
      return "<div><label for='in-" + esc(id) + "'>" + esc(etiquetas[k] || id) + " <span class='campo-id'>" + esc(id) + "</span></label>" +
        "<input id='in-" + esc(id) + "' type='text' inputmode='decimal' data-campo='" + esc(id) + "' value='" + esc(v) +
        "' aria-label='" + esc(id) + "'></div>";
    }).join("") + "</div>";
  }

  function listaOrdenar(id, items, spec) {
    var actual = estado.respuestas[id];
    var rnd = azar(estado.intento + id);
    var orden = Array.isArray(actual) && actual.length ? actual : mezclar(items, rnd);
    return "<ol class='lista-ordenar' data-lista='" + esc(id) + "'>" + orden.map(function (it, k) {
      return "<li><span class='pos'>" + (k + 1) + "</span><span class='item-texto'>" + esc(it) + "</span>" +
        "<span><button type='button' data-mover='-1' data-lista='" + esc(id) + "' data-k='" + k + "' aria-label='Subir " + esc(it) + "'>↑</button> " +
        "<button type='button' data-mover='1' data-lista='" + esc(id) + "' data-k='" + k + "' aria-label='Bajar " + esc(it) + "'>↓</button></span>" +
        "<span></span></li>";
    }).join("") + "</ol>" +
      "<div class='campo-pie'><span>Ordená con ↑ y ↓. Se guarda apenas lo movés.</span></div>";
  }

  function ordenarConExclusion(bloque, spec) {
    var idOrden = (spec.ids || [])[0];
    var idCosto = (spec.ids || [])[1];
    var actual = estado.respuestas[idOrden];
    var estados = spec.estados || [];
    var rnd = azar(estado.intento + idOrden);
    var orden = Array.isArray(actual) && actual.length ? actual : mezclar(estados, rnd);
    var excluidos = estado.excluidos || {};
    var lista = orden.map(function (it, k) {
      var fuera = !!excluidos[idOrden + "|" + it];
      return "<li class='" + (fuera ? "excluido" : "") + "'><span class='pos'>" + (k + 1) + "</span>" +
        "<span class='item-texto'>" + esc(it) + "</span>" +
        "<span><button type='button' data-mover='-1' data-lista='" + esc(idOrden) + "' data-k='" + k + "' aria-label='Subir " + esc(it) + "'>↑</button> " +
        "<button type='button' data-mover='1' data-lista='" + esc(idOrden) + "' data-k='" + k + "' aria-label='Bajar " + esc(it) + "'>↓</button></span>" +
        "<span class='interruptor'><input type='checkbox' data-excluir='" + esc(idOrden) + "|" + esc(it) + "'" +
        (fuera ? "" : " checked") + " id='ex-" + esc(it) + "'> <label for='ex-" + esc(it) + "'>se expande</label></span></li>";
    }).join("");
    var costo = estado.respuestas[idCosto] || "";
    return "<ol class='lista-ordenar' data-lista='" + esc(idOrden) + "'>" + lista + "</ol>" +
      "<div class='campo-pie'><span>Ordená con ↑ y ↓ y destildá los estados que A* no expande.</span></div>" +
      "<div style='margin-top:.6rem'><label style='font-size:.82rem;color:var(--tinta-suave)' for='in-" + esc(idCosto) + "'>" +
      "<span class='campo-id'>" + esc(idCosto) + "</span> costo de la solución (en horas)</label>" +
      "<input id='in-" + esc(idCosto) + "' type='text' inputmode='decimal' data-campo='" + esc(idCosto) + "' value='" +
      esc(costo) + "' aria-label='" + esc(idCosto) + "'></div>";
  }

  /* ---------------------------------------------------------- pantallas */

  function pintar() {
    var cont = document.getElementById("pantalla");
    var p = pantallas[estado.pantalla] || pantallas[0];
    var html = "";
    if (p.tipo === "datos") html = vistaDatos();
    else if (p.tipo === "A") html = vistaA(p.i);
    else if (p.tipo === "B") html = vistaB(p.i);
    else if (p.tipo === "resumen") html = vistaResumen();
    else if (p.tipo === "correccion") html = vistaCorreccion();
    else if (p.tipo === "solucion") html = vistaSolucionario();
    else html = vistaComprobante();
    cont.innerHTML = html;
    conectar(cont);
    actualizarBarra();
    actualizarNavegacion();
    window.scrollTo(0, 0);
  }

  function vistaDatos() {
    var a = estado.alumno;
    return "<h2>Instrucciones</h2>" +
      "<div class='instrucciones'>" +
      md(EX.meta.intro || "") + md(EX.meta.intro2 || "") +
      "<ul><li><strong>Duración:</strong> " + CFG.duracion_min + " minutos. " +
      "Sugerencia: " + (CFG.sugerencia_tiempo ? CFG.sugerencia_tiempo.parte_a_min + " minutos para la Parte A y " +
        CFG.sugerencia_tiempo.parte_b_min + " para la Parte B" : "administrá el tiempo") + ".</li>" +
      "<li><strong>Parte A:</strong> " + EX.parteA.length + " preguntas de opción múltiple, " +
      fmtPuntos(CFG.parte_a.puntos_por_pregunta) +
      " cada una, " + (CFG.parte_a.descuento_por_error ? "con descuento por error" : "sin descuento por error") +
      ". Una sola respuesta correcta por pregunta.</li>" +
      "<li><strong>Parte B:</strong> un ejercicio integrador de " + EX.parteB.pasos.length + " pasos, " +
      fmtPuntos(CFG.puntos.parte_b) + ".</li>" +
      "<li><strong>Material permitido:</strong> " + esc(CFG.material_permitido) + ".</li>" +
      "<li><strong>Asistentes de IA durante el examen:</strong> " + (CFG.ia_permitida ? "permitidos" : "no permitidos") + ".</li>" +
      "<li><strong>Aprobación:</strong> " + CFG.aprobacion_pct + " % del total.</li></ul>" +
      "<p>El examen se guarda solo en este navegador mientras lo resolvés. Antes de entregar vas a ver el resumen de campos vacíos.</p>" +
      "</div>" +
      "<h2>Datos del alumno</h2>" +
      "<div class='datos'>" +
      "<div class='fila'>" +
      "<div><label for='d-nombre'>Apellido y nombre</label><input id='d-nombre' type='text' data-alumno='apellido_nombre' value='" + esc(a.apellido_nombre) + "' autocomplete='name'></div>" +
      "<div><label for='d-legajo'>Legajo</label><input id='d-legajo' type='text' data-alumno='legajo' value='" + esc(a.legajo) + "'></div>" +
      "<div><label for='d-comision'>Comisión</label><input id='d-comision' type='text' data-alumno='comision' value='" + esc(a.comision) + "'></div>" +
      "</div>" +
      (estado.inicio ? "<p class='aviso aviso-info'>El examen ya está en curso: el tiempo corre desde " + hora(estado.inicio) + ".</p>"
        : "<p class='aviso aviso-info'>Al tocar <strong>Comenzar</strong> arranca el reloj de " + CFG.duracion_min + " minutos.</p>") +
      "<div><button type='button' class='boton boton-primario' id='btn-comenzar'>" +
      (estado.inicio ? "Ir a la Parte A" : "Comenzar el examen") + "</button></div>" +
      "</div>";
  }

  function vistaA(i) {
    var p = EX.parteA[i];
    var orden = estado.orden[p.id];
    if (!orden) {
      var rnd = azar(estado.intento + p.id);
      orden = mezclar(p.opciones.map(function (o) { return o.id; }), rnd);
      estado.orden[p.id] = orden;
      guardar();
    }
    var elegida = estado.respuestas[p.id];
    var opciones = orden.map(function (idOpcion, k) {
      var op = p.opciones.filter(function (o) { return o.id === idOpcion; })[0] || { texto: "" };
      var letra = String.fromCharCode(65 + k);
      return "<label class='opcion" + (elegida === idOpcion ? " elegida" : "") + "'>" +
        "<input type='radio' name='preg-" + esc(p.id) + "' value='" + esc(idOpcion) + "' data-campo='" + esc(p.id) + "'" +
        (elegida === idOpcion ? " checked" : "") + ">" +
        "<span class='letra'>" + letra + ".</span><span class='texto'>" + enLinea(op.texto) + "</span></label>";
    }).join("");
    return "<div class='consigna'>" +
      "<span class='num-pregunta'>" + esc(p.id) + "</span>" +
      lineaMateria(p) +
      "<div class='enunciado'>" + md(p.enunciado) + "</div>" +
      "<div class='opciones'>" + opciones + "</div>" +
      "</div>" +
      "<div class='campo-pie'><span>" + (elegida ? "Respuesta registrada. Podés cambiarla." : "Sin responder todavía.") + "</span>" +
      "<span><button type='button' class='boton boton-chico boton-sutil' data-marcar='" + esc(p.id) + "'>" +
      (estado.marcas[p.id] ? "Quitar marca" : "Marcar para revisar") + "</button></span></div>";
  }

  function lineaMateria(p) {
    return "<span class='materia-linea'>Tema: <span class='dato'>" + enLinea(p.tema) + "</span> · Clase: <span class='dato'>" +
      enLinea(p.clase) + "</span>" + (p.extra ? " · " + enLinea(p.extra) : "") + "</span>";
  }

  function vistaB(i) {
    var paso = EX.parteB.pasos[i];
    var caso = EX.parteB.caso;
    var abierto = " open";
    var html = "<details class='caso'" + abierto + "><summary>Caso · " + esc(caso.titulo) + "</summary>" +
      caso.bloques.map(bloqueHtml).join("") + "</details>";
    html += "<h3><span class='paso-cabecera'><span>Paso " + esc(paso.id) + " · " + enLinea(paso.titulo) + "</span>" +
      "<span class='paso-puntos'>" + fmtPuntos(paso.puntos) + "</span></span></h3>" +
      "<span class='materia-linea'>Temas: <span class='dato'>" + enLinea(paso.temas) + "</span> · Clase: <span class='dato'>" +
      enLinea(paso.clase) + "</span>" + (paso.extra ? " · " + enLinea(paso.extra) : "") + "</span>";
    html += paso.bloques.map(function (b) { return bloqueHtml(b, paso.id); }).join("");
    return html;
  }

  function bloqueHtml(b, pasoId) {
    if (b.tipo === "parrafo") return md(b.md);
    if (b.tipo === "lista") return "<ul>" + b.items.map(function (i) { return "<li>" + enLinea(i) + "</li>"; }).join("") + "</ul>";
    if (b.tipo === "tabla") {
      var specPaso = EX.campos && pasoId ? EX.campos[pasoId] : null;
      if (specPaso && specPaso.render === "tabla_b4" && b.headers.indexOf("Técnica") >= 0) {
        return tablaB4(b, specPaso);
      }
      return tablaEstatica("| " + b.headers.join(" | ") + " |\n|" + b.headers.map(function () { return "---"; }).join("|") + "|\n" +
        b.filas.map(function (f) { return "| " + f.join(" | ") + " |"; }).join("\n"));
    }
    if (b.tipo === "codigo") {
      var huecos = (b.code.match(/_{2,}\s*b\d+\s*_{2,}/g) || []);
      if (huecos.length) {
        var ids = huecos.map(function (h) { return "B7." + h.replace(/_/g, "").trim(); });
        return codigoConHuecos(b.code, ids);
      }
      return "<pre class='codigo'><code>" + esc(b.code) + "</code></pre>";
    }
    if (b.tipo === "campo") {
      var contenido = widget(b);
      var extra = (b.cuerpo || []).filter(function (x) { return x.tipo === "tabla"; })
        .map(function (x) {
          return tablaEstatica("| " + x.headers.join(" | ") + " |\n|" + x.headers.map(function () { return "---"; }).join("|") + "|\n" +
            x.filas.map(function (f) { return "| " + f.join(" | ") + " |"; }).join("\n"));
        }).join("");
      var codigos = (b.cuerpo || []).filter(function (x) { return x.tipo === "codigo"; })
        .map(function (x) { return "<pre class='codigo'><code>" + esc(x.code) + "</code></pre>"; }).join("");
      return cajaCampo(b, contenido + extra + codigos);
    }
    if (b.tipo === "item") return "<div>" + enLinea(b.texto) + "</div>";
    return "";
  }

  function vistaResumen() {
    var faltanA = EX.parteA.filter(function (p) { return vacio(estado.respuestas[p.id]); });
    var faltanB = camposTodos.filter(function (id) {
      return id.indexOf("A") !== 0 && vacio(estado.respuestas[id]);
    });
    var marcadas = Object.keys(estado.marcas).filter(function (k) { return estado.marcas[k]; });
    var totalA = EX.parteA.length, okA = totalA - faltanA.length;
    var totalB = camposTodos.length - totalA, okB = totalB - faltanB.length;

    var html = "<h2>Resumen antes de entregar</h2>";
    html += "<div class='resumen-bloque'><p><strong>Alumno:</strong> " + (esc(estado.alumno.apellido_nombre) || "<em>sin completar</em>") +
      " · Legajo " + (esc(estado.alumno.legajo) || "<em>—</em>") + " · Comisión " + (esc(estado.alumno.comision) || "<em>—</em>") + "</p>" +
      "<p><strong>Parte A:</strong> " + okA + " de " + totalA + " respondidas. " +
      "<strong>Parte B:</strong> " + okB + " de " + totalB + " campos con respuesta.</p></div>";

    if (faltanA.length || faltanB.length) {
      html += "<div class='aviso aviso-error'><strong>Quedan " + (faltanA.length + faltanB.length) +
        " campos sin responder.</strong> Podés entregar igual, pero revisá si no es un olvido.</div>";
    } else {
      html += "<div class='aviso aviso-info'>No quedan campos vacíos.</div>";
    }
    if (!estado.alumno.apellido_nombre || !estado.alumno.legajo) {
      html += "<div class='aviso aviso-error'>Falta el apellido y nombre o el legajo: sin esos datos la entrega no se puede identificar.</div>";
    }

    html += "<div class='resumen-bloque'><h3>Parte A</h3><ul class='resumen-lista'>" +
      EX.parteA.map(function (p) {
        var v = estado.respuestas[p.id];
        return "<li><span class='marca " + (v ? "ok" : "vacio") + "'>" + (v ? "✓" : "○") + "</span>" +
          "<a href='#' data-ir='" + campoInfo[p.id].pantalla + "'>" + p.id + " · " + enLinea(p.tema.slice(0, 70)) + "</a>" +
          (estado.marcas[p.id] ? " <span class='marca flags'>⚑</span>" : "") + "</li>";
      }).join("") + "</ul></div>";

    html += "<div class='resumen-bloque'><h3>Parte B</h3>" + EX.parteB.pasos.map(function (paso) {
      var ids = camposTodos.filter(function (id) { return campoInfo[id].paso === paso.id; });
      var faltan = ids.filter(function (id) { return vacio(estado.respuestas[id]); });
      return "<div style='margin:.7rem 0'><p><strong>Paso " + esc(paso.id) + " · " + enLinea(paso.titulo) + "</strong> " +
        (faltan.length ? "<span class='marca vacio'>○</span> faltan " + faltan.length + " de " + ids.length
          : "<span class='marca ok'>✓</span> completo (" + ids.length + " campos)") + "</p>" +
        (faltan.length ? "<ul class='resumen-lista'>" + faltan.slice(0, 12).map(function (id) {
          return "<li><span class='marca vacio'>○</span><a href='#' data-ir='" + campoInfo[id].pantalla + "'>" + esc(campoInfo[id].etiqueta) + "</a></li>";
        }).join("") + "</ul>" : "") + "</div>";
    }).join("") + "</div>";

    if (marcadas.length) {
      html += "<div class='resumen-bloque'><h3>Marcadas para revisar</h3><ul class='resumen-lista'>" +
        marcadas.map(function (id) {
          return "<li><span class='marca flags'>⚑</span><a href='#' data-ir='" + campoInfo[id].pantalla + "'>" + esc(id) + "</a></li>";
        }).join("") + "</ul></div>";
    }

    html += "<div class='resumen-bloque'><h3>Entregar</h3>" +
      "<p>Al entregar se descarga un archivo <code>.json</code> con tus respuestas y se muestra un comprobante. " +
      "Enviá ese archivo por el medio que indique la cátedra. La corrección no se muestra en este navegador.</p>" +
      "<button type='button' class='boton boton-primario' id='btn-entregar'" +
      ((estado.alumno.apellido_nombre && estado.alumno.legajo) ? "" : " disabled") + ">Cerrar y entregar el examen</button></div>";
    return html;
  }

  function vistaComprobante() {
    var a = estado.alumno;
    return "<h2>Comprobante de entrega</h2>" +
      "<div class='comprobante'>" +
      "<p class='codigo-comprobante'>" + esc(estado.comprobante) + "</p>" +
      "<dl>" +
      "<dt>Alumno</dt><dd>" + esc(a.apellido_nombre) + "</dd>" +
      "<dt>Legajo</dt><dd>" + esc(a.legajo) + "</dd>" +
      "<dt>Comisión</dt><dd>" + esc(a.comision || "—") + "</dd>" +
      "<dt>Examen</dt><dd>" + esc(EX.meta.titulo) + "</dd>" +
      "<dt>Inicio</dt><dd>" + (estado.inicio ? new Date(estado.inicio).toLocaleString("es-AR") : "—") + "</dd>" +
      "<dt>Entrega</dt><dd>" + (estado.fin ? new Date(estado.fin).toLocaleString("es-AR") : "—") + "</dd>" +
      "<dt>Intentos</dt><dd>1 (no se duplica al reintentar)</dd>" +
      "</dl></div>" +
      "<p>Descargá el archivo de entrega y enviáselo al docente. Guardá este comprobante: identifica tu intento.</p>" +
      "<p class='no-imprimir'><button type='button' class='boton' id='btn-descargar'>Descargar la entrega (.json)</button> " +
      "<button type='button' class='boton' id='btn-copiar'>Copiar el JSON</button> " +
      "<button type='button' class='boton' onclick='window.print()'>Imprimir el comprobante</button></p>";
  }

  /* ---------------------------------------------------------- interacción */

  function conectar(raiz) {
    raiz.querySelectorAll("[data-alumno]").forEach(function (inp) {
      inp.addEventListener("input", function () {
        estado.alumno[inp.getAttribute("data-alumno")] = inp.value;
        guardar();
      });
    });

    var comenzar = raiz.querySelector("#btn-comenzar");
    if (comenzar) comenzar.addEventListener("click", function () {
      if (!estado.alumno.apellido_nombre.trim() || !estado.alumno.legajo.trim()) {
        avisar("Completá apellido y nombre, y legajo, antes de comenzar.");
        return;
      }
      if (!estado.inicio) estado.inicio = Date.now();
      guardar(true);
      ir(1);
    });

    var entregar = raiz.querySelector("#btn-entregar");
    if (entregar) entregar.addEventListener("click", function () {
      if (!confirm("¿Cerrar y entregar el examen? Después no vas a poder seguir respondiendo.")) return;
      entregarExamen(false);
    });

    var descargar = raiz.querySelector("#btn-descargar");
    if (descargar) descargar.addEventListener("click", function () { descargarEntrega(); });
    var copiar = raiz.querySelector("#btn-copiar");
    if (copiar) copiar.addEventListener("click", function () {
      var txt = JSON.stringify(entrega(), null, 2);
      navigator.clipboard.writeText(txt).then(function () { avisar("JSON copiado al portapapeles."); },
        function () { avisar("No se pudo copiar: usá la descarga."); });
    });

    raiz.querySelectorAll("[data-ir]").forEach(function (a) {
      a.addEventListener("click", function (ev) {
        ev.preventDefault();
        ir(parseInt(a.getAttribute("data-ir"), 10));
      });
    });

    var btnCompleta = raiz.querySelector("#btn-correccion-completa");
    if (btnCompleta) btnCompleta.addEventListener("click", abrirCorreccionCompleta);
    var btnIrCorr = raiz.querySelector("#btn-ir-correccion");
    if (btnIrCorr) btnIrCorr.addEventListener("click", function () {
      if (payload) {
        if (pantallaCorreccion < 0) { pantallas.push({ tipo: "correccion" }); pantallaCorreccion = pantallas.length - 1; }
        ir(pantallaCorreccion);
      } else { abrirDialogoClave("corregir"); }
    });
    var btnIrSol = raiz.querySelector("#btn-ir-solucion");
    if (btnIrSol) btnIrSol.addEventListener("click", function () {
      if (payload) {
        if (pantallaSolucion < 0) { pantallas.push({ tipo: "solucion" }); pantallaSolucion = pantallas.length - 1; }
        ir(pantallaSolucion);
      } else { abrirDialogoClave("solucionario"); }
    });
    var btnVolver = raiz.querySelector("#btn-volver-examen");
    if (btnVolver) btnVolver.addEventListener("click", function () {
      ir(estado.entregado ? pantallaComprobante : pantallaResumen);
    });

    raiz.querySelectorAll("[data-marcar]").forEach(function (b) {
      b.addEventListener("click", function () {
        var id = b.getAttribute("data-marcar");
        estado.marcas[id] = !estado.marcas[id];
        guardar();
        pintar();
      });
    });

    raiz.querySelectorAll("[data-mover]").forEach(function (b) {
      b.addEventListener("click", function () {
        var idLista = b.getAttribute("data-lista");
        var k = parseInt(b.getAttribute("data-k"), 10);
        var dir = parseInt(b.getAttribute("data-mover"), 10);
        var lista = ordenActual(idLista);
        var j = k + dir;
        if (j < 0 || j >= lista.length) return;
        var t = lista[k]; lista[k] = lista[j]; lista[j] = t;
        estado.respuestas[idLista] = lista;
        guardar();
        pintar();
        var foco = document.querySelector("[data-lista='" + idLista + "']");
        if (foco) foco.focus();
      });
    });

    raiz.querySelectorAll("[data-excluir]").forEach(function (c) {
      c.addEventListener("change", function () {
        var partes = c.getAttribute("data-excluir").split("|");
        estado.excluidos = estado.excluidos || {};
        estado.excluidos[partes[0] + "|" + partes[1]] = !c.checked;
        var lista = ordenActual(partes[0]).filter(function (x) {
          return !estado.excluidos[partes[0] + "|" + x];
        });
        estado.respuestas[partes[0]] = lista;
        guardar();
        pintar();
      });
    });

    raiz.querySelectorAll("[data-campo]").forEach(function (inp) {
      var evento = (inp.tagName === "SELECT" || inp.type === "radio" || inp.type === "checkbox") ? "change" : "input";
      inp.addEventListener(evento, function () {
        var id = inp.getAttribute("data-campo");
        var clave = inp.getAttribute("data-clave");
        var sub = inp.getAttribute("data-sub");
        if (inp.type === "radio") {
          estado.respuestas[id] = inp.value;
        } else if (clave && sub) {
          var obj = estado.respuestas[id] || {};
          var fila = obj[clave] || {};
          fila[sub] = inp.value;
          obj[clave] = fila;
          estado.respuestas[id] = obj;
        } else if (clave) {
          var o = estado.respuestas[id] || {};
          o[clave] = inp.value;
          estado.respuestas[id] = o;
        } else {
          estado.respuestas[id] = inp.value;
        }
        estado.tocados[id] = true;
        guardar();
        // Un mismo campo puede aparecer en varios lugares (por ejemplo B7.b2, que se repite en el código):
        // se sincronizan para que lleven la misma respuesta.
        var hermanos = document.querySelectorAll("[data-campo='" + id + "']:not([data-clave])");
        if (hermanos.length > 1) {
          Array.prototype.forEach.call(hermanos, function (otro) {
            if (otro !== inp && otro.value !== inp.value) otro.value = inp.value;
          });
        }
        var cont = document.querySelector("[data-contador='" + id + "']");
        if (cont) cont.innerHTML = contadorTexto(inp.value, limiteDe(id));
        if (inp.type === "radio") {
          var cont2 = document.querySelector("[data-bloque='" + id + "']");
          if (cont2) {
            cont2.querySelectorAll(".opcion").forEach(function (l) {
              l.classList.toggle("elegida", l.querySelector("input").checked);
            });
          }
        }
        actualizarBarra();
      });
    });
  }

  function limiteDe(id) {
    for (var i = 0; i < EX.parteB.pasos.length; i++) {
      var p = EX.parteB.pasos[i];
      for (var j = 0; j < p.bloques.length; j++) {
        var b = p.bloques[j];
        if (b.tipo === "campo" && b.id === id) return limitePalabras(b);
      }
    }
    return 0;
  }

  function ordenActual(idLista) {
    var v = estado.respuestas[idLista];
    if (Array.isArray(v) && v.length) return v.slice();
    var el = document.querySelector("[data-lista='" + idLista + "']");
    if (el) return Array.prototype.map.call(el.querySelectorAll(".item-texto"), function (s) { return s.textContent; });
    return [];
  }

  /* ---------------------------------------------------------- navegación */

  function ir(n) {
    if (n < 0 || n >= pantallas.length) return;
    if (estado.entregado && n !== pantallaComprobante && n !== pantallaCorreccion && n !== pantallaSolucion) {
      avisar("El examen ya fue entregado.");
      return;
    }
    estado.pantalla = n;
    guardar();
    pintar();
  }

  function actualizarNavegacion() {
    var p = pantallas[estado.pantalla];
    document.getElementById("btn-anterior").disabled = estado.pantalla === 0;
    document.getElementById("btn-siguiente").disabled = estado.pantalla >= pantallas.length - 1 ||
      estado.entregado || p.tipo === "correccion" || p.tipo === "solucion";
    var medio = document.getElementById("navegacion-medio");
    if (p.tipo === "datos") medio.textContent = "Datos del alumno";
    else if (p.tipo === "A") medio.textContent = "Parte A · pregunta " + (p.i + 1) + " de " + EX.parteA.length;
    else if (p.tipo === "B") medio.textContent = "Parte B · paso " + EX.parteB.pasos[p.i].id + " (" + (p.i + 1) + " de " + EX.parteB.pasos.length + ")";
    else if (p.tipo === "resumen") medio.textContent = "Resumen y entrega";
    else if (p.tipo === "correccion") medio.textContent = "Corrección del intento (clave docente)";
    else if (p.tipo === "solucion") medio.textContent = "Ejercicios resueltos (clave docente)";
    else medio.textContent = "Comprobante";
  }

  function actualizarBarra() {
    var total = camposTodos.length;
    var ok = camposTodos.filter(function (id) { return !vacio(estado.respuestas[id]); }).length;
    document.getElementById("avance-valor").textContent = ok + "/" + total;
    document.getElementById("progreso-barra").style.width = (total ? (ok / total * 100) : 0) + "%";
    actualizarReloj();
  }

  function actualizarReloj() {
    var el = document.getElementById("reloj-valor");
    if (!el) return;
    if (!estado.inicio) { el.textContent = CFG.duracion_min + ":00"; el.classList.remove("urgente"); return; }
    var restante = CFG.duracion_min * 60000 - (Date.now() - estado.inicio);
    if (restante < 0) restante = 0;
    var min = Math.floor(restante / 60000), seg = Math.floor((restante % 60000) / 1000);
    el.textContent = String(min).padStart(2, "0") + ":" + String(seg).padStart(2, "0");
    el.classList.toggle("urgente", restante <= 10 * 60000);
    if (restante <= 0 && !estado.entregado) entregarExamen(true);
  }

  /* ---------------------------------------------------------- índice */

  function abrirIndice() {
    var lista = document.getElementById("indice-lista");
    var html = "<div class='indice-grupo'>Datos</div>" +
      filaIndice(0, "Datos del alumno", "");
    html += "<div class='indice-grupo'>Parte A · opción múltiple</div>";
    EX.parteA.forEach(function (p, i) {
      html += filaIndice(i + 1, p.id + " · " + p.tema, estado.respuestas[p.id] ? "✓" : "○", estado.marcas[p.id]);
    });
    html += "<div class='indice-grupo'>Parte B · ejercicio integrador</div>";
    EX.parteB.pasos.forEach(function (p, i) {
      var ids = camposTodos.filter(function (id) { return campoInfo[id].paso === p.id; });
      var faltan = ids.filter(function (id) { return vacio(estado.respuestas[id]); }).length;
      html += filaIndice(1 + EX.parteA.length + i, "Paso " + p.id + " · " + p.titulo,
        faltan ? "○ " + faltan : "✓", false, fmtPuntos(p.puntos));
    });
    html += "<div class='indice-grupo'>Cierre</div>" + filaIndice(pantallaResumen, "Resumen y entrega", "");
    lista.innerHTML = html;
    lista.querySelectorAll("[data-indice]").forEach(function (b) {
      b.addEventListener("click", function () {
        cerrarIndice();
        ir(parseInt(b.getAttribute("data-indice"), 10));
      });
    });
    document.getElementById("dialogo-indice").hidden = false;
    var primero = lista.querySelector("[data-indice]");
    if (primero) primero.focus();
  }

  function filaIndice(n, etiqueta, marca, marcada, puntos) {
    return "<button type='button' class='indice-fila" + (estado.pantalla === n ? " actual" : "") + "' data-indice='" + n + "'>" +
      "<span class='marca'>" + (marca || "·") + "</span>" +
      "<span>" + enLinea(etiqueta) + (marcada ? " <span class='marca flags'>⚑</span>" : "") + "</span>" +
      "<span class='puntos'>" + (puntos || "") + "</span></button>";
  }

  function cerrarIndice() { document.getElementById("dialogo-indice").hidden = true; }

  /* ---------------------------------------------------------- entrega */

  function entrega() {
    var respuestas = {};
    // Se entrega todo lo respondido, tal como está guardado: los campos simples como texto y
    // las tablas como objeto ({"fila.columna": valor}), que es lo que espera la corrección.
    Object.keys(estado.respuestas).forEach(function (id) {
      if (!vacio(estado.respuestas[id])) respuestas[id] = estado.respuestas[id];
    });
    return {
      formato: "uai-examen-entrega/1",
      examen: EX.meta.id,
      version_clave: CFG.version_clave || "",
      intento: estado.intento,
      alumno: estado.alumno,
      inicio: estado.inicio ? new Date(estado.inicio).toISOString() : null,
      fin: estado.fin ? new Date(estado.fin).toISOString() : null,
      duracion_min: CFG.duracion_min,
      auto_entrega: !!estado.auto_entrega,
      comprobante: estado.comprobante,
      respuestas: respuestas,
      resumen: {
        parte_a_respondidas: EX.parteA.filter(function (p) { return !vacio(respuestas[p.id]); }).length,
        campos_respondidos: Object.keys(respuestas).length,
        campos_totales: camposTodos.length
      }
    };
  }

  function entregarExamen(automatico) {
    if (estado.entregado) return;
    estado.fin = Date.now();
    estado.auto_entrega = !!automatico;
    estado.comprobante = "IA1-" + clave32(estado.intento + JSON.stringify(estado.respuestas)).slice(0, 4) + "-" +
      clave32(JSON.stringify(estado.alumno) + estado.intento).slice(4, 8);
    estado.entregado = true;
    guardar(true);
    descargarEntrega();
    ir(pantallaComprobante);
    if (automatico) avisar("Se agotó el tiempo: el examen se entregó automáticamente.");
  }

  function descargarEntrega() {
    var datos = JSON.stringify(entrega(), null, 2);
    var blob = new Blob([datos], { type: "application/json" });
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url;
    a.download = "entrega-" + (estado.alumno.legajo || "sin-legajo") + "-" + estado.intento + ".json";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 2000);
  }

  function avisar(texto) {
    var el = document.getElementById("aviso-flotante");
    if (!el) return;
    el.textContent = texto;
    el.classList.add("visible");
    clearTimeout(el._t);
    el._t = setTimeout(function () { el.classList.remove("visible"); }, 4200);
  }

  /* ---------------------------------------------------------- corrección con clave docente */

  var payload = null;              // bloque docente descifrado (sólo en memoria)
  var claveUsada = "";
  var pantallaCorreccion = -1;
  var pantallaSolucion = -1;
  var accionClave = "corregir";    // "corregir" o "solucionario"

  function b64aBytes(b64) {
    var bin = atob(b64), arr = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
    return arr;
  }

  function sinAcentos(s) {
    return String(s == null ? "" : s).normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  }

  function norm(s) {
    return sinAcentos(s).toLowerCase().replace(/["'`´”“«»]/g, "").replace(/\s+/g, " ").trim();
  }

  function aNumero(s) {
    var t = String(s == null ? "" : s).replace(/\s|%/g, "");
    if (!t) return null;
    if (/^-?\d{1,3}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, "");
    else t = t.replace(",", ".");
    var n = parseFloat(t);
    return isNaN(n) ? null : n;
  }

  function descifrar(clave) {
    return fetch("correccion-cifrada.json").then(function (r) { return r.json(); }).then(function (blob) {
      var enc = new TextEncoder();
      return crypto.subtle.importKey("raw", enc.encode(clave), "PBKDF2", false, ["deriveKey"])
        .then(function (base) {
          return crypto.subtle.deriveKey(
            { name: "PBKDF2", salt: b64aBytes(blob.kdf.salt), iterations: blob.kdf.iteraciones, hash: "SHA-256" },
            base, { name: "AES-GCM", length: 256 }, false, ["decrypt"]);
        })
        .then(function (k) {
          // WebCrypto espera el tag de autenticación al final del criptograma.
          var ct = b64aBytes(blob.datos), tag = b64aBytes(blob.cifrado.tag);
          var juntos = new Uint8Array(ct.length + tag.length);
          juntos.set(ct, 0);
          juntos.set(tag, ct.length);
          return crypto.subtle.decrypt(
            { name: "AES-GCM", iv: b64aBytes(blob.cifrado.iv), tagLength: 128 }, k, juntos);
        })
        .then(function (buf) { return JSON.parse(new TextDecoder().decode(buf)); });
    });
  }

  function coincideAuto(spec, valor) {
    if (vacio(valor)) return false;
    if (spec.acepta) {
      return spec.acepta.some(function (a) { return norm(a) === norm(valor); });
    }
    if (spec.numero !== undefined) return aNumero(valor) === spec.numero;
    if (spec.valores) {
      return spec.valores.some(function (v) {
        if (typeof v === "number") return aNumero(valor) === v;
        var txt = String(v);
        if (txt.endsWith("%")) {
          var pct = parseFloat(txt);
          var n = aNumero(valor);
          return n !== null && (Math.abs(n - pct) < 1e-9 || Math.abs(n * 100 - pct) < 1e-9);
        }
        return norm(v) === norm(valor);
      });
    }
    if (spec.orden) {
      var arr = Array.isArray(valor) ? valor
        : String(valor).split(/[;,]/).map(function (s) { return s.trim(); }).filter(Boolean);
      if (arr.length !== spec.orden.length) return false;
      return spec.orden.every(function (x, i) { return norm(x) === norm(arr[i]); });
    }
    if (spec.conjunto) {
      var partes = (Array.isArray(valor) ? valor : String(valor).split(/[;,\n]/)).map(norm).filter(Boolean);
      var esp = spec.conjunto.map(norm);
      return esp.length === partes.length && esp.every(function (x) { return partes.indexOf(x) >= 0; });
    }
    return false;
  }

  function corregir() {
    var r = estado.respuestas;
    var claveA = (payload.parte_a || {}).clave || {};
    var porPregunta = Number((payload.parte_a || {}).puntos_por_pregunta) || 2;
    var parteA = EX.parteA.map(function (p) {
      var correcta = claveA[p.id] || "";
      var dada = String(r[p.id] || "");
      var letraDada = dada.split("-").pop();
      return {
        id: p.id, tema: p.tema, clase: p.clase,
        dada: dada, letraDada: letraDada, correcta: correcta,
        ok: !!correcta && letraDada === correcta,
        fundamento: (payload.fundamentos || {})[p.id] || null
      };
    });
    var autoB = [];
    Object.keys(payload.parte_b_automatica || {}).forEach(function (id) {
      var spec = payload.parte_b_automatica[id];
      autoB.push({
        id: id, puntos: spec.puntos,
        valor: r[id], ok: coincideAuto(spec, r[id]),
        esperado: spec.acepta ? spec.acepta.join(" / ")
          : (spec.numero !== undefined ? String(spec.numero)
            : (spec.valores ? spec.valores.join(" / ")
              : (spec.orden ? spec.orden.join(" → ") : (spec.conjunto ? spec.conjunto.join(", ") : ""))))
      });
    });
    var acA = parteA.filter(function (p) { return p.ok; }).length;
    var ptA = Math.round(acA * porPregunta * 100) / 100;
    var acB = autoB.filter(function (x) { return x.ok; }).length;
    var ptB = Math.round(autoB.reduce(function (s, x) { return s + (x.ok ? x.puntos : 0); }, 0) * 100) / 100;
    return { parteA: parteA, autoB: autoB, ptA: ptA, ptB: ptB, total: Math.round((ptA + ptB) * 100) / 100 };
  }

  function vistaCorreccion() {
    var c = corregir();
    var html = "<h2>Corrección del intento</h2>";
    html += "<div class='resumen-bloque'><p><strong>Alumno:</strong> " + (esc(estado.alumno.apellido_nombre) || "—") +
      " · Legajo " + (esc(estado.alumno.legajo) || "—") + " · Comisión " + (esc(estado.alumno.comision) || "—") +
      (estado.comprobante ? " · Comprobante " + esc(estado.comprobante) : "") + "</p>";
    html += "<p class='aviso aviso-info'>Esta corrección cubre los <strong>" + fmtPuntos(CFG.puntos.automatico) +
      " automáticos</strong> (Parte A y los campos automáticos de la Parte B). Los <strong>" +
      fmtPuntos(CFG.puntos.docente) + " restantes</strong> los puntúa el docente con la rúbrica en la " +
      "herramienta de corrección.</p>";
    html += "<p><strong>Parte A:</strong> " + c.parteA.filter(function (p) { return p.ok; }).length + " de " + c.parteA.length +
      " correctas → <strong>" + fmtPuntos(c.ptA) + "</strong> de " + fmtPuntos(EX.config.puntos.parte_a) + ".<br>" +
      "<strong>Parte B automática:</strong> " + c.autoB.filter(function (x) { return x.ok; }).length + " de " + c.autoB.length +
      " correctas → <strong>" + fmtPuntos(c.ptB) + "</strong> de " + fmtPuntos(autoB()) + ".<br>" +
      "<strong>Automático:</strong> <span style='font-size:1.15em'><strong>" + fmtPuntos(c.total) + "</strong> de " +
      fmtPuntos(EX.config.puntos.automatico) + "</span></p></div>";

    html += "<div class='resumen-bloque'><h3>Parte A · detalle</h3><div class='tabla-scroll'><table class='tabla'>" +
      "<thead><tr><th>#</th><th>Tema · Clase</th><th>Respuesta del alumno</th><th>Correcta</th><th>Resultado</th>" +
      "<th>Fundamento</th></tr></thead><tbody>" +
      c.parteA.map(function (p) {
        return "<tr><td>" + esc(p.id) + "</td><td>" + enLinea(p.tema) + " · <em>" + esc(p.clase) + "</em></td>" +
          "<td>" + (p.letraDada ? esc(p.letraDada) : "<em>en blanco</em>") + "</td><td>" + esc(p.correcta) + "</td>" +
          "<td>" + (p.ok ? "✓ 2" : "✗ 0") + "</td>" +
          "<td>" + (p.fundamento ? enLinea(p.fundamento.fundamento) + " <em>(" + esc(p.fundamento.fuente) + ")</em>" : "") + "</td></tr>";
      }).join("") + "</tbody></table></div></div>";

    html += "<div class='resumen-bloque'><h3>Parte B · campos automáticos</h3><div class='tabla-scroll'><table class='tabla'>" +
      "<thead><tr><th>Campo</th><th>Respuesta del alumno</th><th>Esperado</th><th>Puntos</th></tr></thead><tbody>" +
      c.autoB.map(function (x) {
        var val = typeof x.valor === "object" && x.valor !== null ? JSON.stringify(x.valor) : String(x.valor == null ? "" : x.valor);
        return "<tr><td class='campo-id'>" + esc(x.id) + "</td><td>" + (val ? esc(val) : "<em>en blanco</em>") + "</td>" +
          "<td>" + esc(x.esperado) + "</td><td>" + (x.ok ? "✓ " + String(x.puntos).replace(".", ",") : "✗ 0") + "</td></tr>";
      }).join("") + "</tbody></table></div></div>";

    html += "<div class='resumen-bloque no-imprimir'><p><button type='button' class='boton boton-primario' id='btn-correccion-completa'>" +
      "Abrir la corrección completa (rúbrica, puntajes y nota)</button> " +
      "<button type='button' class='boton' id='btn-ir-solucion'>Ver los ejercicios resueltos</button> " +
      "<button type='button' class='boton' id='btn-volver-examen'>Volver al examen</button></p>" +
      "<p style='font-size:.85rem;color:var(--tinta-suave)'>La corrección completa abre la herramienta docente " +
      "con este intento ya cargado: ahí puntuás los " + fmtPuntos(CFG.puntos.docente) + " restantes, ves el total " +
      "sobre 100 y la nota.</p></div>";
    return html;
  }

  /** Puntos automáticos que aporta la Parte B (los de sus campos corregidos solos). */
  function autoB() {
    return Math.round((CFG.puntos.automatico - CFG.puntos.parte_a) * 100) / 100;
  }

  /** Parte la rúbrica en secciones por paso ("### B2 (7)" …). */
  function rubricaPorPaso() {
    var secciones = {};
    if (!payload || !payload.rubrica) return secciones;
    payload.rubrica.split(/\n(?=###\s*B\d)/).forEach(function (trozo) {
      var m = trozo.match(/^###\s*(B\d)/);
      if (m) secciones[m[1]] = trozo.replace(/^###\s*B\d[^\n]*\n?/, "").trim();
    });
    return secciones;
  }

  function valorEsperado(spec) {
    if (spec.acepta) return spec.acepta.join(" / ");
    if (spec.numero !== undefined) return String(spec.numero);
    if (spec.valores) return spec.valores.join(" / ");
    if (spec.orden) return spec.orden.join(" → ");
    if (spec.conjunto) return spec.conjunto.join(", ");
    return "";
  }

  function vistaSolucionario() {
    var rub = rubricaPorPaso();
    var html = "<h2>Ejercicios resueltos</h2>";
    html += "<p class='aviso aviso-error'>Material docente: respuestas correctas, fundamentos y rúbrica. " +
      "No lo compartas con los alumnos.</p>";

    html += "<div class='resumen-bloque'><h3>Parte A · respuestas y fundamentos</h3>" +
      "<div class='tabla-scroll'><table class='tabla'>" +
      "<thead><tr><th>#</th><th>Tema · Clase</th><th>Respuesta correcta</th><th>Fundamento</th><th>Fuente</th></tr></thead><tbody>" +
      EX.parteA.map(function (p) {
        var letra = (payload.parte_a.clave || {})[p.id] || "";
        var op = p.opciones.filter(function (o) { return o.id === p.id + "-" + letra; })[0];
        var f = (payload.fundamentos || {})[p.id] || {};
        return "<tr><td>" + esc(p.id) + "</td><td>" + enLinea(p.tema) + " · <em>" + esc(p.clase) + "</em></td>" +
          "<td><strong>" + esc(letra) + "</strong>. " + (op ? enLinea(op.texto) : "") + "</td>" +
          "<td>" + enLinea(f.fundamento || "") + "</td><td><em>" + esc(f.fuente || "") + "</em></td></tr>";
      }).join("") + "</tbody></table></div></div>";

    html += "<div class='resumen-bloque'><h3>Parte B · respuestas esperadas y rúbrica</h3>";
    EX.parteB.pasos.forEach(function (paso) {
      html += "<h4>Paso " + esc(paso.id) + " · " + enLinea(paso.titulo) + " · " + fmtPuntos(paso.puntos) + "</h4>";
      var auto = Object.keys(payload.parte_b_automatica || {}).filter(function (id) {
        return id.indexOf(paso.id + ".") === 0;
      });
      if (auto.length) {
        html += "<div class='tabla-scroll'><table class='tabla'><thead><tr><th>Campo</th>" +
          "<th>Respuesta esperada</th><th>Puntos</th></tr></thead><tbody>" +
          auto.map(function (id) {
            var s = payload.parte_b_automatica[id];
            return "<tr><td class='campo-id'>" + esc(id) + "</td><td>" + esc(valorEsperado(s)) + "</td><td>" +
              String(s.puntos).replace(".", ",") + "</td></tr>";
          }).join("") + "</tbody></table></div>";
      }
      if (rub[paso.id]) {
        html += "<div class='rubrica-paso'>" + md(rub[paso.id]) + "</div>";
      } else {
        html += "<p class='aviso'>Este paso no tiene rúbrica en el bloque docente.</p>";
      }
    });
    html += "</div>";

    html += "<div class='resumen-bloque no-imprimir'><p>" +
      "<button type='button' class='boton' id='btn-volver-examen'>Volver al examen</button> " +
      "<button type='button' class='boton' onclick='window.print()'>Imprimir / PDF</button> " +
      "<button type='button' class='boton' id='btn-ir-correccion'>Corregir un intento</button></p></div>";
    return html;
  }

  function abrirCorreccionCompleta() {
    try {
      localStorage.setItem("correccion:entrega", JSON.stringify(entrega()));
      sessionStorage.setItem("correccion:clave", claveUsada);
    } catch (e) {}
    location.href = "correccion.html";
  }

  function abrirDialogoClave(accion) {
    accionClave = accion === "solucionario" ? "solucionario" : "corregir";
    var d = document.getElementById("dialogo-clave");
    var esSolucion = accionClave === "solucionario";
    document.getElementById("dialogo-clave-titulo").textContent =
      esSolucion ? "Ejercicios resueltos" : "Corregir el examen";
    document.getElementById("dialogo-clave-texto").textContent = esSolucion
      ? "Las respuestas correctas, los fundamentos y la rúbrica los habilita el profesor con su clave docente."
      : "La corrección la habilita el profesor con su clave docente.";
    document.getElementById("btn-aceptar-clave").textContent = esSolucion ? "Ver resueltos" : "Corregir";
    document.getElementById("clave-error").classList.add("oculto");
    document.getElementById("clave-espera").classList.add("oculto");
    d.hidden = false;
    document.getElementById("clave-docente").focus();
  }

  function cerrarDialogoClave() {
    document.getElementById("dialogo-clave").hidden = true;
    document.getElementById("clave-docente").value = "";
  }

  function aceptarClave() {
    var clave = document.getElementById("clave-docente").value;
    if (!clave) return;
    var err = document.getElementById("clave-error");
    var espera = document.getElementById("clave-espera");
    err.classList.add("oculto");
    espera.classList.remove("oculto");
    descifrar(clave).then(function (p) {
      payload = p;
      claveUsada = clave;
      espera.classList.add("oculto");
      cerrarDialogoClave();
      if (accionClave === "solucionario") {
        if (pantallaSolucion < 0) {
          pantallas.push({ tipo: "solucion" });
          pantallaSolucion = pantallas.length - 1;
        }
        ir(pantallaSolucion);
      } else {
        if (pantallaCorreccion < 0) {
          pantallas.push({ tipo: "correccion" });
          pantallaCorreccion = pantallas.length - 1;
        }
        ir(pantallaCorreccion);
      }
    }).catch(function () {
      espera.classList.add("oculto");
      err.classList.remove("oculto");
    });
  }

  /* ---------------------------------------------------------- arranque */

  document.getElementById("btn-anterior").addEventListener("click", function () { ir(estado.pantalla - 1); });
  document.getElementById("btn-siguiente").addEventListener("click", function () { ir(estado.pantalla + 1); });
  document.getElementById("btn-indice").addEventListener("click", abrirIndice);
  document.getElementById("btn-cerrar-indice").addEventListener("click", cerrarIndice);
  document.getElementById("btn-resumen").addEventListener("click", function () { ir(pantallaResumen); });
  document.getElementById("btn-corregir").addEventListener("click", function () { abrirDialogoClave("corregir"); });
  document.getElementById("btn-solucion").addEventListener("click", function () { abrirDialogoClave("solucionario"); });
  document.getElementById("btn-aceptar-clave").addEventListener("click", aceptarClave);
  document.getElementById("btn-cancelar-clave").addEventListener("click", cerrarDialogoClave);
  document.getElementById("clave-docente").addEventListener("keydown", function (ev) {
    if (ev.key === "Enter") { ev.preventDefault(); aceptarClave(); }
  });
  document.getElementById("dialogo-clave").addEventListener("click", function (ev) {
    if (ev.target.id === "dialogo-clave") cerrarDialogoClave();
  });
  document.getElementById("dialogo-indice").addEventListener("click", function (ev) {
    if (ev.target.id === "dialogo-indice") cerrarIndice();
  });
  document.addEventListener("keydown", function (ev) {
    if (ev.altKey && ev.key === "ArrowLeft") { ev.preventDefault(); ir(estado.pantalla - 1); }
    if (ev.altKey && ev.key === "ArrowRight") { ev.preventDefault(); ir(estado.pantalla + 1); }
    if (ev.key === "Escape") cerrarIndice();
  });
  window.addEventListener("beforeunload", function () {
    try { localStorage.setItem(ALMACEN, JSON.stringify(estado)); } catch (e) {}
  });
  document.addEventListener("visibilitychange", function () { if (document.hidden) guardar(true); });

  if (estado.entregado) estado.pantalla = pantallaComprobante;
  // utilidad para la cátedra y para pruebas: devuelve el JSON de entrega tal como se descarga
  window.entregaJSON = function () { return entrega(); };
  pintar();
  setInterval(actualizarReloj, 1000);
  setInterval(function () {
    if (ultimoGuardado) {
      var s = document.getElementById("estado-guardado");
      var seg = Math.floor((Date.now() - ultimoGuardado) / 1000);
      if (s && seg > 3) s.textContent = "guardado hace " + seg + " s";
    }
  }, 4000);
})();
