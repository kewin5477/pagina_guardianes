/* ════════════════════════════════════════════════════════════════════════
   MAIN.JS — comportamiento general de la página
   1. Cabecera y menú móvil       5. Contadores animados
   2. (cada página marca su pestaña) 6. Personajes (selector)
   3. Carrusel del inicio         7. Pestañas (código POO y bocetos)
   4. Aparición al hacer scroll
   ════════════════════════════════════════════════════════════════════════ */
(function () {
  "use strict";
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const RAIZ = document.body.dataset.root || "";
  const reducido = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* 1 ─ Cabecera y menú móvil ─────────────────────────────────────── */
  const cabecera = $("#cabecera"), toggle = $("#navToggle"), nav = $("#nav");
  const onScroll = () => cabecera.classList.toggle("is-scrolled", window.scrollY > 24);
  onScroll(); window.addEventListener("scroll", onScroll, { passive: true });
  function cerrarMenu() { nav.classList.remove("is-open"); toggle.setAttribute("aria-expanded", "false"); toggle.setAttribute("aria-label", "Abrir menú"); }
  toggle.addEventListener("click", () => {
    const abrir = !nav.classList.contains("is-open");
    nav.classList.toggle("is-open", abrir);
    toggle.setAttribute("aria-expanded", String(abrir));
    toggle.setAttribute("aria-label", abrir ? "Cerrar menú" : "Abrir menú");
  });
  nav.addEventListener("click", (e) => { if (e.target.closest("a")) cerrarMenu(); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") cerrarMenu(); });

  /* 3 ─ Carrusel del inicio ───────────────────────────────────────── */
  const hero = $("#inicio");
  if (hero) {
  const slides = $$(".slide", hero), thumbs = $$(".thumb", hero);
  const btnPausa = $("#heroPause");
  let actual = 0, enPausa = reducido;

  function ir(n) {
    actual = (n + slides.length) % slides.length;
    slides.forEach((s, i) => {
      const on = i === actual;
      s.classList.toggle("is-active", on);
      s.setAttribute("aria-hidden", String(!on));
      $$("a", s).forEach((a) => (a.tabIndex = on ? 0 : -1));
    });
    thumbs.forEach((t, i) => {
      const on = i === actual;
      t.classList.toggle("is-active", on);
      t.setAttribute("aria-selected", String(on));
      const barra = $(".thumb__bar i", t);
      barra.style.animation = "none"; void barra.offsetWidth; barra.style.animation = "";   // reinicia la barra
    });
  }
  // Cuando termina la barra de progreso de la miniatura activa, pasa a la siguiente
  thumbs.forEach((t) => $(".thumb__bar i", t).addEventListener("animationend", () => { if (!enPausa) ir(actual + 1); }));
  thumbs.forEach((t, i) => t.addEventListener("click", () => ir(i)));
  $("#heroPrev").addEventListener("click", () => ir(actual - 1));
  $("#heroNext").addEventListener("click", () => ir(actual + 1));
  function ponerPausa(p) {
    enPausa = p;
    hero.classList.toggle("is-paused", p);
    btnPausa.setAttribute("aria-label", p ? "Reanudar carrusel" : "Pausar carrusel");
  }
  btnPausa.addEventListener("click", () => ponerPausa(!enPausa));
  ponerPausa(reducido);
  hero.addEventListener("keydown", (e) => {
    if (e.key === "ArrowLeft") ir(actual - 1);
    if (e.key === "ArrowRight") ir(actual + 1);
  });
  let x0 = null;                                              // deslizar en pantallas táctiles
  hero.addEventListener("touchstart", (e) => { x0 = e.touches[0].clientX; }, { passive: true });
  hero.addEventListener("touchend", (e) => {
    if (x0 === null) return;
    const dx = e.changedTouches[0].clientX - x0; x0 = null;
    if (Math.abs(dx) > 50) ir(actual + (dx < 0 ? 1 : -1));
  });
  // El carrusel solo avanza mientras se ve; si te vas de la sección, se pausa el reloj
  new IntersectionObserver(([en]) => { hero.style.setProperty("--visible", en.isIntersecting ? 1 : 0); if (!en.isIntersecting) hero.classList.add("is-offscreen"); else hero.classList.remove("is-offscreen"); }, { threshold: .25 }).observe(hero);

  }

  /* 4 ─ Aparición al hacer scroll ─────────────────────────────────── */
  const obsReveal = new IntersectionObserver((es) => es.forEach((e) => {
    if (e.isIntersecting) { e.target.classList.add("is-in"); obsReveal.unobserve(e.target); }
  }), { threshold: .12, rootMargin: "0px 0px -6% 0px" });
  $$(".reveal").forEach((r) => obsReveal.observe(r));

  /* 5 ─ Contadores animados ───────────────────────────────────────── */
  const fmt = new Intl.NumberFormat("es-CO");
  const obsCont = new IntersectionObserver((es) => es.forEach((e) => {
    if (!e.isIntersecting) return;
    obsCont.unobserve(e.target);
    const b = e.target, fin = Number(b.dataset.count), pre = b.dataset.prefix || "", suf = b.dataset.suffix || "";
    if (reducido) { b.textContent = pre + fmt.format(fin) + suf; return; }
    const t0 = performance.now(), dur = 1600;
    (function paso(t) {
      const k = Math.min(1, (t - t0) / dur), ease = 1 - Math.pow(1 - k, 3);
      b.textContent = pre + fmt.format(Math.round(fin * ease)) + suf;
      if (k < 1) requestAnimationFrame(paso);
    })(t0);
  }), { threshold: .6 });
  $$("[data-count]").forEach((b) => obsCont.observe(b));

  /* 6 ─ Personajes ────────────────────────────────────────────────── */
  if ($("#charPicker")) {
  const PERSONAJES = [
    { id: "guardian", nombre: "El Guardián", rol: "Protagonista", img: "guardian.svg", c1: "#fff4c2", c2: "#7fe0d6",
      desc: "Eres tú. Con tu sombrero de explorador y una plántula en la mano, decides en cada turno cómo proteger el bosque. No tiene superpoderes: su arma es tomar buenas decisiones.",
      clase: "Jugador (decisiones por turnos)", stats: [["Valentía", 90, 100, "#e8412c"], ["Conocimiento", 70, 100, "#2fb7e8"], ["Esperanza", 100, 100, "#2f9e5b"]],
      dato: "El Guardián aprende contigo: cada evento trae un dato real sobre la Amazonía." },
    { id: "oxi", nombre: "Oxi", rol: "Espíritu del oxígeno", img: "oxi.svg", c1: "#e6f9ff", c2: "#8fd8ff",
      desc: "Oxi es el medidor de oxígeno hecho personaje. Sonríe cuando el bosque respira bien y se preocupa cuando el nivel baja. Si llega a 0, Oxi se desvanece y el juego termina.",
      clase: "GestorAtmosfera", stats: [["Oxígeno inicial", 40, 200, "#2fb7e8"], ["Oxígeno máximo", 200, 200, "#2f9e5b"]],
      dato: "El oxígeno empieza en 40 y puede llegar hasta 200. Si cae a 0, pierdes la partida." },
    { id: "lupuna", nombre: "Lupuna Centenaria", rol: "Árbol gigante", img: "lupuna.svg", c1: "#e4ffd9", c2: "#7fd38c",
      desc: "La reina del bosque. Su enorme copa produce más oxígeno que cualquier otro árbol del juego y su tronco resiste muchos golpes, pero no es invencible.",
      clase: "Arbol(EntidadAmbiental)", stats: [["Salud", 100, 150, "#e8412c"], ["O₂ por ciclo", 15, 25, "#2f9e5b"]],
      dato: "Es el árbol que más oxígeno aporta al empezar: +15 por ciclo. ¡Protégela!" },
    { id: "cedro", nombre: "Cedro Amazónico", rol: "Árbol nativo", img: "cedro.svg", c1: "#d9fff0", c2: "#6fd0a8",
      desc: "Más pequeño y delicado que la Lupuna, pero igual de importante. Si el tractor lo tala, el bosque pierde parte de su capacidad para producir aire limpio.",
      clase: "Arbol(EntidadAmbiental)", stats: [["Salud", 80, 150, "#e8412c"], ["O₂ por ciclo", 10, 25, "#2f9e5b"]],
      dato: "Si ignoras al tractor en el turno 1, lo tala y el bosque pierde 10 de oxígeno por ciclo." },
    { id: "ceiba", nombre: "Ceiba joven", rol: "Plántula", img: "plantula.svg", c1: "#f0ffd2", c2: "#b6e86f",
      desc: "Una plántula que siembras con ayuda de la comunidad. Al principio produce poco oxígeno, pero con cuidado el bosque se renueva y aguanta mejor las amenazas.",
      clase: "Arbol(EntidadAmbiental)", stats: [["Salud", 40, 150, "#e8412c"], ["O₂ por ciclo", 8, 25, "#2f9e5b"]],
      dato: "Reforestar es la forma más segura de llegar a las 3 estrellas." },
    { id: "tractor", nombre: "Tractor T-800", rol: "Amenaza", img: "tractor.svg", c1: "#ffe9b0", c2: "#ff9f5a",
      desc: "Una máquina de tala con cara de pocos amigos. Consume tanto oxígeno como producen dos árboles y puede talar uno en pocos golpes. Se detiene con buenas decisiones.",
      clase: "TractorDeforestador(EntidadAmbiental)", stats: [["Salud", 150, 150, "#e8412c"], ["Consumo de O₂", 25, 25, "#6b727c"]],
      dato: "Puede talar un árbol en un solo turno. Detenerlo a tiempo es la clave para ganar." },
  ];
  const picker = $("#charPicker"), stage = $("#charStage"), cImg = $("#charImg");
  function mostrarPersonaje(i, enfocar) {
    const p = PERSONAJES[i];
    stage.style.setProperty("--c1", p.c1); stage.style.setProperty("--c2", p.c2);
    cImg.style.animation = "none"; void cImg.offsetWidth; cImg.style.animation = "";
    cImg.src = RAIZ + "assets/" + p.img; cImg.alt = p.nombre;
    $("#charRole").textContent = p.rol;
    $("#charName").textContent = p.nombre;
    $("#charDesc").textContent = p.desc;
    $("#charFact").textContent = p.dato;
    const ul = $("#charStats"); ul.innerHTML = "";
    p.stats.forEach(([n, v, max, color]) => {
      const li = document.createElement("li");
      li.innerHTML = "<span></span><span class='bar'><i></i></span><b></b>";
      li.children[0].textContent = n; li.children[2].textContent = v;
      li.querySelector("i").style.setProperty("--c", color);
      ul.append(li);
      requestAnimationFrame(() => requestAnimationFrame(() => (li.querySelector("i").style.width = (v / max) * 100 + "%")));
    });
    $$(".cpick", picker).forEach((b, k) => { b.setAttribute("aria-selected", String(k === i)); b.tabIndex = k === i ? 0 : -1; });
    if (enfocar) $$(".cpick", picker)[i].focus();
  }
  PERSONAJES.forEach((p, i) => {
    const b = document.createElement("button");
    b.className = "cpick"; b.setAttribute("role", "tab"); b.id = "cp-" + p.id;
    b.innerHTML = "<span><img alt='' loading='lazy'></span><small></small>";
    b.querySelector("img").src = RAIZ + "assets/" + p.img; b.querySelector("span").style.setProperty("--c1", p.c1);
    b.querySelector("small").textContent = p.nombre;
    b.addEventListener("click", () => mostrarPersonaje(i));
    b.addEventListener("keydown", (e) => {
      const d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
      if (d) { e.preventDefault(); mostrarPersonaje((i + d + PERSONAJES.length) % PERSONAJES.length, true); }
    });
    picker.append(b);
  });
  mostrarPersonaje(0);
  }

  /* 7 ─ Pestañas (código POO y bocetos del juego) ─────────────────── */
  function pestañas(listaSel) {
    const lista = $(listaSel); if (!lista) return;
    const tabs = $$('[role="tab"]', lista);
    function activar(t, enfocar) {
      tabs.forEach((x) => {
        const on = x === t;
        x.setAttribute("aria-selected", String(on)); x.tabIndex = on ? 0 : -1;
        const panel = document.getElementById(x.getAttribute("aria-controls")); if (panel) panel.hidden = !on;
      });
      if (enfocar) t.focus();
    }
    tabs.forEach((t, i) => {
      t.addEventListener("click", () => activar(t));
      t.addEventListener("keydown", (e) => {
        const d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
        if (d) { e.preventDefault(); activar(tabs[(i + d + tabs.length) % tabs.length], true); }
      });
    });
  }
  pestañas(".codebox__tabs");
  pestañas(".mock-tabs");
})();
