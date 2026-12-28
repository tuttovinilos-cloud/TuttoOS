'use strict';
/* Clientes: lista, ficha, estado de cuenta, abono general, desactivar y fusionar.
   Las reglas de dinero están en recursos/datos.js, compartidas con Pedidos. */

let filtro = 'todos', abierto = null, pestana = 'cuenta';
const visibles = () => datos.clientes.filter(c => !c.fusionado);
const suma = (c, que) => cent(saldos(c, 'USD')[que] + saldos(c, 'BCV')[que]);
const ultimo = c => pedidosDe(c).reduce((m, p) => p.fecha > m ? p.fecha : m, '');
const movsDe = c => movimientos(pedidosDe(c), datos.abonos.filter(a => a.clienteId === c.id));
const porConfirmar = c => movsDe(c).some(m => !m.anulado && !m.confirmado);
const FILTROS = {
  todos: ['Todos', c => c.activo],
  deuda: ['Con deuda', c => suma(c, 'debe') > 0],
  favor: ['A favor', c => suma(c, 'favor') > 0],
  confirmar: ['Por confirmar', porConfirmar],
  inactivos: ['Inactivos', c => !c.activo]
};
const ORDEN = {
  nombre: (a, b) => a.nombre.localeCompare(b.nombre, 'es'),
  deuda: (a, b) => suma(b, 'debe') - suma(a, 'debe') || ORDEN.nombre(a, b),
  pedidos: (a, b) => pedidosDe(b).length - pedidosDe(a).length || ORDEN.nombre(a, b),
  ultimo: (a, b) => ultimo(b).localeCompare(ultimo(a)) || ORDEN.nombre(a, b)
};
/* Cada cuenta dice siempre algo y en el mismo sitio: lo que debe, lo que tiene a favor, o que está al día. */
const etiqueta = (color, t) => `<span class="saldo s-${color}">${t}</span>`;
function cuentaDe({ debe, favor }, usada) {
  const l = [];
  if (debe) l.push(etiqueta('rojo', `Debe ${usd(debe)}`));
  if (favor) l.push(etiqueta('azul', `A favor ${usd(favor)}`));
  return l.join('') || etiqueta(usada ? 'verde' : 'gris', usada ? 'Pagado' : 'Sin deuda');
}
/* Contacto en un renglón: solo lo que existe. */
const contactoDe = x => [x.contacto, x.telefono, x.correo, x.rif].filter(Boolean);
const activoDe = si => `<span class="est-c ${si ? 'si' : 'no'}">${si ? 'Activo' : 'Inactivo'}</span>`;
const botonPedidos = (l, u) => {
  const y = l.filter(p => p.clase === 'proyecto').length, n = l.length - y, t = (x, k) => `${x} ${k}${x === 1 ? '' : 's'}`;
  return `<b>${n || !y ? t(n, 'pedido') : t(y, 'proyecto')}</b>${u ? `<small>${n && y ? `${t(y, 'proyecto')} · ` : 'Último, '}${larga(u)}</small>` : ''}`;
};
function resumen({ debe, favor }) {
  return debe ? ['rojo', `Debe ${usd(debe)}`, favor ? `a favor ${usd(favor)}` : ''] : favor ? ['azul', `A favor ${usd(favor)}`, ''] : null;
}
const marcas = c => (c.sucursales.length ? `<span class="marca-c">${c.sucursales.length} sucursal${c.sucursales.length === 1 ? '' : 'es'}</span>` : '') + (c.activo ? '' : '<span class="marca-c off">Inactivo</span>');
/* Todo por lo que se puede encontrar a un cliente, incluidas sus sucursales. */
const textoDe = c => [c, ...c.sucursales].flatMap(x => [c.nombre, x.nombre, x.razon, x.rif, x.contacto, x.telefono, x.correo]).join(' ');
const parecidos = (v, sin) => visibles().filter(c => c !== sin && coincide(textoDe(c), v)).sort(primeroLosQueEmpiezan(v, c => c.nombre));
const htmlParecidos = (v, sin) => { const l = parecidos(v, sin).slice(0, 5); return l.length ? `<p class="nota">${buscarDestino(v) ? 'Ya existe:' : 'Ya existen con un nombre parecido:'}</p><div class="sug">${l.map(c => `<button type="button" data-ac="ver" data-v="${c.id}"><b>${esc(c.nombre)}</b> <small>${cuantos(pedidosDe(c))}${c.activo ? '' : ', inactivo'}</small></button>`).join('')}</div>` : ''; };
const cuantos = l => { const y = l.filter(p => p.clase === 'proyecto').length, n = l.length - y; return [n || !y ? `${n} pedido${n === 1 ? '' : 's'}` : '', y ? `${y} proyecto${y === 1 ? '' : 's'}` : ''].filter(Boolean).join(' y '); };

