'use strict';
/* Muestra de Pedidos: datos inventados, sin conexión a Supabase.
   Las reglas de permisos de aquí son solo para probar la pantalla;
   en la versión real las hace cumplir la base de datos. */

const CINCO_MIN = 5 * 60 * 1000;
let filtro = 'todos', abierto = null, reloj = null;

/* ---------- Reglas ---------- */
const enPlazo = p => p.emite === rol && Date.now() - p.creado < CINCO_MIN;
const puedeDatos = p => !!yo().datos || enPlazo(p);
const puedeEstado = p => yo().estado === 'todos' || p.emite === rol;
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

/* Filtros de la barra de PC, en el mismo orden que Comanda. */
const PAGOS = { 'Sin monto': g => g.c === 'gris', 'Pendiente': g => g.c === 'rojo', 'Abonado': g => g.c === 'amarillo', 'Pagado': g => g.c === 'verde', 'A favor': g => g.c === 'azul' };
const barra = () => ['bEstado', 'bPago', 'bDesde', 'bHasta', 'bOperador'].map(id => $(id).value);
function pasaBarra(p) {
  const [est, pag, desde, hasta, ope] = barra();
  return (!est || p.estado === est) && (!pag || PAGOS[pag](pago(p))) && (!desde || p.fecha >= desde) && (!hasta || p.fecha <= hasta) && (!ope || p.operador === ope);
}
const limpiarBarra = () => ['bEstado', 'bPago', 'bDesde', 'bHasta', 'bOperador'].forEach(id => { $(id).value = ''; });

/* Teléfono: una sola columna, tres renglones por pedido. */
const punto = (cat, v) => `<i class="punto" style="background:${cat[v][1]}"></i>${esc(v)}`;
function tarjeta(p, g, tarde) {
  const est = puedeEstado(p) ? `<select data-campo="estado" aria-label="Estatus del pedido ${p.id}">${opciones(ESTADOS, p.estado)}</select>` : '';
  return `<article class="ficha" data-id="${p.id}"><div><button type="button" class="cli">${esc(p.cliente)}</button><label class="fe c-${clave(p.estado)}">${p.estado}${est}</label></div>
    <div><span class="esp">#${p.id} ${punto(MATERIALES, p.material)} ${punto(IMPRESIONES, p.impresion)}</span><button type="button" class="fp p-${g.c}" data-pagar="${p.id}">${g.t}${total(p) === null ? '' : ' · ' + CUENTAS[p.cuenta]}</button></div>
    <div><span>Emisión ${larga(p.fecha)}</span><span class="${tarde ? 'tarde' : 'fuerte'}">${tarde ? 'Atrasado · ' : ''}${esc(p.tipoEntrega)} · ${larga(p.entrega).toLowerCase()}</span></div></article>`;
}

