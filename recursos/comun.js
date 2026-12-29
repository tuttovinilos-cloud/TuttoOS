'use strict';
/* Ninguna otra página puede mostrar TuttoOS dentro de ella para robar toques. */
if (window.top !== window.self) { document.documentElement.hidden = true; throw new Error('TuttoOS no se abre dentro de otra página.'); }
/* Base común de TuttoOS: roles, menú y utilidades. La carga toda página antes que su propio código.
   En la muestra los permisos solo cambian lo que se ve; en la versión real los hace cumplir la base. */

/* Cada rol es un grupo de permisos. Estos son los iniciales; se cambian en Configuración, sin tocar código.
   Solo el Administrador tiene config y fusionar, y ese rol no se puede dar a nadie más.
   Las páginas no van aquí: se autorizan persona por persona, y nadie nace con ninguna. */
const ROLES = {
  admin:      { nombre: 'Administrador', pedidos: 1, proyectos: 1, crear: 1, operador: 1, metros: 1, precio: 1, estado: 'todos', datos: 1, pasos: 1, confirmar: 1, anular: 1, clientes: 1, desactivar: 1, compras: 1, estadisticas: 1, cuentas: 1, fusionar: 1, config: 1 },
  supervisor: { nombre: 'Supervisor',    crear: 1, operador: 1, metros: 1, precio: 1, estado: 'todos', datos: 1, pasos: 1, confirmar: 1, anular: 1, desactivar: 1, cuentas: 1 },
  ventas:     { nombre: 'Ventas',        crear: 1 },
  contador:   { nombre: 'Contador',      confirmar: 1 },
  operador:   { nombre: 'Operador',      crear: 1, operador: 1, metros: 1, estado: 'todos', pasos: 1 },
  disenador:  { nombre: 'Diseñador',     crear: 1, pasos: 1 },
  marketing:  { nombre: 'Marketing',     crear: 1 },
  empleado:   { nombre: 'Empleado',      crear: 1, pasos: 1 }
};
const ROLES_INICIALES = JSON.parse(JSON.stringify(ROLES));

