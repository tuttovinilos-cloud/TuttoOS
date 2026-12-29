'use strict';
/* Proyecto: dos formas de trabajar. Rápido es un servicio corto; Proyecto lleva varios trabajos dentro.
   El seguimiento sale solo: cada tipo trae sus etapas, se marcan con un toque y el sistema avisa lo que se quedó parado.
   Los tipos y sus pasos están en recursos/tipos.js, y el dinero en recursos/cobro.js, igual que en Pedidos. */

const CINCO_MIN = 5 * 60 * 1000;
const ESPERAS = ['Aprobación del cliente', 'Archivos', 'Medidas', 'Material', 'Proveedor externo', 'Acceso al local', 'Pago'];
const SERVICIOS = Object.keys(TIPOS).filter(t => TIPOS[t].servicio), LETREROS = Object.keys(TIPOS).filter(t => !TIPOS[t].servicio);
let filtro = 'todos', abierto = null, trabajo = null, borrador = null;

/* ---------- Reglas ---------- */
const puedeDatos = p => !!yo().datos || (p.emite === rol && Date.now() - p.creado < CINCO_MIN);
const puedeEstado = p => yo().estado === 'todos' || p.emite === rol;
const plural = (n, s) => `${n} ${s}${n === 1 ? '' : 's'}`;
const buscarP = id => datos.proyectos.find(p => p.id === id);
const buscarT = (p, id) => p.trabajos.find(x => x.id === id);
const QUIETO = 3; /* días sin que nadie toque el proyecto, o con el proveedor, antes de avisar */
const diasDesde = h => { const d = new Date(h), a = new Date(); return Math.round((new Date(a.getFullYear(), a.getMonth(), a.getDate()) - new Date(d.getFullYear(), d.getMonth(), d.getDate())) / 864e5); };
const hace = n => n < 1 ? 'desde hoy' : `hace ${plural(n, 'día')}`;
const atrasado = p => p.estado !== 'Listo' && !!p.entrega && p.entrega < dia();
const afuera = p => p.estado === 'Listo' ? [] : p.trabajos.flatMap(etapasDe).filter(e => e.fuera && !e.hecho);
/* Por qué hay que mirar este proyecto hoy. Una fecha de revisión futura calla los avisos hasta ese día. */
function motivo(p) {
  if (p.estado === 'Listo') return '';
  const [a, n] = avance(p), s = p.seguimiento;
  if (n && a === n) return 'Todo hecho: falta marcar Listo';
  if (s.fecha && s.fecha <= dia()) return s.accion ? `Hoy: ${s.accion}` : 'Toca revisarlo hoy';
  if (s.fecha > dia()) return '';
  const f = Math.max(-1, ...afuera(p).map(e => diasDesde(e.fuera.hora))); if (f >= QUIETO) return `Afuera ${hace(f)}`;
  const q = diasDesde(Math.max(p.creado, p.historial[0]?.hora || 0)); if (q >= QUIETO) return `Sin movimiento ${hace(q)}`;
  return p.entrega === dia() ? 'Se entrega hoy' : '';
}
const revisar = p => atrasado(p) || !!motivo(p);
/* Una sola nota por proyecto: el aviso, lo que está afuera o lo que se espera. */
function nota(p) {
  const m = motivo(p); if (m) return m;
  const f = afuera(p)[0]; if (f) return `Afuera, ${f.n.toLowerCase()}, ${hace(diasDesde(f.fuera.hora))}`;
  return p.seguimiento.espera && p.estado !== 'Listo' ? `Espera: ${p.seguimiento.espera.toLowerCase()}` : '';
}
const tipoDe = p => p.trabajos.length === 1 ? p.trabajos[0].tipo : p.trabajos.length ? plural(p.trabajos.length, 'trabajo') : 'Sin trabajos';
const porMontos = p => !p.expres && p.trabajos.some(x => x.monto);
/* Si los trabajos tienen monto, el total del proyecto es su suma. */
const sumar = p => { p.monto = cent(p.trabajos.reduce((s, x) => s + (x.monto || 0), 0)) || null; };
const FILTROS = {
  todos: ['Todos', () => true],
  revisar: ['Revisar', revisar],
  rapidos: ['Rápidos', p => p.expres],
  proyectos: ['Proyectos', p => !p.expres],
  espera: ['En espera', p => p.estado !== 'Listo' && (!!p.seguimiento.espera || afuera(p).length > 0)],
  monto: ['Falta monto', p => total(p) === null],
  deuda: ['Con deuda', p => pago(p).saldo > 0]
};
const PAGOS = { 'Sin monto': g => g.c === 'gris', 'Pendiente': g => g.c === 'rojo', 'Abonado': g => g.c === 'amarillo', 'Pagado': g => g.c === 'verde', 'A favor': g => g.c === 'azul' };
const BARRA = ['bEstado', 'bPago', 'bDesde', 'bHasta', 'bOperador'];
function pasaBarra(p) {
  const [est, pag, desde, hasta, ope] = BARRA.map(id => $(id).value);
  return (!est || p.estado === est) && (!pag || PAGOS[pag](pago(p))) && (!desde || p.fecha >= desde) && (!hasta || p.fecha <= hasta) && (!ope || p.operador === ope);
}
const limpiar = () => { filtro = 'todos'; $('buscar').value = ''; BARRA.forEach(id => { $(id).value = ''; }); };

