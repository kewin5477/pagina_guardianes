/* ════════════════════════════════════════════════════════════════════════
   MODELO DEL JUEGO — Guardianes del Planeta (JEAE)
   Es la misma lógica de tu informe (Python / POO) escrita en JavaScript:

   · EntidadAmbiental  → clase base (abstracción + encapsulamiento con campos #privados)
   · Arbol             → hereda de EntidadAmbiental y GENERA oxígeno
   · TractorDeforestador → hereda de EntidadAmbiental y CONSUME oxígeno / tala
   · GestorAtmosfera   → guarda el nivel global de O₂ (campo privado, solo se cambia con métodos)
   · EVENTOS           → lista de diccionarios con funciones lambda (accion_1, accion_2)

   Polimorfismo: cada entidad responde distinto al mismo mensaje `aporteO2()`.
   Este archivo NO toca la pantalla; simulador.js es quien dibuja.
   ════════════════════════════════════════════════════════════════════════ */

class EntidadAmbiental {
  #salud;
  #saludMax;
  constructor(nombre, salud) {
    this.nombre = nombre;
    this.#salud = salud;
    this.#saludMax = salud;
  }
  get salud() { return this.#salud; }
  get saludMax() { return this.#saludMax; }
  get viva() { return this.#salud > 0; }
  get porcentaje() { return Math.round((this.#salud / this.#saludMax) * 100); }
  recibirDanio(cantidad) {
    this.#salud = Math.max(0, this.#salud - cantidad);
    return this.#salud;
  }
  curar(cantidad) {
    if (this.viva) this.#salud = Math.min(this.#saludMax, this.#salud + cantidad);
    return this.#salud;
  }
  aporteO2() { return 0; }                 // cada subclase lo sobrescribe (polimorfismo)
  describir() { return `${this.nombre} (${this.salud}/${this.saludMax})`; }
}

class Arbol extends EntidadAmbiental {
  #tasaO2;
  constructor(nombre, salud, tasaO2, imagen = "plantula") {
    super(nombre, salud);
    this.#tasaO2 = tasaO2;
    this.imagen = imagen;                  // qué dibujo usa en pantalla
  }
  get tasaO2() { return this.#tasaO2; }
  generarOxigeno() { return this.viva ? this.#tasaO2 : 0; }
  aporteO2() { return this.generarOxigeno(); }
}

class TractorDeforestador extends EntidadAmbiental {
  #consumoO2;
  constructor(nombre, salud, consumoO2) {
    super(nombre, salud);
    this.#consumoO2 = consumoO2;
  }
  get consumoO2() { return this.#consumoO2; }
  talarArbol(arbol, danio) {
    if (!this.viva || !arbol.viva) return false;
    arbol.recibirDanio(danio);
    return true;
  }
  aporteO2() { return this.viva ? -this.#consumoO2 : 0; }
}

class GestorAtmosfera {
  #nivel;
  #max;
  constructor(inicial, max) { this.#nivel = inicial; this.#max = max; }
  get nivelOxigeno() { return this.#nivel; }
  get maximo() { return this.#max; }
  actualizar(delta) {
    this.#nivel = Math.min(this.#max, Math.max(0, this.#nivel + delta));
    return this.#nivel;
  }
  get colapso() { return this.#nivel <= 0; }
}

/* Mundo: junta el gestor, el bosque y las amenazas y corre los ciclos. */
class Mundo {
  constructor() {
    this.gestor = new GestorAtmosfera(40, 200);
    this.lupuna = new Arbol("Lupuna Centenaria", 100, 15, "lupuna");
    this.cedro = new Arbol("Cedro Amazónico", 80, 10, "cedro");
    this.tractor = new TractorDeforestador("Tractor T-800", 150, 25);
    this.bosque = [this.lupuna, this.cedro];
    this.amenazas = [this.tractor];
    this.turno = 0;
    this.mensajes = [];          // texto para el registro
    this.visuales = [];          // efectos que simulador.js animará
  }
  get entidades() { return [...this.bosque, ...this.amenazas]; }
  decir(texto, tono = "info") { this.mensajes.push({ texto, tono }); }
  efecto(tipo, ref) { this.visuales.push({ tipo, ref }); }
  plantar(arbol) { this.bosque.push(arbol); this.efecto("plantado", arbol); }
  talar(arbol, danio) {
    const vivaAntes = arbol.viva;
    if (this.tractor.talarArbol(arbol, danio)) {
      this.efecto("talando", arbol);
      if (vivaAntes && !arbol.viva) this.efecto("talado", arbol);
    }
  }
  danarTractor(n) {
    const vivoAntes = this.tractor.viva;
    this.tractor.recibirDanio(n);
    this.efecto("tractor-danio", this.tractor);
    if (vivoAntes && !this.tractor.viva) this.efecto("tractor-detenido", this.tractor);
  }
  incendio(danio) {
    this.bosque.forEach((a) => {
      const vivaAntes = a.viva;
      a.recibirDanio(danio);
      if (vivaAntes && !a.viva) this.efecto("talado", a);
    });
    this.efecto("incendio", null);
  }
  /* Un ciclo: suma lo que aporta cada entidad (polimorfismo) y actualiza el O₂. */
  ciclo() {
    const generado = this.bosque.reduce((s, a) => s + a.aporteO2(), 0);
    const consumido = this.amenazas.reduce((s, a) => s + a.aporteO2(), 0); // negativo
    const neto = generado + consumido;
    this.gestor.actualizar(neto);
    return { generado, consumido: -consumido, neto };
  }
}

/* ── EVENTOS por turnos (lista de diccionarios + lambdas, como en run.py) ── */
const EVENTOS = [
  {
    etiqueta: "Amenaza",
    pregunta: "El Tractor T-800 se acerca al bosque",
    contexto: "Se escucha el rugido de la maquinaria entre los árboles. Un solo tractor consume tanto oxígeno como producen dos árboles.",
    opciones: ["Alertar a la comunidad y bloquear el camino", "Ignorarlo, quizá se vaya solo"],
    accion_1: (m) => { m.danarTractor(80); m.decir("La comunidad se une y daña la maquinaria: el T-800 queda con " + m.tractor.salud + " de salud.", "bien"); return "Las comunidades locales son las primeras guardianas del bosque."; },
    accion_2: (m) => { m.talar(m.cedro, 80); m.decir("El tractor tala al Cedro Amazónico. Ya no podrá generar oxígeno.", "mal"); return "Un árbol talado no solo deja de producir oxígeno: libera el carbono que guardaba."; },
  },
  {
    etiqueta: "Clima",
    pregunta: "Sequía: el bosque huele a humo",
    contexto: "Llevas semanas sin lluvia y aparece un foco de calor cerca de la Lupuna. En la Amazonía los incendios crecen en época seca.",
    opciones: ["Activar la brigada y humedecer la zona", "Esperar a que pase"],
    accion_1: (m) => { m.efecto("lluvia", null); m.decir("La brigada controla el fuego a tiempo. Ningún árbol sufre daños.", "bien"); return "Prevenir un incendio es mucho más barato que apagarlo."; },
    accion_2: (m) => { m.incendio(35); m.decir("El fuego se extiende y todos los árboles pierden 35 de salud.", "mal"); return "Los incendios liberan CO₂ y frenan la fotosíntesis durante años."; },
  },
  {
    etiqueta: "Comunidad",
    pregunta: "La comunidad ofrece sembrar nuevos árboles",
    contexto: "Una familia vecina trae plántulas de ceiba. Cada árbol joven aporta menos oxígeno que uno centenario, pero crece cada ciclo.",
    opciones: ["Sembrar las plántulas de ceiba", "Dejarlo para después"],
    accion_1: (m) => { m.plantar(new Arbol("Ceiba joven", 40, 8, "plantula")); m.decir("Sembraste una Ceiba joven: +8 de oxígeno por ciclo.", "bien"); return "Reforestar con especies nativas ayuda a recuperar el hábitat de fauna local."; },
    accion_2: (m) => { m.talar(m.lupuna, 40); m.decir("Mientras dudabas, el tractor tala la Lupuna: pierde 40 de salud.", "mal"); return "Las decisiones que se aplazan también tienen consecuencias."; },
  },
  {
    etiqueta: "Ley",
    pregunta: "El T-800 vuelve a rugir… y llegan las autoridades",
    contexto: "Puedes pedir apoyo a la autoridad ambiental o intentar negociar un permiso de tala con los dueños de la máquina.",
    opciones: ["Pedir apoyo a la autoridad ambiental", "Negociar un permiso de tala"],
    accion_1: (m) => { m.danarTractor(70); m.decir(m.tractor.viva ? "La autoridad daña el motor: al T-800 le quedan " + m.tractor.salud + " de salud." : "La autoridad ambiental detiene al T-800 para siempre.", "bien"); return "Denunciar la tala ilegal es una forma de proteger el bosque sin violencia."; },
    accion_2: (m) => { m.talar(m.lupuna, 60); m.decir("El permiso permite talar: la Lupuna pierde 60 de salud.", "mal"); return "Negociar a ciegas con quien tala rara vez protege el ecosistema."; },
  },
  {
    etiqueta: "Escuela",
    pregunta: "Un grupo de estudiantes visita el bosque",
    contexto: "Quieren aprender de ti. Pueden ayudarte a sembrar un nuevo árbol o simplemente mirar y tomar fotos.",
    opciones: ["Hacer un taller de reforestación", "Dejar que miren y se vayan"],
    accion_1: (m) => { m.plantar(new Arbol("Guayacán joven", 45, 10, "plantula")); m.decir("Los estudiantes siembran un Guayacán joven: +10 de oxígeno por ciclo.", "bien"); return "Educar a las nuevas generaciones multiplica el cuidado del bosque."; },
    accion_2: (m) => { m.decir("Los estudiantes se van sin aprender cómo ayudar.", "info"); return "Sin acciones concretas, la conciencia ambiental se queda en palabras."; },
  },
  {
    etiqueta: "Final",
    pregunta: "Última noche: ¿proteger el bosque para siempre?",
    contexto: "Puedes pedir que este territorio sea declarado reserva protegida. Es una decisión grande y puede cambiarlo todo.",
    opciones: ["Declarar el bosque reserva protegida", "Dejarlo tal como está"],
    accion_1: (m) => { m.tractor.recibirDanio(999); m.efecto("tractor-detenido", m.tractor); m.bosque.forEach((a) => a.curar(25)); m.gestor.actualizar(20); m.efecto("curar", null); m.decir("Declaras la reserva: las máquinas se detienen, los árboles se recuperan y ganas +20 de oxígeno.", "bien"); return "Las áreas protegidas son una de las herramientas más efectivas contra la deforestación."; },
    accion_2: (m) => { m.decir("No cambias nada: el bosque sigue expuesto.", "info"); return "Sin protección legal, el bosque depende de que alguien lo defienda cada día."; },
  },
];

/* Un evento por turno, en orden. */
function eventoDelTurno(mundo, turno) { return EVENTOS[turno]; }

const TOTAL_TURNOS = EVENTOS.length;

function calificar(mundo) {
  const o2 = mundo.gestor.nivelOxigeno;
  if (mundo.gestor.colapso) return { estrellas: 0, titulo: "Colapso ecológico", texto: "El oxígeno llegó a 0. Sin árboles que lo produzcan, el ecosistema se apagó." };
  if (o2 >= 140) return { estrellas: 3, titulo: "¡Guardián del Planeta!", texto: "El bosque respira con fuerza. Tus decisiones lo salvaron y ahora crece más sano que antes." };
  if (o2 >= 70) return { estrellas: 2, titulo: "Bosque resiliente", texto: "Resististe las amenazas. El bosque sigue en pie y se está recuperando." };
  return { estrellas: 1, titulo: "Bosque herido", texto: "Sobreviviste, pero el bosque quedó frágil. Con mejores decisiones podría respirar mucho más." };
}

if (typeof module !== "undefined") {
  module.exports = { EntidadAmbiental, Arbol, TractorDeforestador, GestorAtmosfera, Mundo, EVENTOS, TOTAL_TURNOS, eventoDelTurno, calificar };
}