/* El equipo se guarda solo en este equipo. Aquí no van nombres reales: este repositorio es público. */
/* Copia de la base en esta pestaña. Si no hay sesión, se muestra la muestra. La mantiene recursos/nube.js. */
const CLAVE_NUBE = 'tuttoos_nube_v1';
let NUBE = null;
/* La copia de este equipo permite abrir al instante; lo nuevo llega enseguida. Sin sesión, vieja de más de 7 días o viendo la muestra, no se usa. */
const COPIA = 'tuttoos_copia_v1';
let deCopia = false;
try {
  const sirve = g => g?.datos && g.yo;
  if (localStorage.getItem('tuttoos_sesion_v2')) {
    const g = JSON.parse(sessionStorage.getItem(CLAVE_NUBE));
    if (sirve(g)) NUBE = g;
    else if (!sessionStorage.getItem('tuttoos_ver_muestra')) { const c = JSON.parse(localStorage.getItem(COPIA)); if (sirve(c) && Date.now() - c.hora < 7 * 864e5) { NUBE = c; deCopia = true; } }
  }
} catch { /* sin almacenamiento */ }
const CLAVE_EQUIPO = 'tuttoos_equipo_v2';
const limpio = (v, n = 40) => String(v ?? '').replace(/[<>&"]/g, '').replace(/\s+/g, ' ').trim().slice(0, n);
const personaNueva = (id, nombre, rol, mas) => ({ id, nombre, rol, activo: true, telefono: '', nota: '', extra: {}, tardes: {}, ...mas });
/* Páginas de las personas de la muestra. */
const ABRE = { supervisor: ['pedidos', 'proyectos', 'clientes', 'compras', 'estadisticas'], contador: ['pedidos', 'proyectos', 'clientes', 'compras'], ventas: ['pedidos', 'proyectos', 'clientes'] };
const deMuestra = (id, nombre, r) => personaNueva(id, nombre, r, { extra: r === 'admin' ? {} : Object.fromEntries((ABRE[r] || ['pedidos', 'proyectos']).map(k => [k, true])) });
const equipoInicial = () => ({ gente: [...Object.keys(ROLES_INICIALES).map(k => deMuestra(k, ROLES_INICIALES[k].nombre, k)), deMuestra('empleado2', 'Empleado 2', 'empleado'), deMuestra('empleado3', 'Empleado 3', 'empleado')], roles: {}, historial: [] });
let equipo;
/* Cada persona con sus permisos: los de su rol más sus excepciones. Las inactivas quedan para que el historial diga quién fue. */
const GENTE = {}, quienes = [];
const conPermiso = (o, k, si) => { if (si) o[k] = k === 'estado' ? 'todos' : 1; else delete o[k]; };
function armarEquipo() {
  for (const k in ROLES) { ROLES[k] = { ...ROLES_INICIALES[k] }; if (k !== 'admin') Object.entries(equipo.roles[k] || {}).forEach(([p, si]) => conPermiso(ROLES[k], p, si)); }
  Object.keys(GENTE).forEach(k => delete GENTE[k]); quienes.length = 0;
  equipo.gente.forEach(g => {
    const p = { ...ROLES[g.rol] };
    if (g.rol !== 'admin') Object.entries(g.extra).forEach(([k, si]) => conPermiso(p, k, si));
    GENTE[g.id] = { ...p, nombre: limpio(g.nombre), rol: ROLES[g.rol].nombre, activo: g.activo };
    if (g.activo) quienes.push(GENTE[g.id].nombre);
  });
}
function cargarEquipo() {
  equipo = NUBE ? NUBE.equipo : null;
  if (!NUBE) try { const g = JSON.parse(localStorage.getItem(CLAVE_EQUIPO)); if (g?.gente?.some(x => x.rol === 'admin') && g.gente.every(x => ROLES[x.rol])) equipo = g; } catch { /* sin almacenamiento */ }
  equipo ||= equipoInicial(); armarEquipo();
}
cargarEquipo();
const guardarEquipo = () => { armarEquipo(); if (NUBE) document.dispatchEvent(new Event('equipo')); else try { localStorage.setItem(CLAVE_EQUIPO, JSON.stringify(equipo)); } catch { /* sin almacenamiento */ } pintarRol(); pintarMenu(); };

/* Menú general. Para sumar una página basta con agregarla aquí; "puede" dice qué permiso la abre. Toda página pide uno. */
const PAGINAS = [
  { id: 'pedidos', nombre: 'Pedidos', puede: 'pedidos' },
  { id: 'proyectos', nombre: 'Proyecto', puede: 'proyectos' },
  { id: 'clientes', nombre: 'Clientes', puede: 'clientes' },
  { id: 'compras', nombre: 'Compras', puede: 'compras' },
  { id: 'estadisticas', nombre: 'Estadística', puede: 'estadisticas' },
  { id: 'configuracion', nombre: 'Configuración', puede: 'config' }
];

const $ = id => document.getElementById(id);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clave = v => String(v ?? '').toLowerCase().normalize('NFD').replace(/[^a-z0-9]/g, '');
const cent = n => Math.round((n + Number.EPSILON) * 100) / 100;
/* Lee números como se escriben aquí: 2.000,25 es dos mil con veinticinco. También acepta 2000.25. */
const num = v => {
  let t = String(v ?? '').replace(/[\s$]/g, '');
  if (t.includes(',')) t = t.replace(/\./g, '').replace(',', '.'); else if (/^\d{1,3}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, '');
  const n = t === '' ? NaN : Number(t); return Number.isFinite(n) ? n : NaN;
};
/* Aviso corto. Se muestra como "popover" para quedar siempre por encima de las ventanas. */
const toast = (t, malo) => {
  const el = $('toast'); el.popover = 'manual'; el.textContent = t; el.classList.toggle('malo', !!malo);
  if (el.matches(':popover-open')) el.hidePopover();
  el.showPopover(); clearTimeout(toast.t); toast.t = setTimeout(() => el.hidePopover(), 4000);
};
/* Confirmación que se queda a la vista dentro de la ventana, para que no haya duda de que se guardó. */
const avisar = (t, detalle = '') => {
  const c = $('hoja').querySelector('.cuerpo'); if (!c) return;
  c.querySelector('.hecho')?.remove();
  const p = document.createElement('div'); p.className = 'hecho'; p.setAttribute('role', 'status');
  p.innerHTML = `<b>✓ ${esc(t)}</b>${detalle ? `<span>${esc(detalle)}</span>` : ''}`;
  const tabs = c.querySelector(':scope>.filtros'); if (tabs) tabs.after(p); else c.prepend(p);
  c.scrollTop = 0;
};

let rol = 'supervisor';
try { const g = localStorage.getItem('tuttoos_muestra_rol'); if (GENTE[g]?.activo) rol = g; } catch { /* sin almacenamiento */ }
/* El administrador puede ver TuttoOS como otra persona. La base sigue sabiendo que es él: todo queda a su nombre. */
const CLAVE_COMO = 'tuttoos_como';
let COMO = null;
if (NUBE && GENTE[NUBE.yo]?.config) try { const g = sessionStorage.getItem(CLAVE_COMO); if (g !== NUBE.yo && GENTE[g]?.activo) COMO = g; } catch { /* sin almacenamiento */ }
if (NUBE) rol = COMO || NUBE.yo; else if (!GENTE[rol]?.activo) rol = 'admin';
const yo = () => GENTE[rol];

/* La carpeta de este archivo da la raíz del sitio, sin importar en qué página esté. */
const RAIZ = new URL('..', document.currentScript.src).href;
/* Sin permiso, la página no se muestra. Los datos tampoco llegan: eso lo decide la base. */
function revisarPagina(mias) {
  const esta = PAGINAS.find(p => p.id === document.body.dataset.pagina), si = !!yo()[esta.puede], main = document.querySelector('main');
  main.hidden = !si; $('sinPagina')?.remove(); if (si) return;
  /* Todos llegan primero a Pedidos: quien no lo tenga pasa a la suya. */
  if (NUBE && esta.id === 'pedidos' && mias.length) return location.replace(`${RAIZ}app/${mias[0].id}/`);
  const jefe = Object.values(GENTE).find(g => g.config)?.nombre;
  main.insertAdjacentHTML('beforebegin', `<section id="sinPagina" class="sin-pagina"><b>${mias.length ? `No tienes permiso para abrir ${esta.nombre}` : 'Todavía no tienes páginas autorizadas'}</b><p>Pídele a ${esc(jefe || 'tu administrador')} que te autorice.</p></section>`);
}
function pintarMenu() {
  const actual = document.body.dataset.pagina;
  const l = PAGINAS.filter(p => yo()[p.puede]), enlaces = x => x.map(p => `<a href="${RAIZ}app/${p.id}/"${p.id === actual ? ' aria-current="page"' : ''}>${p.nombre}</a>`).join('');
  /* En el teléfono caben cuatro; las demás van en "Más". En PC se ven todas. */
  const corte = l.length > 5 ? 4 : l.length, resto = l.slice(corte);
  $('menu').innerHTML = enlaces(l.slice(0, corte)) + (resto.length ? `<button type="button" id="mas" aria-expanded="false" aria-controls="extras"${resto.some(p => p.id === actual) ? ' class="aqui"' : ''}>Más</button><div id="extras" class="extras">${enlaces(resto)}</div>` : '');
  revisarPagina(l);
}
$('barraGeneral').innerHTML = `<a class="marca" href="${RAIZ}app/pedidos/"><img src="${RAIZ}recursos/logo-tutto.svg" alt="Tutto Vinilos, inicio" width="108" height="32"></a>
  <nav id="menu" class="menu" aria-label="Páginas"></nav>
  <div class="rol"><label for="rol">Ver como</label><select id="rol"></select></div>`;
function pintarRol() { if (NUBE) { $('rol').hidden = true; $('rol').previousElementSibling.hidden = true; if (!$('cuenta')) $('rol').parentElement.insertAdjacentHTML('beforeend', '<button type="button" id="cuenta"></button>'); $('cuenta').textContent = yo().nombre; return; } $('rol').innerHTML = Object.entries(GENTE).filter(([, p]) => p.activo).map(([k, p]) => `<option value="${k}"${k === rol ? ' selected' : ''}>${p.nombre}${p.nombre.startsWith(p.rol) ? '' : ` (${p.rol})`}</option>`).join(''); }
pintarRol(); pintarMenu();
document.addEventListener('click', e => { const b = $('mas'); if (b) b.setAttribute('aria-expanded', e.target === b && b.getAttribute('aria-expanded') !== 'true'); });
document.addEventListener('keydown', e => { if (e.key === 'Escape') $('mas')?.setAttribute('aria-expanded', false); });
addEventListener('storage', e => { if (e.key === CLAVE_EQUIPO && !NUBE) location.reload(); });
$('rol').onchange = e => {
  rol = e.target.value;
  try { localStorage.setItem('tuttoos_muestra_rol', rol); } catch { /* sin almacenamiento */ }
  pintarMenu();
  document.dispatchEvent(new Event('cambiorol'));
};

/* ---------- Movimiento ---------- */
const POCO_MOVIMIENTO = matchMedia('(prefers-reduced-motion: reduce)');
/* Con mouse, la página del menú que está bajo el cursor crece y sus vecinas la acompañan. Con el dedo no: taparía lo que crece. */
$('menu').onpointermove = e => {
  if (e.pointerType !== 'mouse' || POCO_MOVIMIENTO.matches || innerWidth < 1000) return;
  $('menu').querySelectorAll('a').forEach(a => { const c = a.getBoundingClientRect(), d = Math.abs(e.clientX - c.left - c.width / 2); a.style.scale = 1 + .16 * Math.max(0, 1 - d / 150) ** 2; });
};
$('menu').onpointerleave = () => $('menu').querySelectorAll('a').forEach(a => { a.style.scale = ''; });
/* La ficha crece desde la fila tocada y el nombre viaja hasta el título. */
let origen = null;
document.addEventListener('click', e => { const f = e.target.closest?.('#lista .ficha, #lista .fila, #lista .pedido'); origen = f && { f, n: f.querySelector('.cli') }; if (f) setTimeout(() => { origen = null; }); }, true);
function abrirDesde(d) {
  const o = origen; origen = null;
  if (!o?.f.isConnected || POCO_MOVIMIENTO.matches || !d.animate) return;
  /* Todo se mide antes de empezar a mover. */
  const h = d.querySelector('h2'), x = o.n?.getBoundingClientRect(), y = h?.getBoundingClientRect(), a = o.f.getBoundingClientRect(), b = d.getBoundingClientRect(), dx = Math.max(0, a.left - b.left), dy = a.top - b.top, t = { duration: 280, easing: 'cubic-bezier(.2,.8,.2,1)' };
  d.animate([{ opacity: 1, translate: `0 ${dy}px`, clipPath: `inset(0 ${Math.max(0, b.right - a.right)}px ${Math.max(0, b.height - a.height)}px ${dx}px round 14px)` }, { opacity: 1, translate: '0 0', clipPath: 'inset(0 round 22px)' }], t);
  if (!x || !y) return;
  const k = parseFloat(getComputedStyle(o.n).fontSize) / parseFloat(getComputedStyle(h).fontSize);
  if (x.left >= b.left - 1 && x.left < b.right) h.animate([{ transformOrigin: '0 0', transform: `translate(${x.left - y.left}px,${x.top - y.top - dy}px) scale(${k})` }, { transformOrigin: '0 0', transform: 'none' }], t);
}
/* En el iPhone, arrastrar sobre el título, los botones o el fondo movía la página de atrás. */
$('hoja')?.addEventListener('touchmove', e => {
  if (e.touches.length > 1) return; /* dejar ampliar con dos dedos */
  const c = e.target.closest('.cuerpo');
  if (!e.target.closest('.cuerpo .filtros') && !(c && c.scrollHeight > c.clientHeight)) e.preventDefault();
}, { passive: false });