/* Las sucursales salen plegadas. Se despliegan con su botón, o solas si la búsqueda encontró una de ellas. */
const desplegados = new Set();
const estaAbierto = c => desplegados.has(c.id) || (!!clave($('buscar').value) && !coincide([c.nombre, c.razon, c.rif, c.contacto, c.telefono, c.correo].join(' '), $('buscar').value));
const botonSuc = c => c.sucursales.length ? `<button type="button" class="marca-c abrir" data-abrir="${c.id}" aria-expanded="${estaAbierto(c)}">${c.sucursales.length} sucursal${c.sucursales.length === 1 ? '' : 'es'}</button>` : '';
function filasSucursal(c) {
  return !estaAbierto(c) ? '' : c.sucursales.map(x => {
    const ps = pedidosDe(c).filter(p => p.sucursalId === x.id), cu = Object.keys(CUENTAS).map(k => [k, cuentaDe({ debe: saldos(c, k, x.id).debe, favor: 0 }, ps.some(p => p.cuenta === k))]), u = ps.reduce((m, p) => p.fecha > m ? p.fecha : m, '');
    const dat = esc([x.razon, ...contactoDe(x)].filter(Boolean).join(' · ')) || 'Sin datos';
    if (!pc.matches) return `<article class="ficha hija" data-id="${c.id}" data-suc="${x.id}"><div><span class="cli">${esc(x.nombre)}</span>${activoDe(x.activa)}</div><div><span class="esp">${dat}</span><span class="cp">${cuantos(ps)}</span></div><div class="cuentas">${cu.map(([k, h]) => `<span><i>${CUENTAS[k]}</i>${h}</span>`).join('')}</div></article>`;
    return `<article class="fila hija" data-id="${c.id}" data-suc="${x.id}"><div class="quien"><button type="button" class="cli">${esc(x.nombre)}</button><small title="${dat}">${dat}</small></div><span class="notas"></span><span class="peds">${botonPedidos(ps, u)}</span>${cu.map(([, h]) => `<span class="cta">${h}</span>`).join('')}${activoDe(x.activa)}</article>`;
  }).join('');
}

function pintar() {
  const puede = !!yo().clientes;
  $('fusionar').hidden = $('deshacer').hidden = !yo().fusionar;
  const pendientes = datos.fusiones.filter(x => !x.deshecha).length;
  $('fusionar').parentElement.classList.toggle('admin', !!yo().fusionar);
  $('deshacer').textContent = `Deshacer (${pendientes})`; $('deshacer').title = 'Deshacer fusiones de clientes'; $('deshacer').disabled = !pendientes;
  $('sinAcceso').hidden = puede; $('contenido').hidden = !puede;
  if (!puede) { if ($('hoja').open) $('hoja').close(); return; }
  $('filtros').innerHTML = Object.entries(FILTROS).map(([k, [n, f]]) => `<button type="button" data-filtro="${k}" aria-pressed="${k === filtro}">${n} <i>${visibles().filter(f).length}</i></button>`).join('');
  const q = clave($('buscar').value);
  const escrito = $('buscar').value.trim().replace(/\s+/g, ' ');
  const lista = q ? parecidos(escrito) : visibles().filter(FILTROS[filtro][1]).sort(ORDEN[$('orden').value]);
  /* El buscador también crea: si nadie se llama así, ofrece añadirlo. */
  $('crear').hidden = !q || !!buscarDestino(escrito);
  $('crear').innerHTML = `<b>+ Añadir “${esc(escrito)}”</b><span>${lista.length ? 'si no es ninguno de estos' : 'como cliente nuevo'}</span>`;
  $('lista').innerHTML = tanda(lista).map(c => {
    const ps = pedidosDe(c), cu = Object.keys(CUENTAS).map(k => [k, cuentaDe(saldos(c, k), ps.some(p => p.cuenta === k))]), con = contactoDe(c);
    if (!pc.matches) return `<article class="ficha" data-id="${c.id}"><div><button type="button" class="cli">${esc(c.nombre)}</button>${activoDe(c.activo)}</div>
      <div><span class="esp">ID ${c.id} · ${esc(c.telefono) || 'Sin teléfono'}</span><span class="cp">${cuantos(ps)}</span></div>
      <div class="cuentas">${cu.map(([k, h]) => `<span><i>${CUENTAS[k]}</i>${h}</span>`).join('')}</div>${c.sucursales.length ? `<div>${botonSuc(c)}</div>` : ''}</article>` + filasSucursal(c);
    const dat = con.length ? esc(con.join(' · ')) : 'Sin teléfono ni correo';
    return `<article class="fila" data-id="${c.id}"><div class="quien"><span class="nom"><button type="button" class="cli" title="${esc(c.nombre)}">${esc(c.nombre)}</button><i class="idc">ID ${c.id}</i>${botonSuc(c)}</span><small title="${dat}">${dat}</small></div>
      <span class="notas" title="${esc(c.notas)}">${esc(c.notas)}</span><button type="button" class="peds" data-peds="${c.id}">${botonPedidos(ps, ultimo(c))}</button>${cu.map(([k, h]) => `<button type="button" class="cta" data-cuenta="${k}" title="Ver cuenta en ${CUENTAS[k]}">${h}</button>`).join('')}${activoDe(c.activo)}</article>` + filasSucursal(c);
  }).join('') + verMas(lista) || (q ? '' : '<p class="vacio">No hay clientes aquí.</p>');
}