/* ---------- Lista ---------- */
function pintar() {
  $('nuevo').hidden = !yo().crear;
  $('filtros').innerHTML = Object.entries(FILTROS).map(([k, [n, f]]) => `<button type="button" data-filtro="${k}" aria-pressed="${k === filtro}">${n} <i>${datos.pedidos.filter(f).length}</i></button>`).join('');
  const q = clave($('buscar').value);
  /* Al buscar se mira en todos los pedidos, sin importar el filtro. */
  const lista = datos.pedidos.filter(p => !pasaBarra(p) ? false : q ? coincide(p.id + ' ' + p.cliente + ' ' + p.trabajo + ' ' + p.operador, $('buscar').value) : FILTROS[filtro][1](p)).sort((a, b) => b.id - a.id);
  $('lista').innerHTML = lista.map(p => {
    const g = pago(p), tarde = p.estado !== 'Listo' && p.entrega && p.entrega < dia();
    if (!pc.matches) return tarjeta(p, g, tarde);
    const enTabla = (puede, html, texto) => puede ? html : esc(texto);
    const sel = (campoP, nombre, lista, clase = '') => `<select class="${clase}" data-campo="${campoP}" aria-label="${nombre} del pedido ${p.id}">${opciones(lista, p[campoP])}</select>`;
    const met = enTabla(yo().metros && !p.propuesta, `<input data-campo="metros" inputmode="decimal" autocomplete="off" aria-label="Cantidad de metros del pedido ${p.id}" value="${p.metros ?? ''}" placeholder="m">`, p.metros ? mts(p.metros) : 'Sin metros');
    return `<article class="pedido" data-id="${p.id}"><span class="num">#${p.id}</span><span class="fec">${larga(p.fecha)}</span><span class="ope">${esc(p.operador)}</span><button type="button" class="cli">${esc(p.cliente)}</button><span class="tra" data-texto="${esc(p.trabajo)}" tabindex="${pc.matches ? 0 : -1}">${esc(p.trabajo)}</span><span class="met">${met}</span><span class="mat">${chip(MATERIALES, p.material)}</span><span class="imp">${chip(IMPRESIONES, p.impresion)}</span><span class="tip">${enTabla(puedeDatos(p), sel('tipoEntrega', 'Entrega', ENTREGAS, 't-' + clave(p.tipoEntrega)), p.tipoEntrega)}</span><span class="est">${enTabla(puedeEstado(p), sel('estado', 'Estatus', ESTADOS, 'e-' + clave(p.estado)), p.estado)}</span><span class="ent${tarde ? ' tarde' : ''}"${tarde ? ' title="Atrasado"' : ''}>${larga(p.entrega)}</span><button type="button" class="pago pill ${g.c}" data-pagar="${p.id}">${total(p) === null ? 'Definir' : g.t}${total(p) === null ? '' : ` <small>${CUENTAS[p.cuenta]}</small>`}</button></article>`;
  }).join('') || `<p class="vacio">${q ? 'Ningún pedido coincide con la búsqueda.' : filtro === 'ti' ? 'No tienes nada pendiente.' : 'No hay pedidos aquí.'}</p>`;
}

/* ---------- Hoja ---------- */
const formDatos = p => `
  <div class="campo combo"><label class="campo"><span>Cliente</span><input id="fCliente" value="${esc(p.cliente)}" autocomplete="off" maxlength="80"></label><div id="sug" class="sug"></div></div>
  ${campo('Descripción', `<textarea id="fTrabajo" maxlength="400" placeholder="Ej.: 250 etiquetas redondas">${esc(p.trabajo)}</textarea>`)}
  <div class="dos">${campo('Material', selColor('fMaterial', MATERIALES, p.material))}${campo('Impresión', selColor('fImpresion', IMPRESIONES, p.impresion))}
  ${campo('Fecha de entrega', `<input id="fEntrega" type="date" value="${esc(p.entrega)}">`)}${campo('Entrega', `<select id="fTipo">${opciones(ENTREGAS, p.tipoEntrega)}</select>`)}</div>`;

/* Lo que falta se muestra abierto; lo que ya está lleno queda plegado. */
const abre = (lleno, si, no) => lleno ? `<details class="paso plegado"><summary>${si}</summary>` : `<section class="paso"><h3>${no}</h3>`;
const cierra = lleno => lleno ? '</details>' : '</section>';

