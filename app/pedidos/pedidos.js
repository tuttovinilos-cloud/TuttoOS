'use strict';
/* Muestra de Pedidos: datos inventados, sin conexión a Supabase.
   Las reglas de permisos de aquí son solo para probar la pantalla;
   en la versión real las hace cumplir la base de datos. */

const CINCO_MIN = 5 * 60 * 1000;
const CLAVE = 'tuttoos_muestra_pedidos_v2';
const TASA_EJEMPLO = 100;

/* Cada permiso es un dato. Agregar un rol no obliga a tocar las pantallas. */
const ROLES = {
  admin:      { nombre: 'Administrador', crear: 1, metros: 1, precio: 1, estado: 'todos', datos: 1, fecha: 1, anular: 1, montos: 1 },
  supervisor: { nombre: 'Supervisor',    crear: 1, metros: 1, precio: 1, estado: 'todos', datos: 1, anular: 1, montos: 1 },
  ventas:     { nombre: 'Ventas',        crear: 1, estado: 'propios', montos: 1 },
  operador:   { nombre: 'Operador',      crear: 1, metros: 1, estado: 'todos' },
  empleado:   { nombre: 'Empleado',      crear: 1, estado: 'propios' }
};
/* [precio de ejemplo por metro, fondo, texto]. Los colores son los de Comanda; los precios son inventados. */
const MATERIALES = {
  'Blanco mate': [10, '#DFF6D8', '#2E7D32'], 'Blanco brillante': [10, '#DFF6D8', '#2E7D32'],
  'Clear mate': [12, '#2F75B5', '#FFFFFF'], 'Clear brillante': [12, '#2F75B5', '#FFFFFF'],
  'Holográfico': [14, '#7B5BA7', '#FFFFFF'], 'Papel especial': [11, '#CD63D4', '#EEFF00'],
  'Glasse': [9, '#F2E3A4', '#6B5A00'], 'Dorado': [16, '#D6AE1F', '#111827'], 'PetFilm': [13, '#6BFF90', '#111827'],
  'Bond': [4, '#4B5563', '#FFFFFF'], 'Lona': [8, '#C62828', '#FFFFFF'], 'Microperforado': [12, '#E6D7F4', '#7A4FA3'],
  'Canva': [20, '#F4B6A6', '#8A3A2A'], 'Vinil de corte': [7, '#FFFFFF', '#111827']
};
const IMPRESIONES = {
  'Normal': [0, '#FAD4D8', '#C62828'], 'Barniz': [2, '#DDEBFF', '#2F75B5'], 'Base blanco': [1, '#2C7281', '#FFFFFF'],
  'Sobre impresión': [1, '#F4E4A7', '#7A5C00'], 'Placa especial': [3, '#6B4FA3', '#FFFFFF'], 'CBC': [4, '#7B5BA7', '#FFFFFF'],
  '5 Capas': [6, '#F4B6A6', '#8A3A2A'], '2.5D': [15, '#E5E7EB', '#111827'], 'Vinil de corte': [0, '#FFFFFF', '#111827']
};
const ESTADOS = ['Solicitud', 'En curso', 'Listo'];
const ENTREGAS = ['Retiro en tienda', 'Delivery', 'Envío'];
const CUENTAS = { USD: 'Solo $', BCV: '$ BCV' };
const METODOS = { 'Efectivo': [], 'Pago móvil': ['banco', 'ref'], 'Transferencia': ['banco', 'ref'], 'Zelle': ['ref'], 'Binance': ['ref'] };