/* ---------- Ficha ---------- */
const PESTANAS = { cuenta: 'Cuenta', pedidos: 'Pedidos', sucursales: 'Sucursales', movimientos: 'Movimientos', datos: 'Datos' };
function ficha(id, cual = pestana) {
  const c = clientePorId(id);
  if (!c) return;
  abierto = id; pestana = cual;
  const cuerpo = { cuenta: verCuenta, pedidos: verPedidos, movimientos: verMovimientos, datos: verDatos, sucursales: verSucursales }[cual](c);
  mostrar(`${esc(c.nombre)}${marcas(c)}`, `<nav class="filtros" aria-label="Secciones de la ficha">${Object.entries(PESTANAS).map(([k, n]) => `<button type="button" data-ac="pestana" data-v="${k}" aria-pressed="${k === cual}">${n}</button>`).join('')}</nav>${cuerpo}<p id="err" class="error" role="alert"></p>`,
    cual === 'cuenta' ? '<button type="button" class="btn" data-ac="copiar">Copiar cuenta</button><button type="button" class="btn principal" data-ac="abonar">Guardar abono</button>' : cual === 'datos' ? '<button type="button" class="btn principal" data-ac="datos">Guardar datos</button>' : '');
  if (cual === 'cuenta') verAbono();
  const t = $('hoja').querySelector('.filtros'); t.scrollLeft = t.querySelector('[aria-pressed=true]').offsetLeft - 60;
}
/* Los pagos recientes quedan debajo del formulario, como en Comanda. */
const ultimosPagos = c => { const l = movsDe(c); return l.length ? `<section><h3>Pagos recibidos</h3>${htmlMovimientos(l.slice(0, 4), true)}${l.length > 4 ? '<button type="button" class="btn" style="width:100%;margin-top:12px" data-ac="pestana" data-v="movimientos">Ver todos</button>' : ''}</section>` : ''; };
function verCuenta(c) {
  const s = Object.fromEntries(Object.keys(CUENTAS).map(k => [k, saldos(c, k)]));
  const elegida = verCuenta.fija || (s.USD.debe || !s.BCV.debe ? 'USD' : 'BCV');
  verCuenta.fija = null;
  return Object.entries(CUENTAS).map(([k, n]) => {
    const x = s[k], r = resumen({ debe: x.debe, favor: x.debe ? 0 : x.favor });
    return `<section class="cuenta"><div class="cab"><b>${n}</b><span class="pill ${r ? r[0] : 'verde'}">${r ? r[1] : 'Solvente'}</span></div>${x.debe && x.favor ? `<div class="aviso-favor"><span>Tiene <b>${usd(x.favor)}</b> a favor sin usar.</span><button type="button" class="btn" data-ac="favor" data-v="${k}">Aplicar a su deuda</button></div>` : ''}</section>`;
  }).join('') + `<section><h3>Registrar abono</h3><div class="grupo">${campo('Cuenta', `<select id="aCuenta">${Object.entries(CUENTAS).map(([k, n]) => `<option value="${k}"${k === elegida ? ' selected' : ''}>${n}</option>`).join('')}</select>`)}${c.sucursales.length ? campo('Sucursal que paga', `<select id="aSuc"><option value="">Todas</option>${c.sucursales.map(x => `<option value="${x.id}">${esc(x.nombre)}</option>`).join('')}</select>`) : ''}<div id="cajaPrimero">${campo('Primero se paga', '<select id="aPrimero"><option value="pedidos">Pedidos</option><option value="proyectos">Proyectos</option></select>')}</div><div>${htmlCobro()}<ul id="reparto" class="reparto"></ul></div></div></section>${ultimosPagos(c)}`;
}
const sucElegida = () => Number($('aSuc')?.value) || null;
function verAbono() {
  const c = clientePorId(abierto), cuenta = $('aCuenta').value, monto = cent(num($('gMonto').value) || 0);
  const clases = new Set(conDeuda(c, cuenta, sucElegida()).map(p => p.clase || 'pedido'));
  $('cajaPrimero').hidden = clases.size < 2;
  let t = verCobro(cuenta), filas = [];
  if (monto > 0) {
    const { partes, sobra } = repartir(c, cuenta, monto, sucElegida(), $('aPrimero').value);
    filas = partes.map(([p, q]) => `${folio(p)}${p.sucursalId ? ' ' + esc(sucursalDe(c, p.sucursalId).nombre) : ''} recibe ${usd(q)}, ${cent(pago(p).saldo - q) ? `resta ${usd(cent(pago(p).saldo - q))}` : 'queda pagado'}`);
    if (sobra) filas.push(`${usd(sobra)} quedan a favor`);
    t += 'Se reparte de lo más viejo a lo más nuevo:';
  }
  $('gNota').textContent = t;
  $('reparto').innerHTML = filas.map(f => `<li>${f}</li>`).join('');
}
function verPedidos(c) {
  const l = pedidosDe(c).sort((a, b) => b.fecha.localeCompare(a.fecha) || b.id - a.id);
  return l.length ? `<ul class="lp">${l.map(p => { const g = pago(p); return `<li><a${yo()[p.clase === 'proyecto' ? 'proyectos' : 'pedidos'] ? ` href="${enlace(p)}"` : ''}><b>${esc(p.trabajo.split('\n')[0])}</b><span class="fp p-${g.c}">${g.t}</span><small>${folio(p)}${p.sucursalId ? ', ' + esc(sucursalDe(c, p.sucursalId).nombre) : ''}, ${larga(p.fecha)}${p.metros ? ', ' + mts(p.metros) : ''}</small><small style="text-align:right">${p.estado}</small></a></li>`; }).join('')}</ul>` : '<p class="vacio">Todavía no tiene pedidos.</p>';
}
function verMovimientos(c) {
  const l = movsDe(c);
  return (l.length ? htmlMovimientos(l, true) : '<p class="vacio">Todavía no tiene pagos.</p>')
    + (c.historial.length ? `<details><summary>Cambios en la ficha</summary><ol class="hist">${c.historial.map(h => `<li>${esc(h.texto)}<br><time>${nombreDe(h.rol)}, ${hora(h.hora)}</time></li>`).join('')}</ol></details>` : '');
}
const CAMPOS = { nombre: 'Nombre', contacto: 'Persona de contacto', telefono: 'Teléfono', correo: 'Correo', razon: 'Razón social', rif: 'RIF o cédula', direccion: 'Dirección', notas: 'Notas' };
const CAMPOS_SUC = { nombre: 'Sucursal', razon: 'Razón social', rif: 'RIF', contacto: 'Persona de contacto', telefono: 'Teléfono', correo: 'Correo', direccion: 'Dirección' };
function verDatos(c) {
  const i = (k, tipo = 'text') => campo(CAMPOS[k], `<input id="d_${k}" type="${tipo}" value="${esc(c[k])}" maxlength="120" autocomplete="off">`);
  const r = yo();
  return `<section class="grupo">${i('nombre')}<div id="parecidos"></div><div class="dos">${i('contacto')}${i('telefono', 'tel')}${i('razon')}${i('rif')}</div>${i('correo', 'email')}${i('direccion')}${campo(CAMPOS.notas, `<textarea id="d_notas" maxlength="400">${esc(c.notas)}</textarea>`)}</section>
    ${r.fusionar ? '<button type="button" class="btn" data-ac="abrirFusion">Fusionar con otro cliente</button>' : ''}
    ${r.desactivar ? `<button type="button" class="btn${c.activo ? ' peligro' : ''}" data-ac="activar">${c.activo ? 'Desactivar cliente' : 'Reactivar cliente'}</button>` : ''}`;
}
/* ---------- Sucursales ---------- */
function formSucursal(s) {
  const i = (k, tipo = 'text') => campo(CAMPOS_SUC[k], `<input id="s${s.id || 0}_${k}" type="${tipo}" value="${esc(s[k])}" maxlength="120" autocomplete="off">`);
  return `<div class="grupo">${i('nombre')}<div class="dos">${i('razon')}${i('rif')}${i('contacto')}${i('telefono', 'tel')}</div>${i('correo', 'email')}${i('direccion')}<div class="linea"><button type="button" class="btn principal" data-ac="sucursal" data-v="${s.id || 0}">${s.id ? 'Guardar sucursal' : 'Añadir sucursal'}</button>${s.id && yo().desactivar ? `<button type="button" class="btn${s.activa ? ' peligro' : ''}" data-ac="activarSuc" data-v="${s.id}">${s.activa ? 'Desactivar' : 'Reactivar'}</button>` : ''}</div></div>`;
}
function verSucursales(c) {
  return `<p class="nota">Cada sucursal tiene su RIF, su razón social y su persona de contacto. La cuenta es una sola, y se ve cuánto debe cada una.</p>`
    + c.sucursales.map(s => {
      const d = Object.entries(CUENTAS).map(([k, n]) => [saldos(c, k, s.id).debe, n]).filter(x => x[0]).map(([m, n]) => `${usd(m)} ${n}`).join(' y ');
      return `<details class="paso plegado"><summary><span class="suc"><b>${esc(s.nombre)}</b>${s.activa ? '' : '<span class="marca-c off">Inactiva</span>'}<small>${esc([s.razon, s.rif, s.contacto].filter(Boolean).join(', ')) || 'Sin datos'}</small></span><span class="fp p-${d ? 'rojo' : 'verde'}">${d ? 'Debe ' + d : 'Solvente'}</span></summary>${formSucursal(s)}</details>`;
    }).join('')
    + (c.sucursales.length ? '<details class="paso plegado"><summary>+ Añadir otra sucursal</summary>' : '<section class="paso"><h3>Primera sucursal</h3>') + formSucursal(sucursalVacia()) + (c.sucursales.length ? '</details>' : '</section>');
}
/* ---------- Fusionar: solo administrador ---------- */
let elegidos = {};
function hojaFusion(c) {
  if (!yo().fusionar) return;
  abierto = null; elegidos = { mA: c?.id || null, mB: null };
  const buscador = (id, n) => `<div class="campo combo">${campo(n, `<input id="${id}" autocomplete="off" placeholder="Escribe para buscar" value="${id === 'mA' && c ? esc(c.nombre) : ''}">`)}<div id="${id}s" class="sug"></div></div>`;
  mostrar('Fusionar clientes', `${buscador('mA', 'Cliente que queda')}${buscador('mB', 'Cliente que se une y desaparece de la lista')}${campo('Qué es el que se une', '<select id="dComo"></select>')}<p id="resumenF" class="paso" hidden></p><p id="err" class="error" role="alert"></p>`, '<button type="button" class="btn principal" data-ac="fusionar">Fusionar</button>');
  verFusion(); $(c ? 'mB' : 'mA').focus();
}
function verFusion() {
  const a = clientePorId(elegidos.mA), b = clientePorId(elegidos.mB), antes = $('dComo').value;
  $('dComo').innerHTML = `<option value="mismo">El mismo cliente, repetido</option><option value="nueva">Una sucursal nueva</option>${(a?.sucursales || []).map(x => `<option value="${x.id}">La sucursal ${esc(x.nombre)}, repetida</option>`).join('')}`;
  if ([...$('dComo').options].some(o => o.value === antes)) $('dComo').value = antes;
  $('resumenF').hidden = !(a && b);
  if (a && b) { const d = suma(b, 'debe'); $('resumenF').innerHTML = `<b>${esc(b.nombre)}</b> pasa a <b>${esc(a.nombre)}</b> con ${cuantos(pedidosDe(b))}${d ? ` y ${usd(d)} de deuda` : ''}.`; }
}
function sugerirFusion(id) {
  const v = $(id).value, otro = id === 'mA' ? elegidos.mB : elegidos.mA;
  elegidos[id] = null;
  $(id + 's').innerHTML = clave(v) ? parecidos(v).filter(c => c.id !== otro).slice(0, 6).map(c => `<button type="button" data-ac="elegir" data-v="${c.id}" data-en="${id}"><b>${esc(c.nombre)}</b> <small>${cuantos(pedidosDe(c))}</small></button>`).join('') || '<p class="nota" style="padding:12px 14px">No hay clientes con ese nombre.</p>' : '';
  verFusion();
}
function hojaDeshacer() {
  if (!yo().fusionar) return;
  abierto = null;
  const l = datos.fusiones.filter(f => !f.deshecha).reverse();
  mostrar('Deshacer fusiones', l.length ? `<p class="nota">Se deshacen de la más reciente a la más antigua, una por una.</p><ul class="pagos">${l.map((f, i) => `<li><span><b>${esc(clientePorId(f.otro).nombre)}</b> se unió a <b>${esc(clientePorId(f.principal).nombre)}</b>${f.suc ? ' como sucursal' : ''}<br><small>${cuantos(f.pedidos.map(x => cobrable(x[0])))}, ${nombreDe(f.quien)}, ${hora(f.hora)}</small></span>${i ? '' : '<button type="button" class="btn" data-ac="separar">Deshacer</button>'}</li>`).join('')}</ul><p id="err" class="error" role="alert"></p>` : '<p class="vacio">No queda ninguna fusión por deshacer.</p><p id="err" class="error"></p>');
}
function hojaNuevo() {
  abierto = null;
  mostrar('Nuevo cliente', `${campo('Nombre', '<input id="nNombre" maxlength="80" autocomplete="off">')}<div id="parecidos"></div><p class="nota">Con el nombre basta. Lo demás se completa después en su ficha.</p><p id="err" class="error" role="alert"></p>`, '<button type="button" class="btn principal" data-ac="crear">Guardar cliente</button>');
  $('nNombre').focus();
}