/* ---------- Lista ---------- */
const barraAvance = ([a, n]) => n ? `<span class="av" title="${a} de ${n} etapas"><i style="width:${a / n * 100}%"></i></span><small>${a}/${n}</small>` : '<small>Sin etapas</small>';
const estatus = p => `<select data-campo="estado" class="e-${clave(p.estado)}" aria-label="Estatus del proyecto ${folio(p)}">${opciones(ESTADOS, p.estado)}</select>`;
const aviso = p => { const n = nota(p); return n ? `<b class="esperando">${esc(n)}</b>` : ''; };
/* Lo que sigue, con su botón. Con varios trabajos se elige dentro del proyecto. */
const verbo = e => !e.externo ? 'Hecho' : e.fuera ? 'Volvió' : 'Enviar';
const frase = e => !e.externo ? e.n : `${e.fuera ? 'Volvió de' : 'Enviar a'} ${e.n.toLowerCase()}`;
const proxima = x => etapasDe(x).find(e => !e.hecho);
function sigue(p) {
  const [a, n] = avance(p), c = n ? `${a}/${n}` : '';
  if (p.estado === 'Listo') return pc.matches ? barraAvance([a, n]) : '';
  if (p.trabajos.length !== 1) return pc.matches ? barraAvance([a, n]) : n ? `<div class="toca"><span>${a} de ${n} etapas</span></div>` : '';
  const x = p.trabajos[0], e = proxima(x);
  if (!e) return pc.matches ? barraAvance([a, n]) : '';
  const b = yo().pasos ? t => `<button type="button" class="sig" data-etapa="${esc(e.n)}" data-trabajo="${x.id}" title="${esc(e.pasos.join(', '))}" aria-label="${esc(frase(e))}, ${folio(p)}">${t}</button>` : null;
  return pc.matches ? `${b ? b(e.externo ? `${verbo(e)}: ${esc(e.n.toLowerCase())}` : `<i aria-hidden="true"></i>${esc(e.n)}`) : `<b class="quieta">${esc(e.n)}</b>`}<small>${c}</small>` : `<div class="toca"><span>Sigue: <b>${esc(e.n)}</b> · ${a} de ${n}</span>${b ? b(verbo(e)) : ''}</div>`;
}
function tarjeta(p, g, tarde) {
  return `<article class="ficha" data-id="${p.id}"><div><button type="button" class="cli">${esc(p.cliente)}</button><label class="fe c-${clave(p.estado)}">${p.estado}${puedeEstado(p) ? estatus(p) : ''}</label></div>
    <div><span class="esp">${folio(p)} · ${esc(p.nombre)}</span><button type="button" class="fp p-${g.c}" data-pagar="${p.id}">${g.t}${total(p) === null ? '' : ' · ' + CUENTAS[p.cuenta]}</button></div>
    <div><span class="esp">${esc(tipoDe(p))}</span><span class="${tarde ? 'tarde' : 'fuerte'}">${tarde ? 'Atrasado · ' : ''}${larga(p.entrega)}</span></div>${aviso(p) ? `<div>${aviso(p)}</div>` : ''}${sigue(p)}</article>`;
}
function fila(p, g, tarde) {
  return `<article class="pedido" data-id="${p.id}"><span class="num">${folio(p)}</span><span class="fec">${larga(p.fecha)}</span><button type="button" class="cli">${esc(p.cliente)}</button>
    <span class="tra" data-texto="${esc(p.nombre + (nota(p) ? `\n\n${nota(p)}` : '') + (p.trabajos.length > 1 ? '\n\n' + p.trabajos.map(x => `${x.cantidad} × ${x.nombre} (${x.tipo})`).join('\n') : ''))}" tabindex="0">${aviso(p)}${esc(p.nombre)}</span>
    <span class="tipo"><b class="${p.expres ? 'ex' : ''}">${esc(tipoDe(p))}</b></span><span class="avc">${sigue(p)}</span>
    <span class="est">${puedeEstado(p) ? estatus(p) : p.estado}</span><span class="ent${tarde ? ' tarde' : ''}"${tarde ? ' title="Atrasado"' : ''}>${larga(p.entrega)}</span>
    <button type="button" class="pago pill ${g.c}" data-pagar="${p.id}">${total(p) === null ? 'Definir' : `${g.t} <small>${CUENTAS[p.cuenta]}</small>`}</button></article>`;
}
function pintar() {
  $('nuevo').hidden = !yo().crear;
  $('filtros').innerHTML = Object.entries(FILTROS).map(([k, [n, f]]) => `<button type="button" data-filtro="${k}" aria-pressed="${k === filtro}">${n} <i>${datos.proyectos.filter(f).length}</i></button>`).join('');
  const q = $('buscar').value;
  const lista = datos.proyectos.filter(p => pasaBarra(p) && (clave(q) ? coincide([folio(p), p.cliente, p.nombre, p.operador, ...p.trabajos.map(x => x.nombre + ' ' + x.tipo)].join(' '), q) : FILTROS[filtro][1](p))).sort((a, b) => filtro === 'revisar' ? (a.entrega || '9').localeCompare(b.entrega || '9') || a.numero - b.numero : b.numero - a.numero);
  $('lista').innerHTML = tanda(lista).map(p => (pc.matches ? fila : tarjeta)(p, pago(p), atrasado(p))).join('') + verMas(lista)
    || `<p class="vacio">${clave(q) ? 'Ningún proyecto coincide con la búsqueda.' : filtro === 'revisar' ? 'Todo va al día. No hay nada que revisar.' : 'No hay proyectos aquí.'}</p>`;
}

