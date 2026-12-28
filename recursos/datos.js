'use strict';
/* Datos y reglas de dinero que comparten todas las páginas. Inventados y guardados solo en este equipo. */

const CLAVE = 'tuttoos_muestra_v5';
const TASA_EJEMPLO = 100;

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
const ESTADOS = ['Solicitud', 'En curso', 'Revisado', 'Listo'];
const ENTREGAS = ['Por definir', 'Retiro', 'Delivery', 'Envío'];
const CUENTAS = { USD: 'Divisa', BCV: 'BCV' };
const METODOS = { 'Efectivo': [], 'Pago móvil': ['banco', 'ref'], 'Transferencia': ['banco', 'ref'], 'Zelle': ['ref'], 'Binance': ['ref'] };

const usd = n => '$' + Number(n).toLocaleString('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const mts = n => Number(n).toLocaleString('es-VE', { maximumFractionDigits: 2 }) + ' m';
const dia = (mas = 0) => { const d = new Date(); d.setDate(d.getDate() + mas); return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map(x => String(x).padStart(2, '0')).join('-'); };
const estilo = c => `background-color:${c[1]};color:${c[2]}`;
const chip = (cat, v) => `<span class="chip" style="${estilo(cat[v])}">${esc(v)}</span>`;
const selColor = (id, cat, v) => `<select id="${id}" class="color" style="${estilo(cat[v])}">${Object.keys(cat).map(o => `<option style="${estilo(cat[o])}"${o === v ? ' selected' : ''}>${esc(o)}</option>`).join('')}</select>`;
const sugerido = (mat, imp) => MATERIALES[mat][0] + IMPRESIONES[imp][0];
const pc = matchMedia('(min-width:1000px)');
const quienes = Object.values(ROLES).map(r => r.nombre);
const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const larga = f => f ? `${Number(f.slice(8))} ${MESES[f.slice(5, 7) - 1]}${f.slice(0, 4) === dia().slice(0, 4) ? '' : ' ' + f.slice(2, 4)}` : 'Sin fecha';
const opciones = (lista, actual) => lista.map(o => `<option${o === actual ? ' selected' : ''}>${esc(o)}</option>`).join('');
const hora = h => new Date(h).toLocaleString('es-VE', { dateStyle: 'short', timeStyle: 'short' });
function mostrar(titulo, cuerpo, pie = '') {
  $('hoja').innerHTML = `<div class="hoja"><header><h2 id="tituloHoja">${titulo}</h2><button type="button" class="cerrar" data-ac="cerrar" aria-label="Cerrar">×</button></header><div class="cuerpo">${cuerpo}</div>${pie ? `<div class="pie">${pie}</div>` : ''}</div>`;
  if (!$('hoja').open) $('hoja').showModal();
}
const campo = (n, html) => `<label class="campo"><span>${n}</span>${html}</label>`;
const error = t => { $('err').textContent = t; $('err').scrollIntoView({ block: 'center' }); };

/* ---------- Datos de ejemplo ---------- */
function ejemplo() {
  const viejo = Date.now() - 3600e3 * 5, atras = n => viejo - 864e5 * n;
  const c = (id, nombre, mas = {}) => ({ id, nombre, telefono: '', correo: '', rif: '', direccion: '', notas: '', confianza: false, activo: true, historial: [], ...mas });
  const p = (id, emite, clienteId, trabajo, material, impresion, metros, precio, estado, dias, entrega, pagos = [], cuenta = 'USD') => ({
    id, emite, operador: ROLES[emite].nombre, clienteId, trabajo, material, impresion, metros, precio, monto: metros && precio ? cent(metros * precio) : null, estado, entrega, cuenta, fecha: dia(-dias),
    tipoEntrega: ENTREGAS[1], creado: atras(dias), pagos: pagos.map(([monto, metodo, ref, confirmado = true], i) => ({ id: i + 1, grupo: `P${id}-${i + 1}`, monto, metodo, banco: '', ref, tasa: cuenta === 'BCV' ? TASA_EJEMPLO : null, quien: 'ventas', hora: atras(dias), confirmado })),
    propuesta: null, historial: [{ hora: atras(dias), rol: emite, texto: 'Montó el pedido' }]
  });
  return {
    clientes: [
      c(1, 'LM7', { telefono: '0400-0000001', notas: 'Siempre pide rollos de 10 m', confianza: true }), c(2, 'Café Nube', { telefono: '0400-0000002', correo: 'compras@cafenube.example' }),
      c(3, 'Panadería Sol'), c(4, 'Ferretería Norte', { rif: 'J-00000000-0', confianza: true }), c(5, 'Estudio Coral', { notas: 'Paga en bolívares' }),
      c(6, 'Panaderia el Sol'), c(7, 'Taller Viejo', { activo: false })
    ],
    abonos: [], fusiones: [],
    pedidos: [
      p(108, 'supervisor', 1, '250 etiquetas redondas\n\nMedidas:\n  5 × 5 cm, 150 unidades\n  8 × 8 cm, 100 unidades\n\nTroquel redondo, entregar en rollos.', 'Blanco mate', 'Barniz', null, null, 'Solicitud', 0, dia(1)),
      p(107, 'ventas', 2, 'Etiquetas para bolsas de 500 g', 'Clear mate', 'Base blanco', 6, null, 'En curso', 0, dia(1)),
      p(106, 'ventas', 3, 'Lona para la entrada', 'Lona', 'Normal', 4, 15, 'En curso', 0, dia(-1)),
      p(105, 'supervisor', 4, 'Rótulos de precio', 'Blanco brillante', 'Normal', 10, 15, 'Listo', 0, dia(), [[80, 'Zelle', 'ZL-4471', false]]),
      p(104, 'empleado', 5, 'Stickers holográficos', 'Holográfico', 'Normal', 5, 18, 'Listo', 0, dia(), [[90, 'Efectivo', '']], 'BCV'),
      p(103, 'supervisor', 1, 'Etiquetas rectangulares', 'Blanco mate', 'Normal', 8, 15, 'Listo', 2, dia(-2), [[150, 'Binance', 'BN-9920']]),
      p(102, 'ventas', 4, 'Vinil para vitrina', 'Vinil de corte', 'Vinil de corte', 6, 10, 'Listo', 6, dia(-4)),
      p(101, 'supervisor', 1, 'Etiquetas de prueba', 'Bond', 'Normal', 10, 6, 'Listo', 9, dia(-7)),
      p(100, 'ventas', 5, 'Stickers troquelados', 'Clear brillante', 'Barniz', 3, 16, 'Listo', 12, dia(-10), [], 'BCV'),
      p(99, 'ventas', 6, 'Aviso de horario', 'Blanco mate', 'Normal', 2, 15, 'Listo', 20, dia(-18))
    ]
  };
}

let datos;
const clientePorId = id => datos.clientes.find(c => c.id === id);
/* El pedido guarda el número del cliente, no su nombre: si el nombre cambia, cambia en todas partes. */
const vincular = p => Object.defineProperty(p, 'cliente', { configurable: true, get() { return clientePorId(this.clienteId).nombre; } });
function cargarDatos(nuevos) {
  datos = null;
  if (!nuevos) try { const g = JSON.parse(localStorage.getItem(CLAVE)); if (g?.pedidos && g?.clientes && g?.abonos) datos = g; } catch { /* sin almacenamiento */ }
  datos ||= ejemplo();
  datos.pedidos.forEach(vincular);
}
cargarDatos();
const guardar = () => { try { localStorage.setItem(CLAVE, JSON.stringify(datos)); } catch { /* sin almacenamiento */ } };
/* Si otra pestaña guarda algo, esta se pone al día. */
addEventListener('storage', e => { if (e.key === CLAVE) { cargarDatos(); document.dispatchEvent(new Event('cambiodatos')); } });

/* ---------- Clientes ---------- */
/* "lm 7", "Lm7" y "L.M.7" son el mismo. Un cliente fusionado lleva al que quedó. */
function buscarCliente(nombre) {
  let c = datos.clientes.find(x => !x.fusionado && clave(x.nombre) === clave(nombre)) || datos.clientes.find(x => clave(x.nombre) === clave(nombre));
  while (c?.fusionado) c = clientePorId(c.fusionado);
  return c || null;
}
function crearCliente(nombre, mas = {}) {
  const c = { id: Math.max(0, ...datos.clientes.map(x => x.id)) + 1, nombre: nombre.trim().replace(/\s+/g, ' '), telefono: '', correo: '', rif: '', direccion: '', notas: '', confianza: false, activo: true, historial: [], ...mas };
  datos.clientes.push(c); anotar(c, 'Creó el cliente');
  return c;
}
/* Al montar un pedido: usa el que existe, lo reactiva si estaba inactivo, o lo crea. */
function asegurarCliente(nombre) {
  const c = buscarCliente(nombre);
  if (!c) return crearCliente(nombre);
  if (!c.activo) { c.activo = true; anotar(c, 'Se reactivó al montar un pedido'); }
  return c;
}
const nombresActivos = () => datos.clientes.filter(c => c.activo && !c.fusionado).map(c => c.nombre);
const pedidosDe = c => datos.pedidos.filter(p => p.clienteId === c.id);

/* ---------- Dinero ---------- */
const anotar = (p, texto) => p.historial.unshift({ hora: Date.now(), rol, texto });

const total = p => p.monto;
const montoCon = (p, m) => p.precio ? cent(m * p.precio) : p.monto;
const activos = p => p.pagos.filter(x => !x.anulado);
const pagado = p => cent(activos(p).reduce((s, x) => s + x.monto, 0));
function pago(p) {
  const t = total(p), a = pagado(p);
  if (t === null) return a > 0 ? { c: 'azul', t: `A favor ${usd(a)}`, saldo: -a } : { c: 'gris', t: p.metros ? 'Falta monto' : 'Sin monto', saldo: 0 };
  const s = cent(t - a);
  if (s < 0) return { c: 'azul', t: `A favor ${usd(-s)}`, saldo: s };
  if (s === 0) return { c: 'verde', t: `Pagado ${usd(a)}`, saldo: 0 };
  return a > 0 ? { c: 'amarillo', t: `Resta ${usd(s)}`, saldo: s } : { c: 'rojo', t: `Debe ${usd(s)}`, saldo: s };
}

/* Lo que queda sin usar de un abono general. */
const resto = a => a.anulado ? 0 : cent(a.monto - datos.pedidos.reduce((s, p) => s + activos(p).reduce((t, x) => t + (x.grupo === a.id ? x.monto : 0), 0), 0));
const viejoPrimero = (a, b) => a.fecha.localeCompare(b.fecha) || a.id - b.id;
const conDeuda = (c, cuenta) => pedidosDe(c).filter(p => p.cuenta === cuenta && total(p) !== null && pago(p).saldo > 0).sort(viejoPrimero);
/* Divisa y BCV son cuentas aparte: nunca se compensan entre sí. */
function saldos(c, cuenta) {
  const mios = pedidosDe(c).filter(p => p.cuenta === cuenta && total(p) !== null);
  const debe = cent(mios.reduce((s, p) => s + Math.max(pago(p).saldo, 0), 0));
  const favor = cent(mios.reduce((s, p) => s + Math.max(-pago(p).saldo, 0), 0) + datos.abonos.filter(a => a.clienteId === c.id && a.cuenta === cuenta).reduce((s, a) => s + resto(a), 0));
  return { debe, favor };
}
/* Reparte un monto del pedido más viejo al más nuevo. */
function repartir(c, cuenta, monto) {
  const partes = [];
  for (const p of conDeuda(c, cuenta)) {
    if (monto <= 0) break;
    const q = cent(Math.min(monto, pago(p).saldo));
    partes.push([p, q]); monto = cent(monto - q);
  }
  return { partes, sobra: cent(monto) };
}
const nuevoGrupo = l => `${l}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
const agregarPago = (p, x) => p.pagos.push({ id: Math.max(0, ...p.pagos.map(y => y.id)) + 1, ...x });
function abonar(c, cuenta, monto, cobro) {
  const a = { id: nuevoGrupo('A'), clienteId: c.id, cuenta, monto, ...cobro, quien: rol, hora: Date.now(), confirmado: false };
  const { partes } = repartir(c, cuenta, monto);
  datos.abonos.push(a);
  const { id, clienteId, cuenta: _c, monto: _m, ...igual } = a;
  partes.forEach(([p, q]) => { agregarPago(p, { ...igual, grupo: id, monto: q }); anotar(p, `Recibió ${usd(q)} de un abono general de ${usd(monto)}`); });
  anotar(c, `Registró abono de ${usd(monto)}, ${CUENTAS[cuenta]}, ${cobro.metodo}`);
}
/* Usa el saldo a favor en las deudas de la misma cuenta. Solo cuando alguien lo pide. */
function aplicarFavor(c, cuenta) {
  let usado = 0;
  for (const a of datos.abonos.filter(x => x.clienteId === c.id && x.cuenta === cuenta && resto(x) > 0)) {
    const { id, clienteId, cuenta: _c, monto: _m, ...igual } = a;
    repartir(c, cuenta, resto(a)).partes.forEach(([p, q]) => { agregarPago(p, { ...igual, grupo: id, monto: q }); anotar(p, `Usó ${usd(q)} de saldo a favor`); usado += q; });
  }
  for (const o of pedidosDe(c).filter(p => p.cuenta === cuenta && total(p) !== null && pago(p).saldo < 0).sort(viejoPrimero)) {
    repartir(c, cuenta, -pago(o).saldo).partes.forEach(([p, q]) => {
      const x = { grupo: nuevoGrupo('T'), metodo: 'Traslado', banco: '', ref: '', tasa: null, quien: rol, hora: Date.now(), confirmado: true };
      agregarPago(o, { ...x, monto: -q }); agregarPago(p, { ...x, monto: q });
      anotar(o, `Pasó ${usd(q)} de saldo a favor al pedido #${p.id}`); anotar(p, `Usó ${usd(q)} de saldo a favor del pedido #${o.id}`); usado += q;
    });
  }
  usado = cent(usado);
  if (usado) anotar(c, `Aplicó ${usd(usado)} de saldo a favor, ${CUENTAS[cuenta]}`);
  return usado;
}