function hojaNuevo() {
  abierto = null;
  mostrar('Nuevo pedido', formDatos({ cliente: '', trabajo: '', material: 'Blanco mate', impresion: 'Normal', entrega: dia(1), tipoEntrega: ENTREGAS[0] })
    + `<div class="dos">${yo().metros ? campo('Cantidad en metros, si ya la sabes', '<input id="fMetros" inputmode="decimal" autocomplete="off">') : ''}${yo().precio ? campo('Monto ($), si ya lo sabes', '<input id="fMonto" inputmode="decimal" autocomplete="off">') : ''}</div>`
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
  const datosHtml = dat
    ? `<section><h3>Datos del pedido</h3>${plazo && !r.datos ? '<p class="nota" id="plazo" style="margin-bottom:12px"></p>' : ''}<div style="display:grid;gap:14px">${formDatos(p)}<button class="btn" type="button" data-ac="datos">Guardar cambios</button></div></section>`
    : `<section><h3>Datos del pedido</h3><dl><div><dt>Descripción</dt><dd>${esc(p.trabajo)}</dd></div><div><dt>Material</dt><dd>${chip(MATERIALES, p.material)}</dd></div><div><dt>Operador</dt><dd>${esc(p.operador)}</dd></div><div><dt>Impresión</dt><dd>${chip(IMPRESIONES, p.impresion)}</dd></div><div><dt>Cantidad</dt><dd>${p.metros ? mts(p.metros) : 'Sin metros'}</dd></div><div><dt>Fecha de entrega</dt><dd>${larga(p.entrega)}</dd></div><div><dt>Entrega</dt><dd>${esc(p.tipoEntrega)}</dd></div></dl><p class="nota" style="margin-top:12px">${p.emite === rol ? 'Pasaron los 5 minutos para corregirlo.' : 'Solo puedes ver estos datos.'}</p></section>`;
  const pagosHtml = `<section><h3>Pago</h3><button type="button" class="pago pill ${g.c}" style="width:100%" data-ac="cobrar">${g.t}<small>${t === null ? 'Tocar para definir' : CUENTAS[p.cuenta] + ', tocar para ver o cobrar'}</small></button></section>`;
  mostrar(`#${p.id} ${esc(p.cliente)}`, (r.clientes ? `<a class="ir" href="../clientes/?cliente=${p.clienteId}">Ver ficha de ${esc(p.cliente)}</a>` : '') + pasos
    + `<section><h3>Estatus</h3><div class="seg">${ESTADOS.map(e => `<button type="button" data-ac="estado" data-v="${e}" aria-pressed="${e === p.estado}" ${puedeEstado(p) ? '' : 'disabled'}>${e}</button>`).join('')}</div></section>`
    + pagosHtml + datosHtml + `<p id="err" class="error" role="alert"></p>`
    + `<details><summary>Historial</summary><ol class="hist">${p.historial.map(h => `<li>${esc(h.texto)}<br><time>${ROLES[h.rol].nombre}, ${hora(h.hora)}</time></li>`).join('')}</ol></details>`);
  contar();
}

/* Todo el dinero del pedido en una sola ventana: lo que debe, el abono y los movimientos. */
function hojaPago(p) {
  abierto = p.id;
  const r = yo(), t = total(p), g = pago(p), a = pagado(p), dinero = (n, v) => `<div><dt>${n}</dt><dd>${v}</dd></div>`;
  const por = p.precio ?? (t === null ? sugerido(p.material, p.impresion) : null);
  mostrar(`Pago de #${p.id} ${esc(p.cliente)}`, `<span class="pill ${g.c}">${g.t}</span>
    ${t === null ? '' : `<dl class="kpi">${dinero('Total', usd(t))}${dinero('Pagado', usd(a))}${g.saldo < 0 ? dinero('A favor', usd(-g.saldo)) : dinero('Saldo', usd(g.saldo))}</dl>`}
    ${r.precio ? `<section class="paso"><h3>Lo que debe</h3><div class="dos">${campo('Monto ($)', `<input id="iMonto" inputmode="decimal" autocomplete="off" value="${p.monto ?? (p.metros ? cent(p.metros * por) : '')}">`)}${campo('Tipo', `<select id="iCuenta" ${activos(p).length ? 'disabled' : ''}>${Object.entries(CUENTAS).map(([k, n]) => `<option value="${k}"${k === p.cuenta ? ' selected' : ''}>${n}</option>`).join('')}</select>`)}${p.metros ? campo(`Por metro ($), son ${mts(p.metros)}`, `<input id="iPrecio" inputmode="decimal" autocomplete="off" value="${por === null ? '' : cent(por)}">`) : ''}</div></section>` : t === null ? '<p class="nota">Un supervisor debe poner el monto.</p>' : ''}
    <section><h3>Registrar abono</h3>${htmlCobro()}</section>
    ${p.pagos.length ? `<section><h3>Movimientos</h3>${htmlMovimientos(movimientos([p]))}</section>` : ''}
    <p id="err" class="error" role="alert"></p>`,
    '<button type="button" class="btn" data-ac="volver">Ver pedido</button><button type="button" class="btn principal" data-ac="pagar">Guardar</button>');
  camposPago(p);
}
const cuentaElegida = p => $('iCuenta')?.value || p.cuenta;
const montoEscrito = p => $('iMonto') ? ($('iMonto').value.trim() ? cent(num($('iMonto').value)) : null) : p.monto;
function camposPago(p) {
  const monto = num($('gMonto').value) || 0, debe = montoEscrito(p);
  let t = verCobro(cuentaElegida(p));
  if (monto > 0 && debe > 0) { const q = cent(debe - pagado(p) - monto); t += q > 0 ? `Quedará debiendo ${usd(q)}.` : q < 0 ? `Quedará a favor ${usd(-q)}.` : 'Quedará solvente.'; }
  $('gNota').textContent = t;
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
  caja.innerHTML = q && !nombresActivos().includes(v) ? nombresActivos().filter(c => coincide(c, v)).sort(primeroLosQueEmpiezan(v)).slice(0, 8).map(c => `<button type="button" data-cliente="${esc(c)}">${esc(c)}</button>`).join('') : '';
}


/* Un solo cliente por nombre: "lm 7", "Lm7" y "L.M.7" son el mismo. */
const fallo = (pre, t) => { if (pre === 'f') error(t); else $('rErr').textContent = t; };
function leerDatos(pre = 'f') {
  const escrito = $(pre + 'Cliente').value.trim().replace(/\s+/g, ' '), trabajo = $(pre + 'Trabajo').value.trim();
  if (!clave(escrito)) return fallo(pre, 'Escribe el nombre del cliente.');
  if (!trabajo) return fallo(pre, 'Escribe la descripción.');
  return { nombre: escrito, d: { trabajo, material: $(pre + 'Material').value, impresion: $(pre + 'Impresion').value, entrega: $(pre + 'Entrega').value, tipoEntrega: $(pre + 'Tipo').value } };
}
function listo(p, texto) { guardar(); pintar(); hojaPedido(p.id); avisar(texto); }

function crearDesde(pre) {
  if (pre === 'r') $('rErr').textContent = '';
  const l = leerDatos(pre); if (!l) return null;
  const leer = id => { const v = $(pre + id)?.value.trim(); return v ? cent(num(v)) : null; };
  const m = leer('Metros'), monto = leer('Monto');
  if (m !== null && !(m > 0)) return fallo(pre, 'Los metros deben ser un número mayor que cero.');
  if (monto !== null && !(monto > 0)) return fallo(pre, 'El monto debe ser un número mayor que cero.');
  const p = { ...asegurarDestino(l.nombre), id: Math.max(100, ...datos.pedidos.map(x => x.id)) + 1, emite: rol, operador: pre === 'r' ? $('rOperador').value : yo().nombre, ...l.d, metros: m, precio: m && monto ? monto / m : null, monto, estado: $('rEstado') && pre === 'r' ? $('rEstado').value : ESTADOS[0], cuenta: 'USD', fecha: pre === 'r' && $('rFecha').value || dia(), creado: Date.now(), pagos: [], propuesta: null, historial: [] };
  vincular(p);
  anotar(p, 'Montó el pedido' + (monto ? ` con monto de ${usd(monto)}` : '')); datos.pedidos.push(p); guardar();
  filtro = 'todos'; $('buscar').value = ''; limpiarBarra(); pintar(); $('hoja').close(); toast(`✓ Pedido #${p.id} guardado`);
  return p;
}
/* Fila rápida de PC: se llena sin abrir ninguna ventana. Enter guarda. */
function filaRapida() {
  const r = yo();
  $('rapida').innerHTML = `<button type="button" class="limpiar" id="rLimpiar" aria-label="Limpiar la fila">×</button>
    <input id="rFecha" type="date" aria-label="Fecha" value="${dia()}"><select id="rOperador" aria-label="Operador"${r.operador ? '' : ' disabled'}>${opciones(quienes, r.nombre)}</select>
    <div class="combo"><input id="rCliente" placeholder="Cliente" aria-label="Cliente" autocomplete="off" maxlength="80"><div id="rSug" class="sug flota"></div></div>
    <div class="area"><textarea id="rTrabajo" placeholder="Descripción" aria-label="Descripción" rows="1" maxlength="400"></textarea></div>
    <input id="rMetros" placeholder="m" aria-label="Cantidad en metros" inputmode="decimal" autocomplete="off"${r.metros ? '' : ' disabled'}>
    ${selColor('rMaterial', MATERIALES, 'Blanco mate').replace('<select', '<select aria-label="Material"')}${selColor('rImpresion', IMPRESIONES, 'Normal').replace('<select', '<select aria-label="Impresión"')}
    <select id="rTipo" aria-label="Entrega">${opciones(ENTREGAS)}</select><select id="rEstado" class="e-solicitud" aria-label="Estatus">${opciones(ESTADOS)}</select>
    <input id="rEntrega" type="date" aria-label="Fecha de entrega" value="${dia(1)}"><div class="cierre"><input id="rMonto" placeholder="Monto" aria-label="Monto en dólares" inputmode="decimal" autocomplete="off"${r.precio ? '' : ' disabled'}><button type="button" class="btn principal" id="rGuardar" aria-label="Agregar pedido">+</button></div><p id="rErr" class="error" role="alert"></p>`;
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
  anotar(p, `Estatus: ${p.estado} → ${v}`); p.estado = v;
  return v === 'Listo' && total(p) === null ? `Listo, pero ${p.metros ? 'falta el monto' : 'faltan los metros'}` : `Pedido en ${v}`;
}

const ACCIONES = {
  cerrar() { $('hoja').close(); },
  volver() { hojaPedido(abierto); },
  crear() { crearDesde('f'); },
  datos(p) {
    if (!puedeDatos(p)) return error('Pasaron los 5 minutos. Pide el cambio a un supervisor.');
    const l = leerDatos(); if (!l) return;
    const nombres = { trabajo: 'descripción', material: 'material', impresion: 'impresión', entrega: 'fecha de entrega', tipoEntrega: 'entrega' };
    const cambios = Object.keys(l.d).filter(k => l.d[k] !== p[k]), d = buscarDestino(l.nombre), otro = d?.c.id !== p.clienteId, otraSuc = !otro && d.suc !== p.sucursalId;
    if (!cambios.length && !otro && !otraSuc) return toast('No hay cambios');
    if (otro && p.pagos.some(x => !x.anulado)) return error('Este pedido ya tiene pagos. Anúlalos antes de pasarlo a otro cliente.');
    if (otro || otraSuc) { const antes = p.cliente; Object.assign(p, asegurarDestino(l.nombre)); anotar(p, `Cambió cliente: ${antes} → ${p.cliente}`); }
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
  estado(p, b) {
    if (!puedeEstado(p) || b.dataset.v === p.estado) return;
    listo(p, guardarEstado(p, b.dataset.v));
  },
  cobrar(p) { hojaPago(p); },
  completo(p) { const q = cent((montoEscrito(p) || 0) - pagado(p)); if (q > 0) { $('gMonto').value = q; camposPago(p); } else error('Este pedido no tiene saldo por cobrar.'); },
  pagar(p) {
    const debe = montoEscrito(p), cuenta = cuentaElegida(p), cambia = yo().precio && (debe !== p.monto || cuenta !== p.cuenta);
    if (cambia && !(debe > 0)) return error('El monto que debe tiene que ser un número mayor que cero.');
    const escrito = $('gMonto').value.trim(), monto = escrito ? cent(num(escrito)) : 0;
    if (escrito && !(monto > 0)) return error('El abono debe ser un número mayor que cero.');
    if (!cambia && !monto) return toast('No hay cambios');
    const cobro = monto ? leerCobro(cuenta) : null;
    if (monto && !cobro) return;
    if (cambia) { anotar(p, `Monto: ${p.monto === null ? 'vacío' : usd(p.monto)} → ${usd(debe)}, ${CUENTAS[cuenta]}`); p.monto = debe; p.precio = p.metros ? debe / p.metros : null; p.cuenta = cuenta; }
    if (monto) { agregarPago(p, { grupo: nuevoGrupo('P'), monto, ...cobro, quien: rol, hora: Date.now(), confirmado: false }); anotar(p, `Registró abono de ${usd(monto)}, ${cobro.metodo}${cobro.tasa ? `, tasa ${cobro.tasa}` : ''}`); }
    guardar(); pintar(); hojaPago(p);
    avisar(monto ? `Abono de ${usd(monto)} guardado` : 'Monto guardado', monto ? detallePago(cobro, `El pedido #${p.id} queda: ${pago(p).t}.`) : `El pedido #${p.id} queda: ${pago(p).t}.`);
  },
  anular(p, b) { if (yo().anular && anularPago(b.dataset.grupo)) { pintar(); hojaPago(p); avisar('Pago anulado'); } },
  confirmar(p, b) { confirmarPago(b.dataset.grupo); pintar(); hojaPago(p); avisar('Pago confirmado'); }
};

/* ---------- Eventos ---------- */
document.addEventListener('cambiorol', () => { filtro = 'todos'; filaRapida(); pintar(); });
$('buscar').oninput = pintar;
$('bEstado').innerHTML = '<option value="">Estado</option>' + opciones(ESTADOS);
$('bPago').innerHTML = '<option value="">Pago</option>' + opciones(Object.keys(PAGOS));
$('bOperador').innerHTML = '<option value="">Operador</option>' + opciones(quienes);
$('barra').onchange = pintar;
$('verFiltros').onclick = () => { const v = $('barra').classList.toggle('ver'); $('verFiltros').setAttribute('aria-expanded', v); };
$('nuevo').onclick = hojaNuevo;
$('reiniciar').onclick = () => { if (confirm('¿Borrar lo que probaste y volver a los datos de ejemplo?')) { cargarDatos(true); guardar(); filtro = 'todos'; $('buscar').value = ''; limpiarBarra(); pintar(); } };
$('filtros').onclick = e => { const b = e.target.closest('[data-filtro]'); if (b) { filtro = b.dataset.filtro; $('buscar').value = ''; limpiarBarra(); pintar(); } };
$('lista').onclick = e => {
  const c = e.target.closest('[data-pagar]'), b = e.target.closest('[data-id]');
  if (c) hojaPago(datos.pedidos.find(p => p.id === Number(c.dataset.pagar)));
  else if (b && !e.target.closest('input,select')) hojaPedido(Number(b.dataset.id));
};
$('lista').onkeydown = e => { if (e.key === 'Enter' && e.target.dataset.campo === 'metros') e.target.blur(); };
$('lista').onchange = e => {
  const el = e.target, c = el.dataset.campo, p = datos.pedidos.find(x => x.id === Number(el.closest('[data-id]').dataset.id));
  let aviso;
  if (c === 'estado') aviso = guardarEstado(p, el.value);
  else if (c === 'metros') { const m = cent(num(el.value)); aviso = !(m > 0) ? 'Los metros deben ser un número mayor que cero.' : m === p.metros ? '' : guardarMetros(p, m); }
  else if (c === 'tipoEntrega' && !puedeDatos(p)) aviso = 'Pasaron los 5 minutos. Pide el cambio a un supervisor.';
  else { anotar(p, `${c === 'operador' ? 'Operador' : 'Entrega'}: ${p[c]} → ${el.value}`); p[c] = el.value; aviso = 'Cambio guardado'; }
  guardar(); pintar(); if (aviso) toast(aviso, /deben|Pasaron/.test(aviso));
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
$('rapida').oninput = e => { pintarColor(e.target); if (e.target.id === 'rEstado') e.target.className = 'e-' + clave(e.target.value); if (e.target.id === 'rCliente') sugerir('r'); proponer('r', e.target.id); };
$('rapida').onclick = e => {
  const c = e.target.closest('[data-cliente]');
  if (c) { $('rCliente').value = c.dataset.cliente; sugerir('r'); $('rTrabajo').focus(); }
  else if (e.target.id === 'rGuardar') guardarRapida();
  else if (e.target.id === 'rLimpiar') filaRapida();
};
$('rapida').onkeydown = e => { if (e.key === 'Enter' && e.target.matches('input')) { e.preventDefault(); guardarRapida(); } if (e.key === 'Escape') $('rSug').innerHTML = ''; };
document.addEventListener('click', e => { if (!e.target.closest('.combo') && $('rSug')) $('rSug').innerHTML = ''; });
pc.onchange = pintar;
/* Descripción completa al pasar el mouse o llegar con el teclado, con sus saltos de línea. */
function verTexto(e) {
  const el = e.target.closest?.('[data-texto]'), g = $('globo');
  if (!el || !pc.matches) { g.hidden = true; return; }
  g.textContent = el.dataset.texto; g.hidden = false;
  const c = el.getBoundingClientRect(), abajo = c.bottom + 8 + g.offsetHeight < innerHeight;
  g.style.left = Math.max(12, Math.min(c.left - 14, innerWidth - g.offsetWidth - 12)) + 'px';
  g.style.top = Math.max(8, abajo ? c.bottom + 8 : c.top - g.offsetHeight - 8) + 'px';
}
$('lista').addEventListener('mouseover', verTexto);
$('lista').addEventListener('focusin', verTexto);
$('lista').addEventListener('mouseleave', () => { $('globo').hidden = true; });
$('lista').addEventListener('focusout', () => { $('globo').hidden = true; });
addEventListener('scroll', () => { $('globo').hidden = true; }, { passive: true });
addEventListener('keydown', e => { if (e.key === 'Escape') $('globo').hidden = true; });
$('hoja').onclick = e => {
  if (e.target === $('hoja')) return $('hoja').close();
  const c = e.target.closest('[data-cliente]'); if (c) { $('fCliente').value = c.dataset.cliente; sugerir('f'); $('fTrabajo').focus(); return; }
  const b = e.target.closest('[data-ac]'); if (b) ACCIONES[b.dataset.ac](datos.pedidos.find(p => p.id === abierto), b);
};
$('hoja').oninput = e => {
  pintarColor(e.target); proponer('f', e.target.id);
  if (e.target.id === 'fCliente') sugerir('f');
  if (['iPrecio', 'iMonto'].includes(e.target.id) && $('iPrecio')) enlazar(e.target.id);
  if (['iPrecio', 'iMonto', 'iCuenta'].includes(e.target.id)) camposPago(datos.pedidos.find(p => p.id === abierto));
  if (['gMonto', 'gMetodo', 'gTasa'].includes(e.target.id)) camposPago(datos.pedidos.find(p => p.id === abierto));
};
$('hoja').onclose = () => { clearInterval(reloj); abierto = null; };
filaRapida();
pintar();
document.addEventListener('cambiodatos', () => { if (!$('hoja').open) pintar(); });
/* Enlace directo desde otra página: ?pedido=105 */
const directo = Number(new URLSearchParams(location.search).get('pedido'));
if (directo) { history.replaceState(null, '', location.pathname); hojaPedido(directo); }