/* ---------- Crear ---------- */
const grupoTipos = v => `<optgroup label="Servicio rápido">${opciones(SERVICIOS, v)}</optgroup><optgroup label="Letrero">${opciones(LETREROS, v)}</optgroup>`;
const nuevoTrabajo = (p, tipo, mas) => ({ id: Math.max(0, ...p.trabajos.map(x => x.id)) + 1, nombre: tipo, tipo, cantidad: 1, medidas: '', op: ajustar(tipo, {}), monto: null, nota: '', manuales: [], hechos: {}, ...mas });
const campoCliente = v => `<div class="campo combo"><label class="campo"><span>Cliente</span><input id="fCliente" value="${esc(v)}" autocomplete="off" maxlength="80"></label><div id="sug" class="sug"></div></div>`;
function hojaNuevo(expres = true, v = {}) {
  abierto = trabajo = null; borrador = { expres };
  const forma = (e, n, t) => `<button type="button" data-ac="forma" data-v="${e ? 1 : ''}" aria-pressed="${e === expres}"><b>${n}</b><small>${t}</small></button>`;
  mostrar('Nuevo proyecto', `<div class="formas">${forma(true, 'Rápido', 'Un servicio corto')}${forma(false, 'Proyecto', 'Uno o varios trabajos')}</div>${campoCliente(v.cliente || '')}
    ${campo(expres ? 'Qué se va a hacer' : 'Nombre del proyecto', `<input id="fNombre" maxlength="200" autocomplete="off" value="${esc(v.nombre || '')}" placeholder="${expres ? 'Ej.: cortar 20 círculos de 10 cm' : 'Ej.: fachada principal'}">`)}
    <div class="dos">${expres ? campo('Servicio', `<select id="fTipo">${opciones(SERVICIOS)}</select>`) + campo('Cantidad', '<input id="fCantidad" inputmode="numeric" autocomplete="off" value="1">') : ''}
    ${campo('Fecha de entrega', `<input id="fEntrega" type="date" value="${esc(v.entrega ?? dia(expres ? 1 : 7))}">`)}${expres && yo().precio ? campo('Monto ($), si ya lo sabes', '<input id="fMonto" inputmode="decimal" autocomplete="off">') : ''}</div>
    <p id="err" class="error" role="alert"></p>`, `<button type="button" class="btn principal" data-ac="crear">${expres ? 'Guardar' : 'Guardar y agregar trabajos'}</button>`);
  $(v.cliente ? 'fNombre' : 'fCliente').focus();
}
const entero = v => { const n = num(v); return Number.isInteger(n) && n > 0 ? n : null; };
/* Lee un monto opcional: null si está vacío, NaN si no vale. */
const leerMonto = id => { const t = $(id)?.value.trim(); if (!t) return null; const n = cent(num(t)); return n > 0 ? n : NaN; };
function crear(d, falla) {
  if (!clave(d.cliente)) return falla('Escribe el nombre del cliente.');
  if (!d.nombre) return falla('Escribe la descripción.');
  if (d.cantidad === null) return falla('La cantidad debe ser un número entero mayor que cero.');
  if (Number.isNaN(d.monto)) return falla('El monto debe ser un número mayor que cero.');
  const numero = Math.max(0, ...datos.proyectos.map(p => p.numero)) + 1;
  const p = { clase: 'proyecto', numero, id: 900000 + numero, expres: d.expres, emite: rol, operador: yo().nombre, ...asegurarDestino(d.cliente), nombre: d.nombre, fecha: dia(), entrega: d.entrega, estado: ESTADOS[0], cuenta: 'USD', monto: d.monto ?? null, trabajos: [], creado: Date.now(), seguimiento: { accion: '', quien: '', fecha: '', espera: '' }, pagos: [], historial: [] };
  if (d.tipo) {
    const x = nuevoTrabajo(p, d.tipo, { cantidad: d.cantidad, monto: d.expres ? null : d.monto }); p.trabajos.push(x);
    if (TIPOS[d.tipo].variante) x.op.revisar = 'Sí'; /* desde la fila rápida nadie eligió la variante: se avisa hasta abrir la ficha */
  }
  vincular(p); anotar(p, `Creó el proyecto${d.monto ? ` con monto de ${usd(d.monto)}` : ''}`);
  datos.proyectos.push(p); guardar(); limpiar(); pintar();
  return p;
}

/* Fila rápida de PC. Un servicio queda como Rápido; un letrero, como proyecto con su primer trabajo. */
function filaRapida() {
  const r = yo();
  $('rapida').hidden = !r.crear;
  $('rapida').innerHTML = `<button type="button" class="limpiar" id="rLimpiar" aria-label="Limpiar la fila">×</button>
    <span class="fec">Hoy</span><div class="combo"><input id="rCliente" placeholder="Cliente" aria-label="Cliente" autocomplete="off" maxlength="80"><div id="rSug" class="sug flota"></div></div>
    <input id="rTrabajo" placeholder="Descripción" aria-label="Descripción" autocomplete="off" maxlength="200"><select id="rTipo" aria-label="Tipo">${grupoTipos()}</select><span class="fec">Al guardar</span><span class="fec">Solicitud</span>
    <input id="rEntrega" type="date" aria-label="Fecha de entrega" value="${dia(1)}"><div class="cierre"><input id="rMonto" placeholder="Monto" aria-label="Monto en dólares" inputmode="decimal" autocomplete="off"${r.precio ? '' : ' disabled'}><button type="button" class="btn principal" id="rGuardar" aria-label="Agregar proyecto">+</button></div><p id="rErr" class="error" role="alert"></p>`;
}
function guardarRapida() {
  $('rErr').textContent = '';
  const tipo = $('rTipo').value;
  const p = crear({ expres: !!TIPOS[tipo].servicio, cliente: $('rCliente').value.trim().replace(/\s+/g, ' '), nombre: $('rTrabajo').value.trim(), tipo, cantidad: 1, entrega: $('rEntrega').value, monto: leerMonto('rMonto') }, t => { $('rErr').textContent = t; });
  if (p) { filaRapida(); $('rCliente').focus(); toast(`✓ Proyecto ${folio(p)} guardado`); }
}

