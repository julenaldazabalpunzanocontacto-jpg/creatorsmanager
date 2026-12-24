/* CreatorsManager · site.js */

/* ============================================================
   FORMULARIOS → FORMSUBMIT
   Los formularios envían los datos a FormSubmit, que los
   reenvía al correo de CreatorsManager. Endpoint AJAX público,
   sin claves en el cliente.
   ============================================================ */
const FORM_ENDPOINT = "https://formsubmit.co/ajax/56c73268d8ef244efcab2c1bc6029465";

const LANG = document.documentElement.lang === "en" ? "en" : "es";
const TXT = {
  es: {
    enviando: "Enviando...",
    ok: "Recibido. Te contestamos en menos de 24 h laborables.",
    error: "No se ha podido enviar. Escríbenos a contacto@creatorsmanager.es",
    sinClave: "El formulario aún no está activado. Escríbenos a contacto@creatorsmanager.es"
  },
  en: {
    enviando: "Sending...",
    ok: "Got it. We reply within 24 business hours.",
    error: "Something went wrong. Email us at contacto@creatorsmanager.es",
    sinClave: "This form is not active yet. Email us at contacto@creatorsmanager.es"
  }
}[LANG];

/* ---------- Menú móvil ---------- */
const burger = document.querySelector(".nav-burger");
const links = document.querySelector(".nav-links");
if (burger && links) {
  burger.addEventListener("click", () => {
    const abierto = links.classList.toggle("abierto");
    burger.setAttribute("aria-expanded", abierto ? "true" : "false");
    document.body.style.overflow = abierto ? "hidden" : "";
  });
}

/* ---------- Entrada orquestada del hero ---------- */
const hero = document.querySelector(".hero");
if (hero) requestAnimationFrame(() => hero.classList.add("listo"));

/* ---------- Revelado sobrio al hacer scroll ---------- */
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const revelables = document.querySelectorAll(".revelar");
if (revelables.length && !reduceMotion && "IntersectionObserver" in window) {
  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (e.isIntersecting) { e.target.classList.add("visto"); io.unobserve(e.target); }
    });
  }, { threshold: 0.15 });
  revelables.forEach((el) => io.observe(el));
} else {
  revelables.forEach((el) => el.classList.add("visto"));
}

/* ---------- Contadores del marcador ---------- */
function animaContador(el) {
  const fin = parseFloat(el.dataset.fin);
  const decimales = el.dataset.fin.includes(".") ? 1 : 0;
  const prefijo = el.dataset.prefijo || "";
  const sufijo = el.dataset.sufijo || "";
  const dur = 1400;
  const t0 = performance.now();
  function tick(t) {
    const p = Math.min((t - t0) / dur, 1);
    const suave = 1 - Math.pow(1 - p, 3);
    el.textContent = prefijo + (fin * suave).toFixed(decimales).replace(".", ",") + sufijo;
    if (p < 1) requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
}
const contadores = document.querySelectorAll("[data-fin]");
if (contadores.length) {
  if (reduceMotion || !("IntersectionObserver" in window)) {
    contadores.forEach((el) => {
      el.textContent = (el.dataset.prefijo || "") + el.dataset.fin.replace(".", ",") + (el.dataset.sufijo || "");
    });
  } else {
    const ioC = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        if (e.isIntersecting) { animaContador(e.target); ioC.unobserve(e.target); }
      });
    }, { threshold: 0.4 });
    contadores.forEach((el) => ioC.observe(el));
  }
}

/* ---------- Filtros del roster ---------- */
const filtros = document.querySelectorAll(".filtro");
const cartas = document.querySelectorAll(".carta[data-tags]");
filtros.forEach((btn) => {
  btn.addEventListener("click", () => {
    filtros.forEach((b) => b.classList.remove("activo"));
    btn.classList.add("activo");
    const f = btn.dataset.filtro;
    cartas.forEach((c) => {
      const tags = c.dataset.tags.split(",");
      c.style.display = (f === "todos" || tags.includes(f)) ? "" : "none";
    });
  });
});

/* ---------- Pestañas de formulario ---------- */
const tabs = document.querySelectorAll(".form-tab");
tabs.forEach((tab) => {
  tab.addEventListener("click", () => {
    tabs.forEach((t) => t.classList.remove("activo"));
    tab.classList.add("activo");
    document.querySelectorAll(".form-panel").forEach((p) => (p.hidden = true));
    const panel = document.getElementById(tab.dataset.panel);
    if (panel) panel.hidden = false;
  });
});

