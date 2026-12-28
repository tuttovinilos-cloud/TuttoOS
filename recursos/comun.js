'use strict';
/* Base común de TuttoOS: roles, menú y utilidades. La carga toda página antes que su propio código.
   En la muestra los permisos solo cambian lo que se ve; en la versión real los hace cumplir la base. */

/* Cada permiso es un dato. Agregar un rol no obliga a tocar las pantallas. */
const ROLES = {
  admin:      { nombre: 'Administrador', crear: 1, operador: 1, metros: 1, precio: 1, estado: 'todos', datos: 1, fecha: 1, anular: 1, montos: 1, config: 1, confirmar: 1, clientes: 1, desactivar: 1, fusionar: 1, pasos: 1 },
  supervisor: { nombre: 'Supervisor',    crear: 1, operador: 1, metros: 1, precio: 1, estado: 'todos', datos: 1, anular: 1, montos: 1, confirmar: 1, clientes: 1, desactivar: 1, pasos: 1 },
  ventas:     { nombre: 'Ventas',        crear: 1, estado: 'propios', montos: 1, clientes: 1 },
  contador:   { nombre: 'Contador',      montos: 1, confirmar: 1, clientes: 1 },
  operador:   { nombre: 'Operador',      crear: 1, operador: 1, metros: 1, estado: 'todos', pasos: 1 },
  empleado:   { nombre: 'Empleado',      crear: 1, estado: 'propios', pasos: 1 }
};

/* Menú general. Para sumar una página basta con agregarla aquí; "puede" dice qué permiso la abre. */
const PAGINAS = [
  { id: 'pedidos', nombre: 'Pedidos' },
  { id: 'proyectos', nombre: 'Proyecto' },
  { id: 'clientes', nombre: 'Clientes', puede: 'clientes' },
  { id: 'configuracion', nombre: 'Configuración', puede: 'config', pronto: 1 }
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
try { const g = localStorage.getItem('tuttoos_muestra_rol'); if (ROLES[g]) rol = g; } catch { /* sin almacenamiento */ }
const yo = () => ROLES[rol];

/* La carpeta de este archivo da la raíz del sitio, sin importar en qué página esté. */
const RAIZ = new URL('..', document.currentScript.src).href;
function pintarMenu() {
  const actual = document.body.dataset.pagina;
  $('menu').innerHTML = PAGINAS.filter(p => !p.puede || yo()[p.puede]).map(p => p.pronto
    ? `<span>${p.nombre}<small>pronto</small></span>`
    : `<a href="${RAIZ}app/${p.id}/"${p.id === actual ? ' aria-current="page"' : ''}>${p.nombre}</a>`).join('');
}
$('barraGeneral').innerHTML = `<a class="marca" href="${RAIZ}app/"><img src="${RAIZ}recursos/logo-tutto.svg" alt="Tutto Vinilos, inicio" width="108" height="32"></a>
  <nav id="menu" class="menu" aria-label="Páginas"></nav>
  <label class="rol"><span>Ver como</span><select id="rol">${Object.entries(ROLES).map(([k, r]) => `<option value="${k}"${k === rol ? ' selected' : ''}>${r.nombre}</option>`).join('')}</select></label>`;
pintarMenu();
$('rol').onchange = e => {
  rol = e.target.value;
  try { localStorage.setItem('tuttoos_muestra_rol', rol); } catch { /* sin almacenamiento */ }
  pintarMenu();
  document.dispatchEvent(new Event('cambiorol'));
};
