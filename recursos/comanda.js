'use strict';
/* Traer los datos de Comanda a la base de TuttoOS. De Comanda solo se lee: aquí no hay forma de escribir en ella.
   Los proyectos viejos no se traen: Proyecto empieza vacío. */
const COMANDA = 'https://ujfdsabypflseijatxba.supabase.co', LLAVE_COMANDA = 'sb_publishable_CiZo8xFKkaT7mdRrQUYxuQ_48F6Vx3w';
const LEER = {
  clientes: 'id,nombre,telefono,telefono_general,correo,correo_general,notas,activo,rif_cedula,direccion',
  pedidos: 'id,fecha,operador,cliente,cliente_id,descripcion,cantidad,material,tipo_impresion,estatus_trabajo,fecha_entrega,tipo_entrega,pago_simple_total,pago_simple_tipo,pago_simple_pagado,pago_simple_estado',
  pedidos_pagos: 'id,pedido_id,cliente_pago_id,monto_aplicado,metodo_pago,referencia,nota,fecha_pago,tasa_usada,registrado_por,created_at,estado',
  clientes_pagos: 'id,cliente_id,tipo_pago,metodo_pago,referencia,nota,fecha_pago,registrado_por,saldo_a_favor,created_at,estado',
  compras_proveedores: 'id,nombre,rif,telefono,correo,direccion,observacion,activo',
  compras_materiales: 'id,nombre,categoria,unidad,codigo,stock_actual,favorito,activo',
  compras_materiales_proveedores: 'id,material_id,proveedor_id,codigo_proveedor,alias_proveedor',
  compras_notas: 'id,proveedor_id,tipo_documento,nro_nota,fecha,estado,observacion,creado_por,created_at',
  compras_detalle: 'id,nota_id,material_id,codigo,alias_proveedor,unidad,cantidad,precio_unitario',
  gastos_fijos: 'id,nombre,categoria,monto_base,frecuencia,dia_pago,dia_pago_2,observacion,activo',
  gastos_fijos_pagos: 'id,gasto_fijo_id,periodo,fecha_vencimiento,monto,estado,fecha_pago,observacion,created_at'
};
/* Estas van tal cual: las convierte la base (base/05_compras.sql). */
const DE_COMPRAS = Object.keys(LEER).filter(t => /^(compras|gastos)_/.test(t));

/* ---------- De Comanda a TuttoOS ---------- */
const ALIAS = { petfilm: 'PetFilm', texturizado: 'Vinil texturizado', cbc: 'CBC', canvas: 'Canva', micro: 'Microperforado', retiroentienda: 'Retiro' };
const catalogo = (v, lista, vacio) => { const k = clave(v); return !k ? vacio : ALIAS[k] || lista.find(x => clave(x) === k) || String(v).trim(); };
const medida = v => { const m = /^\s*\d+(?:[.,]\d+)?\s*$/.exec(v || '') ? Number(String(v).replace(',', '.')) : 0; return m > 0 ? m : null; };
/* "José" y "Jose" son la misma persona; si no está en el equipo, queda el nombre como lo tiene Comanda. */
const primerNombre = v => clave(String(v || '').trim().split(/\s+/)[0]);
const quienEs = v => equipo.gente.find(g => primerNombre(v) && primerNombre(g.nombre) === primerNombre(v))?.id || String(v || '').trim();

