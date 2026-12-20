/* ════════════════════════════════════════════════════════════════════════
   SIMULADOR — interfaz de la demo jugable
   Usa las clases de modelo.js (Mundo, EVENTOS, calificar…) y se encarga de:
     · dibujar árboles, tractor y barras de salud
     · animar talas, incendios, siembras y el medidor de oxígeno
     · mostrar el evento del turno, el resultado y la bitácora
   ════════════════════════════════════════════════════════════════════════ */
(function () {
  "use strict";
  const raiz = document.getElementById("sim");
  if (!raiz || typeof Mundo === "undefined") return;

  const $ = (id) => document.getElementById(id);
  const el = {
    stage: $("stage"), actors: $("actors"), fx: $("fx"),
    o2Num: $("o2Num"), o2Max: $("o2Max"), o2Bar: $("o2Bar"), o2Delta: $("o2Delta"),
    turnNum: $("turnNum"), turnMax: $("turnMax"), pips: $("pips"),
    evTag: $("evTag"), evQ: $("evQ"), evCtx: $("evCtx"), opts: $("opts"),
    result: $("result"), resMsgs: $("resMsgs"), resCycle: $("resCycle"), resFact: $("resFact"), btnNext: $("btnNext"),
    log: $("log"), best: $("best"),
    end: $("end"), endStars: $("endStars"), endTitle: $("endTitle"), endText: $("endText"), endSum: $("endSum"), btnAgain: $("btnAgain"),
  };
  const meter = el.o2Bar.parentElement;
  const SLOTS = [17, 36, 54, 66, 77];       // posiciones (%) de los árboles
  const X_TRACTOR = 89;
  const RAIZ = document.body.dataset.root || "";
  const IMG = Object.fromEntries(["lupuna", "cedro", "plantula", "tractor", "tocon"].map((k) => [k, RAIZ + "assets/" + k + ".svg"]));
  const reducido = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const esperar = (ms) => new Promise((r) => setTimeout(r, reducido ? Math.min(ms, 120) : ms));
  const STAR = '<svg viewBox="0 0 24 24"><path d="M12 2l3 6.9 7.5.7-5.6 5 1.7 7.4L12 18l-6.6 4 1.7-7.4-5.6-5 7.5-.7z"/></svg>';

  let mundo, nodos, ocupado, o2Mostrado;

  /* ── Crear / actualizar actores en pantalla ───────────────────────── */
  function crearActor(entidad, x, tipo, nuevo) {
    const div = document.createElement("div");
    const clase = tipo === "tractor" ? "tractor" : entidad.imagen;
    div.className = "actor actor--" + clase + (nuevo ? " is-new" : "");
    div.style.setProperty("--x", x + "%");
    const img = document.createElement("img");
    img.src = IMG[clase]; img.alt = ""; img.draggable = false;
    const tag = document.createElement("div");
    tag.className = "actor__tag";
    tag.innerHTML = '<span></span><small></small><span class="hp"><b></b></span>';
    div.append(img, tag);
    el.actors.append(div);
    nodos.set(entidad, { div, img, tag, x, tipo: clase });
    pintarEntidad(entidad);
  }

  function pintarEntidad(e) {
    const n = nodos.get(e); if (!n) return;
    const [nombre, dato, hp] = [n.tag.children[0], n.tag.children[1], n.tag.querySelector(".hp b")];
    nombre.textContent = e.nombre;
    dato.textContent = e.aporteO2() > 0 || e.tasaO2 ? (e.viva ? "+" + e.tasaO2 + " O₂ / ciclo" : "sin vida") : (e.viva ? "−" + e.consumoO2 + " O₂ / ciclo" : "detenido");
    hp.style.width = e.porcentaje + "%";
    hp.className = e.porcentaje <= 25 ? "is-low" : e.porcentaje <= 55 ? "is-mid" : "";
  }
  const pintarTodo = () => mundo.entidades.forEach(pintarEntidad);

  /* ── Medidor de oxígeno ───────────────────────────────────────────── */
  function pintarO2(valor, conAnimacion = true) {
    const max = mundo.gestor.maximo;
    el.o2Bar.style.width = Math.max(0, (valor / max) * 100) + "%";
    meter.classList.toggle("is-low", valor < 20);
    meter.classList.toggle("is-mid", valor >= 20 && valor < 60);
    el.stage.classList.toggle("is-crisis", valor < 20);
    const desde = o2Mostrado;
    o2Mostrado = valor;
    if (!conAnimacion || reducido || desde === valor) { el.o2Num.textContent = valor; return; }
    const t0 = performance.now(), dur = 900;
    (function paso(t) {
      const k = Math.min(1, (t - t0) / dur);
      el.o2Num.textContent = Math.round(desde + (valor - desde) * k);
      if (k < 1) requestAnimationFrame(paso);
    })(t0);
  }
  function mostrarDelta(d) {
    if (!d) return;
    el.o2Delta.textContent = (d > 0 ? "+" : "−") + Math.abs(d) + " O₂";
    el.o2Delta.classList.toggle("is-neg", d < 0);
    el.o2Delta.classList.add("is-show");
    setTimeout(() => el.o2Delta.classList.remove("is-show"), 2200);
  }
  function flotante(texto, xPct, neg) {
    const d = document.createElement("span");
    d.className = "fx-float" + (neg ? " is-neg" : "");
    d.textContent = texto; d.style.left = xPct + "%"; d.style.top = "46%";
    el.fx.append(d); setTimeout(() => d.remove(), 1700);
  }
  function efectoPantalla(clase, ms) {
    const d = document.createElement("div"); d.className = clase; el.fx.append(d); setTimeout(() => d.remove(), ms);
  }

  function pintarTurnos() {
    el.turnNum.textContent = Math.min(mundo.turno + 1, TOTAL_TURNOS);
    el.turnMax.textContent = TOTAL_TURNOS;
    el.pips.innerHTML = "";
    for (let i = 0; i < TOTAL_TURNOS; i++) {
      const p = document.createElement("i");
      p.className = i < mundo.turno ? "is-done" : i === mundo.turno ? "is-now" : "";
      el.pips.append(p);
    }
  }

  function verEscenario() { el.stage.scrollIntoView({ behavior: reducido ? "auto" : "smooth", block: "start" }); }

  /* ── Mostrar el evento del turno ──────────────────────────────────── */
  function mostrarEvento() {
    const ev = eventoDelTurno(mundo, mundo.turno);
    el.evTag.textContent = "Turno " + (mundo.turno + 1) + " · " + ev.etiqueta;
    el.evQ.textContent = ev.pregunta;
    el.evCtx.textContent = ev.contexto;
    el.opts.innerHTML = "";
    ev.opciones.forEach((texto, i) => {
      const b = document.createElement("button");
      b.className = "opt opt--" + (i ? "b" : "a");
      b.innerHTML = '<span class="opt__key">' + (i ? "B" : "A") + "</span><span></span>";
      b.lastChild.textContent = texto;
      b.addEventListener("click", () => elegir(ev, i));
      el.opts.append(b);
    });
    el.opts.hidden = false;
    el.result.hidden = true;
    pintarTurnos();
  }

  /* ── El jugador elige: se ejecuta la lambda y luego el ciclo de O₂ ─ */
  async function elegir(ev, indice) {
    if (ocupado) return; ocupado = true;
    verEscenario();
    el.opts.querySelectorAll("button").forEach((b) => (b.disabled = true));
    mundo.mensajes = []; mundo.visuales = [];
    const accion = indice === 0 ? ev.accion_1 : ev.accion_2;          // accion_1 / accion_2 (lambdas)
    const dato = accion(mundo);
    await animarVisuales(mundo.visuales.slice());
    pintarTodo();

    // Ciclo: árboles generan, amenazas consumen
    const o2Antes = o2Mostrado;
    const ciclo = mundo.ciclo();
    const o2Ahora = mundo.gestor.nivelOxigeno;
    pintarO2(o2Ahora);
    const cambio = o2Ahora - o2Antes;
    mostrarDelta(cambio);
    mundo.bosque.filter((a) => a.viva).forEach((a) => { const n = nodos.get(a); if (n) flotante("+" + a.tasaO2, n.x, false); });
    if (mundo.tractor.viva) flotante("−" + mundo.tractor.consumoO2, X_TRACTOR, true);
    await esperar(900);

    // Resultado en pantalla
    el.resMsgs.innerHTML = "";
    mundo.mensajes.forEach((m) => { const li = document.createElement("li"); li.className = "is-" + m.tono; li.textContent = m.texto; el.resMsgs.append(li); });
    el.resCycle.textContent = "Ciclo de oxígeno: árboles +" + ciclo.generado + " · tractor −" + ciclo.consumido + " → " + (ciclo.neto >= 0 ? "+" : "−") + Math.abs(ciclo.neto) + " (ahora " + o2Ahora + " / " + mundo.gestor.maximo + ")";
    el.resFact.textContent = dato;
    const ultimo = mundo.turno === TOTAL_TURNOS - 1;
    const fin = ultimo || mundo.gestor.colapso;
    el.btnNext.textContent = fin ? "Ver resultado final" : "Siguiente turno";
    el.result.hidden = false;
    anotar(mundo.turno + 1, ev.pregunta, indice === 0 ? ev.opciones[0] : ev.opciones[1], cambio);
    mundo.turno++;
    pintarTurnos();
    ocupado = false;
    el.btnNext.focus({ preventScroll: true });
    el.btnNext.onclick = () => (fin ? terminar() : mostrarEvento());
  }

  function anotar(n, pregunta, eleccion, cambio) {
    const vacio = el.log.querySelector(".log--empty"); if (vacio) vacio.remove();
    const li = document.createElement("li");
    li.innerHTML = "<b>Turno " + n + "</b>";
    li.append(document.createTextNode(eleccion + " (" + (cambio >= 0 ? "+" : "−") + Math.abs(cambio) + " O₂)"));
    el.log.append(li);
  }

  /* ── Animaciones según lo que pasó en el modelo ───────────────────── */
  async function animarVisuales(lista) {
    for (const v of lista) {
      const n = v.ref && nodos.get(v.ref);
      switch (v.tipo) {
        case "talando": {
          const t = nodos.get(mundo.tractor);
          if (t && n) {
            t.div.style.setProperty("--x", n.x + 13 + "%"); await esperar(1000);
            t.div.classList.add("is-working"); n.div.classList.add("is-hit"); await esperar(650);
            t.div.classList.remove("is-working"); n.div.classList.remove("is-hit"); pintarEntidad(v.ref);
            t.div.style.setProperty("--x", X_TRACTOR + "%");
          }
          break;
        }
        case "talado":
          if (n) { n.div.classList.add("is-falling"); await esperar(750); convertirEnTocon(v.ref); }
          break;
        case "plantado":
          crearActor(v.ref, SLOTS[mundo.bosque.indexOf(v.ref)] ?? 70, "arbol", true);
          flotante("¡Nuevo árbol!", SLOTS[mundo.bosque.indexOf(v.ref)] ?? 70, false); await esperar(800);
          break;
        case "tractor-danio":
          if (n) { n.div.classList.add("is-hit"); pintarEntidad(v.ref); await esperar(600); n.div.classList.remove("is-hit"); }
          break;
        case "tractor-detenido":
          if (n) { n.div.classList.add("is-gone"); pintarEntidad(v.ref); await esperar(700); }
          break;
        case "incendio": efectoPantalla("fx-fire", 1500); await esperar(900); pintarTodo(); break;
        case "lluvia": efectoPantalla("fx-rain", 1900); await esperar(1200); break;
        case "curar": efectoPantalla("fx-spark", 1500); await esperar(500); pintarTodo(); break;
      }
    }
  }
  function convertirEnTocon(arbol) {
    const n = nodos.get(arbol); if (!n) return;
    n.div.classList.remove("is-falling", "is-hit");
    n.div.className = "actor actor--tocon";
    n.img.src = IMG.tocon;
    n.tag.children[1].textContent = "talado";
    n.tag.querySelector(".hp b").style.width = "0%";
  }

  /* ── Final de la partida ──────────────────────────────────────────── */
  function terminar() {
    verEscenario();
    const r = calificar(mundo);
    el.endStars.innerHTML = [0, 1, 2].map((i) => STAR.replace("<svg", i < r.estrellas ? "<svg" : '<svg class="is-off"')).join("");
    el.endTitle.textContent = r.titulo;
    el.endText.textContent = r.texto;
    const vivos = mundo.bosque.filter((a) => a.viva).length;
    el.endSum.textContent = "Oxígeno final: " + mundo.gestor.nivelOxigeno + " / " + mundo.gestor.maximo + " · Árboles vivos: " + vivos + " · Tractor: " + (mundo.tractor.viva ? "sigue activo" : "detenido");
    guardarMejor(r.estrellas);
    el.end.hidden = false;
    el.btnAgain.focus({ preventScroll: true });
  }
  function guardarMejor(est) {
    try {
      const prev = Number(localStorage.getItem("gdp-mejor") || 0);
      if (est > prev) localStorage.setItem("gdp-mejor", String(est));
    } catch (e) { /* sin almacenamiento: no pasa nada */ }
    mostrarMejor();
  }
  function mostrarMejor() {
    try {
      const m = Number(localStorage.getItem("gdp-mejor") || 0);
      if (m > 0) { el.best.hidden = false; el.best.textContent = "Tu mejor resultado: " + "★".repeat(m) + "☆".repeat(3 - m); }
    } catch (e) { /* ignorar */ }
  }

  /* ── Iniciar / reiniciar ──────────────────────────────────────────── */
  function iniciar() {
    mundo = new Mundo(); nodos = new Map(); ocupado = false;
    el.actors.innerHTML = ""; el.fx.innerHTML = "";
    el.log.innerHTML = '<li class="log--empty">Aquí se irán anotando tus decisiones.</li>';
    el.end.hidden = true;
    o2Mostrado = mundo.gestor.nivelOxigeno;
    el.o2Max.textContent = mundo.gestor.maximo;
    mundo.bosque.forEach((a, i) => crearActor(a, SLOTS[i], "arbol"));
    crearActor(mundo.tractor, X_TRACTOR, "tractor");
    pintarO2(mundo.gestor.nivelOxigeno, false);
    mostrarEvento();
    mostrarMejor();
  }
  el.btnAgain.addEventListener("click", () => { iniciar(); raiz.scrollIntoView({ behavior: reducido ? "auto" : "smooth", block: "start" }); });
  iniciar();
})();