/* ---------- Ver un proyecto ---------- */
const listaEtapas = (x, puede) => { const l = etapasDe(x); return l.length ? `<ul class="pasos">${l.map(e => `<li><button type="button" data-etapa="${esc(e.n)}" data-trabajo="${x.id}" class="${e.hecho ? 'ya' : e.fuera ? 'va' : ''}" aria-pressed="${!!e.hecho}"${puede ? '' : ' disabled'}><i aria-hidden="true">${e.hecho ? '✓' : ''}</i><span><b>${esc(e.hecho ? e.n : frase(e))}</b><small>${e.hecho ? `${nombreDe(e.hecho.quien)}, ${hora(e.hecho.hora)}` : e.fuera ? `Afuera ${hace(diasDesde(e.fuera.hora))}. Toca cuando vuelva.` : esc(e.pasos.filter(n => clave(n) !== clave(e.n)).join(', '))}</small></span></button></li>`).join('')}</ul>` : '<p class="nota">Todavía no tiene etapas.</p>'; };
function hojaProyecto(id) {
  const p = buscarP(id); if (!p) return;
  abierto = id; trabajo = borrador = null;
  const g = pago(p), dat = puedeDatos(p), s = p.seguimiento, r = yo(), faltan = p.trabajos.filter(x => !x.monto).length;
  const partes = p.expres
    ? `<section><h3>${esc(p.trabajos[0].tipo)}</h3>${listaEtapas(p.trabajos[0], r.pasos)}${dat ? '<button type="button" class="enlace izq" data-ac="agregar">Necesita más trabajos: agregar otro</button>' : ''}</section>`
    : `<section><h3>Trabajos</h3>${p.trabajos.length ? `<ul class="trabajos">${p.trabajos.map(x => { const a = avance({ trabajos: [x] }), e = p.estado !== 'Listo' && proxima(x); return `<li><button type="button" data-ac="trabajo" data-v="${x.id}"><span class="tt"><b>${esc(x.nombre)}</b><span>${x.monto ? usd(x.monto) : ''}</span></span><span class="td">${esc([conVariante(x), plural(x.cantidad, 'pieza'), x.medidas].filter(Boolean).join(' · '))}</span><span class="ta">${barraAvance(a)}</span></button>${e && r.pasos ? `<button type="button" class="sig" data-etapa="${esc(e.n)}" data-trabajo="${x.id}">${e.externo ? esc(frase(e)) : `${esc(e.n)}: hecho`}</button>` : ''}</li>`; }).join('')}</ul>` : '<p class="nota">Agrega el primer trabajo: un letrero o un servicio rápido.</p>'}
      ${porMontos(p) && faltan ? `<p class="nota" style="margin-top:10px">El total no incluye ${plural(faltan, 'trabajo')} sin monto.</p>` : ''}${dat ? '<button type="button" class="btn ancho" data-ac="agregar">Agregar trabajo</button>' : ''}</section>`;
  const n = nota(p), hay = !!(s.accion || s.espera);
  const trancado = p.estado === 'Listo' ? '' : `<details${hay ? ' open' : ''}><summary>${hay ? 'Seguimiento' : '¿Está trancado? Anótalo'}</summary><div class="col">${campo('Está esperando', `<select id="sEspera"><option value="">Nada</option>${opciones(ESPERAS, s.espera)}</select>`)}
    <div class="dos">${campo('Volver a revisar', `<input id="sFecha" type="date" value="${esc(s.fecha)}">`)}${campo('Quién lo resuelve', `<select id="sQuien"><option value="">Sin asignar</option>${opciones(s.quien && !quienes.includes(s.quien) ? [...quienes, s.quien] : quienes, s.quien)}</select>`)}</div>
    ${campo('Nota', `<input id="sAccion" maxlength="160" autocomplete="off" value="${esc(s.accion)}" placeholder="Ej.: llamar para confirmar el color">`)}<button type="button" class="btn" data-ac="seguir">Guardar</button></div></details>`;
  mostrar(`${folio(p)} ${esc(p.cliente)}`, `<div><p class="nombre">${esc(p.nombre)}</p><p class="nota">${p.expres ? 'Rápido' : 'Proyecto'} · Entrega ${larga(p.entrega).toLowerCase()}</p>${r.clientes ? `<a class="ir" href="../clientes/?cliente=${p.clienteId}">Ver ficha de ${esc(p.cliente)}</a>` : ''}</div>${n ? `<p class="falta">${esc(n)}</p>` : ''}
    <section><h3>Estatus</h3><div class="seg">${ESTADOS.map(e => `<button type="button" data-ac="estado" data-v="${e}" aria-pressed="${e === p.estado}"${puedeEstado(p) ? '' : ' disabled'}>${e}</button>`).join('')}</div></section>
    ${partes}<section><h3>Pago</h3><button type="button" class="pago pill ${g.c}" style="width:100%" data-ac="cobrar">${g.t}<small>${total(p) === null ? 'Tocar para definir' : CUENTAS[p.cuenta] + ', tocar para ver o cobrar'}</small></button></section>${trancado}
    ${dat ? `<details><summary>Cambiar datos</summary><div class="col">${campoCliente(p.cliente)}${campo('Descripción', `<input id="fNombre" maxlength="200" autocomplete="off" value="${esc(p.nombre)}">`)}${campo('Fecha de entrega', `<input id="fEntrega" type="date" value="${esc(p.entrega)}">`)}
      ${p.expres ? `<div class="dos">${campo('Servicio', `<select id="fTipo">${opciones(SERVICIOS, p.trabajos[0].tipo)}</select>`)}${campo('Cantidad', `<input id="fCantidad" inputmode="numeric" autocomplete="off" value="${p.trabajos[0].cantidad}">`)}</div>` : ''}<button type="button" class="btn" data-ac="datos">Guardar cambios</button></div></details>` : ''}
    <p id="err" class="error" role="alert"></p><details><summary>Historial</summary><ol class="hist">${p.historial.map(h => `<li>${esc(h.texto)}<br><time>${nombreDe(h.rol)}, ${hora(h.hora)}</time></li>`).join('')}</ol></details>`);
}
function hojaTrabajo(id) {
  const p = buscarP(abierto), x = buscarT(p, id); if (!x) return hojaProyecto(p.id);
  trabajo = id; borrador = null;
  const f = porDefinir(x), dat = puedeDatos(p), lleva = materialesDe(x);
  const ficha = [['Tipo', x.tipo], ['Cantidad', x.cantidad], ['Medidas', x.medidas || 'Sin medidas'], ...camposDe(x.tipo, x.op).map(([k, n]) => [n, x.op[k]]), ...(x.monto ? [['Monto', usd(x.monto)]] : [])];
  mostrar(esc(x.nombre), `${f.length ? `<p class="falta">Falta definir ${f.join(', ').replace(/, ([^,]*)$/, ' y $1')}.</p>` : ''}
    <section><h3>Etapas</h3>${listaEtapas(x, yo().pasos)}${dat ? `<div class="linea" style="margin-top:14px">${campo('Agregar una etapa', '<input id="pNuevo" maxlength="120" autocomplete="off">')}<button type="button" class="btn" data-ac="paso">Agregar</button></div>` : ''}</section>
    <section><h3>Ficha</h3><dl>${ficha.map(([n, v]) => `<div><dt>${n}</dt><dd>${esc(v || 'Por definir')}</dd></div>`).join('')}</dl>${lleva.length ? `<details class="lleva"><summary>Materiales</summary><ul>${lleva.map(m => `<li>${esc(m)}</li>`).join('')}</ul></details>` : ''}${x.nota ? `<p style="margin-top:12px">${esc(x.nota)}</p>` : ''}</section><p id="err" class="error" role="alert"></p>`,
    `<button type="button" class="btn" data-ac="volver">Volver</button>${dat ? '<button type="button" class="btn principal" data-ac="editar">Cambiar ficha</button>' : ''}`);
}