/* Preselección de creador vía ?creador= / ?creator= y apertura de la pestaña de marcas */
const params = new URLSearchParams(location.search);
const pre = params.get("creador") || params.get("creator");
if (pre) {
  const casilla = document.querySelector('input[name="creadores[]"][value="' + pre + '"]');
  if (casilla) casilla.checked = true;
  const tabMarca = document.querySelector('.form-tab[data-panel="panel-marca"]');
  if (tabMarca) tabMarca.click();
}
if (params.get("tipo") === "creador" || params.get("type") === "creator") {
  const tabCreador = document.querySelector('.form-tab[data-panel="panel-creador"]');
  if (tabCreador) tabCreador.click();
}

/* ---------- Envío a Google Apps Script ---------- */
const CARGA_PAGINA = Date.now();
document.querySelectorAll("form.form-w3").forEach((form) => {
  form.addEventListener("submit", async (ev) => {
    ev.preventDefault();
    const estado = form.querySelector(".form-estado");
    const botin = form.querySelector('button[type="submit"]');
    estado.className = "form-estado";
    /* Anti-spam: honeypot (solo un bot marcaría la casilla oculta) */
    if (form.querySelector('input[name="botcheck"]').checked) return;
    /* Anti-spam: nadie rellena el formulario en menos de 3 segundos */
    if (Date.now() - CARGA_PAGINA < 3000) return;
    if (!form.reportValidity()) return; /* validación nativa: campos obligatorios y formato email/url */
    const original = botin.textContent;
    botin.textContent = TXT.enviando;
    botin.disabled = true;
    const datos = new FormData(form);
    datos.append("pagina", location.pathname);
    datos.append("idioma", LANG);
    datos.append("_subject", "[CreatorsManager] Nuevo lead: " + (datos.get("nombre") || "sin nombre"));
    try {
      const res = await fetch(FORM_ENDPOINT, { method: "POST", body: datos });
      const json = await res.json().catch(() => ({}));
      if (res.ok && String(json.success) !== "false") {
        estado.textContent = TXT.ok;
        estado.classList.add("ok");
        form.reset();
      } else {
        estado.textContent = TXT.error;
        estado.classList.add("error");
      }
    } catch (e) {
      estado.textContent = TXT.error;
      estado.classList.add("error");
    }
    botin.textContent = original;
    botin.disabled = false;
  });
});

/* ---------- Banner de cookies ---------- */
const banner = document.querySelector(".cookies");
if (banner) {
  let eleccion = null;
  try { eleccion = localStorage.getItem("cm-cookies"); } catch (e) {}
  if (!eleccion) banner.classList.add("visible");
  banner.querySelectorAll("[data-cookies]").forEach((btn) => {
    btn.addEventListener("click", () => {
      try { localStorage.setItem("cm-cookies", btn.dataset.cookies); } catch (e) {}
      banner.classList.remove("visible");
    });
  });
}

/* ---------- Revelados escalonados (hermanos .revelar) ---------- */
if (!reduceMotion) {
  document.querySelectorAll(".revelar").forEach((el) => {
    const hermanos = Array.from(el.parentElement.children).filter((h) => h.classList.contains("revelar"));
    const i = hermanos.indexOf(el);
    if (i > 0) el.style.transitionDelay = Math.min(i * 70, 350) + "ms";
  });
}

/* ---------- El público: una persona por cada tantos miles de suscriptores ----------
   Cada creador tiene su tramo de grada, tan ancho como su comunidad. Al pasar por encima de un creador, su gente salta.
   Las cifras salen de stats.json, el mismo archivo que actualiza los contadores. */