function convertir(r) {
  const anulado = x => String(x.estado || '').toUpperCase() === 'ANULADO', plata = v => cent(Number(v) || 0);
  const clientes = r.clientes.map(c => ({ ...clienteVacio(), id: c.id, nombre: String(c.nombre || '').trim() || `Cliente ${c.id}`, telefono: c.telefono || c.telefono_general || '', correo: c.correo || c.correo_general || '', notas: c.notas || '', activo: c.activo !== false, rif: c.rif_cedula || '', direccion: c.direccion || '' }));
  const ids = new Set(clientes.map(c => c.id)), porNombre = new Map(clientes.map(c => [clave(c.nombre), c.id]));
  let libre = Math.max(0, ...ids);
  const dueno = (id, nombre) => {
    if (ids.has(id)) return id;
    const k = clave(nombre) || 'sincliente';
    if (!porNombre.has(k)) { libre++; clientes.push({ ...clienteVacio(), id: libre, nombre: String(nombre || '').trim() || 'Sin cliente' }); ids.add(libre); porNombre.set(k, libre); }
    return porNombre.get(k);
  };
  const grupo = x => x.cliente_pago_id ? 'C' + x.cliente_pago_id : null;
  const movimiento = (x, g) => ({ grupo: g, monto: plata(x.monto_aplicado), metodo: x.metodo_pago || 'Sin método', banco: '', ref: x.referencia || '', nota: x.nota || '', fecha: x.fecha_pago || String(x.created_at || '').slice(0, 10), tasa: x.tasa_usada || null, quien: quienEs(x.registrado_por), hora: Date.parse(x.created_at) || 0, confirmado: true, ...(anulado(x) ? { anulado: true } : {}) });
  /* Los pedidos viejos figuran pagados sin monto anotado: quedan pagados, con monto 0. */
  /* El total pagado siempre es el que dice Comanda. Si el detalle no alcanza o se repite, se ajusta y se avisa. */
  let sinDetalle = 0, repetidos = [];
  const armarPagos = (filas, pagadoReal, letra, p) => {
    const pagos = [], buenos = filas.filter(x => !anulado(x)).sort((a, b) => a.id - b.id);
    let suma = 0;
    for (const x of buenos) { const m = plata(x.monto_aplicado); if (!m) continue; if (cent(suma + m) > pagadoReal) { repetidos.push(p.id); continue; } suma = cent(suma + m); pagos.push(movimiento(x, grupo(x) || letra + x.id)); }
    filas.filter(x => anulado(x) && plata(x.monto_aplicado)).forEach(x => pagos.push(movimiento(x, letra + 'N' + x.id)));
    if (suma < pagadoReal) { sinDetalle++; pagos.push({ grupo: letra + 'S' + p.id, monto: cent(pagadoReal - suma), metodo: 'Pagado en Comanda, sin detalle', banco: '', ref: '', nota: '', fecha: p.fecha, tasa: null, quien: '', hora: Date.parse(p.fecha) || 0, confirmado: true }); }
    return pagos.map((x, i) => ({ id: i + 1, ...x }));
  };
  const juntar = (l, k) => { const m = new Map(); l.forEach(x => { if (!m.has(x[k])) m.set(x[k], []); m.get(x[k]).push(x); }); return m; };
  const dePedido = juntar(r.pedidos_pagos, 'pedido_id');
  const comun = x => { const q = quienEs(x.operador), f = x.fecha || ''; return { emite: q, operador: GENTE[q]?.nombre || q || 'Sin operador', sucursalId: null, fecha: f, entrega: x.fecha_entrega || '', creado: Date.parse(f + 'T12:00:00') || 0, cuenta: /BCV/.test(x.pago_simple_tipo || '') ? 'BCV' : 'USD', monto: plata(x.pago_simple_total) || (x.pago_simple_estado === 'PAGADO' ? 0 : null), historial: [] }; };
  const estado = v => ESTADOS.includes(v) ? v : ESTADOS[0];
  const pedidos = r.pedidos.map(x => {
    const p = { id: x.id, ...comun(x), clienteId: dueno(x.cliente_id, x.cliente), trabajo: x.descripcion || '', material: catalogo(x.material, Object.keys(MATERIALES), 'Sin definir'), impresion: catalogo(x.tipo_impresion, Object.keys(IMPRESIONES), 'Sin definir'), metros: medida(x.cantidad), estado: estado(x.estatus_trabajo), tipoEntrega: catalogo(x.tipo_entrega, ENTREGAS, ENTREGAS[0]), propuesta: null };
    if (!p.metros && clave(x.cantidad)) p.trabajo += `\nCantidad: ${x.cantidad}`;
    p.precio = p.metros && p.monto ? p.monto / p.metros : null;
    p.pagos = armarPagos(dePedido.get(x.id) || [], plata(x.pago_simple_pagado), 'P', p);
    return p;
  });
  /* Un pago de cliente que se repartió o dejó saldo a favor es un abono general. */
  const partes = new Map(); pedidos.forEach(p => p.pagos.forEach(y => { if (y.grupo[0] === 'C') partes.set(y.grupo, [...(partes.get(y.grupo) || []), y.monto]); }));
  const abonos = r.clientes_pagos.filter(x => !anulado(x) && ids.has(x.cliente_id)).map(x => { const g = 'C' + x.id, ps = partes.get(g) || [], favor = plata(x.saldo_a_favor); return ps.length > 1 || favor > 0 ? { ...movimiento(x, g), id: g, clienteId: x.cliente_id, cuenta: x.tipo_pago === 'BCV' ? 'BCV' : 'USD', monto: cent(ps.reduce((s, m) => s + m, 0) + favor) } : null; }).filter(Boolean);
  return { datos: { clientes, pedidos, proyectos: [], abonos, fusiones: [] }, notas: { sinDetalle, repetidos: [...new Set(repetidos)] } };
}

/* ---------- Leer ---------- */
async function leerTabla(token, tabla) {
  const filas = [], cab = { apikey: LLAVE_COMANDA, Authorization: `Bearer ${token}` };
  for (let ultimo = null, v = 0; v < 200; v++) {
    const r = await fetch(`${COMANDA}/rest/v1/${tabla}?select=${LEER[tabla]}&order=id.desc&limit=1000${ultimo === null ? '' : `&id=lt.${encodeURIComponent(ultimo)}`}`, { headers: cab });
    if (!r.ok) throw new Error(`No se pudo leer ${tabla}.`);
    const l = await r.json(); filas.push(...l);
    /* Se sigue hasta que no venga nada: el límite de filas lo decide la base. */
    if (!l.length) return filas;
    ultimo = l[l.length - 1].id;
  }
  throw new Error(`${tabla} tiene demasiadas filas.`);
}
async function traerComanda(token) {
  const tablas = Object.keys(LEER), l = await Promise.all(tablas.map(t => leerTabla(token, t)));
  const c = convertir(Object.fromEntries(tablas.map((t, i) => [t, l[i]])));
  if (!c.datos.pedidos.length || !c.datos.clientes.length) throw new Error('No llegaron los datos de Comanda.');
  return { ...c.datos, compras: Object.fromEntries(DE_COMPRAS.map(t => [t, l[tablas.indexOf(t)]])) };
}
/* Entra a Comanda con el PIN solo para leer, y cierra esa sesión al terminar. */
async function leerComanda(nombre, pin) {
  const cab = { apikey: LLAVE_COMANDA, 'Content-Type': 'application/json' };
  const r = await fetch(`${COMANDA}/functions/v1/comanda-login`, { method: 'POST', headers: cab, body: JSON.stringify({ action: 'login', nombre, clave: pin }) }), s = await r.json().catch(() => ({})), t = s.session?.access_token;
  if (!t) throw new Error(s.error || 'No se pudo entrar a Comanda.');
  try { return await traerComanda(t); } finally { fetch(`${COMANDA}/auth/v1/logout?scope=local`, { method: 'POST', headers: { ...cab, Authorization: `Bearer ${t}` }, body: '{}' }).catch(() => {}); }
}