/* ---------- Ficha del trabajo ---------- */
/* Primero la variante, a la vista. Debajo, las etapas que va a llevar. */
function pintarOpciones() {
  const b = borrador; b.op = ajustar(b.tipo, b.op);
  const l = camposDe(b.tipo, b.op), t = TIPOS[b.tipo], v = l.find(c => c[0] === t.variante);
  $('tVariante').innerHTML = `${v ? `<div><h3>Variante: ${v[1].toLowerCase()}</h3><div class="variantes">${v[2].map(x => `<button type="button" data-variante="${esc(x)}" aria-pressed="${x === b.op[v[0]]}">${esc(x)}</button>`).join('')}</div></div>` : ''}
    <div class="ruta"><b>Etapas</b><span>${etapasDe({ tipo: b.tipo, op: b.op, manuales: b.manuales || [], hechos: {} }).map(e => esc(e.n) + (e.externo ? ' (afuera)' : '')).join(' → ')}</span></div>`;
  $('tOpciones').innerHTML = l.filter(c => c !== v).map(([k, n, x]) => campo(n, `<select data-op="${k}">${opciones(x, b.op[k])}</select>`)).join('');
}
function hojaFicha(x) {
  const p = buscarP(abierto), nuevo = !x;
  trabajo = x?.id ?? null; borrador = x ? { ...x, op: ajustar(x.tipo, x.op) } : { tipo: 'PVC laminado', op: ajustar('PVC laminado', {}), cantidad: 1, nombre: '', medidas: '', nota: '', monto: null };
  const b = borrador;
  mostrar(nuevo ? 'Agregar trabajo' : 'Cambiar ficha', `${campo('Tipo', `<select id="tTipo">${grupoTipos(b.tipo)}</select>`)}<div class="col" id="tVariante"></div>${campo('Nombre', `<input id="tNombre" maxlength="80" autocomplete="off" value="${esc(b.nombre)}" placeholder="Ej.: logo de la entrada">`)}
    <div class="dos">${campo('Cantidad', `<input id="tCantidad" inputmode="numeric" autocomplete="off" value="${b.cantidad}">`)}${campo('Medidas', `<input id="tMedidas" maxlength="80" autocomplete="off" value="${esc(b.medidas)}" placeholder="Ej.: 120 × 40 cm">`)}</div>
    <div class="dos" id="tOpciones"></div>
    ${yo().precio ? campo('Monto ($), si ya lo sabes', `<input id="tMonto" inputmode="decimal" autocomplete="off" value="${b.monto ? String(b.monto).replace('.', ',') : ''}">`) : ''}${campo('Nota', `<textarea id="tNota" maxlength="400">${esc(b.nota)}</textarea>`)}
    <p id="err" class="error" role="alert"></p>${!nuevo && p.trabajos.length > 1 ? '<button type="button" class="enlace izq" data-ac="quitar">Quitar este trabajo</button>' : ''}`,
    `<button type="button" class="btn" data-ac="${nuevo ? 'volver' : 'cancelar'}">Volver</button><button type="button" class="btn principal" data-ac="ficha">Guardar</button>`);
  pintarOpciones();
}
/* Un rápido que crece pasa a ser proyecto: su monto queda en el primer trabajo. */
function crecer(p) {
  if (!p.expres) return;
  p.expres = false; p.trabajos[0].nombre = p.nombre.slice(0, 80); p.trabajos[0].monto = p.monto;
  anotar(p, 'Pasó de rápido a proyecto');
}
function cambiarEstado(p, v) {
  const [a, n] = avance(p);
  if (v === 'Listo' && a < n && !confirm(`${n - a === 1 ? 'Queda' : 'Quedan'} ${plural(n - a, 'etapa')} sin marcar. ¿Marcar como Listo?`)) return '';
  anotar(p, `Estatus: ${p.estado} → ${v}`); p.estado = v;
  return v === 'Listo' && total(p) === null ? 'Listo, pero falta el monto' : `Proyecto en ${v}`;
}
/* Un toque: hecho. Si la hace un proveedor, el primero la envía y el segundo dice que volvió. Tocar una hecha la desmarca. */
let ultimo = {};
function tocar(p, x, n) {
  const e = etapasDe(x).find(y => y.n === n), de = p.expres || p.trabajos.length === 1 ? '' : ` (${x.nombre})`, h = { quien: rol, hora: Date.now() };
  if (!e || !yo().pasos) return '';
  ultimo = { id: p.id, trabajo: x.id, hechos: { ...x.hechos }, estado: p.estado, seguimiento: { ...p.seguimiento }, hora: Date.now() };
  if (e.hecho) {
    [...e.pasos, AFUERA + n].forEach(k => delete x.hechos[k]); anotar(p, `Desmarcó: ${n}${de}`);
    if (p.estado === 'Listo' && puedeEstado(p)) { anotar(p, 'Estatus: Listo → En curso'); p.estado = 'En curso'; }
    return `${n} quedó pendiente`;
  }
  const sale = e.externo && !e.fuera;
  if (sale) x.hechos[AFUERA + n] = h; else e.pasos.forEach(k => { x.hechos[k] ||= h; });
  anotar(p, `${sale ? 'Envió a ' + n.toLowerCase() : e.externo ? 'Volvió de ' + n.toLowerCase() : 'Hizo: ' + n}${de}`);
  if (p.estado === 'Solicitud') { anotar(p, 'Estatus: Solicitud → En curso'); p.estado = 'En curso'; }
  /* Si se movió, ya no está trancado. Con varios trabajos no se sabe cuál lo estaba. */
  if (p.trabajos.length === 1 && p.seguimiento.espera) p.seguimiento = { ...p.seguimiento, espera: '', desde: '', fecha: '', accion: '' };
  const [a, t] = avance(p);
  if (a === t) { if (!puedeEstado(p)) return 'Todo hecho'; if (p.estado !== 'Listo') { anotar(p, `Estatus: ${p.estado} → Listo`); p.estado = 'Listo'; } return total(p) === null ? 'Listo, pero falta el monto' : 'Todo hecho: quedó Listo'; }
  const s = proxima(x); return sale ? `Enviado a ${n.toLowerCase()}` : `${n}: hecho${s ? `. Sigue ${s.n.toLowerCase()}` : ''}`;
}
/* Deshacer el último toque hecho desde la lista. */
function deshacer() {
  const u = ultimo, p = buscarP(u.id), x = p && buscarT(p, u.trabajo); if (!x) return;
  x.hechos = u.hechos; if (puedeEstado(p)) p.estado = u.estado; p.seguimiento = u.seguimiento; anotar(p, 'Deshizo el último cambio'); ultimo = {};
  guardar(); pintar(); toast('Deshecho');
}