/* Las comunidades grandes y las pequeñas se alternan para que cada creador quede encima de los suyos. */
const ORDEN = ["mateo", "xturbo", "marzy", "dagar", "danomc", "arsel", "magagames"];
const PARTES = [2.31, 7.46, 3.6, 7.31, 3.8, 6.94, 1.56];
function Publico(caja, op) {
  const cv = document.createElement("canvas"); cv.className = "publico"; cv.setAttribute("aria-hidden", "true"); caja.append(cv);
  const x = cv.getContext("2d"), act = new Float32Array(7), meta = new Float32Array(7); if (!x) return null;
  let W = 0, H = 0, D = 1, G = [], t0 = performance.now(), ola = -9, visto = false, px = -9999, py = -9999, rep = 0;
  const S = 56, tinte = (cuerpo, borde, brazos) => { const c = document.createElement("canvas"); c.width = c.height = S * 2; const y = c.getContext("2d"); y.scale(2, 2); y.fillStyle = cuerpo; y.strokeStyle = borde; y.lineWidth = 3; y.lineCap = "round";
    if (brazos) { y.save(); y.lineWidth = 8; y.strokeStyle = cuerpo; y.beginPath(); y.moveTo(17, 36); y.lineTo(9, 9); y.moveTo(39, 36); y.lineTo(47, 9); y.stroke(); y.restore(); }
    y.beginPath(); y.moveTo(8, S); y.quadraticCurveTo(9, 31, 28, 31); y.quadraticCurveTo(47, 31, 48, S); y.closePath(); y.fill(); y.stroke(); y.beginPath(); y.arc(28, 19, 11.5, 0, 7); y.fill(); y.stroke(); return c; };
  const quietos = op.quietos.map((c) => tinte(c, op.borde, 0)), vivos = op.vivos.map((c) => tinte(c, op.borde2 || op.borde, 1));
  const filas = (s0) => { const l = []; let y = H + s0 * .35, s = s0, n = 0; while (y > H * .1 && s > 3) { const c = Math.ceil(W / (s * .8)) + 2; l.push([y, s, c]); n += c; y -= s * .5; s *= .945; } return [l, n]; };
  function mide() {
    W = cv.clientWidth; H = cv.clientHeight; if (!W || !H) return; D = Math.min(devicePixelRatio || 1, 1.75); cv.width = W * D; cv.height = H * D;
    /* Se busca el tamaño con el que caben justo las personas pedidas. */
    const N = op.cuantos(W); let a = 8, b = 160; for (let i = 0; i < 22; i++) { const m = (a + b) / 2; filas(m)[1] > N ? a = m : b = m; } const [l] = filas(b);
    const tot = PARTES.reduce((p, q) => p + q, 0), lim = []; let ac = 0; for (const p of PARTES) lim.push(ac += p / tot); G = [];
    l.reverse().forEach(([y, s, c], f) => { for (let i = 0; i < c; i++) { const X = (i - .5 + (f % 2) * .5) * s * .8 + (Math.random() - .5) * s * .3, u = Math.max(0, Math.min(.999, X / W + (Math.random() - .5) * .02)); G.push({ x: X, y: y + (Math.random() - .5) * s * .16, s, k: op.solo ?? lim.findIndex((z) => u < z), f: Math.random() * 6.28, c: Math.random() * 9 | 0, g: .55 + Math.random() * .75 }); } });
    if (reduceMotion) pinta(0);
  }
  function pinta(t) {
    x.setTransform(D, 0, 0, D, 0, 0); x.clearRect(0, 0, W, H); for (let k = 0; k < 7; k++) act[k] += (meta[k] - act[k]) * .09;
    const ox = ola * W, an = W * .13;
    for (const p of G) {
      const do_ = (p.x - ox) / an, d2 = (p.x - px) ** 2 + (p.y - p.s - py) ** 2, r = Math.max(70, p.s * 2.6);
      const a = Math.min(1, Math.max(act[p.k], Math.exp(-do_ * do_), d2 < r * r * 6 ? Math.exp(-d2 / (r * r)) : 0));
      const salto = a > .02 ? Math.abs(Math.sin(t * 5.4 * p.g + p.f)) * p.s * .62 * a : 0, y = p.y - p.s - salto + Math.sin(t * 1.4 + p.f) * p.s * .025, X = p.x - p.s / 2;
      if (a < .5) x.drawImage(quietos[p.c % quietos.length], X, y, p.s, p.s);
      if (a > .06) { x.globalAlpha = Math.min(1, a * 1.7); x.drawImage(vivos[p.c % vivos.length], X, y, p.s, p.s); x.globalAlpha = 1; }
    }
  }
  function cuadro(h) { rep = 0; if (!visto || document.hidden) return; const t = (h - t0) / 1000; ola = op.ola ? ((t % op.ola) / 3.2) * 1.5 - .25 : -9; pinta(t); rep = requestAnimationFrame(cuadro); }
  const sigue = () => { if (!rep && visto && !reduceMotion) rep = requestAnimationFrame(cuadro); };
  new IntersectionObserver((l) => { visto = l[0].isIntersecting; sigue(); }).observe(cv); document.addEventListener("visibilitychange", sigue);
  let w0 = 0, z; new ResizeObserver(() => { if (Math.abs(cv.clientWidth - w0) < 2 && Math.abs(cv.clientHeight - H) < 90) return; w0 = cv.clientWidth; clearTimeout(z); z = setTimeout(mide, G.length ? 160 : 0); }).observe(cv);
  caja.addEventListener("pointermove", (e) => { if (e.pointerType === "touch") return; const r = cv.getBoundingClientRect(); px = e.clientX - r.left; py = e.clientY - r.top; }, { passive: true }); caja.addEventListener("pointerleave", () => { px = -9999; });
  caja.addEventListener("pointerdown", (e) => { const r = cv.getBoundingClientRect(); px = e.clientX - r.left; py = e.clientY - r.top; if (e.pointerType === "touch") setTimeout(() => { px = -9999; }, 900); }, { passive: true });
  return { foco(k) { meta.fill(0); if (k >= 0) meta[k] = 1; }, get n() { return G.length; } };
}
const NOCHE = { quietos: ["#4a3314", "#5b3f18", "#3d2a10", "#6a4a1d", "#50381a"], vivos: ["#ffc421", "#ff9d2e", "#fff0c9", "#ffd865", "#f7941e"], borde: "#1c1306", borde2: "#5a3403" };
const DIA = { quietos: ["#171209", "#2a1f0c", "#3a2a10", "#20180a"], vivos: ["#ffffff", "#fff6e0", "#171209", "#fffdf6"], borde: "#f2a321", borde2: "#c96f08" };
const cuantas = (n) => (w) => Math.round(w < 760 ? n * .36 : n * Math.min(1, w / 1500 + .12));