/* Un movimiento es un pago completo, aunque se haya repartido en varios pedidos. */
function movimientos(pedidos, abonos = []) {
  const m = new Map(abonos.map(a => [a.id, { ...a, grupo: a.id, general: true, partes: [] }]));
  for (const p of pedidos) for (const x of p.pagos) {
    if (!m.has(x.grupo)) { const a = datos.abonos.find(y => y.id === x.grupo); m.set(x.grupo, { ...x, ...(a ? { monto: a.monto, general: true } : {}), cuenta: p.cuenta, partes: [] }); }
    m.get(x.grupo).partes.push([p, x.monto]);
  }
  return [...m.values()].sort((a, b) => b.hora - a.hora);
}
const delGrupo = g => [...datos.abonos.filter(a => a.id === g), ...datos.pedidos.flatMap(p => p.pagos.filter(x => x.grupo === g))];
/* Nadie confirma un pago que recibió él mismo. */
const puedeConfirmar = m => !!yo().confirmar && !m.anulado && !m.confirmado && m.quien !== rol;
function confirmarPago(g) { delGrupo(g).forEach(x => { x.confirmado = true; }); datos.pedidos.filter(p => p.pagos.some(x => x.grupo === g)).forEach(p => anotar(p, 'Confirmó un pago')); guardar(); }
function anularPago(g) {
  const todos = delGrupo(g), general = datos.abonos.find(a => a.id === g), monto = general ? general.monto : Math.abs(todos[0].monto);
  const motivo = prompt(general ? `Es un abono general de ${usd(monto)}: se anulará completo, en todos sus pedidos. ¿Por qué lo anulas?` : `¿Por qué anulas este pago de ${usd(monto)}?`)?.trim();
  if (!motivo) return false;
  todos.forEach(x => { x.anulado = true; });
  datos.pedidos.filter(p => p.pagos.some(x => x.grupo === g)).forEach(p => anotar(p, `Anuló pago de ${usd(monto)}. Motivo: ${motivo}`));
  if (general) anotar(clientePorId(general.clienteId), `Anuló abono de ${usd(monto)}. Motivo: ${motivo}`);
  guardar(); return true;
}
function htmlMovimientos(lista, conPedidos) {
  return `<ul class="pagos">${lista.map(m => {
    const det = conPedidos || m.general || m.metodo === 'Traslado' ? m.partes.filter(([, q]) => q > 0).map(([p, q]) => `#${p.id} ${usd(q)}`).join(', ') : '';
    const que = m.metodo === 'Traslado' ? 'Saldo a favor aplicado' : `${esc(m.metodo)}${m.banco ? ' ' + esc(m.banco) : ''}${m.ref ? ', ref. ' + esc(m.ref) : ''}`;
    return `<li><span class="${m.anulado ? 'anulado' : ''}"><b>${usd(Math.abs(m.monto))}</b> ${que}${conPedidos ? ', ' + CUENTAS[m.cuenta] : ''}${det ? `<br><small>${m.general ? 'Abono general: ' : ''}${det}</small>` : ''}<br><small>${ROLES[m.quien].nombre}, ${hora(m.hora)}</small></span>
      <span class="hacer">${m.anulado ? '<em>Anulado</em>' : (m.confirmado ? '' : puedeConfirmar(m) ? `<button type="button" class="btn" data-ac="confirmar" data-grupo="${m.grupo}">Confirmar</button>` : '<em>Por confirmar</em>') + (yo().anular ? `<button type="button" class="btn" data-ac="anular" data-grupo="${m.grupo}">Anular</button>` : '')}</span></li>`;
  }).join('')}</ul>`;
}

/* ---------- Formulario de cobro ---------- */
const htmlCobro = () => `<div class="dos"><div class="linea">${campo('Monto recibido ($)', '<input id="gMonto" inputmode="decimal" autocomplete="off">')}<button type="button" class="btn" data-ac="completo">Todo</button></div>${campo('Método', `<select id="gMetodo">${opciones(Object.keys(METODOS))}</select>`)}
  <div id="gTasaCaja">${campo('Tasa BCV (ejemplo)', `<input id="gTasa" inputmode="decimal" autocomplete="off" value="${TASA_EJEMPLO}">`)}</div>
  <div id="gBanco">${campo('Banco', '<input id="iBanco" autocomplete="off" maxlength="40" placeholder="Ej.: Banesco">')}</div><div id="gRef">${campo('Referencia', '<input id="iRef" autocomplete="off" maxlength="40">')}</div></div>
  <p id="gNota" class="nota" style="margin-top:10px"></p>`;
function verCobro(cuenta) {
  const m = METODOS[$('gMetodo').value], monto = num($('gMonto').value) || 0, tasa = num($('gTasa').value), bcv = cuenta === 'BCV';
  $('gBanco').hidden = !(monto && m.includes('banco')); $('gRef').hidden = !(monto && m.includes('ref')); $('gTasaCaja').hidden = !(monto && bcv);
  return monto > 0 && bcv && tasa > 0 ? `Son Bs ${cent(monto * tasa).toLocaleString('es-VE', { minimumFractionDigits: 2 })}. ` : '';
}
/* Devuelve los datos del cobro, o nada si falta algo. */
function leerCobro(cuenta) {
  const metodo = $('gMetodo').value, pide = METODOS[metodo], banco = pide.includes('banco') ? $('iBanco').value.trim() : '', ref = pide.includes('ref') ? $('iRef').value.trim() : '', tasa = cuenta === 'BCV' ? num($('gTasa').value) : null;
  if (pide.includes('banco') && !banco) return error('Escribe el banco.');
  if (pide.includes('ref') && !clave(ref)) return error('Escribe la referencia.');
  const igual = x => !x.anulado && x.metodo === metodo && clave(x.ref) === clave(ref) && clave(x.banco) === clave(banco);
  if (pide.includes('ref')) {
    const p = datos.pedidos.find(o => o.pagos.some(igual)), a = datos.abonos.find(igual);
    if (p || a) return error(`Esa referencia ya está registrada ${p ? `en el pedido #${p.id}` : `en un abono de ${clientePorId(a.clienteId).nombre}`}.`);
  }
  if (tasa !== null && !(tasa > 0)) return error('Escribe la tasa BCV.');
  return { metodo, banco, ref, tasa };
}