/* ---------- Acciones ---------- */
function seguir(texto, cual, detalle) { guardar(); pintar(); ficha(abierto, cual); avisar(texto, detalle); }
const ACCIONES = {
  cerrar() { $('hoja').close(); },
  pestana(c, b) { ficha(c.id, b.dataset.v); },
  ver(c, b) { $('buscar').value = ''; pintar(); ficha(Number(b.dataset.v), 'cuenta'); },
  crear() {
    const nombre = $('nNombre').value;
    if (!clave(nombre)) return error('Escribe el nombre del cliente.');
    const ya = buscarCliente(nombre);
    if (ya) { toast(`${ya.nombre} ya existe`); return ficha(ya.id, 'datos'); }
    const c = crearCliente(nombre); guardar(); $('buscar').value = ''; filtro = 'todos'; pintar(); ficha(c.id, 'datos'); avisar(`${c.nombre} guardado`);
  },
  datos(c) {
    const n = Object.fromEntries(Object.keys(CAMPOS).map(k => [k, $('d_' + k).value.trim()]));
    if (!clave(n.nombre)) return error('Escribe el nombre del cliente.');
    const otro = buscarCliente(n.nombre);
    if (otro && otro !== c) return error(`Ya existe ${otro.nombre}. ${yo().fusionar ? 'Si son el mismo, usa Fusionar.' : 'Si son el mismo, pide a un administrador que los una.'}`);
    if (n.correo && !$('d_correo').validity.valid) return error('Revisa el correo.');
    const cambios = Object.keys(CAMPOS).filter(k => n[k] !== c[k]);
    cambios.forEach(k => { anotar(c, `Cambió ${CAMPOS[k].toLowerCase()}: ${c[k] || 'vacío'} → ${n[k] || 'vacío'}`); c[k] = n[k]; });
    if (!cambios.length) return toast('No hay cambios');
    seguir('Datos guardados', 'datos');
  },
  activar(c) {
    if (c.activo && suma(c, 'debe') > 0 && !confirm(`${c.nombre} debe ${usd(suma(c, 'debe'))}. ¿Desactivarlo de todas formas? La deuda se conserva.`)) return;
    c.activo = !c.activo; anotar(c, c.activo ? 'Reactivó el cliente' : 'Desactivó el cliente');
    seguir(c.activo ? 'Cliente reactivado' : 'Cliente desactivado', 'datos');
  },
  completo(c) { const d = saldos(c, $('aCuenta').value, sucElegida()).debe; if (d) { $('gMonto').value = d; verAbono(); } else error('No tiene deuda en esta cuenta.'); },
  abonar(c) {
    const cuenta = $('aCuenta').value, monto = cent(num($('gMonto').value));
    if (!(monto > 0)) return error('Escribe el monto recibido.');
    const cobro = leerCobro(cuenta);
    if (!cobro) return;
    if (!confirmarExceso(repartir(c, cuenta, monto, sucElegida()).sobra)) return;
    abonar(c, cuenta, monto, cobro, sucElegida(), $('aPrimero').value); verCuenta.fija = cuenta;
    const s = saldos(c, cuenta);
    seguir(`Abono de ${usd(monto)} guardado`, 'cuenta', detallePago(cobro, `${c.nombre} queda en ${CUENTAS[cuenta]}: ${s.debe ? `debe ${usd(s.debe)}` : s.favor ? `a favor ${usd(s.favor)}` : 'solvente'}. Falta que otra persona lo confirme.`));
  },
  favor(c, b) { const u = aplicarFavor(c, b.dataset.v); verCuenta.fija = b.dataset.v; seguir(`Se aplicaron ${usd(u)} a su deuda`, 'cuenta'); },
  confirmar(c, b) { confirmarPago(b.dataset.grupo); seguir('Pago confirmado', pestana); },
  anular(c, b) { if (yo().anular && anularPago(b.dataset.grupo)) seguir('Pago anulado', pestana); },
  async copiar(c) {
    const l = [`Estado de cuenta: ${c.nombre}`, larga(dia())];
    for (const [k, n] of Object.entries(CUENTAS)) {
      const s = saldos(c, k);
      if (!s.debe && !s.favor) continue;
      l.push('', n); conDeuda(c, k).forEach(p => l.push(`${folio(p)}${p.sucursalId ? ' ' + sucursalDe(c, p.sucursalId).nombre + ',' : ''} ${p.trabajo.split('\n')[0]}: ${usd(pago(p).saldo)}`));
      if (s.debe) l.push(`Debe: ${usd(s.debe)}`); if (s.favor) l.push(`A favor: ${usd(s.favor)}`);
    }
    if (l.length === 2) l.push('', 'Solvente');
    try { await navigator.clipboard.writeText(l.join('\n')); avisar('Cuenta copiada, lista para pegar'); } catch { error('No se pudo copiar desde este navegador.'); }
  },
  sucursal(c, b) {
    const id = Number(b.dataset.v), v = Object.fromEntries(Object.keys(CAMPOS_SUC).map(k => [k, $(`s${id}_${k}`).value.trim()]));
    if (!clave(v.nombre)) return error('Escribe el nombre de la sucursal.');
    const ya = c.sucursales.find(s => s.id !== id && clave(s.nombre) === clave(v.nombre));
    if (ya) return error(`Ya existe la sucursal ${ya.nombre}.`);
    if (v.correo && !$(`s${id}_correo`).validity.valid) return error('Revisa el correo.');
    if (!id) { crearSucursal(c, v); anotar(c, `Añadió la sucursal ${v.nombre}`); return seguir('Sucursal añadida', 'sucursales'); }
    const s = sucursalDe(c, id), cambios = Object.keys(v).filter(k => v[k] !== s[k]);
    if (!cambios.length) return toast('No hay cambios');
    cambios.forEach(k => { anotar(c, `Sucursal ${s.nombre}, ${CAMPOS_SUC[k].toLowerCase()}: ${s[k] || 'vacío'} → ${v[k] || 'vacío'}`); }); Object.assign(s, v);
    seguir('Sucursal guardada', 'sucursales');
  },
  activarSuc(c, b) { const s = sucursalDe(c, Number(b.dataset.v)); s.activa = !s.activa; anotar(c, `${s.activa ? 'Reactivó' : 'Desactivó'} la sucursal ${s.nombre}`); seguir(s.activa ? 'Sucursal reactivada' : 'Sucursal desactivada', 'sucursales'); },
  abrirFusion(c) { hojaFusion(c); },
  elegir(c, b) { const id = b.dataset.en; elegidos[id] = Number(b.dataset.v); $(id).value = clientePorId(elegidos[id]).nombre; $(id + 's').innerHTML = ''; verFusion(); if (id === 'mA' && !elegidos.mB) $('mB').focus(); },
  fusionar() {
    const c = clientePorId(elegidos.mA), o = clientePorId(elegidos.mB), como = $('dComo').value;
    if (!yo().fusionar) return;
    if (!c) return error('Elige en la lista el cliente que queda.');
    if (!o) return error('Elige en la lista el cliente que se une.');
    if (como !== 'mismo' && o.sucursales.length) return error(`${o.nombre} tiene sucursales propias. Únelo como el mismo cliente.`);
    const ps = pedidosDe(o), as = datos.abonos.filter(a => a.clienteId === o.id), datosSuc = Object.keys(CAMPOS_SUC).filter(k => k !== 'nombre');
    let suc = null, nombreSuc = '';
    if (como === 'nueva') {
      /* "Tienda X Centro" dentro de "Tienda X" propone "Centro". */
      const corto = o.nombre.replace(new RegExp(c.nombre.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i'), '').replace(/[()·,-]+/g, ' ').trim().replace(/\s+/g, ' ');
      nombreSuc = prompt('¿Cómo se llama la sucursal?', corto || o.nombre)?.trim();
      if (!clave(nombreSuc)) return;
      if (c.sucursales.some(s => clave(s.nombre) === clave(nombreSuc))) return error(`Ya existe la sucursal ${nombreSuc}. Elígela en la lista.`);
    } else if (!confirm(`${o.nombre} se unirá a ${c.nombre}: ${cuantos(ps)}. Se puede deshacer después. ¿Continuar?`)) return;
    /* Se guarda qué se movió y qué datos se completaron, para poder deshacerlo exacto. */
    const f = { quien: rol, hora: Date.now(), principal: c.id, otro: o.id, pedidos: ps.map(p => [p.id, p.sucursalId]), abonos: as.map(a => a.id), sucursales: o.sucursales.map(s => s.id), completados: [], creada: null, suc: null };
    if (como === 'mismo') {
      f.completados = Object.keys(CAMPOS).filter(k => k !== 'nombre' && !c[k] && o[k]); f.completados.forEach(k => { c[k] = o[k]; });
      c.sucursales.push(...o.sucursales); o.sucursales = [];
    } else {
      suc = como === 'nueva' ? crearSucursal(c, { nombre: nombreSuc }) : sucursalDe(c, Number(como));
      if (como === 'nueva') f.creada = suc.id;
      f.suc = suc.id; f.completados = datosSuc.filter(k => !suc[k] && o[k]); f.completados.forEach(k => { suc[k] = o[k]; });
      ps.forEach(p => { p.sucursalId = suc.id; }); o.fusionadoSuc = suc.id;
    }
    ps.forEach(p => { p.clienteId = c.id; }); as.forEach(a => { a.clienteId = c.id; });
    datos.fusiones.push(f); o.fusionado = c.id; anotar(c, `Unió a ${o.nombre}${suc ? ` como sucursal ${suc.nombre}` : ''}: ${cuantos(ps)}`);
    abierto = c.id; seguir(suc ? `Fusionado como sucursal ${suc.nombre}` : 'Clientes fusionados', suc ? 'sucursales' : 'pedidos');
  },
  separar() {
    const f = datos.fusiones.filter(x => !x.deshecha).at(-1);
    if (!yo().fusionar || !f) return;
    const c = clientePorId(f.principal), o = clientePorId(f.otro);
    const suyos = new Map(f.pedidos), cruzado = [...datos.abonos.map(a => a.id), ...cobrables().flatMap(p => p.pagos.map(x => x.grupo))].some(g => {
      const ab = datos.abonos.find(a => a.id === g), en = cobrables().filter(p => p.clienteId === c.id && p.pagos.some(x => x.grupo === g && !x.anulado)).map(p => suyos.has(p.id));
      if (ab && ab.clienteId === c.id && !ab.anulado) en.push(f.abonos.includes(ab.id));
      return en.includes(true) && en.includes(false);
    });
    if (cruzado) return error('Después de unirlos hubo pagos repartidos entre los dos. Anula esos pagos antes de separarlos.');
    if (f.creada && pedidosDe(c).some(p => p.sucursalId === f.creada && !suyos.has(p.id))) return error('Esa sucursal ya tiene pedidos nuevos. Pásalos a otra antes de separarla.');
    if (pedidosDe(c).some(p => f.sucursales.includes(p.sucursalId) && !suyos.has(p.id))) return error('Sus sucursales ya tienen pedidos nuevos. Pásalos a otra antes de separarlas.');
    cobrables().forEach(p => { if (suyos.has(p.id)) { p.clienteId = o.id; p.sucursalId = suyos.get(p.id); } }); datos.abonos.forEach(a => { if (f.abonos.includes(a.id)) a.clienteId = o.id; });
    const lleno = f.suc ? sucursalDe(c, f.suc) : c;
    f.completados.forEach(k => { if (lleno[k] === o[k]) lleno[k] = ''; });
    o.sucursales = c.sucursales.filter(s => f.sucursales.includes(s.id)); c.sucursales = c.sucursales.filter(s => s.id !== f.creada && !f.sucursales.includes(s.id));
    delete o.fusionado; delete o.fusionadoSuc; f.deshecha = true; anotar(c, `Separó a ${o.nombre}`);
    guardar(); pintar(); hojaDeshacer(); avisar(`${o.nombre} vuelve a estar aparte`);
  }
};

/* ---------- Eventos ---------- */
$('buscar').oninput = pintar;
function crearDesdeBuscador() {
  const v = $('buscar').value; if (!clave(v) || buscarDestino(v)) return;
  const c = crearCliente(v); guardar(); $('buscar').value = c.nombre; pintar(); toast(`✓ ${c.nombre} añadido`); $('buscar').focus();
}
$('crear').onclick = crearDesdeBuscador;
/* Enter abre al que se llama así; si no hay nadie parecido, lo añade; si hay parecidos, pide confirmar en el botón. */
$('buscar').onkeydown = e => {
  if (e.key !== 'Enter' || !clave(e.target.value)) return;
  e.preventDefault();
  const d = buscarDestino(e.target.value);
  if (d) ficha(d.c.id, 'cuenta'); else if (parecidos(e.target.value).length) $('crear').focus(); else crearDesdeBuscador();
};
$('orden').onchange = pintar;
$('nuevo').onclick = hojaNuevo;
$('fusionar').onclick = () => hojaFusion();
$('deshacer').onclick = hojaDeshacer;
$('filtros').onclick = e => { const b = e.target.closest('[data-filtro]'); if (b) { filtro = b.dataset.filtro; $('buscar').value = ''; pintar(); } };
$('lista').onclick = e => {
  const ab = e.target.closest('[data-abrir]');
  if (ab) { const id = Number(ab.dataset.abrir); if (!desplegados.delete(id)) desplegados.add(id); pintar(); $('lista').querySelector(`[data-abrir="${id}"]`).focus(); return; }
  const f = e.target.closest('[data-id]'), k = e.target.closest('[data-cuenta]');
  if (f) { if (k) verCuenta.fija = k.dataset.cuenta; ficha(Number(f.dataset.id), f.dataset.suc ? 'sucursales' : e.target.closest('[data-peds]') ? 'pedidos' : 'cuenta'); if (f.dataset.suc) $('s' + f.dataset.suc + '_nombre').closest('details').open = true; }
};
$('hoja').onclick = e => {
  if (e.target === $('hoja')) return $('hoja').close();
  const b = e.target.closest('[data-ac]'); if (b) ACCIONES[b.dataset.ac](clientePorId(abierto), b);
};
$('hoja').oninput = e => {
  if (['gMonto', 'gMetodo', 'gTasa', 'aCuenta', 'aSuc', 'aPrimero'].includes(e.target.id)) verAbono();
  if (e.target.id === 'mA' || e.target.id === 'mB') sugerirFusion(e.target.id);
  if (e.target.id === 'nNombre') $('parecidos').innerHTML = htmlParecidos(e.target.value);
  if (e.target.id === 'd_nombre') { const c = clientePorId(abierto); $('parecidos').innerHTML = clave(e.target.value) === clave(c.nombre) ? '' : htmlParecidos(e.target.value, c); }
};
$('hoja').onkeydown = e => { if (e.key === 'Enter' && e.target.id === 'nNombre') ACCIONES.crear(); };
$('hoja').onclose = () => { abierto = null; };
document.addEventListener('cambiorol', pintar);
document.addEventListener('cambiodatos', () => { if (!$('hoja').open) pintar(); });
pc.onchange = pintar;
document.addEventListener('vermas', pintar);
pintar();
/* Enlace directo desde Pedidos: ?cliente=1 */
const directo = Number(new URLSearchParams(location.search).get('cliente'));
if (directo) { history.replaceState(null, '', location.pathname); if (yo().clientes) ficha(directo, 'cuenta'); }