const portada = document.querySelector(".portada"), fichas = [...document.querySelectorAll(".plantel .ficha-flotante")];
if (portada && fichas.length) {
  const total = 32.98e6, pub = Publico(portada, { ...NOCHE, cuantos: (w) => Math.round(w < 760 ? 1319 : 3298) });
  const clave = document.createElement("p"); clave.className = "clave"; portada.append(clave);
  const loc = LANG === "en" ? "en-GB" : "es-ES", cif = [2310000, 7460000, 3600000, 7310000, 3800000, 6940000, 0], tot = { v: total };
  const di = fichas.map((f) => { const e = document.createElement("em"); e.className = "cuanto"; e.setAttribute("aria-hidden", "true"); f.append(e); return e; });
  const leyenda = () => { const c = Math.round(tot.v / (innerWidth < 760 ? 1319 : 3298) / 500) * 500; clave.innerHTML = LANG === "en" ? `<b>Every person in this crowd is ${c.toLocaleString(loc)} subscribers</b>` : `<b>Cada persona de este público son ${c.toLocaleString(loc)} suscriptores</b>`; }; leyenda(); addEventListener("resize", leyenda);
  fetch("/stats.json").then((r) => r.json()).then((j) => { ORDEN.forEach((s, i) => { const n = j.canales?.[s]?.subs; if (n && s !== "magagames") cif[i] = n; if (n) PARTES[i] = n / 1e6; }); if (j.total_subs) { tot.v = j.total_subs; leyenda(); } }).catch(() => 0);
  let k = -1, reloj = 0, mano = false, cuenta = 0;
  const pon = (i) => {
    if (i === k) return; k = i; fichas.forEach((f, j) => f.classList.toggle("on", j === i)); pub?.foco(i); cancelAnimationFrame(cuenta); const e = di[i]; if (!e) return;
    if (!cif[i]) { e.textContent = "100% family friendly"; return; } const t = performance.now(), fin = cif[i];
    const paso = (h) => { const p = reduceMotion ? 1 : Math.min(1, (h - t) / 900); e.textContent = Math.round(fin * (1 - (1 - p) ** 3)).toLocaleString(loc); if (p < 1) cuenta = requestAnimationFrame(paso); }; cuenta = requestAnimationFrame(paso);
  };
  fichas.forEach((f, i) => { f.addEventListener("pointerenter", (e) => { if (e.pointerType !== "touch") { mano = true; pon(i); } }); f.addEventListener("focus", () => { mano = true; pon(i); }); f.addEventListener("pointerleave", () => { mano = false; }); f.addEventListener("blur", () => { mano = false; }); });
  setTimeout(() => pon(1), 900); if (!reduceMotion) reloj = setInterval(() => { if (!mano && !document.hidden) pon((k + 1) % 7); }, 2800);
}
/* Cabeceras de las demás páginas, fichas y cierre. */
document.querySelectorAll(".hero-pagina,.cab-pagina").forEach((c) => Publico(c, { ...NOCHE, cuantos: cuantas(1500), ola: 5.5 }));
document.querySelectorAll(".ficha-hero").forEach((c) => Publico(c, { ...NOCHE, cuantos: cuantas(1300), ola: 4.2, solo: 0 }));
document.querySelectorAll(".franja-cta").forEach((c) => Publico(c, { ...DIA, cuantos: cuantas(1100), ola: 4.6 }));