const listo = (p, t, abrir = () => hojaProyecto(p.id)) => { guardar(); pintar(); abrir(); avisar(t); };
const ACCIONES = {
  ...COBRO,
  cerrar() { $('hoja').close(); },
  volver() { hojaProyecto(abierto); },
  cancelar() { hojaTrabajo(trabajo); },
  forma(p, b) { hojaNuevo(!!b.dataset.v, { cliente: $('fCliente').value, nombre: $('fNombre').value, entrega: $('fEntrega').value }); },
  crear() {
    const e = borrador.expres;
    const p = crear({ expres: e, cliente: $('fCliente').value.trim().replace(/\s+/g, ' '), nombre: $('fNombre').value.trim(), entrega: $('fEntrega').value, tipo: e && $('fTipo').value, cantidad: e ? entero($('fCantidad').value) : 1, monto: leerMonto('fMonto') }, error);
    if (!p) return;
    if (e) { $('hoja').close(); toast(`✓ Proyecto ${folio(p)} guardado`); } else { hojaProyecto(p.id); avisar(`Proyecto ${folio(p)} guardado`, 'Ahora agrega sus trabajos.'); }
  },
  estado(p, b) { if (puedeEstado(p) && b.dataset.v !== p.estado) { const t = cambiarEstado(p, b.dataset.v); if (t) listo(p, t); } },
  trabajo(p, b) { hojaTrabajo(Number(b.dataset.v)); },
  agregar(p) { if (puedeDatos(p)) hojaFicha(); },
  editar(p) { hojaFicha(buscarT(p, trabajo)); },
  ficha(p) {
    if (!puedeDatos(p)) return error('Pasaron los 5 minutos. Pide el cambio a un supervisor.');
    const b = borrador, cantidad = entero($('tCantidad').value), monto = yo().precio ? leerMonto('tMonto') : b.monto;
    if (!cantidad) return error('La cantidad debe ser un número entero mayor que cero.');
    if (Number.isNaN(monto)) return error('El monto debe ser un número mayor que cero.');
    const global = p.monto !== null && !p.expres && !porMontos(p), eraSuma = porMontos(p);
    if (monto && global && !confirm(`El proyecto tiene un monto total de ${usd(p.monto)}. Ahora el total será la suma de los trabajos: ${usd(monto)}. ¿Continuar?`)) return;
    crecer(p);
    let x = buscarT(p, trabajo);
    const antes = x?.monto ?? null, d = { tipo: b.tipo, op: b.op, cantidad, monto, nombre: $('tNombre').value.trim() || b.tipo, medidas: $('tMedidas').value.trim(), nota: $('tNota').value.trim() };
    if (x) { Object.assign(x, d); anotar(p, `Cambió la ficha de ${x.nombre}`); } else { x = nuevoTrabajo(p, d.tipo, d); p.trabajos.push(x); anotar(p, `Agregó ${x.nombre}, ${x.tipo}`); if (p.estado === 'Listo' && puedeEstado(p)) { anotar(p, 'Estatus: Listo → En curso'); p.estado = 'En curso'; } }
    limpiarHechos(x);
    if (antes !== monto) anotar(p, `Monto de ${x.nombre}: ${antes ? usd(antes) : 'vacío'} → ${monto ? usd(monto) : 'vacío'}`);
    if (porMontos(p) || eraSuma) sumar(p);
    listo(p, 'Trabajo guardado', () => hojaTrabajo(x.id));
  },
  quitar(p) {
    const x = buscarT(p, trabajo);
    if (!puedeDatos(p) || !confirm(`¿Quitar "${x.nombre}" del proyecto?${x.monto ? ` El total bajará ${usd(x.monto)}.` : ''}`)) return;
    const eraSuma = porMontos(p); p.trabajos = p.trabajos.filter(y => y !== x); if (eraSuma) sumar(p);
    anotar(p, `Quitó ${x.nombre}${x.monto ? `, ${usd(x.monto)}` : ''}`); listo(p, 'Trabajo quitado');
  },
  paso(p) {
    const x = buscarT(p, trabajo), n = $('pNuevo').value.trim();
    if (!n) return error('Escribe la etapa.');
    if (pasosDe(x).some(y => clave(y.n) === clave(n) || clave(y.e) === clave(n))) return error('Esa etapa ya está en la lista.');
    x.manuales.push(n); anotar(p, `Agregó la etapa: ${n} (${x.nombre})`); listo(p, 'Etapa agregada', () => hojaTrabajo(x.id));
  },
  seguir(p) {
    const s = p.seguimiento, n = { accion: $('sAccion').value.trim(), quien: $('sQuien').value, fecha: $('sFecha').value, espera: $('sEspera').value };
    if (Object.keys(n).every(k => n[k] === s[k])) return toast('No hay cambios');
    if (n.espera && !n.fecha) n.fecha = dia(2); /* una espera sin fecha se olvida */
    n.desde = !n.espera ? '' : n.espera === s.espera ? s.desde : dia();
    p.seguimiento = n; anotar(p, 'Seguimiento: ' + ([n.accion, n.quien, n.fecha && larga(n.fecha), n.espera && 'espera ' + n.espera.toLowerCase()].filter(Boolean).join(', ') || 'vacío')); listo(p, 'Seguimiento guardado');
  },
  datos(p) {
    if (!puedeDatos(p)) return error('Pasaron los 5 minutos. Pide el cambio a un supervisor.');
    const nombre = $('fNombre').value.trim(), entrega = $('fEntrega').value, cli = $('fCliente').value.trim().replace(/\s+/g, ' '), x = p.trabajos[0], cant = p.expres ? entero($('fCantidad').value) : 1;
    if (!clave(cli)) return error('Escribe el nombre del cliente.');
    if (!nombre) return error('Escribe la descripción.');
    if (!cant) return error('La cantidad debe ser un número entero mayor que cero.');
    const d = buscarDestino(cli), otro = d?.c.id !== p.clienteId, suc = !otro && d.suc !== p.sucursalId, n0 = p.historial.length;
    if (otro && p.pagos.some(y => !y.anulado)) return error('Este proyecto ya tiene pagos. Anúlalos antes de pasarlo a otro cliente.');
    if (otro || suc) { const antes = p.cliente; Object.assign(p, asegurarDestino(cli)); anotar(p, `Cambió cliente: ${antes} → ${p.cliente}`); }
    if (nombre !== p.nombre) { anotar(p, `Cambió descripción: ${p.nombre} → ${nombre}`); p.nombre = nombre; }
    if (entrega !== p.entrega) { anotar(p, `Cambió fecha de entrega: ${larga(p.entrega)} → ${larga(entrega)}`); p.entrega = entrega; }
    if (p.expres) {
      const t = $('fTipo').value;
      if (t !== x.tipo) { anotar(p, `Cambió servicio: ${x.tipo} → ${t}`); x.tipo = x.nombre = t; limpiarHechos(x); }
      if (cant !== x.cantidad) { anotar(p, `Cambió cantidad: ${x.cantidad} → ${cant}`); x.cantidad = cant; }
    }
    if (p.historial.length === n0) return toast('No hay cambios');
    listo(p, 'Cambios guardados');
  }
};

