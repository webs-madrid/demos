/* Webs de negocios: reserva, «abierto hoy», chat de ejemplo, seguimiento del vehículo y asistente.
   Lee los datos de <script id="datos" type="application/json">. Sin dependencias. */
(() => {
  "use strict";
  const D = JSON.parse(document.getElementById("datos").textContent);
  const $ = id => document.getElementById(id);
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"}[c]));
  const UD = !!D.usted;
  const DIAS = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];
  const CORTOS = ["dom", "lun", "mar", "mié", "jue", "vie", "sáb"];
  const hhmm = m => m >= 1440 ? "24:00" : `${Math.floor(m / 60)}:${String(m % 60).padStart(2, "0")}`;
  const franjas = jsDia => D.horario[String((jsDia + 6) % 7)] || [];   // JS: 0 = domingo; datos: 0 = lunes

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

  /* ---------------------------------------------------------------- hoja de reserva */
  const hoja = $("reserva");
  let antes = null;
  function abrirHoja() {
    if (!hoja || !hoja.hidden) return;
    antes = document.activeElement;
    hoja.hidden = false;
    document.documentElement.style.overflow = "hidden";
    abrir(false);
    const panel = hoja.querySelector(".hoja-panel"); panel.scrollTop = 0; panel.focus({preventScroll: true});
  }
  function cerrarHoja() {
    if (!hoja || hoja.hidden) return;
    hoja.hidden = true;
    document.documentElement.style.overflow = "";
    if (antes && antes.focus) antes.focus({preventScroll: true});
  }
  document.addEventListener("click", e => {
    const a = e.target.closest("[data-abrir-reserva]");
    if (a) { e.preventDefault(); abrirHoja(); return; }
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
  document.addEventListener("keydown", e => {
    if (e.key !== "Escape") return;
    if (hoja && !hoja.hidden) cerrarHoja(); else if (!$("asisPanel").hidden) abrir(false);
  });
  if (location.hash === "#reserva") setTimeout(abrirHoja, 0);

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
        || (st.d === null ? "" : `<p class="resumen">${UD ? "Ese día ya no quedan horas: elija otro." : "Ese día ya no quedan horas: elige otro."}</p>`);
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
  $("confirmar").addEventListener("click", () => {
    const s = D.servicios[st.s][0], nombre = $("fNombre").value.trim(), extra = $("fExtra") ? $("fExtra").value.trim() : "";
    let texto;
    if (CITA) {
      const d = dias()[st.d];
      texto = `${nombre}: ${s.toLowerCase()} el ${d.toLocaleDateString("es-ES", {weekday: "long", day: "numeric", month: "long"})} a las ${hhmm(st.h)}.`;
    } else {
      const urg = $("fUrgente") && $("fUrgente").checked;
      texto = `${nombre}, ${UD ? "hemos recibido su solicitud" : "hemos recibido tu solicitud"}: ${s.toLowerCase()}.${urg ? " Marcada como urgente." : ""}`;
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

  /* ---------------------------------------------------------------- asistente */
  const A = D.asistente || {};
  const textoHorario = () => {
    const filas = [...document.querySelectorAll("#tablaHorario tr")].map(tr => `${tr.cells[0].textContent}: ${[...tr.cells[1].querySelectorAll(".fr")].map(s => s.textContent).join(" y ")}`);
    return filas.join("\n") + (D.horario_ejemplo ? "\n(horario de ejemplo)" : "");
  };
  const tu = (t, u) => UD ? u : t;
  function responder(q) {
    const t = q.toLowerCase();
    for (const [patron, respuesta] of (A.extra || [])) if (new RegExp(patron, "i").test(t)) return [respuesta];
    if (/hora|abr|cerr|horario/.test(t)) return ["Nuestro horario:\n" + textoHorario()];
    if (/d[oó]nde|direcci|llegar|ubicaci|calle|zona/.test(t)) return [`Estamos en ${D.direccion}.`];
    if (/precio|cu[aá]nto|cuesta|tarifa|vale|alquiler|compra|revisi|aceite|neum|mes/.test(t)) return [A.precios || tu("Te paso los precios por WhatsApp.", "Le paso los precios por WhatsApp.")];
    if (/reserv|cita|pedir|visita|prueba|presupuesto|matr[ií]c|apunt|valor|vender|clase/.test(t)) return [A.hecho || tu("Claro, te llevo a las reservas 👇", "Claro, le llevo a las reservas 👇"), "#reserva"];
    if (/hola|buenas|hey/.test(t)) return [A.hola];
    if (/tel[eé]fono|llamar|whatsapp/.test(t) && D.telefono) return [`${tu("Llámanos", "Llámenos")} o ${tu("escríbenos", "escríbanos")} al ${D.telefono}.`];
    return [tu(`Eso te lo contesta en persona el equipo de ${D.nombre}: les paso tu mensaje y te escriben por WhatsApp en cuanto puedan.`,
               `Eso se lo contesta en persona el equipo de ${D.nombre}: les paso su mensaje y le escriben por WhatsApp en cuanto puedan.`)];
  }
  const msgs = $("asisMsgs");
  function decir(t, quien) { const el = document.createElement("div"); el.className = `msg ${quien}`; el.textContent = t; msgs.appendChild(el); msgs.scrollTop = msgs.scrollHeight; }
  function preguntar(q) {
    decir(q, "yo");
    const [r, ancla] = responder(q);
    setTimeout(() => { decir(r, "ellos"); if (ancla) setTimeout(abrirHoja, 1100); }, 450);
  }
  $("asisRap").innerHTML = (A.rapidas || []).map(r => `<button type="button">${esc(r)}</button>`).join("");
  $("asisRap").addEventListener("click", e => { const b = e.target.closest("button"); if (b) preguntar(b.textContent); });
  $("asisForm").addEventListener("submit", e => { e.preventDefault(); const v = $("asisTxt").value.trim(); if (v) { preguntar(v); $("asisTxt").value = ""; } });
  function abrir(si) {
    $("asisPanel").hidden = !si; $("asisAbrir").setAttribute("aria-expanded", si);
    if (si && !msgs.childElementCount) decir(A.hola || tu(`¡Hola! Soy el asistente de ${D.nombre}. ¿En qué te ayudo?`, `Hola, soy el asistente de ${D.nombre}. ¿En qué le puedo ayudar?`), "ellos");
  }
  $("asisAbrir").addEventListener("click", () => abrir($("asisPanel").hidden));
  $("asisCerrar").addEventListener("click", () => abrir(false));
})();