const $ = id => document.getElementById(id);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clave = v => String(v ?? '').toLowerCase().normalize('NFD').replace(/[^a-z0-9]/g, '');
const cent = n => Math.round((n + Number.EPSILON) * 100) / 100;
const num = v => { const n = Number(String(v ?? '').trim().replace(',', '.')); return Number.isFinite(n) ? n : NaN; };
const usd = n => '$' + Number(n).toLocaleString('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const mts = n => Number(n).toLocaleString('es-VE', { maximumFractionDigits: 2 }) + ' m';
const dia = (mas = 0) => { const d = new Date(); d.setDate(d.getDate() + mas); return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map(x => String(x).padStart(2, '0')).join('-'); };
const corta = f => f ? f.split('-').reverse().slice(0, 2).join('/') : 'Sin fecha';
const estilo = c => `background-color:${c[1]};color:${c[2]}`;
const chip = (cat, v) => `<span class="chip" style="${estilo(cat[v])}">${esc(v)}</span>`;
const selColor = (id, cat, v) => `<select id="${id}" class="color" style="${estilo(cat[v])}">${Object.keys(cat).map(o => `<option style="${estilo(cat[o])}"${o === v ? ' selected' : ''}>${esc(o)}</option>`).join('')}</select>`;
const sugerido = (mat, imp) => MATERIALES[mat][0] + IMPRESIONES[imp][0];
const pc = matchMedia('(min-width:1280px)');
const opciones = (lista, actual) => lista.map(o => `<option${o === actual ? ' selected' : ''}>${esc(o)}</option>`).join('');

function ejemplo() {
  const viejo = Date.now() - 3600e3 * 5;
  const p = (id, emite, cliente, trabajo, material, impresion, metros, precio, estado, entrega, pagos = [], cuenta = 'USD') => ({
    id, emite, cliente, trabajo, material, impresion, metros, precio, monto: metros && precio ? cent(metros * precio) : null, estado, entrega, cuenta, fecha: dia(),
    tipoEntrega: ENTREGAS[0], creado: viejo, pagos: pagos.map(([monto, metodo, ref], i) => ({ id: i + 1, monto, metodo, ref, quien: 'supervisor', hora: viejo })),
    propuesta: null, historial: [{ hora: viejo, rol: emite, texto: 'Montó el pedido' }]
  });
  return {
    clientes: ['LM7', 'Café Nube', 'Panadería Sol', 'Ferretería Norte', 'Estudio Coral'],
    pedidos: [
      p(108, 'supervisor', 'LM7', '250 etiquetas redondas', 'Blanco mate', 'Barniz', null, null, 'Solicitud', dia(1)),
      p(107, 'ventas', 'Café Nube', 'Etiquetas para bolsas de 500 g', 'Clear mate', 'Base blanco', 6, null, 'En curso', dia(1)),
      p(106, 'ventas', 'Panadería Sol', 'Lona para la entrada', 'Lona', 'Normal', 4, 15, 'En curso', dia(-1)),
      p(105, 'supervisor', 'Ferretería Norte', 'Rótulos de precio', 'Blanco brillante', 'Normal', 10, 15, 'Listo', dia(), [[80, 'Zelle', 'ZL-4471']]),
      p(104, 'empleado', 'Estudio Coral', 'Stickers holográficos', 'Holográfico', 'Normal', 5, 18, 'Listo', dia(), [[90, 'Efectivo', '']], 'BCV'),
      p(103, 'supervisor', 'LM7', 'Etiquetas rectangulares', 'Blanco mate', 'Normal', 8, 15, 'Listo', dia(-2), [[150, 'Binance', 'BN-9920']])
    ]
  };
}

let datos, rol = 'supervisor', filtro = 'ti', abierto = null, reloj = null;
try { const g = JSON.parse(localStorage.getItem(CLAVE)); if (g?.pedidos && g?.clientes) datos = g; } catch { /* sin almacenamiento */ }
datos ||= ejemplo();
const guardar = () => { try { localStorage.setItem(CLAVE, JSON.stringify(datos)); } catch { /* sin almacenamiento */ } };

/* ---------- Reglas ---------- */
const yo = () => ROLES[rol];
const total = p => p.monto;
const montoCon = (p, m) => p.precio ? cent(m * p.precio) : p.monto;
const activos = p => p.pagos.filter(x => !x.anulado);
const pagado = p => cent(activos(p).reduce((s, x) => s + x.monto, 0));
const enPlazo = p => p.emite === rol && Date.now() - p.creado < CINCO_MIN;
const puedeDatos = p => !!yo().datos || enPlazo(p);
const puedeEstado = p => yo().estado === 'todos' || p.emite === rol;
const anotar = (p, texto) => p.historial.unshift({ hora: Date.now(), rol, texto });

function pago(p) {
  const t = total(p), a = pagado(p);
  if (t === null) return a > 0 ? { c: 'azul', t: `A favor ${usd(a)}`, saldo: -a } : { c: 'gris', t: p.metros ? 'Falta monto' : 'Faltan metros', saldo: 0 };
  const s = cent(t - a);
  if (s < 0) return { c: 'azul', t: `A favor ${usd(-s)}`, saldo: s };
  if (s === 0) return { c: 'verde', t: 'Pagado', saldo: 0 };
  return a > 0 ? { c: 'amarillo', t: `Resta ${usd(s)}`, saldo: s } : { c: 'rojo', t: `Debe ${usd(s)}`, saldo: s };
}
function paraMi(p) {
  if (yo().metros && !yo().precio) return !p.metros || p.estado === 'En curso';
  if (yo().precio) return !!p.propuesta || (!!p.metros && total(p) === null) || (p.emite === rol && p.estado === 'Listo' && pago(p).saldo > 0);
  return p.emite === rol && (p.estado === 'Listo' || !p.metros);
}
const FILTROS = {
  ti: ['Para ti', paraMi],
  todos: ['Todos', () => true],
  metros: ['Faltan metros', p => !p.metros],
  precio: ['Falta monto', p => p.metros && total(p) === null],
  listos: ['Listos', p => p.estado === 'Listo'],
  deuda: ['Con deuda', p => pago(p).saldo > 0]
};

/* ---------- Lista ---------- */
function pintar() {
  $('nuevo').hidden = !yo().crear;
  $('filtros').innerHTML = Object.entries(FILTROS).map(([k, [n, f]]) => `<button type="button" data-filtro="${k}" aria-pressed="${k === filtro}">${n} ${datos.pedidos.filter(f).length}</button>`).join('');
  const q = clave($('buscar').value);
  /* Al buscar se mira en todos los pedidos, sin importar el filtro. */
  const lista = datos.pedidos.filter(p => q ? clave(p.id + ' ' + p.cliente + ' ' + p.trabajo).includes(q) : FILTROS[filtro][1](p)).sort((a, b) => b.id - a.id);
  $('lista').innerHTML = lista.map(p => {
    const g = pago(p), tarde = p.estado !== 'Listo' && p.entrega && p.entrega < dia();
    const met = pc.matches && yo().metros && !p.propuesta ? `<input data-metros="${p.id}" inputmode="decimal" autocomplete="off" aria-label="Metros del pedido ${p.id}" value="${p.metros ?? ''}" placeholder="Metros">` : p.metros ? mts(p.metros) : 'Sin metros';
    const est = pc.matches && puedeEstado(p) ? `<select data-estado="${p.id}" aria-label="Estado del pedido ${p.id}">${opciones(ESTADOS, p.estado)}</select>` : p.estado;
    return `<article class="pedido" data-id="${p.id}"><span class="num">#${p.id}</span><button type="button" class="cli">${esc(p.cliente)}</button><span class="tra" title="${esc(p.trabajo)}">${esc(p.trabajo)}</span><span class="mat">${chip(MATERIALES, p.material)}</span><span class="imp">${chip(IMPRESIONES, p.impresion)}</span><span class="met">${met}</span>${yo().montos ? `<span class="mon">${total(p) === null ? '' : usd(total(p))}</span>` : '<span class="mon"></span>'}<span class="tip">${esc(p.tipoEntrega)}</span><span class="est">${est}</span><span class="ent${tarde ? ' tarde' : ''}">${tarde ? 'Atrasado ' : ''}${corta(p.entrega)}</span><span class="pago"><span class="pill ${g.c}">${g.t}</span></span></article>`;
  }).join('') || `<p class="vacio">${q ? 'Ningún pedido coincide con la búsqueda.' : filtro === 'ti' ? 'No tienes nada pendiente.' : 'No hay pedidos aquí.'}</p>`;
}

/* ---------- Hoja ---------- */
function mostrar(titulo, cuerpo, pie = '') {
  $('hoja').innerHTML = `<div class="hoja"><header><h2 id="tituloHoja">${titulo}</h2><button type="button" class="cerrar" data-ac="cerrar" aria-label="Cerrar">×</button></header><div class="cuerpo">${cuerpo}</div>${pie ? `<div class="pie">${pie}</div>` : ''}</div>`;
  if (!$('hoja').open) $('hoja').showModal();
}
const campo = (n, html) => `<label class="campo"><span>${n}</span>${html}</label>`;
const formDatos = p => `
  <div class="campo combo"><label class="campo"><span>Cliente</span><input id="fCliente" value="${esc(p.cliente)}" autocomplete="off" maxlength="80"></label><div id="sug" class="sug"></div></div>
  ${campo('Trabajo', `<textarea id="fTrabajo" maxlength="400" placeholder="Ej.: 250 etiquetas redondas">${esc(p.trabajo)}</textarea>`)}
  <div class="dos">${campo('Material', selColor('fMaterial', MATERIALES, p.material))}${campo('Impresión', selColor('fImpresion', IMPRESIONES, p.impresion))}
  ${campo('Para cuándo', `<input id="fEntrega" type="date" value="${esc(p.entrega)}">`)}${campo('Entrega', `<select id="fTipo">${opciones(ENTREGAS, p.tipoEntrega)}</select>`)}</div>`;

/* Lo que falta se muestra abierto; lo que ya está lleno queda plegado. */
const abre = (lleno, si, no) => lleno ? `<details class="paso plegado"><summary>${si}</summary>` : `<section class="paso"><h3>${no}</h3>`;
const cierra = lleno => lleno ? '</details>' : '</section>';

function hojaNuevo() {
  abierto = null;
  mostrar('Nuevo pedido', formDatos({ cliente: '', trabajo: '', material: 'Blanco mate', impresion: 'Normal', entrega: dia(1), tipoEntrega: ENTREGAS[0] })
    + `<div class="dos">${yo().metros ? campo('Metros, si ya los sabes', '<input id="fMetros" inputmode="decimal" autocomplete="off">') : ''}${yo().precio ? campo('Monto ($), si ya lo sabes', '<input id="fMonto" inputmode="decimal" autocomplete="off">') : ''}</div>`
    + '<p id="err" class="error" role="alert"></p>', '<button type="button" class="btn principal" data-ac="crear">Guardar pedido</button>');
  $('fCliente').focus();
}

function hojaPedido(id) {
  const p = datos.pedidos.find(x => x.id === id);
  if (!p) return;
  abierto = id;
  const r = yo(), t = total(p), g = pago(p), dat = puedeDatos(p), plazo = enPlazo(p);
  let pasos = '';
  if (p.propuesta && r.precio) pasos += `<section class="paso"><h3>Aprobar cambio de metros</h3><p>De ${mts(p.metros)} a ${mts(p.propuesta)}. El total pasaría de ${usd(t)} a <b>${usd(montoCon(p, p.propuesta))}</b>.</p><div class="linea" style="margin-top:12px"><button class="btn principal" type="button" data-ac="aprobar">Aprobar</button><button class="btn" type="button" data-ac="rechazar">Rechazar</button></div></section>`;
  else if (p.propuesta) pasos += `<section class="paso"><h3>Cambio por aprobar</h3><p>Se propusieron ${mts(p.propuesta)}. El monto no cambia hasta que lo aprueben.</p></section>`;
  if (r.metros && !p.propuesta) pasos += `${abre(p.metros, 'Corregir metros', 'Faltan los metros')}<div class="linea">${campo('Metros', `<input id="iMetros" inputmode="decimal" autocomplete="off" value="${p.metros ?? ''}">`)}<button class="btn principal" type="button" data-ac="metros">Guardar metros</button></div>${p.precio && activos(p).length && !r.precio ? '<p class="nota">Ya tiene pagos: el cambio pasará por aprobación.</p>' : ''}${cierra(p.metros)}`;
  if (r.precio) {
    const por = p.precio ?? (p.monto === null ? sugerido(p.material, p.impresion) : null);
    pasos += `${abre(t !== null, 'Cambiar monto', 'Falta el monto')}<div class="dos">${p.metros ? campo('Precio por metro ($)', `<input id="iPrecio" inputmode="decimal" autocomplete="off" value="${por === null ? '' : cent(por)}">`) : ''}${campo('Monto total ($)', `<input id="iMonto" inputmode="decimal" autocomplete="off" value="${p.monto ?? (p.metros ? cent(p.metros * por) : '')}">`)}${campo('Cuenta', `<select id="iCuenta" ${activos(p).length ? 'disabled' : ''}>${Object.entries(CUENTAS).map(([k, n]) => `<option value="${k}"${k === p.cuenta ? ' selected' : ''}>${n}</option>`).join('')}</select>`)}</div><button class="btn principal" style="margin-top:12px;width:100%" type="button" data-ac="precio">Guardar monto</button>${cierra(t !== null)}`;
  }
  const datosHtml = dat
    ? `<section><h3>Datos del pedido</h3>${plazo && !r.datos ? '<p class="nota" id="plazo" style="margin-bottom:12px"></p>' : ''}<div style="display:grid;gap:14px">${formDatos(p)}<button class="btn" type="button" data-ac="datos">Guardar cambios</button></div></section>`
    : `<section><h3>Datos del pedido</h3><dl><div><dt>Trabajo</dt><dd>${esc(p.trabajo)}</dd></div><div><dt>Material</dt><dd>${chip(MATERIALES, p.material)}</dd></div><div><dt>Impresión</dt><dd>${chip(IMPRESIONES, p.impresion)}</dd></div><div><dt>Metros</dt><dd>${p.metros ? mts(p.metros) : 'Sin metros'}</dd></div><div><dt>Para cuándo</dt><dd>${corta(p.entrega)}</dd></div><div><dt>Entrega</dt><dd>${esc(p.tipoEntrega)}</dd></div></dl><p class="nota" style="margin-top:12px">${p.emite === rol ? 'Pasaron los 5 minutos para corregirlo.' : 'Solo puedes ver estos datos.'}</p></section>`;
  const pagosHtml = `<section><h3>Pago</h3><span class="pill ${g.c}">${g.t}</span>
    ${r.montos && t !== null ? `<p class="nota" style="margin-top:8px">Monto ${usd(t)}${p.metros && p.precio ? ` (${mts(p.metros)} × ${usd(p.precio)})` : ''}, cuenta ${CUENTAS[p.cuenta]}</p>` : ''}
    <ul class="pagos">${p.pagos.map(x => `<li><span class="${x.anulado ? 'anulado' : ''}">${usd(x.monto)}, ${esc(x.metodo)}${x.banco ? ' ' + esc(x.banco) : ''}${x.ref ? ', ref. ' + esc(x.ref) : ''}</span>${x.anulado ? '<span class="nota">Anulado</span>' : r.anular ? `<button type="button" class="btn" data-ac="anular" data-pago="${x.id}">Anular</button>` : ''}</li>`).join('')}</ul>
    <button type="button" class="btn" style="width:100%" data-ac="cobrar">Registrar pago</button></section>`;
  mostrar(`#${p.id} ${esc(p.cliente)}`, pasos
    + `<section><h3>Estado</h3><div class="seg">${ESTADOS.map(e => `<button type="button" data-ac="estado" data-v="${e}" aria-pressed="${e === p.estado}" ${puedeEstado(p) ? '' : 'disabled'}>${e}</button>`).join('')}</div></section>`
    + pagosHtml + datosHtml + `<p id="err" class="error" role="alert"></p>`
    + `<details><summary>Historial</summary><ol class="hist">${p.historial.map(h => `<li>${esc(h.texto)}<br><time>${ROLES[h.rol].nombre}, ${new Date(h.hora).toLocaleString('es-VE', { dateStyle: 'short', timeStyle: 'short' })}</time></li>`).join('')}</ol></details>`);
  contar();
}

function hojaPago(p) {
  const s = Math.max(pago(p).saldo, 0);
  mostrar(`Pago de #${p.id}`, `<p>${esc(p.cliente)}${s ? `, resta <b>${usd(s)}</b>` : ''}</p>
    <div class="dos">${campo('Monto recibido ($)', `<input id="gMonto" inputmode="decimal" autocomplete="off" value="${s || ''}">`)}${campo('Método', `<select id="gMetodo">${opciones(Object.keys(METODOS))}</select>`)}
    ${p.cuenta === 'BCV' ? campo('Tasa BCV (ejemplo)', `<input id="gTasa" inputmode="decimal" autocomplete="off" value="${TASA_EJEMPLO}">`) : ''}
    <div id="gBanco" hidden>${campo('Banco', '<input id="iBanco" autocomplete="off" maxlength="40" placeholder="Ej.: Banesco">')}</div><div id="gRef" hidden>${campo('Referencia', '<input id="iRef" autocomplete="off" maxlength="40">')}</div></div>
    <p id="gNota" class="nota"></p><p id="err" class="error" role="alert"></p>`,
    '<button type="button" class="btn" data-ac="volver">Volver</button><button type="button" class="btn principal" data-ac="pagar">Guardar pago</button>');
  camposPago(p);
}
function camposPago(p) {
  const m = METODOS[$('gMetodo').value], monto = num($('gMonto').value), s = pago(p).saldo, tasa = $('gTasa') ? num($('gTasa').value) : 0;
  $('gBanco').hidden = !m.includes('banco'); $('gRef').hidden = !m.includes('ref');
  const partes = [];
  if (monto > 0 && tasa > 0) partes.push(`Son Bs ${cent(monto * tasa).toLocaleString('es-VE', { minimumFractionDigits: 2 })}.`);
  if (monto > 0) { const q = cent(s - monto); partes.push(q > 0 ? `Quedará debiendo ${usd(q)}.` : q < 0 ? `Quedará a favor ${usd(-q)}.` : 'Quedará solvente.'); }
  $('gNota').textContent = partes.join(' ');
}
/* Precio por metro y monto se calculan entre sí: se escribe el que se sepa. */
function enlazar(campoTocado) {
  const p = datos.pedidos.find(x => x.id === abierto);
  if (!p?.metros) return;
  const v = num($(campoTocado).value), otro = campoTocado === 'iPrecio' ? 'iMonto' : 'iPrecio';
  $(otro).value = v > 0 ? cent(campoTocado === 'iPrecio' ? v * p.metros : v / p.metros) : '';
}
function contar() {
  clearInterval(reloj);
  const p = datos.pedidos.find(x => x.id === abierto);
  if (!$('plazo') || !p) return;
  const paso = () => {
    if (!$('plazo')) return clearInterval(reloj);
    const q = CINCO_MIN - (Date.now() - p.creado);
    $('plazo').textContent = q > 0 ? `Puedes corregirlo durante ${Math.floor(q / 60000)}:${String(Math.floor(q % 60000 / 1000)).padStart(2, '0')}` : 'Pasaron los 5 minutos. Ya no se pueden guardar cambios.';
    if (q <= 0) clearInterval(reloj);
  };
  paso(); reloj = setInterval(paso, 1000);
}
function sugerir(pre) {
  const v = $(pre + 'Cliente').value, q = clave(v), caja = $(pre === 'f' ? 'sug' : 'rSug');
  caja.innerHTML = q && !datos.clientes.includes(v) ? datos.clientes.filter(c => clave(c).includes(q)).sort((a, b) => clave(b).startsWith(q) - clave(a).startsWith(q)).slice(0, 5).map(c => `<button type="button" data-cliente="${esc(c)}">${esc(c)}</button>`).join('') : '';
}
const error = t => { $('err').textContent = t; $('err').scrollIntoView({ block: 'center' }); };
const toast = t => { $('toast').textContent = t; $('toast').classList.add('ver'); clearTimeout(toast.t); toast.t = setTimeout(() => $('toast').classList.remove('ver'), 2600); };

/* Un solo cliente por nombre: "lm 7", "Lm7" y "L.M.7" son el mismo. */
const fallo = (pre, t) => { if (pre === 'f') error(t); else $('rErr').textContent = t; };
function leerDatos(pre = 'f') {
  const escrito = $(pre + 'Cliente').value.trim().replace(/\s+/g, ' '), trabajo = $(pre + 'Trabajo').value.trim();
  if (!clave(escrito)) return fallo(pre, 'Escribe el nombre del cliente.');
  if (!trabajo) return fallo(pre, 'Escribe qué trabajo es.');
  const existe = datos.clientes.find(c => clave(c) === clave(escrito));
  return { nuevoCliente: !existe, d: { cliente: existe || escrito, trabajo, material: $(pre + 'Material').value, impresion: $(pre + 'Impresion').value, entrega: $(pre + 'Entrega').value, tipoEntrega: $(pre + 'Tipo').value } };
}
function listo(p, texto) { guardar(); pintar(); hojaPedido(p.id); toast(texto); }

function crearDesde(pre) {
  if (pre === 'r') $('rErr').textContent = '';
  const l = leerDatos(pre); if (!l) return null;
  const leer = id => { const v = $(pre + id)?.value.trim(); return v ? cent(num(v)) : null; };
  const m = leer('Metros'), monto = leer('Monto');
  if (m !== null && !(m > 0)) return fallo(pre, 'Los metros deben ser un número mayor que cero.');
  if (monto !== null && !(monto > 0)) return fallo(pre, 'El monto debe ser un número mayor que cero.');
  if (l.nuevoCliente) datos.clientes.push(l.d.cliente);
  const p = { id: Math.max(100, ...datos.pedidos.map(x => x.id)) + 1, emite: rol, ...l.d, metros: m, precio: m && monto ? monto / m : null, monto, estado: $('rEstado') && pre === 'r' ? $('rEstado').value : ESTADOS[0], cuenta: 'USD', fecha: dia(), creado: Date.now(), pagos: [], propuesta: null, historial: [] };
  anotar(p, 'Montó el pedido' + (monto ? ` con monto de ${usd(monto)}` : '')); datos.pedidos.push(p); guardar();
  filtro = 'todos'; $('buscar').value = ''; pintar(); $('hoja').close(); toast(`Pedido #${p.id} guardado`);
  return p;
}
/* Fila rápida de PC: se llena sin abrir ninguna ventana. Enter guarda. */
function filaRapida() {
  const r = yo();
  $('rapida').innerHTML = `<button type="button" class="limpiar" id="rLimpiar" aria-label="Limpiar la fila">×</button>
    <div class="combo"><input id="rCliente" placeholder="Cliente" aria-label="Cliente" autocomplete="off" maxlength="80"><div id="rSug" class="sug flota"></div></div>
    <input id="rTrabajo" placeholder="Trabajo" aria-label="Trabajo" autocomplete="off" maxlength="400">
    ${selColor('rMaterial', MATERIALES, 'Blanco mate').replace('<select', '<select aria-label="Material"')}${selColor('rImpresion', IMPRESIONES, 'Normal').replace('<select', '<select aria-label="Impresión"')}
    <input id="rMetros" placeholder="Metros" aria-label="Metros" inputmode="decimal" autocomplete="off"${r.metros ? '' : ' disabled'}>
    <input id="rMonto" placeholder="Monto" aria-label="Monto en dólares" inputmode="decimal" autocomplete="off"${r.precio ? '' : ' disabled'}>
    <select id="rTipo" aria-label="Entrega">${opciones(ENTREGAS)}</select><select id="rEstado" aria-label="Estado">${opciones(ESTADOS)}</select>
    <input id="rEntrega" type="date" aria-label="Para cuándo" value="${dia(1)}"><button type="button" class="btn principal" id="rGuardar">Agregar</button><p id="rErr" class="error" role="alert"></p>`;
}
const guardarRapida = () => { if (crearDesde('r')) { filaRapida(); $('rCliente').focus(); } };
function guardarMetros(p, m) {
  /* Con pagos registrados, cambiar los metros cambia la deuda: lo aprueba quien maneja precios. */
  if (p.precio && activos(p).length && !yo().precio) { p.propuesta = m; anotar(p, `Propuso cambiar metros: ${mts(p.metros)} → ${mts(m)}`); return 'Enviado para aprobación'; }
  anotar(p, `Metros: ${p.metros ? mts(p.metros) : 'vacío'} → ${mts(m)}`);
  p.metros = m;
  if (p.precio) p.monto = montoCon(p, m); else if (p.monto !== null) p.precio = p.monto / m;
  return 'Metros guardados';
}
function guardarEstado(p, v) {
  anotar(p, `Estado: ${p.estado} → ${v}`); p.estado = v;
  return v === 'Listo' && total(p) === null ? `Listo, pero ${p.metros ? 'falta el monto' : 'faltan los metros'}` : `Pedido en ${v}`;
}

const ACCIONES = {
  cerrar() { $('hoja').close(); },
  volver() { hojaPedido(abierto); },
  crear() { crearDesde('f'); },
  datos(p) {
    if (!puedeDatos(p)) return error('Pasaron los 5 minutos. Pide el cambio a un supervisor.');
    const l = leerDatos(); if (!l) return;
    const nombres = { cliente: 'cliente', trabajo: 'trabajo', material: 'material', impresion: 'impresión', entrega: 'fecha de entrega', tipoEntrega: 'entrega' };
    const cambios = Object.keys(l.d).filter(k => l.d[k] !== p[k]);
    if (!cambios.length) return toast('No hay cambios');
    if (l.nuevoCliente) datos.clientes.push(l.d.cliente);
    cambios.forEach(k => { anotar(p, `Cambió ${nombres[k]}: ${p[k] || 'vacío'} → ${l.d[k] || 'vacío'}`); p[k] = l.d[k]; });
    listo(p, 'Cambios guardados');
  },
  metros(p) {
    const m = cent(num($('iMetros').value));
    if (!(m > 0)) return error('Los metros deben ser un número mayor que cero.');
    if (m === p.metros) return toast('No hay cambios');
    listo(p, guardarMetros(p, m));
  },
  aprobar(p) { anotar(p, `Aprobó metros: ${mts(p.metros)} → ${mts(p.propuesta)}`); p.monto = montoCon(p, p.propuesta); p.metros = p.propuesta; p.propuesta = null; listo(p, 'Cambio aprobado'); },
  rechazar(p) { anotar(p, `Rechazó el cambio a ${mts(p.propuesta)}`); p.propuesta = null; listo(p, 'Cambio rechazado'); },
  precio(p) {
    const v = cent(num($('iMonto').value)), c = $('iCuenta').value;
    if (!(v > 0)) return error('El monto debe ser un número mayor que cero.');
    if (v === p.monto && c === p.cuenta) return toast('No hay cambios');
    anotar(p, `Monto: ${p.monto === null ? 'vacío' : usd(p.monto)} → ${usd(v)}, cuenta ${CUENTAS[c]}`);
    p.monto = v; p.precio = p.metros ? v / p.metros : null; p.cuenta = c;
    listo(p, 'Monto guardado');
  },
  estado(p, b) {
    if (!puedeEstado(p) || b.dataset.v === p.estado) return;
    listo(p, guardarEstado(p, b.dataset.v));
  },
  cobrar(p) { hojaPago(p); },
  pagar(p) {
    const monto = cent(num($('gMonto').value)), metodo = $('gMetodo').value, pide = METODOS[metodo], banco = $('iBanco').value.trim(), ref = $('iRef').value.trim();
    if (!(monto > 0)) return error('Escribe el monto recibido.');
    if (pide.includes('banco') && !banco) return error('Escribe el banco.');
    if (pide.includes('ref') && !clave(ref)) return error('Escribe la referencia.');
    if (pide.includes('ref')) { const otro = datos.pedidos.find(o => activos(o).some(x => x.metodo === metodo && clave(x.ref) === clave(ref) && clave(x.banco) === clave(pide.includes('banco') ? banco : ''))); if (otro) return error(`Esa referencia ya está registrada en el pedido #${otro.id}.`); }
    const tasa = $('gTasa') ? num($('gTasa').value) : null;
    if (tasa !== null && !(tasa > 0)) return error('Escribe la tasa BCV.');
    p.pagos.push({ id: p.pagos.length + 1, monto, metodo, banco: pide.includes('banco') ? banco : '', ref: pide.includes('ref') ? ref : '', tasa, quien: rol, hora: Date.now() });
    anotar(p, `Registró pago de ${usd(monto)}, ${metodo}${tasa ? `, tasa ${tasa}` : ''}`);
    listo(p, 'Pago guardado');
  },
  anular(p, b) {
    if (!yo().anular) return;
    const x = p.pagos.find(y => y.id === Number(b.dataset.pago)), motivo = prompt(`¿Por qué anulas el pago de ${usd(x.monto)}?`)?.trim();
    if (!motivo) return;
    x.anulado = true; anotar(p, `Anuló pago de ${usd(x.monto)}. Motivo: ${motivo}`); listo(p, 'Pago anulado');
  }
};

/* ---------- Eventos ---------- */
$('rol').innerHTML = Object.entries(ROLES).map(([k, r]) => `<option value="${k}"${k === rol ? ' selected' : ''}>${r.nombre}</option>`).join('');
$('rol').onchange = e => { rol = e.target.value; filtro = 'ti'; filaRapida(); pintar(); };
$('buscar').oninput = pintar;
$('nuevo').onclick = hojaNuevo;
$('reiniciar').onclick = () => { if (confirm('¿Borrar lo que probaste y volver a los datos de ejemplo?')) { datos = ejemplo(); guardar(); filtro = 'ti'; $('buscar').value = ''; pintar(); } };
$('filtros').onclick = e => { const b = e.target.closest('[data-filtro]'); if (b) { filtro = b.dataset.filtro; $('buscar').value = ''; pintar(); } };
$('lista').onclick = e => { const b = e.target.closest('[data-id]'); if (b && !e.target.closest('input,select')) hojaPedido(Number(b.dataset.id)); };
$('lista').onkeydown = e => { if (e.key === 'Enter' && e.target.dataset.metros) e.target.blur(); };
$('lista').onchange = e => {
  const el = e.target, p = datos.pedidos.find(x => x.id === Number(el.dataset.metros || el.dataset.estado));
  if (!p) return;
  let aviso;
  if (el.dataset.estado) aviso = guardarEstado(p, el.value);
  else { const m = cent(num(el.value)); aviso = !(m > 0) ? 'Los metros deben ser un número mayor que cero.' : m === p.metros ? '' : guardarMetros(p, m); }
  guardar(); pintar(); if (aviso) toast(aviso);
};
const pintarColor = el => { if (el.classList.contains('color')) el.style.cssText = estilo((el.id.endsWith('Material') ? MATERIALES : IMPRESIONES)[el.value]); };
/* El monto se propone solo con metros y material, hasta que alguien lo escriba. */
function proponer(pre, id) {
  const monto = $(pre + 'Monto');
  if (!monto || monto.disabled) return;
  if (id === pre + 'Monto') { monto.dataset.mano = monto.value ? '1' : ''; return; }
  if (monto.dataset.mano || ![pre + 'Metros', pre + 'Material', pre + 'Impresion'].includes(id)) return;
  const m = num($(pre + 'Metros')?.value);
  monto.value = m > 0 ? cent(m * sugerido($(pre + 'Material').value, $(pre + 'Impresion').value)) : '';
}
$('rapida').oninput = e => { pintarColor(e.target); if (e.target.id === 'rCliente') sugerir('r'); proponer('r', e.target.id); };
$('rapida').onclick = e => {
  const c = e.target.closest('[data-cliente]');
  if (c) { $('rCliente').value = c.dataset.cliente; sugerir('r'); $('rTrabajo').focus(); }
  else if (e.target.id === 'rGuardar') guardarRapida();
  else if (e.target.id === 'rLimpiar') filaRapida();
};
$('rapida').onkeydown = e => { if (e.key === 'Enter' && e.target.matches('input')) { e.preventDefault(); guardarRapida(); } if (e.key === 'Escape') $('rSug').innerHTML = ''; };
document.addEventListener('click', e => { if (!e.target.closest('.combo') && $('rSug')) $('rSug').innerHTML = ''; });
pc.onchange = pintar;
$('hoja').onclick = e => {
  if (e.target === $('hoja')) return $('hoja').close();
  const c = e.target.closest('[data-cliente]'); if (c) { $('fCliente').value = c.dataset.cliente; sugerir('f'); $('fTrabajo').focus(); return; }
  const b = e.target.closest('[data-ac]'); if (b) ACCIONES[b.dataset.ac](datos.pedidos.find(p => p.id === abierto), b);
};
$('hoja').oninput = e => {
  pintarColor(e.target); proponer('f', e.target.id);
  if (e.target.id === 'fCliente') sugerir('f');
  if (['iPrecio', 'iMonto'].includes(e.target.id) && $('iPrecio')) enlazar(e.target.id);
  if (['gMonto', 'gMetodo', 'gTasa'].includes(e.target.id)) camposPago(datos.pedidos.find(p => p.id === abierto));
};
$('hoja').onclose = () => { clearInterval(reloj); abierto = null; };
filaRapida();
pintar();
