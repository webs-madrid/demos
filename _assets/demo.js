/* Webs de negocios: reserva, «abierto hoy», WhatsApp con el mensaje ya escrito, «te llamamos», calendario,
   chat de ejemplo, seguimiento del vehículo y, en la demo, lo que el dueño cambia desde su panel (aviso, precios, fotos).
   Lee los datos de <script id="datos" type="application/json">. Sin dependencias. */
(() => {
  "use strict";
  const D = JSON.parse(document.getElementById("datos").textContent);
  const $ = id => document.getElementById(id);
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"}[c]));
  const UD = !!D.usted;
  const tu = (t, u) => UD ? u : t;
  const DIAS = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];
  const CORTOS = ["dom", "lun", "mar", "mié", "jue", "vie", "sáb"];
  const hhmm = m => m >= 1440 ? "24:00" : `${Math.floor(m / 60)}:${String(m % 60).padStart(2, "0")}`;
  const franjas = jsDia => D.horario[String((jsDia + 6) % 7)] || [];   // JS: 0 = domingo; datos: 0 = lunes
  const CLAVE = "panel1:" + location.pathname;                        // lo que guarda el panel del dueño (panel.js)

  function ahoraMadrid() {
    const p = new Intl.DateTimeFormat("en-GB", {timeZone: "Europe/Madrid", weekday: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23"})
      .formatToParts(new Date()).reduce((o, x) => (o[x.type] = x.value, o), {});
    return {dia: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(p.weekday), min: +p.hour * 60 + +p.minute};
  }

  /* ---------------------------------------------------------------- abierto hoy */
  (function abiertoHoy() {
    const el = $("abiertoHoy");
    if (!el || D.horario_ejemplo || !Object.keys(D.horario).length) return;
    const {dia, min} = ahoraMadrid();
    const hoy = franjas(dia), ahora = hoy.find(([a, b]) => a <= min && min < b);
    let txt;
    if (ahora) txt = `Abierto ahora, hasta las ${hhmm(ahora[1])}`;
    else {
      const luego = hoy.find(([a]) => a > min);
      if (luego) txt = `Cerrado ahora. Hoy abre a las ${hhmm(luego[0])}`;
      else for (let i = 1; i <= 7 && !txt; i++) {
        const f = franjas((dia + i) % 7);
        if (f.length) txt = `Cerrado ahora. Abre ${i === 1 ? "mañana" : "el " + DIAS[(dia + i) % 7]} a las ${hhmm(f[0][0])}`;
      }
    }
    if (!txt) return;
    el.querySelector(".abierto-t").textContent = txt;
    el.classList.toggle("si", !!ahora);
    el.hidden = false;
  })();

  /* ---------------------------------------------------------------- el nombre de la portada: ninguna palabra se parte */
  const h1 = document.querySelector(".portada .nombre");
  function ajustarNombre() {
    if (!h1) return;
    h1.style.fontSize = ""; h1.style.overflowWrap = "normal";
    let t = parseFloat(getComputedStyle(h1).fontSize);
    while (h1.scrollWidth > h1.clientWidth + 1 && t > 22) { t *= 0.94; h1.style.fontSize = `${t}px`; }
  }
  (document.fonts ? document.fonts.ready : Promise.resolve()).then(ajustarNombre);
  window.addEventListener("resize", ajustarNombre);

  /* ---------------------------------------------------------------- cabecera: en el móvil aparece al pasar la portada */
  const cab = document.querySelector(".cab"), port = document.querySelector(".portada");
  if (cab && port) {
    const ver = () => cab.classList.toggle("ver", window.scrollY > port.offsetHeight - 60);
    window.addEventListener("scroll", ver, {passive: true});
    ver();
  }

  /* ---------------------------------------------------------------- hojas que suben desde abajo (reserva y WhatsApp) */
  let antes = null;
  const abierta = () => document.querySelector(".hoja:not([hidden])");
  function abrirHoja(h) {
    if (!h || !h.hidden) return;
    const otra = abierta(); if (otra) otra.hidden = true;
    antes = document.activeElement;
    h.hidden = false;
    document.documentElement.style.overflow = "hidden";
    const panel = h.querySelector(".hoja-panel"); panel.scrollTop = 0; panel.focus({preventScroll: true});
  }
  function cerrarHoja() {
    const h = abierta();
    if (!h) return;
    h.hidden = true;
    document.documentElement.style.overflow = "";
    if (antes && antes.focus) antes.focus({preventScroll: true});
  }
  const hoja = $("reserva");
  document.addEventListener("click", e => {
    const a = e.target.closest("[data-abrir-reserva]");
    if (a) {
      e.preventDefault();
      if (a.dataset.servicio !== undefined) { st.s = +a.dataset.servicio; st.d = st.h = null; pintar(); }
      abrirHoja(hoja);
      if (a.dataset.servicio !== undefined) {
        const sig = CITA ? $("bloqueDia") : $("bloqueDatos");
        if (sig) setTimeout(() => sig.scrollIntoView({behavior: "smooth", block: "nearest"}), 60);
      }
      return;
    }
    if (e.target.closest("[data-abrir-wa]")) { e.preventDefault(); abrirHoja($("wa")); return; }
    const c = e.target.closest("[data-cerrar-reserva]");
    if (c) {
      cerrarHoja();
      const destino = c.getAttribute("href");
      if (destino && destino.startsWith("#")) {
        e.preventDefault();
        const el = document.querySelector(destino);
        if (el) { if (el.tagName === "DETAILS") el.open = true; el.scrollIntoView({behavior: "smooth", block: "center"}); }
      }
    }
  });
  document.addEventListener("keydown", e => { if (e.key === "Escape") cerrarHoja(); });
  if (location.hash === "#reserva") setTimeout(() => abrirHoja(hoja), 0);

  /* ---------------------------------------------------------------- reserva */
  const R = D.reserva || {}, CITA = R.modo !== "presupuesto";
  const st = {s: null, d: null, h: null};
  const precio = p => p ? `<b>${esc(p)}</b>` : "";
  function dias() {
    const out = [], hoy = new Date();
    for (let i = 0; out.length < 8 && i < 21; i++) {
      const d = new Date(hoy); d.setDate(hoy.getDate() + i);
      if (horas(d).some((m, j) => !ocupada(d, j))) out.push(d);   // solo días con alguna hora libre (hoy, si aún queda)
    }
    return out;
  }
  function horas(d) {
    const out = [], esHoy = d.toDateString() === new Date().toDateString(), {min} = ahoraMadrid();
    for (const [a, b] of franjas(d.getDay())) for (let m = Math.ceil(a / 30) * 30; m + 30 <= b; m += 30) if (!esHoy || m > min + 60) out.push(m);
    return out;
  }
  // Demo: algunas horas salen ocupadas (siempre las mismas de cada día) para que parezca una agenda con citas.
  // En la web real no hay agenda detrás: todas las horas de apertura se pueden pedir y el negocio confirma.
  const ocupada = (d, j) => !D.produccion && ((d.getDate() * 7 + j * 3) % 5 === 0);
  function pintar() {
    $("opsServicio").innerHTML = D.servicios.map(([n, d, p], i) =>
      `<button class="op${st.s === i ? " on" : ""}" type="button" data-s="${i}" aria-pressed="${st.s === i}"><span>${esc(n)}${d ? `<small>${esc(d)}</small>` : ""}</span>${precio(p)}</button>`).join("");
    if (CITA && $("opsDia")) {
      const ds = dias();
      $("opsDia").innerHTML = ds.map((d, i) => `<button class="op dia${st.d === i ? " on" : ""}" type="button" data-d="${i}"><small>${d.toDateString() === new Date().toDateString() ? "hoy" : CORTOS[d.getDay()]}</small><b>${d.getDate()}</b></button>`).join("");
      const hs = st.d === null ? [] : horas(ds[st.d]);
      $("opsHora").innerHTML = hs.map((m, j) => `<button class="op hora${st.h === m ? " on" : ""}" type="button" data-h="${m}" ${ocupada(ds[st.d], j) ? `disabled aria-label="${hhmm(m)}, ocupada"` : ""}>${hhmm(m)}</button>`).join("")
        || (st.d === null ? "" : `<p class="resumen">${tu("Ese día ya no quedan horas: elige otro.", "Ese día ya no quedan horas: elija otro.")}</p>`);
      $("bloqueDia").hidden = st.s === null;
      $("bloqueDatos").hidden = st.h === null;
      if (st.h !== null) $("resumen").textContent = `${D.servicios[st.s][0]}, ${ds[st.d].toLocaleDateString("es-ES", {weekday: "long", day: "numeric", month: "long"})} a las ${hhmm(st.h)}`;
    } else {
      $("bloqueDatos").hidden = st.s === null;
      if (st.s !== null) $("resumen").textContent = D.servicios[st.s][0];
    }
    $("confirmar").disabled = !listo();
  }
  function listo() {
    return $("fNombre").value.trim().length > 1 && $("fTel").value.replace(/\D/g, "").length >= 9 && $("fOk").checked;
  }
  document.addEventListener("click", e => {
    const b = e.target.closest("#opsServicio [data-s], #opsDia [data-d], #opsHora [data-h]");
    if (!b || b.disabled) return;
    if (b.dataset.s !== undefined) st.s = +b.dataset.s;
    if (b.dataset.d !== undefined) { st.d = +b.dataset.d; st.h = null; }
    if (b.dataset.h !== undefined) st.h = +b.dataset.h;
    pintar();
    const sig = b.dataset.s !== undefined ? (CITA ? $("bloqueDia") : $("bloqueDatos")) : b.dataset.h !== undefined ? $("bloqueDatos") : null;
    if (sig) setTimeout(() => sig.scrollIntoView({behavior: "smooth", block: "nearest"}), 30);
  });
  ["fNombre", "fTel", "fExtra", "fOk"].forEach(id => $(id) && $(id).addEventListener("input", pintar));
  $("fOk") && $("fOk").addEventListener("change", pintar);
  let cita = null;   // la última cita pedida (para el calendario)
  $("confirmar").addEventListener("click", () => {
    const s = D.servicios[st.s][0], nombre = $("fNombre").value.trim(), extra = $("fExtra") ? $("fExtra").value.trim() : "";
    let texto;
    if (CITA) {
      const d = dias()[st.d];
      texto = `${nombre}: ${s.toLowerCase()} el ${d.toLocaleDateString("es-ES", {weekday: "long", day: "numeric", month: "long"})} a las ${hhmm(st.h)}.`;
      cita = {servicio: s, dia: d, min: st.h};
    } else {
      const urg = $("fUrgente") && $("fUrgente").checked;
      texto = `${nombre}, ${tu("hemos recibido tu solicitud", "hemos recibido su solicitud")}: ${s.toLowerCase()}.${urg ? " Marcada como urgente." : ""}`;
    }
    if (!D.produccion) {   // demo: la reserva aparece en el panel del dueño (panel.js)
      const d = CITA ? dias()[st.d] : null;
      document.dispatchEvent(new CustomEvent("reserva-demo", {detail: {
        nombre, servicio: s, extra, hora: CITA ? hhmm(st.h) : "",
        dia: d ? (d.toDateString() === new Date().toDateString() ? "hoy" : d.toLocaleDateString("es-ES", {weekday: "long", day: "numeric"})) : ""}}));
    }
    if (D.produccion && D.whatsapp_negocio) {   // web real: la cita llega al WhatsApp del negocio
      const msg = `Hola, soy ${nombre} (${$("fTel").value.trim()}). ${CITA ? "Quiero pedir cita" : "Quiero pedir presupuesto"}: ${$("resumen").textContent}.${extra ? " " + extra : ""}`;
      window.open(`https://wa.me/${D.whatsapp_negocio}?text=${encodeURIComponent(msg)}`, "_blank", "noopener");
    }
    $("textoOk").textContent = texto;
    $("flujo").hidden = true; $("hecho").hidden = false;
    hoja.querySelector(".hoja-panel").scrollTop = 0;
  });
  $("otra").addEventListener("click", () => { st.s = st.d = st.h = null; $("flujo").hidden = false; $("hecho").hidden = true; pintar(); });
  pintar();

  /* La cita, en el calendario del móvil del cliente (archivo .ics con aviso dos horas antes): avisa su propio móvil, gratis */
  const ics = t => t.replace(/[\\,;]/g, m => "\\" + m).replace(/\n/g, "\\n");
  const utc = d => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  $("calendario") && $("calendario").addEventListener("click", () => {
    if (!cita) return;
    const ini = new Date(cita.dia); ini.setHours(Math.floor(cita.min / 60), cita.min % 60, 0, 0);
    const fin = new Date(ini.getTime() + 45 * 60000);
    const txt = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Panteon//Cita//ES", "BEGIN:VEVENT",
      `UID:${ini.getTime()}-${Math.random().toString(36).slice(2)}@cita`, `DTSTAMP:${utc(new Date())}`, `DTSTART:${utc(ini)}`, `DTEND:${utc(fin)}`,
      `SUMMARY:${ics(`${cita.servicio} en ${D.nombre}`)}`, `LOCATION:${ics(D.direccion || "")}`,
      `DESCRIPTION:${ics(`Cita en ${D.nombre}${D.telefono ? ". Teléfono: " + D.telefono : ""}`)}`,
      "BEGIN:VALARM", "TRIGGER:-PT2H", "ACTION:DISPLAY", `DESCRIPTION:${ics("Cita en " + D.nombre)}`, "END:VALARM",
      "END:VEVENT", "END:VCALENDAR"].join("\r\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([txt], {type: "text/calendar;charset=utf-8"}));
    a.download = "cita.ics";
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  });

  /* ---------------------------------------------------------------- WhatsApp con el mensaje ya escrito */
  if ($("wa")) {
    const servicio = () => (D.servicios[0] || [""])[0].toLowerCase();
    const MOTIVOS = CITA ? [
      [R.cta || "Pedir cita", tu(`Hola, quería pedir cita para ${servicio()}. ¿Tenéis hueco esta semana?`, `Hola, quería pedir cita para ${servicio()}. ¿Tienen hueco esta semana?`)],
      ["Preguntar un precio", tu(`Hola, ¿cuánto cuesta ${servicio()}?`, `Hola, ¿podrían decirme cuánto cuesta ${servicio()}?`)],
      ["Cambiar o anular mi cita", tu("Hola, tengo cita el … a las … y necesito cambiarla.", "Hola, tengo cita el … a las … y necesito cambiarla.")],
      ["Otra cosa", "Hola, "],
    ] : [
      [R.cta || "Pedir presupuesto", tu(`Hola, quería pedir presupuesto para ${servicio()}.`, `Hola, quería pedir presupuesto para ${servicio()}.`)],
      ["Mandar fotos de lo que necesito", tu("Hola, os mando unas fotos de lo que necesito: …", "Hola, les mando unas fotos de lo que necesito: …")],
      ["Preguntar un precio", tu(`Hola, ¿cuánto cuesta ${servicio()}?`, `Hola, ¿podrían decirme cuánto cuesta ${servicio()}?`)],
      ["Otra cosa", "Hola, "],
    ];
    $("waMotivos").innerHTML = MOTIVOS.map(([t], i) => `<button class="op" type="button" data-m="${i}">${esc(t)}</button>`).join("");
    $("waMotivos").addEventListener("click", e => {
      const b = e.target.closest("[data-m]"); if (!b) return;
      $("waMotivos").querySelectorAll(".op").forEach(x => x.classList.toggle("on", x === b));
      $("waTexto").value = MOTIVOS[+b.dataset.m][1];
      $("waBloque").hidden = false;
      if ($("waDemo")) $("waDemo").hidden = true;
      setTimeout(() => $("waBloque").scrollIntoView({behavior: "smooth", block: "nearest"}), 30);
    });
    $("waEnviar").addEventListener("click", () => {
      const txt = $("waTexto").value.trim();
      if (!txt) return;
      if (D.produccion && D.whatsapp_negocio) {
        window.open(`https://wa.me/${D.whatsapp_negocio}?text=${encodeURIComponent(txt)}`, "_blank", "noopener");
      } else if ($("waDemo")) {
        $("waDemoMsg").textContent = txt;
        $("waDemo").hidden = false;
        setTimeout(() => $("waDemo").scrollIntoView({behavior: "smooth", block: "nearest"}), 30);
      }
    });
  }

  /* ---------------------------------------------------------------- «¿No te cogemos el teléfono? Te llamamos» */
  if ($("formLlamar")) {
    const valido = () => $("lNombre").value.trim().length > 1 && $("lTel").value.replace(/\D/g, "").length >= 9 && $("lOk").checked;
    ["lNombre", "lTel", "lOk"].forEach(id => $(id).addEventListener("input", () => { $("lEnviar").disabled = !valido(); }));
    $("lOk").addEventListener("change", () => { $("lEnviar").disabled = !valido(); });
    $("formLlamar").addEventListener("submit", e => {
      e.preventDefault();
      if (!valido()) return;
      const n = $("lNombre").value.trim(), t = $("lTel").value.trim(), f = $("lFranja").value;
      if (D.produccion && D.whatsapp_negocio) {
        window.open(`https://wa.me/${D.whatsapp_negocio}?text=${encodeURIComponent(`Hola, soy ${n}. ¿Me podéis llamar al ${t}? ${f}.`)}`, "_blank", "noopener");
      } else {
        document.dispatchEvent(new CustomEvent("llamada-demo", {detail: {nombre: n, telefono: t, franja: f}}));
      }
      $("formLlamar").hidden = true;
      $("llamarOk").textContent = D.produccion ? tu(`Gracias, ${n}. Te llamamos ${f.toLowerCase()}.`, `Gracias, ${n}. Le llamamos ${f.toLowerCase()}.`)
        : `Hecho, ${n}. ${D.nombre} lo recibe en su panel para llamarte ${f.toLowerCase()}.`;
      $("llamarOk").hidden = false;
    });
  }

  /* ---------------------------------------------------------------- demo: lo que el dueño cambia desde su panel */
  function aplicarCambios() {
    if (D.produccion) return;
    let E = {};
    try { E = JSON.parse(localStorage.getItem(CLAVE)) || {}; } catch (e) { E = {}; }
    const W = E.web || {};
    const aviso = $("avisoWeb");
    if (aviso) {
      aviso.hidden = !(W.avisoOn && (W.aviso || "").trim());
      aviso.querySelector("span").textContent = (W.aviso || "").trim();
    }
    Object.entries(W.precios || {}).forEach(([i, v]) => {
      const li = document.querySelector(`#servicios li[data-i="${i}"] .s-p`);
      if (li) li.textContent = v;
      if (D.servicios[+i]) D.servicios[+i][2] = v;
    });
    const fotos = (W.fotos || []).filter(Boolean);
    if ($("trabajos")) {
      $("trabajos").hidden = !fotos.length;
      $("galTrabajos").innerHTML = fotos.map(f => `<img src="${f}" alt="Trabajo de ${esc(D.nombre)}" loading="lazy">`).join("");
    }
    if (st.s === null) pintar();
  }
  aplicarCambios();
  document.addEventListener("web-cambiada", aplicarCambios);
  window.addEventListener("storage", e => { if (e.key === CLAVE) aplicarCambios(); });

  /* ---------------------------------------------------------------- horario de clases: un día cada vez (empieza por hoy) */
  if ($("clases")) {
    const botones = [...document.querySelectorAll(".clases-dias [data-dia]")];
    const ver = i => {
      botones.forEach(b => b.setAttribute("aria-selected", String(+b.dataset.dia === i)));
      document.querySelectorAll(".clases-lista").forEach(l => { l.hidden = +l.dataset.lista !== i; });
    };
    botones.forEach(b => b.addEventListener("click", () => ver(+b.dataset.dia)));
    const hoy = (ahoraMadrid().dia + 6) % 7;   // 0 = lunes
    ver(hoy < botones.length ? hoy : 0);
  }

  /* ---------------------------------------------------------------- chat de ejemplo (recordatorios, presupuestos) */
  const U = D.utilidad || {};
  if (U.tipo === "chat" && $("chatBotones")) {
    const inicial = $("chatMsgs").innerHTML;
    $("chatBotones").addEventListener("click", e => {
      const b = e.target.closest("button"); if (!b) return;
      if (b.dataset.reinicio) { $("chatMsgs").innerHTML = inicial; pintarBotones(); return; }
      const [yo, resp] = U.botones[+b.dataset.i];
      añadir(yo, "yo"); $("chatBotones").innerHTML = "";
      setTimeout(() => { añadir(resp, "ellos"); $("chatBotones").innerHTML = `<button type="button" data-reinicio="1">Ver otra vez</button>`; }, 700);
    });
    const añadir = (t, quien) => { const el = document.createElement("div"); el.className = `msg ${quien}`; el.textContent = t; $("chatMsgs").appendChild(el); };
    const pintarBotones = () => { $("chatBotones").innerHTML = U.botones.map((b, i) => `<button type="button" data-i="${i}">${esc(b[0])}</button>`).join(""); };
  }

  /* ---------------------------------------------------------------- seguimiento del vehículo */
  if (U.tipo === "seguimiento" && $("segAvanzar")) {
    let paso = 0, aceptado = false;
    const pasos = [...document.querySelectorAll(".seg-pasos li")];
    function pintarSeg() {
      pasos.forEach((li, i) => li.classList.toggle("hecho", i <= paso));
      $("segAviso").textContent = U.avisos[paso];
      const extra = $("segExtra");
      extra.hidden = paso !== 1 || aceptado;
      if (!extra.hidden) extra.innerHTML = `<button type="button" data-r="si">Aceptar ${esc(U.extra[1])}</button><button type="button" data-r="no">Llamar al taller</button>`;
      $("segAvanzar").textContent = paso === pasos.length - 1 ? "Empezar de nuevo" : "Siguiente paso";
    }
    $("segExtra").addEventListener("click", e => {
      const b = e.target.closest("button"); if (!b) return;
      aceptado = true; $("segExtra").hidden = true;
      $("segAviso").textContent = b.dataset.r === "si" ? `Perfecto, ${U.quien}: ${U.extra[0].toLowerCase()} aceptado. Seguimos con ello.` : "Te llamamos en unos minutos para explicártelo.";
    });
    $("segAvanzar").addEventListener("click", () => { paso = paso === pasos.length - 1 ? 0 : paso + 1; if (!paso) aceptado = false; pintarSeg(); });
    pintarSeg();
  }
})();

/* ---------------------------------------------------------------- movimiento al hacer scroll (solo movimiento; estilos en demo.css)
   Un único listener de scroll (passive + requestAnimationFrame) calcula --k (cuánto de la portada se ha pasado), encoge la
   cabecera a partir de 40 px y aparta la barra de abajo al bajar deprisa. Un IntersectionObserver SIN unobserve pone «in» a
   cada elemento al entrar y se la quita al salir («up» si salió por arriba): funciona al bajar y al subir.
   Con «reducir movimiento», todo visible y quieto. */
(() => {
  "use strict";
  const raiz = document.documentElement, port = document.querySelector(".portada"), cab = document.querySelector(".cab");
  const barra = document.querySelector(".barra-accion");
  const quieto = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  document.body.classList.add(quieto ? "quieto" : "mov");
  document.querySelectorAll(".portada-t > *").forEach((el, i) => el.style.setProperty("--i", String(Math.min(i, 5))));

  let pedido = false, ultY = window.scrollY, ultT = performance.now(), parado = 0;
  const medir = () => {
    pedido = false;
    const y = window.scrollY, t = performance.now();
    if (cab) cab.classList.toggle("mini", y > 40);
    if (quieto) return;
    if (port) raiz.style.setProperty("--k", (Math.min(1, Math.max(0, y / (port.offsetHeight || 1)))).toFixed(4));
    if (barra) {
      const vel = (y - ultY) / Math.max(1, t - ultT);              // px por ms; > 0 = bajando
      if (vel > 1.1 && y > 120) barra.classList.add("oculta");     // bajando deprisa
      else if (vel < -0.05) barra.classList.remove("oculta");      // subiendo
      clearTimeout(parado);
      parado = setTimeout(() => barra.classList.remove("oculta"), 220);   // vuelve al parar
    }
    ultY = y; ultT = t;
  };
  window.addEventListener("scroll", () => { if (!pedido) { pedido = true; requestAnimationFrame(medir); } }, {passive: true});
  medir();
  if (quieto || !("IntersectionObserver" in window)) return;

  // qué aparece y cómo (la portada tiene su propia entrada; los carruseles con scroll-snap no se animan)
  const TIPOS = [
    [".bloque h2, .utilidad-t > .sub, .bloque .dentro > .sub, .trabajos > h3, .donde-datos > h3", "sube"],
    [".servicios-bloque li", "izq"],                                                     // 4. servicios y precios
    [".donde-datos > p, .donde-datos > .boton, .donde-datos > .llamamos", "sube"],     // 3. dirección, metro, teléfono…
    [".bloque .galeria > img", "mascara"],                                              // 5. galería
    [".ventajas > div, .grupos > li, .clases, .movil", "tarjeta"],                      // 6. tarjetas
    [".presentacion, .opiniones, .faq > details, .bloque .nota", "fundido"],           // 7. textos destacados y reseñas
    [".horario", "sube"],                                                               // 8. horario, como un bloque
    [".donde .mapa", "sube"],                                                           // 9. mapa
    [".bloque .dentro > .boton, .utilidad-t > .boton, .al-panel", "escala"],          // 10. llamada a la acción
    [".pie .dentro", "fundido"],                                                        // 11. pie
  ];
  const vista = new IntersectionObserver(cambios => cambios.forEach(c => {
    const el = c.target;
    if (c.isIntersecting) {
      el.classList.remove("up"); el.classList.add("in");
      if (el.dataset.rv === "escala" && el.matches(".boton") && !el.dataset.latido) {   // un único latido, nunca en bucle
        el.dataset.latido = "1";
        setTimeout(() => { el.classList.add("latido"); el.addEventListener("animationend", () => el.classList.remove("latido"), {once: true}); }, 650);
      }
    } else {
      el.classList.remove("in");
      el.classList.toggle("up", c.boundingClientRect.top < 0);
    }
  }), {threshold: 0.12, rootMargin: "0px 0px -4% 0px"});
  for (const [sel, tipo] of TIPOS) {
    document.querySelectorAll(sel).forEach(el => {
      if (el.closest(".portada, .hoja, .panel, .pisos") || el.parentElement.closest(".rv")) return;
      if (!el.classList.contains("rv")) { el.classList.add("rv"); el.dataset.rv = tipo; }
    });
  }
  document.querySelectorAll(".rv").forEach(el => {
    const puesto = [...el.parentElement.children].filter(x => x.classList.contains("rv")).indexOf(el);
    el.style.setProperty("--d", Math.min(puesto, 5) * 60 + "ms");
    vista.observe(el);
  });
})();