/* ---------- Eventos ---------- */
document.addEventListener('cambiorol', () => { filtro = 'todos'; filaRapida(); pintar(); });
document.addEventListener('cambiodatos', () => { if (!$('hoja').open) pintar(); });
$('bEstado').innerHTML = '<option value="">Estado</option>' + opciones(ESTADOS);
$('bPago').innerHTML = '<option value="">Pago</option>' + opciones(Object.keys(PAGOS));
$('bOperador').innerHTML = '<option value="">Operador</option>' + opciones(operadores());
$('buscar').oninput = pintar;
$('barra').onchange = pintar;
pc.onchange = pintar;
document.addEventListener('vermas', pintar);
$('verFiltros').onclick = () => { const v = $('barra').classList.toggle('ver'); $('verFiltros').setAttribute('aria-expanded', v); };
$('nuevo').onclick = () => hojaNuevo();
$('reiniciar').onclick = () => { if (confirm('¿Borrar lo que probaste y volver a los datos de ejemplo?')) { cargarDatos(true); guardar(); limpiar(); pintar(); } };
$('filtros').onclick = e => { const b = e.target.closest('[data-filtro]'); if (b) { limpiar(); filtro = b.dataset.filtro; pintar(); } };
$('lista').onclick = e => {
  const t = e.target.closest('[data-etapa]');
  if (t) {
    const p = buscarP(Number(t.closest('[data-id]').dataset.id));
    if (ultimo.id === p.id && Date.now() - ultimo.hora < 700) return; /* doble toque */
    const m = tocar(p, buscarT(p, Number(t.dataset.trabajo)), t.dataset.etapa); if (!m) return;
    guardar(); pintar(); toast(m); $('toast').insertAdjacentHTML('beforeend', '<button type="button" id="deshacer">Deshacer</button>'); return;
  }
  const c = e.target.closest('[data-pagar]'), b = e.target.closest('[data-id]');
  if (c) hojaPago(buscarP(Number(c.dataset.pagar))); else if (b && !e.target.closest('select,label')) hojaProyecto(Number(b.dataset.id));
};
$('toast').onclick = e => { if (e.target.id === 'deshacer') deshacer(); };
$('lista').onchange = e => { const p = buscarP(Number(e.target.closest('[data-id]').dataset.id)), t = cambiarEstado(p, e.target.value); guardar(); pintar(); if (t) toast(t); };
$('rapida').oninput = e => { if (e.target.id === 'rCliente') sugerir('r'); };
$('rapida').onclick = e => {
  const c = e.target.closest('[data-cliente]');
  if (c) { $('rCliente').value = c.dataset.cliente; sugerir('r'); $('rTrabajo').focus(); }
  else if (e.target.id === 'rGuardar') guardarRapida(); else if (e.target.id === 'rLimpiar') filaRapida();
};
$('rapida').onkeydown = e => { if (e.key === 'Enter' && e.target.matches('input')) { e.preventDefault(); guardarRapida(); } if (e.key === 'Escape') $('rSug').innerHTML = ''; };
document.addEventListener('click', e => { if (!e.target.closest('.combo') && $('rSug')) $('rSug').innerHTML = ''; });
$('hoja').onclick = e => {
  if (e.target === $('hoja')) return $('hoja').close();
  const c = e.target.closest('[data-cliente]'); if (c) { $('fCliente').value = c.dataset.cliente; sugerir('f'); $('fNombre').focus(); return; }
  const t = e.target.closest('[data-etapa]');
  if (t) {
    const p = buscarP(abierto), c = $('hoja').querySelector('.cuerpo'), y = c.scrollTop, n = t.dataset.etapa, m = tocar(p, buscarT(p, Number(t.dataset.trabajo)), n); if (!m) return;
    guardar(); pintar(); if (trabajo) hojaTrabajo(trabajo); else hojaProyecto(p.id);
    $('hoja').querySelector('.cuerpo').scrollTop = y; $('hoja').querySelector(`[data-etapa="${CSS.escape(n)}"]`)?.focus({ preventScroll: true }); toast(m); return;
  }
  const v = e.target.closest('[data-variante]');
  if (v) { borrador.op[TIPOS[borrador.tipo].variante] = v.dataset.variante; pintarOpciones(); return $('tVariante').querySelector('[data-variante][aria-pressed=true]').focus(); }
  const b = e.target.closest('[data-ac]'); if (b) ACCIONES[b.dataset.ac](buscarP(abierto), b);
};
$('hoja').oninput = e => {
  const id = e.target.id;
  if (id === 'fCliente') sugerir('f');
  if (['iMonto', 'iCuenta', 'gMonto', 'gMetodo', 'gTasa'].includes(id)) camposPago(buscarP(abierto));
};
$('hoja').onchange = e => {
  const el = e.target;
  if (el.id === 'tTipo' || el.dataset.op) {
    /* Cambiar una opción puede mostrar u ocultar otras. */
    if (el.dataset.op) borrador.op[el.dataset.op] = el.value; else { const { ambiente, instalacion } = borrador.op; borrador.tipo = el.value; borrador.op = { ambiente, instalacion }; } /* otro tipo no hereda lo elegido en el anterior */
    pintarOpciones();
    if (el.dataset.op) $('tOpciones').querySelector(`[data-op="${el.dataset.op}"]`)?.focus();
  }
};
$('hoja').onclose = () => { abierto = trabajo = borrador = null; };

function verTexto(e) {
  const el = e.target.closest?.('[data-texto]'), g = $('globo');
  if (!el || !pc.matches) { g.hidden = true; return; }
  g.textContent = el.dataset.texto; g.hidden = false;
  const c = el.getBoundingClientRect(), abajo = c.bottom + 8 + g.offsetHeight < innerHeight;
  g.style.left = Math.max(12, Math.min(c.left - 14, innerWidth - g.offsetWidth - 12)) + 'px';
  g.style.top = Math.max(8, abajo ? c.bottom + 8 : c.top - g.offsetHeight - 8) + 'px';
}
const sinTexto = () => { $('globo').hidden = true; };
$('lista').addEventListener('mouseover', verTexto); $('lista').addEventListener('focusin', verTexto);
$('lista').addEventListener('mouseleave', sinTexto); $('lista').addEventListener('focusout', sinTexto);
addEventListener('scroll', sinTexto, { passive: true });

filaRapida();
pintar();
/* Enlace directo desde otra página: ?proyecto=2 */
const directo = Number(new URLSearchParams(location.search).get('proyecto'));
if (directo) { history.replaceState(null, '', location.pathname); if (yo().proyectos) hojaProyecto(900000 + directo); }
