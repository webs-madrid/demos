/* Panel del dueño dentro de la demo: lo que él usa cada día. Todo funciona en el móvil de quien abre la demo
   (con datos de ejemplo, sin enviar nada): las reservas hechas en la web aparecen aquí, las fotos se hacen de
   verdad con la cámara y el «cliente» las ve y decide en un móvil dentro del panel. Se guarda en localStorage.
   Configuración por sector: paneles.py → datos.panel. */
(() => {
  "use strict";
  const D = JSON.parse(document.getElementById("datos").textContent);
  const P = D.panel;
  const raiz = document.getElementById("panel");
  if (!P || !raiz) return;
  const ICONOS = (document.querySelector('link[href*="demo.css"]')?.getAttribute("href") || "").replace(/demo\.css.*$/, "") + "iconos.svg";
  const CLAVE = "panel1:" + location.pathname;
  const UD = !!D.usted;
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"}[c]));
  const ico = n => `<svg aria-hidden="true"><use href="${ICONOS}#${n}"/></svg>`;
  const rellenar = (t, o = {}) => String(t || "").replace(/\{(\w+)\}/g, (m, k) =>
    k in o ? o[k] : k === "nombre" ? D.nombre : k === "zona" ? P.zona : m);
  const ahora = () => new Date().toLocaleTimeString("es-ES", {hour: "2-digit", minute: "2-digit"});

  /* ---------------------------------------------------------------- estado */
  let E = {};
  try { E = JSON.parse(localStorage.getItem(CLAVE)) || {}; } catch (e) { E = {}; }
  E.reservas = E.reservas || []; E.el = E.el || {}; E.docs = E.docs || []; E.pisos = E.pisos || [];
  E.llamadas = E.llamadas || []; E.web = Object.assign({aviso: "", avisoOn: false, precios: {}, fotos: []}, E.web || {});
  E.recordados = E.recordados || {};
  E.avisos = E.avisos || {}; E.hechos = E.hechos || {};
  const guardar = () => { try { localStorage.setItem(CLAVE, JSON.stringify(E)); } catch (e) { /* sin sitio: sigue en memoria */ } };
  let pestaña = 0, sel = null;

  /* «Te llamamos»: lo que dejan en la web llega aquí (demo.js lanza «llamada-demo») */
  document.addEventListener("llamada-demo", ev => {
    E.llamadas.unshift(Object.assign({cuando: ahora(), nueva: true}, ev.detail));
    E.llamadas = E.llamadas.slice(0, 5);
    guardar();
  });
  /* Las reservas de la web llegan aquí (demo.js lanza «reserva-demo») */
  document.addEventListener("reserva-demo", ev => {
    E.reservas.unshift(Object.assign({cuando: ahora(), nueva: true}, ev.detail));
    E.reservas = E.reservas.slice(0, 6);
    guardar();
  });

  /* ---------------------------------------------------------------- abrir y cerrar */
  let antes = null;
  function abrir(tab) {
    antes = document.activeElement;
    if (typeof tab === "number") pestaña = tab;
    sel = null;
    raiz.hidden = false;
    document.documentElement.style.overflow = "hidden";
    pintar();
    raiz.querySelector(".pn-cab button")?.focus({preventScroll: true});
    if (location.hash !== "#panel") history.replaceState(null, "", "#panel");
  }
  function cerrar() {
    raiz.hidden = true;
    cerrarMovil();
    document.documentElement.style.overflow = "";
    if (location.hash === "#panel") history.replaceState(null, "", location.pathname + location.search);
    E.reservas.forEach(r => r.nueva = false); E.llamadas.forEach(r => r.nueva = false); guardar();
    antes?.focus?.({preventScroll: true});
  }
  document.addEventListener("click", e => {
    if (e.target.closest("[data-abrir-panel]")) {
      e.preventDefault();
      const hoja = document.getElementById("reserva");
      if (hoja && !hoja.hidden) hoja.querySelector("[data-cerrar-reserva]")?.click();
      abrir(0);
    }
  });
  document.addEventListener("keydown", e => {
    if (e.key !== "Escape" || raiz.hidden) return;
    if (!movil.hidden) cerrarMovil(); else cerrar();
  });
  if (location.hash === "#panel") setTimeout(() => abrir(0), 0);

  /* ---------------------------------------------------------------- esqueleto */
  raiz.innerHTML = `
    <div class="pn">
      <header class="pn-cab">
        <button type="button" class="pn-volver" data-cerrar-panel>${ico("flecha")}<span>Web</span></button>
        <div class="pn-tit"><b>Panel de ${esc(D.nombre)}</b><small>Lo que manejas tú desde el móvil. Pruébalo.</small></div>
      </header>
      <nav class="pn-tabs" role="tablist"></nav>
      <main class="pn-cuerpo" tabindex="-1"></main>
      <div class="pn-aviso" role="status" aria-live="polite" hidden></div>
      <div class="pn-movil" hidden>
        <div class="pn-movil-fondo" data-cerrar-movil></div>
        <div class="pn-movil-caja">
          <p class="pn-movil-tit"></p>
          <div class="pn-tel"><div class="pn-tel-pantalla"></div></div>
          <button type="button" class="pn-boton pn-claro" data-cerrar-movil>Volver al panel</button>
        </div>
      </div>
      <input type="file" accept="image/*" capture="environment" class="pn-camara" hidden>
    </div>`;
  const cuerpo = raiz.querySelector(".pn-cuerpo"), tabs = raiz.querySelector(".pn-tabs");
  const movil = raiz.querySelector(".pn-movil"), pantalla = raiz.querySelector(".pn-tel-pantalla");
  const avisoEl = raiz.querySelector(".pn-aviso"), camara = raiz.querySelector(".pn-camara");

  let avisoT;
  function aviso(texto, boton) {
    avisoEl.innerHTML = `<span>${esc(texto)}</span>${boton ? `<button type="button" data-accion="${boton[1]}">${esc(boton[0])}</button>` : ""}`;
    avisoEl.hidden = false;
    clearTimeout(avisoT);
    avisoT = setTimeout(() => avisoEl.hidden = true, 4200);
  }

  function pintar() {
    tabs.innerHTML = P.pestañas.map((t, i) =>
      `<button type="button" role="tab" aria-selected="${i === pestaña}" data-tab="${i}">${esc(t)}${i === 0 && (E.reservas.some(r => r.nueva) || E.llamadas.some(r => r.nueva)) ? `<i class="pn-punto" aria-label="hay nuevas"></i>` : ""}</button>`).join("");
    const vistas = {agenda: [vAgenda, vAvisos, vWeb], seguimiento: [vSeguimiento, vAvisos, vWeb],
                    documentos: [vDocumentos, vPlazos, vWeb], captacion: [vPropietarios, vCompradores, vWeb]}[P.clase];
    if (pestaña >= vistas.length) pestaña = 0;
    cuerpo.innerHTML = vistas[pestaña]();
    pintarQR();
  }

  /* ---------------------------------------------------------------- piezas */
  const hoy = () => { const t = new Date().toLocaleDateString("es-ES", {weekday: "long", day: "numeric", month: "long"}); return t[0].toUpperCase() + t.slice(1); };
  const chip = (t, c = "") => `<span class="pn-chip ${c}">${esc(t)}</span>`;
  const boton = (t, accion, extra = "", c = "") => `<button type="button" class="pn-boton ${c}" data-accion="${accion}" ${extra}>${t}</button>`;
  const primerNombre = s => String(s || "").split(/[ (]/)[0];

  function filaWeb(r) {
    return `<li class="pn-fila pn-web${r.nueva ? " pn-nueva" : ""}">
      <span class="pn-hora">${esc(r.hora || r.cuando)}</span>
      <div><b>${esc(r.nombre)}</b><small>${esc(r.servicio)}${r.dia ? ", " + esc(r.dia) : ""}</small></div>
      ${chip("Desde tu web", "pn-chip-web")}</li>`;
  }
  function bloqueLlamadas() {
    if (!E.llamadas.length) return "";
    return `<section class="pn-bloque"><h3>Te han pedido que les llames</h3><ul class="pn-lista">${E.llamadas.map(l =>
      `<li class="pn-fila${l.nueva ? " pn-nueva" : ""}"><span class="pn-hora">${esc(l.cuando)}</span><div><b>${esc(l.nombre)}</b><small>${esc(l.telefono)}, ${esc((l.franja || "").toLowerCase())}</small></div>
       <a class="pn-boton pn-peq" href="tel:${esc((l.telefono || "").replace(/[^\d+]/g, ""))}">${ico("tel")} Llamar</a></li>`).join("")}</ul></section>`;
  }
  function bloqueWeb(titulo) {
    if (!E.reservas.length) return "";
    return `<section class="pn-bloque"><h3>${esc(titulo)}</h3><ul class="pn-lista">${E.reservas.map(filaWeb).join("")}</ul></section>`;
  }

  /* ---------------------------------------------------------------- AGENDA */
  function vAgenda() {
    const clases = !!P.grupos;
    let h = `<p class="pn-fecha">${esc(hoy())}</p>` + bloqueLlamadas();
    h += bloqueWeb(clases ? "Reservas nuevas desde tu web" : "Citas nuevas desde tu web");
    h += `<section class="pn-bloque"><h3>${esc(P.pestañas[0] === "Hoy" ? "Tu agenda de hoy" : P.pestañas[0] + " de hoy")}</h3><ul class="pn-lista">`;
    P.citas.forEach(([hora, quien, que], i) => {
      if (!quien) {
        if (E.hechos.hueco) {
          h += `<li class="pn-fila"><span class="pn-hora">${esc(hora)}</span><div><b>${esc(P.hueco.quien)}</b><small>Desde la lista de espera</small></div>${chip("Hueco rellenado", "pn-chip-ok")}</li>`;
        } else {
          h += `<li class="pn-fila pn-hueco"><span class="pn-hora">${esc(hora)}</span><div><b>${P.grupos ? "Plaza libre" : "Hueco libre"}</b><small>${esc(P.hueco.motivo)}</small>
            ${boton(`Avisar al primero de la lista de espera`, "hueco", "", "pn-peq")}</div></li>`;
        }
        return;
      }
      const foto = P.foto && quien === (P.foto.fila || P.foto.quien);
      const estado = clases ? "" : chip(i < 3 ? "Confirmada" : "Recordatorio enviado", i < 3 ? "pn-chip-ok" : "");
      h += `<li class="pn-fila"><span class="pn-hora">${esc(hora)}</span><div><b>${esc(quien)}</b><small>${esc(que)}</small>
        ${foto ? (E.hechos.foto ? `<small class="pn-hecho">${ico("camara")} Foto enviada a las ${esc(E.hechos.foto)}</small>` : boton(`${ico("camara")} ${esc(P.foto.boton)}`, "foto-cita", "", "pn-peq pn-claro")) : ""}
        </div>${estado}</li>`;
    });
    h += `</ul></section>`;
    if (P.extra) {
      const x = P.extra, hecho = E.hechos.extra;
      h += `<section class="pn-tarjeta"><h3>${esc(x.titulo)}</h3>
        <p><b>${esc(x.quien)}</b>: ${esc(x.que)}${x.importe ? `, ${esc(x.importe)}` : ""}</p>
        ${hecho ? `<p class="pn-hecho">${ico("check")} ${esc(primerNombre(x.quien))} ${x.clase === "presupuesto" ? `ha aceptado el presupuesto desde su móvil (${esc(x.importe)})` : "ya tiene sus ejercicios en el móvil"}</p>`
                : boton(x.clase === "presupuesto" ? `Mandar el presupuesto a ${esc(primerNombre(x.quien))}` : `Mandar los ejercicios a ${esc(primerNombre(x.quien))}`, "extra")}
      </section>`;
    }
    const v = P.vuelve, enviado = E.hechos.vuelve;
    h += `<section class="pn-tarjeta"><p class="pn-grande">${v.n}</p><h3>${esc(v.titulo)}</h3><p>${esc(v.cuando)}</p>
      ${enviado ? `<p class="pn-hecho">${ico("check")} Así con cada uno: un toque y se abre tu WhatsApp con su nombre y el mensaje escrito.</p>`
                : boton(`Avisar a ${esc(P.vuelve.cliente || P.ejemplo)}`, "vuelve")}</section>`;
    return h;
  }

  /* ---------------------------------------------------------------- SEGUIMIENTO (talleres, reformas) */
  const estadoEl = el => Object.assign({paso: el.paso}, E.el[el.id] || {});
  function placa(el) {
    return P.que === "obra" ? `<span class="pn-dir">${esc(el.placa)}</span>`
      : `<span class="pn-placa"><i>E</i>${esc(el.placa)}</span>`;
  }
  function vSeguimiento() {
    if (sel) return vDetalle(P.elementos.find(e => e.id === sel));
    let h = `<p class="pn-fecha">${esc(hoy())}</p>` + bloqueLlamadas();
    h += bloqueWeb(P.que === "obra" ? "Presupuestos pedidos desde tu web" : "Citas nuevas desde tu web");
    h += `<section class="pn-bloque"><h3>${P.que === "obra" ? "Obras en marcha" : `${P.que === "moto" ? "Motos" : "Coches"} en el taller`}</h3><ul class="pn-tarjetas">`;
    P.elementos.forEach(el => {
      const s = estadoEl(el);
      let estado = chip(P.pasos[s.paso], s.paso === P.pasos.length - 1 ? "pn-chip-ok" : "");
      if (s.decision === "esperando") estado = chip(`Esperando a ${el.cliente}`, "pn-chip-espera");
      if (s.decision === "si") estado = chip(`Aceptado: +${s.precio} €`, "pn-chip-ok");
      if (s.decision === "no") estado = chip("Solo lo acordado");
      h += `<li><button type="button" class="pn-coche" data-accion="ver" data-id="${el.id}">
        ${placa(el)}<b>${esc(el.titulo)}</b><small>${esc(el.cliente)}: ${esc(el.trabajo)}</small>${estado}</button></li>`;
    });
    h += `</ul></section><p class="pn-nota">Toca uno para avisar al cliente o mandarle una foto con precio.</p>`;
    return h;
  }
  function vDetalle(el) {
    const s = estadoEl(el), ultimo = P.pasos.length - 1;
    let h = `<button type="button" class="pn-atras" data-accion="lista">${ico("flecha")} ${P.que === "obra" ? "Todas las obras" : `Todos los ${P.que === "moto" ? "motos" : "coches"}`}</button>
      <section class="pn-ficha">${placa(el)}<h3>${esc(el.titulo)}</h3><p>${esc(el.cliente)}: ${esc(el.trabajo)}</p></section>
      <ol class="pn-pasos">${P.pasos.map((p, i) => `<li class="${i < s.paso ? "hecho" : i === s.paso ? "ahora" : ""}">${esc(p)}</li>`).join("")}</ol>`;
    if (s.paso < ultimo) h += boton(`Pasar a «${esc(P.pasos[s.paso + 1])}»`, "paso", `data-id="${el.id}"`, "pn-ancho");
    else h += `<p class="pn-hecho">${ico("check")} ${esc(el.cliente)} ya sabe que puede pasar a recogerlo.</p>`;
    h += `<p class="pn-nota">Con cada paso le llega un WhatsApp a ${esc(el.cliente)}.</p>`;
    h += `<section class="pn-tarjeta pn-foto-t"><h3>${ico("camara")} ${esc(P.foto.boton)}</h3>`;
    if (s.decision && s.foto) {
      h += `<img class="pn-foto" src="${s.foto}" alt="Foto enviada a ${esc(el.cliente)}">
        <p>${esc(s.nota)}</p><p class="pn-precio">${esc(s.precio)} €</p>`;
      h += s.decision === "esperando" ? `<p class="pn-espera">Enviado a las ${esc(s.hora)}. ${esc(el.cliente)} lo está viendo en su móvil.</p>
          ${boton(`Ver lo que le ha llegado a ${esc(el.cliente)}`, "ver-cliente", `data-id="${el.id}"`, "pn-claro")}`
        : s.decision === "si" ? `<p class="pn-hecho">${ico("check")} ${esc(el.cliente)} ha dicho que sí desde su móvil (${esc(s.precio)} €).</p>`
        : `<p>${esc(el.cliente)} prefiere dejarlo para otro día. Queda apuntado en su ficha.</p>`;
      h += boton("Hacer otra foto", "camara", `data-id="${el.id}"`, "pn-claro pn-peq");
    } else if (s.borrador) {
      h += `<img class="pn-foto" src="${s.borrador}" alt="Foto recién hecha">
        <label class="pn-campo">Qué le dices<textarea data-campo="nota">${esc(P.foto.nota)}</textarea></label>
        <label class="pn-campo">Precio (€)<input data-campo="precio" inputmode="decimal" value="${esc(P.foto.precio)}"></label>
        ${boton(`Enviar a ${esc(el.cliente)}`, "enviar-foto", `data-id="${el.id}"`, "pn-ancho")}
        ${boton("Repetir la foto", "camara", `data-id="${el.id}"`, "pn-claro pn-peq")}`;
    } else {
      h += `<p>Haz una foto de lo que ves (prueba con cualquier cosa) y ponle precio. ${esc(el.cliente)} la ve en su móvil y decide con un toque.</p>
        ${boton(`${ico("camara")} Hacer la foto`, "camara", `data-id="${el.id}"`, "pn-ancho")}`;
    }
    return h + `</section>`;
  }

  /* ---------------------------------------------------------------- DOCUMENTOS (gestorías) */
  function vDocumentos() {
    let h = `<p class="pn-fecha">${esc(hoy())}</p>` + bloqueLlamadas() + bloqueWeb("Consultas nuevas desde tu web");
    h += `<section class="pn-bloque"><h3>Lo que te han mandado tus clientes</h3><ul class="pn-lista">`;
    E.docs.forEach(d => h += `<li class="pn-fila pn-nueva"><img class="pn-mini" src="${d.foto}" alt=""><div><b>${esc(d.cliente)}</b><small>${esc(d.que)}</small></div>${chip(d.cuando, "pn-chip-web")}</li>`);
    P.recibidos.forEach(d => h += `<li class="pn-fila"><span class="pn-icono">${ico("documento")}</span><div><b>${esc(d.cliente)}</b><small>${esc(d.que)}</small></div>${chip(d.cuando)}</li>`);
    h += `</ul></section><section class="pn-tarjeta"><h3>¿Te falta un papel?</h3>
      <p>Se lo pides con un toque y tu cliente te lo manda con una foto desde su móvil. Pruébalo: tú haces de cliente.</p>
      ${boton("Pedir las facturas a Laura Gómez", "pedir-doc")}</section>`;
    return h;
  }
  function vPlazos() {
    let h = `<section class="pn-bloque"><h3>Próximos plazos</h3><ul class="pn-tarjetas">`;
    P.plazos.forEach((p, i) => {
      const hecho = E.hechos["plazo" + i];
      h += `<li><div class="pn-coche"><b>${esc(p.que)}</b><small>Vence el ${esc(p.fecha)}. Afecta a ${p.clientes} clientes.</small>
        ${hecho ? `<p class="pn-hecho">${ico("check")} Aviso por correo a los ${p.clientes}</p>` : boton(`Avisar por correo a los ${p.clientes}`, "plazo", `data-i="${i}"`, "pn-peq")}</div></li>`;
    });
    return h + `</ul></section>` + vResenas();
  }

  /* ---------------------------------------------------------------- CAPTACIÓN (inmobiliarias) */
  function vPropietarios() {
    let h = `<p class="pn-fecha">${esc(hoy())}</p>` + bloqueLlamadas();
    h += `<section class="pn-bloque"><h3>Propietarios que quieren vender</h3><ul class="pn-lista">`;
    E.reservas.forEach(r => h += `<li class="pn-fila pn-nueva"><span class="pn-icono">${ico("casa")}</span><div><b>${esc(r.nombre)}</b><small>${esc(r.servicio)}${r.extra ? ": " + esc(r.extra) : ""}</small></div>${chip("Desde tu web, " + r.cuando, "pn-chip-web")}</li>`);
    P.propietarios.forEach(r => h += `<li class="pn-fila"><span class="pn-icono">${ico("casa")}</span><div><b>${esc(r.cliente)}</b><small>${esc(r.que)}, ${esc(rellenar(r.donde))}</small></div>${chip(r.cuando)}</li>`);
    h += `</ul><p class="pn-nota">Piden la valoración desde tu web a cualquier hora y te llega al momento. Pruébalo en la web: «${esc(D.reserva?.cta || "Valorar")}».</p></section>`;
    return h + vResenas();
  }
  function vCompradores() {
    const piso = E.pisos[0];
    let h = `<section class="pn-tarjeta"><p class="pn-grande">${P.compradores}</p><h3>compradores buscan piso en ${esc(P.zona)}</h3>
      <p>Cada uno ha dejado lo que busca. Cuando entra un piso que encaja, les llega solo, con foto.</p></section>`;
    h += `<section class="pn-tarjeta pn-foto-t"><h3>${ico("camara")} Subir un piso</h3>`;
    if (piso && piso.enviado) {
      h += `<img class="pn-foto" src="${piso.foto}" alt=""><p>${esc(P.piso.que)}, ${esc(P.piso.precio)}</p>
        <p class="pn-hecho">${ico("check")} Avisados ${P.compradores} compradores. Lucía ya ha pedido visita para el jueves.</p>
        ${boton("Subir otro", "camara", "", "pn-claro pn-peq")}`;
    } else if (piso) {
      h += `<img class="pn-foto" src="${piso.foto}" alt=""><p>${esc(P.piso.que)}, ${esc(P.piso.precio)}</p>
        ${boton(`Avisar a los ${P.compradores} compradores`, "avisar-piso", "", "pn-ancho")}`;
    } else {
      h += `<p>Haz una foto (de lo que sea, para probar) y verás cómo le llega a un comprador.</p>${boton(`${ico("camara")} Hacer la foto`, "camara", "", "pn-ancho")}`;
    }
    return h + `</section>`;
  }

  /* ---------------------------------------------------------------- AVISOS: un toque cada uno */
  function vAvisos() {
    let h = "";
    if (P.clase === "agenda") {
      const manana = (P.citas || []).filter(c => c[1]).slice(0, 4);
      h += `<section class="pn-bloque"><h3>${P.grupos ? "Clases de mañana" : "Citas de mañana"}</h3>
        <p class="pn-nota">Un toque y se abre tu WhatsApp con el recordatorio escrito; tú le das a enviar. Y quien reserva en tu web se lo apunta en su calendario.</p>
        <ul class="pn-lista">${manana.map(([hora, quien, que], i) => `<li class="pn-fila"><span class="pn-hora">${esc(hora)}</span>
          <div><b>${esc(quien)}</b><small>${esc(que)}</small></div>
          ${E.recordados[i] ? chip("Recordado", "pn-chip-ok") : boton("Recordar", "recordar", `data-i="${i}"`, "pn-peq")}</li>`).join("")}</ul></section>`;
    } else {
      const otros = P.avisos.filter(a => !/reseña/i.test(a.t));
      h += `<section class="pn-bloque"><h3>Avisos con un toque</h3>
        <p class="pn-nota">Se abre tu WhatsApp con el mensaje escrito y el nombre de tu cliente; tú le das a enviar.</p>
        <ul class="pn-avisos">${otros.map((a, i) => `<li><span class="pn-icono">${ico("chat")}</span><div><b>${esc(a.t)}</b><small>${esc(a.d)}</small>
          ${boton("Ver el mensaje", "aviso-ej", `data-i="${P.avisos.indexOf(a)}"`, "pn-peq pn-claro")}</div></li>`).join("")}</ul></section>`;
    }
    return h + vResenas();
  }

  /* ---------------------------------------------------------------- RESEÑAS: pedirlas con un toque y cartel con QR */
  function vResenas() {
    const r = P.avisos.find(a => /reseña/i.test(a.t));
    return `<section class="pn-tarjeta pn-resenas"><h3>${ico("check")} Opiniones en Google</h3>
      <p>Después de atender a alguien, un toque y le llega tu enlace para que deje su opinión.</p>
      ${r ? boton(`Pedir opinión a ${esc(P.ejemplo)}`, "pedir-resena", "", "pn-ancho") : ""}
      <div class="pn-qr"><div class="pn-qr-img" id="qrResena" aria-label="Código QR para dejar una opinión"></div>
      <div><b>Cartel para el mostrador</b><small>Tus clientes lo escanean y dejan su opinión en tu ficha de Google.</small>
      ${boton("Descargar el cartel", "cartel", "", "pn-peq pn-claro")}</div></div></section>`;
  }
  function pintarQR() {
    const caja = cuerpo.querySelector("#qrResena");
    if (!caja || typeof qrcode !== "function") return;
    const q = qrcode(0, "M"); q.addData(P.resena_url || location.href); q.make();
    caja.innerHTML = q.createSvgTag({cellSize: 4, margin: 2, scalable: true});
  }
  function cartel() {
    if (typeof qrcode !== "function") return;
    const q = qrcode(0, "M"); q.addData(P.resena_url || location.href); q.make();
    const n = q.getModuleCount(), lado = 1200, celda = Math.floor(620 / n), x0 = (lado - celda * n) / 2, y0 = 360;
    const c = document.createElement("canvas"); c.width = lado; c.height = 1600;
    const g = c.getContext("2d");
    g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height);
    g.fillStyle = "#14161a"; g.textAlign = "center";
    g.font = "700 74px -apple-system, Segoe UI, Roboto, sans-serif"; g.fillText("¿Te hemos atendido bien?", lado / 2, 170);
    g.font = "400 48px -apple-system, Segoe UI, Roboto, sans-serif"; g.fillText("Déjanos tu opinión en Google", lado / 2, 260);
    for (let r = 0; r < n; r++) for (let k = 0; k < n; k++) if (q.isDark(r, k)) g.fillRect(x0 + k * celda, y0 + r * celda, celda, celda);
    g.font = "700 64px -apple-system, Segoe UI, Roboto, sans-serif"; g.fillText(D.nombre, lado / 2, y0 + celda * n + 150);
    g.font = "400 40px -apple-system, Segoe UI, Roboto, sans-serif"; g.fillStyle = "#5b6370"; g.fillText("Apunta la cámara del móvil al código", lado / 2, y0 + celda * n + 230);
    const a = document.createElement("a"); a.href = c.toDataURL("image/png"); a.download = "cartel-opiniones.png";
    document.body.appendChild(a); a.click(); a.remove();
  }

  /* ---------------------------------------------------------------- TU WEB: lo cambias tú desde el móvil */
  function vWeb() {
    const W = E.web;
    return `<p class="pn-nota pn-intro">Lo que cambies aquí sale al momento en tu web. Pruébalo y dale a «Ver mi web».</p>
      <section class="pn-tarjeta"><h3>Aviso en tu web</h3>
        <p>Sale arriba del todo, para cierres, vacaciones o cambios de horario.</p>
        <label class="pn-campo">Texto del aviso<textarea data-web="aviso" placeholder="Cerrado el lunes 8 por festivo. El martes, horario normal.">${esc(W.aviso)}</textarea></label>
        <div class="pn-botones">${boton(W.avisoOn ? "Cambiar el aviso" : "Poner el aviso", "web-aviso")}${W.avisoOn ? boton("Quitarlo", "web-quitar", "", "pn-claro") : ""}</div>
      </section>
      <section class="pn-tarjeta"><h3>Precios</h3>
        <p>Cambia un precio y dale a guardar.</p>
        <ul class="pn-precios">${D.servicios.map((x, i) => `<li><span>${esc(x[0])}</span><input data-precio="${i}" value="${esc(W.precios[i] ?? x[2])}" aria-label="Precio de ${esc(x[0])}"></li>`).join("")}</ul>
        ${boton("Guardar precios", "web-precios", "", "pn-ancho")}
      </section>
      <section class="pn-tarjeta pn-foto-t"><h3>${ico("camara")} Fotos de tus trabajos</h3>
        <p>Haz una foto con el móvil y sale en tu web, en «Nuestros trabajos».</p>
        <div class="pn-fotos">${W.fotos.map((f, i) => `<figure><img src="${f}" alt=""><button type="button" data-accion="quitar-foto" data-i="${i}" aria-label="Quitar foto">${ico("cerrar")}</button></figure>`).join("")}</div>
        ${boton(`${ico("camara")} Añadir una foto`, "web-foto", "", "pn-ancho")}
      </section>
      <section class="pn-tarjeta"><h3>Tus clientes, en una hoja de cálculo</h3>
        <p>Nombre, teléfono y último servicio de cada cliente. Te la descargas cuando quieras: son tuyos.</p>
        ${boton("Descargar mis clientes", "descargar", "", "pn-claro")}
      </section>
      ${boton("Ver mi web", "ver-web", "", "pn-ancho")}`;
  }
  function avisarWeb(texto) {
    guardar();
    document.dispatchEvent(new CustomEvent("web-cambiada"));
    aviso(texto, ["Ver mi web", "ver-web"]);
  }
  function descargarClientes() {
    const filas = [["Nombre", "Teléfono", "Último servicio", "Desde"]];
    E.reservas.forEach(r => filas.push([r.nombre, "", r.servicio, "tu web"]));
    (P.citas || []).filter(c => c[1] && !P.grupos).forEach((c, i) => filas.push([c[1], `6${String(10000000 + i * 1234567).slice(0, 8)}`, c[2], "agenda"]));
    (P.elementos || []).forEach((e, i) => filas.push([e.cliente, `6${String(20000000 + i * 7654321).slice(0, 8)}`, `${e.titulo} (${e.placa}): ${e.trabajo}`, "taller"]));
    (P.recibidos || []).forEach(d => filas.push([d.cliente, "", d.que, "documentos"]));
    (P.propietarios || []).forEach(d => filas.push([d.cliente, "", d.que, "valoración"]));
    const csv = "\ufeff" + filas.map(f => f.map(x => `"${String(x ?? "").replace(/"/g, '""')}"`).join(";")).join("\r\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([csv], {type: "text/csv;charset=utf-8"}));
    a.download = "mis-clientes.csv";
    document.body.appendChild(a); a.click(); a.remove();
    aviso("Descargada: mis-clientes.csv (con los datos de ejemplo de esta demo).");
  }

  /* ---------------------------------------------------------------- el móvil del cliente */
  let pasos = [];
  function abrirMovil(titulo, cliente) {
    pasos.forEach(clearTimeout); pasos = [];
    raiz.querySelector(".pn-movil-tit").textContent = titulo;
    pantalla.innerHTML = `<div class="wa-cab"><span class="wa-av">${esc(D.iniciales || "")}</span><div><b>${esc(D.nombre)}</b><small>WhatsApp</small></div></div>
      <div class="wa-msgs"></div>`;
    movil.hidden = false;
    movil.querySelector(".pn-movil-caja button")?.focus({preventScroll: true});
    return pantalla.querySelector(".wa-msgs");
  }
  function cerrarMovil() {
    if (movil.hidden) return;
    pasos.forEach(clearTimeout); pasos = [];
    movil.hidden = true;
    pintar();
  }
  function burbuja(msgs, html, quien = "ellos", espera = 0) {
    pasos.push(setTimeout(() => {
      const b = document.createElement("div");
      b.className = `wa-msg ${quien}`;
      b.innerHTML = html + `<span class="wa-hora">${ahora()}</span>`;
      msgs.appendChild(b);
      msgs.scrollTop = msgs.scrollHeight;
    }, espera));
  }

  /* ---------------------------------------------------------------- cámara */
  let destinoFoto = null;
  function pedirFoto(destino) { destinoFoto = destino; camara.value = ""; camara.click(); }
  camara.addEventListener("change", () => {
    const f = camara.files && camara.files[0];
    if (!f || !destinoFoto) return;
    const img = new Image(), url = URL.createObjectURL(f);
    img.onload = () => {
      const k = Math.min(1, 1100 / Math.max(img.naturalWidth, img.naturalHeight));
      const c = document.createElement("canvas");
      c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
      c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      const dato = c.toDataURL("image/jpeg", 0.78);
      const d = destinoFoto; destinoFoto = null;
      d(dato);
    };
    img.onerror = () => { URL.revokeObjectURL(url); aviso("No se ha podido leer esa foto. Prueba con otra."); };
    img.src = url;
  });

  /* ---------------------------------------------------------------- acciones */
  raiz.addEventListener("click", e => {
    if (e.target.closest("[data-cerrar-panel]")) return cerrar();
    if (e.target.closest("[data-cerrar-movil]")) return cerrarMovil();
    const t = e.target.closest("[data-tab]");
    if (t) { pestaña = +t.dataset.tab; sel = null; pintar(); cuerpo.scrollTop = 0; return; }
    const b = e.target.closest("[data-accion]");
    if (!b) return;
    const acc = b.dataset.accion, id = b.dataset.id;
    const el = id && P.elementos ? P.elementos.find(x => x.id === id) : null;
    const st = el ? (E.el[id] = E.el[id] || {}) : null;
    switch (acc) {
      case "ver": sel = id; pintar(); cuerpo.scrollTop = 0; break;
      case "recordar": {
        const c = (P.citas || []).filter(x => x[1])[+b.dataset.i];
        const msgs = abrirMovil(`Tu WhatsApp, con el recordatorio para ${primerNombre(c[1])}`);
        burbuja(msgs, esc(rellenar(P.avisos[0].m, {cliente: primerNombre(c[1]), hora: c[0], servicio: (c[2] || "").toLowerCase()})), "ellos", 150);
        burbuja(msgs, "1", "yo", 1700);
        E.recordados[b.dataset.i] = true; guardar();
        break;
      }
      case "aviso-ej": {
        const a = P.avisos[+b.dataset.i], quien = P.clase === "seguimiento" ? (P.elementos[0] || {}).cliente : P.ejemplo;
        const msgs = abrirMovil(`Así le llega a ${quien}`);
        burbuja(msgs, esc(rellenar(a.m, {cliente: quien})), "ellos", 150);
        break;
      }
      case "pedir-resena": {
        const a = P.avisos.find(x => /reseña/i.test(x.t));
        const msgs = abrirMovil(`Así le llega a ${P.ejemplo}`);
        burbuja(msgs, esc(rellenar(a.m, {cliente: P.ejemplo})).replace("g.page/r/…", "<u>enlace a tu ficha de Google</u>"), "ellos", 150);
        burbuja(msgs, UD ? "Hecha. Muy contento con el trato." : "¡Hecho! Cinco estrellas.", "yo", 1900);
        break;
      }
      case "cartel": cartel(); break;
      case "web-aviso": {
        const t = cuerpo.querySelector('[data-web="aviso"]').value.trim();
        if (!t) { aviso("Escribe primero el texto del aviso."); break; }
        Object.assign(E.web, {aviso: t, avisoOn: true}); pintar(); avisarWeb("Aviso puesto: ya sale arriba en tu web.");
        break;
      }
      case "web-quitar": E.web.avisoOn = false; pintar(); avisarWeb("Aviso quitado de tu web."); break;
      case "web-precios": {
        cuerpo.querySelectorAll("[data-precio]").forEach(inp => {
          const i = inp.dataset.precio, v = inp.value.trim(), orig = (D.servicios[+i] || [])[2];
          if (v && v !== orig) E.web.precios[i] = v; else if (!v || v === orig) delete E.web.precios[i];
        });
        avisarWeb("Precios guardados: ya salen en tu web.");
        break;
      }
      case "web-foto":
        pedirFoto(dato => { E.web.fotos.unshift(dato); E.web.fotos = E.web.fotos.slice(0, 6); pintar(); avisarWeb("Foto subida: ya sale en «Nuestros trabajos»."); });
        break;
      case "quitar-foto": E.web.fotos.splice(+b.dataset.i, 1); pintar(); avisarWeb("Foto quitada de tu web."); break;
      case "descargar": descargarClientes(); break;
      case "ver-web": {
        cerrar();
        const destino = E.web.avisoOn ? document.getElementById("avisoWeb") : E.web.fotos.length ? document.getElementById("trabajos") : document.getElementById("servicios");
        if (destino) setTimeout(() => destino.scrollIntoView({behavior: "smooth", block: "start"}), 80);
        break;
      }
      case "lista": sel = null; pintar(); break;
      case "paso": {
        const s = estadoEl(el);
        st.paso = Math.min(P.pasos.length - 1, s.paso + 1); guardar(); pintar();
        aviso(`Listo el aviso para ${el.cliente}: «${P.pasos[st.paso]}».`, ["Ver lo que le llega", "ver-paso:" + id]);
        break;
      }
      case "camara":
        pedirFoto(dato => {
          if (P.clase === "captacion") { E.pisos.unshift({foto: dato}); E.pisos = E.pisos.slice(0, 1); }
          else Object.assign(st, {borrador: dato, decision: null, foto: null});
          guardar(); pintar();
        });
        break;
      case "enviar-foto": {
        const nota = cuerpo.querySelector('[data-campo="nota"]').value.trim() || P.foto.nota;
        const precio = (cuerpo.querySelector('[data-campo="precio"]').value.trim() || P.foto.precio).replace(/[^\d.,]/g, "");
        Object.assign(st, {foto: st.borrador, borrador: null, nota, precio, decision: "esperando", hora: ahora()});
        guardar(); pintar();
        verCliente(el, true);
        break;
      }
      case "ver-cliente": verCliente(el, false); break;
      case "hueco": {
        const msgs = abrirMovil(`Así le llega a ${P.hueco.quien}, el primero de la lista de espera`);
        burbuja(msgs, esc(rellenar(P.hueco.m)), "ellos", 150);
        burbuja(msgs, "SÍ", "yo", 1700);
        burbuja(msgs, esc(UD ? `Perfecto, ${P.hueco.quien}. Le esperamos hoy a las ${P.hueco.hora}.` : `¡Hecho, ${P.hueco.quien}! Te esperamos hoy a las ${P.hueco.hora}.`), "ellos", 2600);
        pasos.push(setTimeout(() => { E.hechos.hueco = true; guardar(); }, 2700));
        break;
      }
      case "vuelve": {
        const nombre = P.vuelve.cliente || P.ejemplo;
        const msgs = abrirMovil(`Así le llega a ${nombre}`);
        burbuja(msgs, esc(rellenar(P.vuelve.m, {cliente: nombre})), "ellos", 150);
        burbuja(msgs, UD ? "Sí, por favor. ¿Tiene algo el jueves por la tarde?" : "¡Sí! ¿Tienes algo el jueves por la tarde?", "yo", 1900);
        pasos.push(setTimeout(() => { E.hechos.vuelve = true; guardar(); }, 2000));
        break;
      }
      case "foto-cita":
        pedirFoto(dato => {
          const msgs = abrirMovil(`Así le llega a ${P.foto.quien}`);
          burbuja(msgs, `<img src="${dato}" alt="">` + esc(P.foto.nota), "ellos", 150);
          if (P.foto.pide) burbuja(msgs, esc(P.foto.pide), "ellos", 900);
          burbuja(msgs, UD ? "¡Muchísimas gracias! Qué tranquilidad." : "¡Me encanta! Muchas gracias.", "yo", 2300);
          E.hechos.foto = ahora(); guardar();
        });
        break;
      case "extra": {
        const x = P.extra, quien = primerNombre(x.quien);
        const msgs = abrirMovil(`Así le llega a ${quien}`);
        burbuja(msgs, esc(rellenar(x.m, {cliente: quien, que: x.que, importe: x.importe || "", plazos: x.plazos || ""})), "ellos", 150);
        const enlace = x.clase === "presupuesto"
          ? `<div class="wa-tarjeta"><b>${esc(x.que)}</b><span>${esc(x.importe)} ${esc(x.plazos || "")}</span><button type="button" data-accion="aceptar-extra">Aceptar el presupuesto</button></div>`
          : `<div class="wa-tarjeta"><b>${esc(x.que)}</b><span>Con vídeo de cada ejercicio</span><button type="button" data-accion="aceptar-extra">Ver mis ejercicios</button></div>`;
        burbuja(msgs, enlace, "ellos", 700);
        break;
      }
      case "aceptar-extra": {
        E.hechos.extra = true; guardar();
        const msgs = pantalla.querySelector(".wa-msgs");
        b.disabled = true; b.textContent = P.extra.clase === "presupuesto" ? "Aceptado" : "Abiertos";
        burbuja(msgs, esc(P.extra.clase === "presupuesto" ? "Aceptado. ¿Cuándo empezamos?" : "Hecho el primero. ¡Gracias!"), "yo", 300);
        burbuja(msgs, esc(UD ? "Perfecto. Le llamamos hoy para darle la primera cita." : "¡Genial! Te llamamos hoy."), "ellos", 1400);
        break;
      }
      case "pedir-doc": {
        const msgs = abrirMovil("Tú haces de cliente: así le llega a Laura");
        burbuja(msgs, esc(rellenar(P.pide.m, {cliente: "Laura"})), "ellos", 150);
        burbuja(msgs, `<div class="wa-tarjeta"><b>Mandar documentos a ${esc(D.nombre)}</b><span>Facturas de diciembre</span>
          <button type="button" data-accion="doc-foto">${ico("camara")} Hacer la foto</button></div>`, "ellos", 700);
        break;
      }
      case "doc-foto":
        pedirFoto(dato => {
          E.docs.unshift({cliente: "Laura Gómez (autónoma)", que: "Facturas de diciembre (foto)", foto: dato, cuando: "Ahora"});
          E.docs = E.docs.slice(0, 3); guardar();
          const msgs = pantalla.querySelector(".wa-msgs");
          if (msgs) {
            burbuja(msgs, `<img src="${dato}" alt="">`, "yo", 100);
            burbuja(msgs, esc("Recibido, Laura. Ya lo tenemos para su IVA. Gracias."), "ellos", 1200);
          }
        });
        break;
      case "plazo": {
        const p = P.plazos[+b.dataset.i];
        const msgs = abrirMovil(`Así le llega a cada uno de los ${p.clientes}`);
        burbuja(msgs, esc(rellenar(P.m_plazo, {cliente: "Manuel", fecha: p.fecha, que: p.que})), "ellos", 150);
        burbuja(msgs, "Gracias. Mañana se las mando.", "yo", 1800);
        E.hechos["plazo" + b.dataset.i] = true; guardar();
        break;
      }
      case "avisar-piso": {
        const piso = E.pisos[0];
        const msgs = abrirMovil(`Así les llega a los ${P.compradores} compradores`);
        burbuja(msgs, `<img src="${piso.foto}" alt="">` + esc(rellenar(P.m_piso, {cliente: "Lucía", que: P.piso.que, precio: P.piso.precio})), "ellos", 150);
        burbuja(msgs, UD ? "Me interesa mucho. ¿Podría verlo el jueves?" : "¡Me interesa! ¿Puedo verlo el jueves?", "yo", 1900);
        piso.enviado = true; guardar();
        break;
      }
      default:
        if (acc.startsWith("ver-paso:")) {
          const e2 = P.elementos.find(x => x.id === acc.slice(9)), s = estadoEl(e2);
          const msgs = abrirMovil(`Así le llega a ${e2.cliente}`);
          burbuja(msgs, esc(rellenar(P.avisos_paso[s.paso], {cliente: e2.cliente, titulo: e2.titulo})), "ellos", 150);
          avisoEl.hidden = true;
        }
    }
  });

  /* La página que abre el cliente desde el WhatsApp: su coche (u obra), la foto y la decisión */
  function verCliente(el, nuevo) {
    const s = estadoEl(el);
    const msgs = abrirMovil(`Así le llega a ${el.cliente}`);
    burbuja(msgs, esc(UD ? `Hola, ${el.cliente}. Le mandamos una foto de su ${el.titulo.toLowerCase()}.` : `Hola, ${el.cliente}: te mandamos una foto de tu ${P.que === "obra" ? el.titulo.toLowerCase() : el.titulo}.`), "ellos", nuevo ? 150 : 0);
    burbuja(msgs, `<div class="wa-tarjeta"><img src="${s.foto}" alt=""><b>${esc(s.nota)}</b><span>${esc(s.precio)} €</span>
      <button type="button" data-accion="abrir-pagina" data-id="${el.id}">Ver y decidir</button></div>`, "ellos", nuevo ? 800 : 0);
  }
  pantalla.addEventListener("click", e => {
    const b = e.target.closest("[data-accion]");
    if (!b) return;
    const acc = b.dataset.accion;
    if (acc === "abrir-pagina") {
      const el = P.elementos.find(x => x.id === b.dataset.id), s = estadoEl(el);
      pantalla.innerHTML = `<div class="cl">
        <p class="cl-negocio">${esc(D.nombre)}</p>
        <h4>${P.que === "obra" ? "Tu obra" : `Tu ${esc(el.titulo)}`}</h4>${placa(el)}
        <ol class="pn-pasos cl-pasos">${P.pasos.map((p, i) => `<li class="${i < s.paso ? "hecho" : i === s.paso ? "ahora" : ""}">${esc(p)}</li>`).join("")}</ol>
        <img class="cl-foto" src="${s.foto}" alt="">
        <p class="cl-nota">${esc(s.nota)}</p>
        <p class="cl-precio">${esc(s.precio)} €<small>IVA incluido</small></p>
        ${s.decision === "esperando" ? `<button type="button" class="pn-boton pn-ancho" data-accion="decidir" data-r="si" data-id="${el.id}">${esc(P.foto.si)}</button>
        <button type="button" class="pn-boton pn-claro pn-ancho" data-accion="decidir" data-r="no" data-id="${el.id}">${esc(P.foto.no)}</button>`
          : `<p class="pn-hecho">${ico("check")} Ya lo has decidido.</p>`}
      </div>`;
      pantalla.scrollTop = 0;
      e.stopPropagation();
    } else if (acc === "decidir") {
      const el = P.elementos.find(x => x.id === b.dataset.id);
      E.el[el.id].decision = b.dataset.r; guardar();
      pantalla.querySelector(".cl").insertAdjacentHTML("beforeend",
        `<p class="pn-hecho cl-ok">${ico("check")} ${b.dataset.r === "si" ? "Hecho. El taller ya lo sabe y sigue con ello." : "Hecho. Queda anotado para la próxima vez."}</p>`);
      pantalla.querySelectorAll("[data-accion=decidir]").forEach(x => x.disabled = true);
      setTimeout(() => { if (!movil.hidden) aviso(`${el.cliente} ha contestado desde su móvil.`); }, 600);
      e.stopPropagation();
    }
  }, true);

  /* El aviso flotante también tiene su botón («Ver lo que le llega») */
  avisoEl.addEventListener("click", e => {
    const b = e.target.closest("[data-accion]");
    if (!b) return;
    const falso = document.createElement("button");
    falso.dataset.accion = b.dataset.accion;
    falso.hidden = true;
    cuerpo.appendChild(falso);
    falso.click();
    falso.remove();
  });
})();
