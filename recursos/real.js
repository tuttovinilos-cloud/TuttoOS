'use strict';
/* Ver los datos reales de Comanda, solo de lectura.
   - A la base solo se le piden lecturas (GET). Este archivo no tiene ninguna forma de guardar en ella.
   - Se entra con el usuario y el PIN de Comanda, y solo si tiene acceso a Configuración.
   - Se entra una vez: la sesión queda en el equipo, como en Comanda, hasta tocar Salir. El PIN no se guarda.
   - Los datos y lo que se pruebe quedan en esta pestaña y se borran al cerrarla. */
const BASE = 'https://ujfdsabypflseijatxba.supabase.co', LLAVE = 'sb_publishable_CiZo8xFKkaT7mdRrQUYxuQ_48F6Vx3w';
const LEER = {
  clientes: 'id,nombre,telefono,telefono_general,correo,correo_general,notas,activo,rif_cedula,direccion',
  pedidos: 'id,fecha,operador,cliente,cliente_id,descripcion,cantidad,material,tipo_impresion,estatus_trabajo,fecha_entrega,tipo_entrega,pago_simple_total,pago_simple_tipo,pago_simple_pagado,pago_simple_estado',
  pedidos_pagos: 'id,pedido_id,cliente_pago_id,monto_aplicado,metodo_pago,referencia,nota,fecha_pago,tasa_usada,registrado_por,created_at,estado',
  clientes_pagos: 'id,cliente_id,tipo_pago,metodo_pago,referencia,nota,fecha_pago,registrado_por,saldo_a_favor,created_at,estado',
  prod_pedidos: 'id,folio,fecha,operador,cliente_id,cliente_nombre,descripcion,cantidad,tipo_nombre,estado,fecha_entrega,instalacion,observaciones,pago_total,pago_abonado,pago_tipo_deuda,archivado',
  prod_pedidos_pagos: 'id,prod_pedido_id,cliente_pago_id,monto_aplicado,metodo_pago,referencia,nota,fecha_pago,registrado_por,created_at,estado'
};

/* ---------- De Comanda a TuttoOS ---------- */
const ALIAS = { petfilm: 'PetFilm', texturizado: 'Vinil texturizado', cbc: 'CBC', canvas: 'Canva', micro: 'Microperforado', retiroentienda: 'Retiro' };
const catalogo = (v, lista, vacio) => { const k = clave(v); return !k ? vacio : ALIAS[k] || lista.find(x => clave(x) === k) || String(v).trim(); };
const medida = v => { const m = /^\s*\d+(?:[.,]\d+)?\s*$/.exec(v || '') ? Number(String(v).replace(',', '.')) : 0; return m > 0 ? m : null; };
/* "Rubén" y "Ruben" son la misma persona; si no está en el equipo, queda el nombre como lo tiene Comanda. */
const primera = v => clave(String(v || '').trim().split(/\s+/)[0]);
const quienEs = v => equipo.gente.find(g => primera(v) && primera(g.nombre) === primera(v))?.id || String(v || '').trim();
const TIPO_DE = [[/caja/, 'Caja de luz'], [/print|3d/, 'Impresión 3D'], [/corte.*laser/, 'Corte láser'], [/corte|servicio/, 'Otro servicio'], [/automotriz/, 'Automotriz'], [/front ?lit/, 'Front Lit'], [/pvc.*acril/, 'PVC + acrílico'], [/pvc.*laminad/, 'PVC laminado'], [/acril/, 'Acrílico'], [/galvaniz|metalic|acero/, 'Acero'], [/neon/, 'Neón']];
const sinAcento = v => String(v || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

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
  const dePedido = juntar(r.pedidos_pagos, 'pedido_id'), deProyecto = juntar(r.prod_pedidos_pagos, 'prod_pedido_id');
  const comun = x => { const q = quienEs(x.operador), f = x.fecha || '', t = 'pago_total' in x; return { emite: q, operador: GENTE[q]?.nombre || q || 'Sin operador', sucursalId: null, fecha: f, entrega: x.fecha_entrega || '', creado: Date.parse(f + 'T12:00:00') || 0, cuenta: /BCV/.test((t ? x.pago_tipo_deuda : x.pago_simple_tipo) || '') ? 'BCV' : 'USD', monto: plata(t ? x.pago_total : x.pago_simple_total) || (x.pago_simple_estado === 'PAGADO' ? 0 : null), historial: [] }; };
  const estado = v => ESTADOS.includes(v) ? v : ESTADOS[0];
  const pedidos = r.pedidos.map(x => {
    const p = { id: x.id, ...comun(x), clienteId: dueno(x.cliente_id, x.cliente), trabajo: x.descripcion || '', material: catalogo(x.material, Object.keys(MATERIALES), 'Sin definir'), impresion: catalogo(x.tipo_impresion, Object.keys(IMPRESIONES), 'Sin definir'), metros: medida(x.cantidad), estado: estado(x.estatus_trabajo), tipoEntrega: catalogo(x.tipo_entrega, ENTREGAS, ENTREGAS[0]), propuesta: null };
    if (!p.metros && clave(x.cantidad)) p.trabajo += `\nCantidad: ${x.cantidad}`;
    p.precio = p.metros && p.monto ? p.monto / p.metros : null;
    p.pagos = armarPagos(dePedido.get(x.id) || [], plata(x.pago_simple_pagado), 'P', p);
    return p;
  });
  const proyectos = r.prod_pedidos.filter(x => !x.archivado).map((x, i) => {
    const tipo = TIPO_DE.find(([e]) => e.test(sinAcento(x.tipo_nombre)))?.[1] || 'Otro letrero', numero = x.folio || 9000 + i, expres = !!TIPOS[tipo].servicio, nombre = x.descripcion || x.tipo_nombre || 'Sin descripción';
    /* La ficha no se inventa: queda vacía hasta que alguien la complete. */
    const t = { id: 1, nombre: String(x.tipo_nombre || tipo).trim(), tipo, cantidad: Math.max(1, Math.round(medida(x.cantidad) || 1)), medidas: '', op: {}, monto: null, nota: x.observaciones || '', manuales: [], hechos: {} };
    if (x.estado === 'Listo') pasosDe(t).forEach(y => { t.hechos[y.n] = { quien: 'Estaba Listo en Comanda', hora: Date.parse(x.fecha) || 0 }; });
    const p = { clase: 'proyecto', numero, id: 900000 + numero, expres, ...comun(x), clienteId: dueno(x.cliente_id, x.cliente_nombre), nombre, estado: estado(x.estado), trabajos: [t], seguimiento: { accion: '', quien: '', fecha: '', espera: '' } };
    p.pagos = armarPagos(deProyecto.get(x.id) || [], plata(x.pago_abonado), 'Y', p);
    return p;
  });
  /* Un pago de cliente que se repartió o dejó saldo a favor es un abono general. */
  const partes = new Map(); [...pedidos, ...proyectos].forEach(p => p.pagos.forEach(y => { if (y.grupo[0] === 'C') partes.set(y.grupo, [...(partes.get(y.grupo) || []), y.monto]); }));
  const abonos = r.clientes_pagos.filter(x => !anulado(x) && ids.has(x.cliente_id)).map(x => { const g = 'C' + x.id, ps = partes.get(g) || [], favor = plata(x.saldo_a_favor); return ps.length > 1 || favor > 0 ? { ...movimiento(x, g), id: g, clienteId: x.cliente_id, cuenta: x.tipo_pago === 'BCV' ? 'BCV' : 'USD', monto: cent(ps.reduce((s, m) => s + m, 0) + favor) } : null; }).filter(Boolean);
  return { datos: { clientes, pedidos, proyectos, abonos, fusiones: [] }, notas: { sinDetalle, repetidos: [...new Set(repetidos)] } };
}

/* ---------- Leer ---------- */
async function leerTabla(token, tabla) {
  const filas = [], cab = { apikey: LLAVE, Authorization: `Bearer ${token}` };
  for (let ultimo = null, v = 0; v < 200; v++) {
    const r = await fetch(`${BASE}/rest/v1/${tabla}?select=${LEER[tabla]}&order=id.desc&limit=1000${ultimo === null ? '' : `&id=lt.${encodeURIComponent(ultimo)}`}`, { headers: cab });
    if (!r.ok) throw new Error(`No se pudo leer ${tabla}.`);
    const l = await r.json(); filas.push(...l);
    /* Se sigue hasta que no venga nada: el límite de filas lo decide la base. */
    if (!l.length) return filas;
    ultimo = l[l.length - 1].id;
  }
  throw new Error(`${tabla} tiene demasiadas filas.`);
}
const CLAVE_SESION = 'tuttoos_sesion_v1', CLAVE_MUESTRA = 'tuttoos_ver_muestra', CLAVE_NOMBRE = 'tuttoos_nombre', CLAVE_USO = 'tuttoos_uso', SEMANA = 7 * 864e5;
const almacen = (a, k, v) => { try { if (v === undefined) return a.getItem(k); if (v === null) a.removeItem(k); else a.setItem(k, v); } catch { /* sin almacenamiento */ } return null; };
const pedir = async (ruta, cuerpo, token) => { const r = await fetch(BASE + ruta, { method: 'POST', headers: { apikey: LLAVE, 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: JSON.stringify(cuerpo) }); return { ok: r.ok, estado: r.status, ...(await r.json().catch(() => ({}))) }; };
class Vencida extends Error {}
async function entrar(nombre, pin) {
  const s = await pedir('/functions/v1/comanda-login', { action: 'login', nombre, clave: pin });
  if (!s.session?.access_token) throw new Error(s.error || 'No se pudo entrar.');
  if (s.operador?.puede_configuracion !== true) { pedir('/auth/v1/logout?scope=local', {}, s.session.access_token).catch(() => {}); throw new Error('Por ahora solo entra quien maneja Configuración.'); }
  almacen(localStorage, CLAVE_SESION, s.session.refresh_token);
  almacen(localStorage, CLAVE_NOMBRE, nombre); almacen(localStorage, CLAVE_USO, String(Date.now()));
  return s.session.access_token;
}
async function renovar() {
  const r = almacen(localStorage, CLAVE_SESION); if (!r) throw new Vencida();
  /* Un equipo sin usar por una semana vuelve a pedir el PIN. */
  if (Date.now() - Number(almacen(localStorage, CLAVE_USO) || 0) > SEMANA) { almacen(localStorage, CLAVE_SESION, null); throw new Vencida(); }
  const s = await pedir('/auth/v1/token?grant_type=refresh_token', { refresh_token: r });
  if (!s.access_token) {
    /* Otra pestaña pudo renovarla a la vez: si ya cambió, se usa la nueva. */
    const otra = almacen(localStorage, CLAVE_SESION); if (otra && otra !== r) return renovar();
    if (s.estado >= 400 && s.estado < 500 && s.estado !== 429) { almacen(localStorage, CLAVE_SESION, null); throw new Vencida(); }
    throw new Error('No hay conexión con la base.');
  }
  almacen(localStorage, CLAVE_SESION, s.refresh_token); almacen(localStorage, CLAVE_USO, String(Date.now())); return s.access_token;
}
async function cargarReales(token) {
  const tablas = Object.keys(LEER), l = await Promise.all(tablas.map(t => leerTabla(token, t)));
  const c = convertir(Object.fromEntries(tablas.map((t, i) => [t, l[i]])));
  if (!c.datos.pedidos.length || !c.datos.clientes.length) throw new Error('Tu usuario no puede leer los pedidos.');
  sessionStorage.setItem(CLAVE_REAL, JSON.stringify({ hora: Date.now(), ...c })); almacen(sessionStorage, CLAVE_MUESTRA, null);
  location.reload();
}
const explicar = x => x.name === 'QuotaExceededError' ? 'Este navegador no tiene espacio para los datos.' : x instanceof TypeError ? 'No hay conexión. Intenta de nuevo.' : x.message;

/* ---------- Franja de arriba y ventana para entrar ---------- */
{
  const f = document.querySelector('.aviso'), haySesion = !!almacen(localStorage, CLAVE_SESION), muestra = !!almacen(sessionStorage, CLAVE_MUESTRA);
  const reloj = h => new Date(h).toLocaleTimeString('es-VE', { hour: 'numeric', minute: '2-digit' });
  const franja = (t, bot) => { f.innerHTML = `${t} ${bot.map(([id, n]) => `<button type="button" id="${id}">${n}</button>`).join(' ')}`; };
  const pintarFranja = () => {
    f.classList.toggle('real', !!REAL);
    if (REAL) franja(`<strong>Comanda, ${reloj(REAL.hora)}</strong> · ${REAL.probado ? 'Hay pruebas tuyas que no se guardan en Comanda.' : 'Lo que pruebes no se guarda en Comanda.'}`, [['verReales', 'Actualizar'], ['salirReales', 'Salir']]);
    else franja('<strong>Muestra.</strong> Los datos son inventados.', [['verReales', 'Ver mis datos reales']]);
    $('verReales').onclick = actualizar;
    if (REAL) $('salirReales').onclick = salir;
  };
  const d = document.createElement('dialog'); d.setAttribute('aria-labelledby', 'tituloReal'); document.body.append(d);
  d.onclose = () => { d.innerHTML = ''; };
  function ventana(aviso = '') {
    d.className = 'entrada';
    d.innerHTML = `<form class="tarjeta"><header><img src="${RAIZ}recursos/logo-tutto.svg" alt="Tutto Vinilos" width="150" height="45"><h2 id="tituloReal">Iniciar sesión</h2></header>
      ${campo('Operador', '<input id="rnNombre" autocomplete="username" maxlength="120" placeholder="Tu nombre en Comanda" required>')}
      <div class="campo"><label for="rnPin"><span>PIN de acceso</span></label><div class="pin"><input id="rnPin" type="password" autocomplete="current-password" autocapitalize="off" spellcheck="false" maxlength="200" placeholder="Introduce tu PIN" required><button type="button" class="btn" id="rnVer" aria-label="Mostrar PIN" aria-pressed="false">Ver</button></div></div>
      <p id="rnErr" class="error" role="alert">${esc(aviso)}</p><button type="submit" class="btn principal">Entrar</button>
      <p class="nota">Queda abierto en este equipo. Si es compartido, toca Salir al terminar.</p><button type="button" class="enlace" id="rnMuestra">Ver la muestra con datos inventados</button></form>`;
    if (!d.open) d.showModal(); $('rnNombre').value = almacen(localStorage, CLAVE_NOMBRE) || ''; ($('rnNombre').value ? $('rnPin') : $('rnNombre')).focus();
    $('rnVer').onclick = () => { const v = $('rnPin').type === 'password', b = $('rnVer'); $('rnPin').type = v ? 'text' : 'password'; b.textContent = v ? 'Ocultar' : 'Ver'; b.setAttribute('aria-pressed', v); b.setAttribute('aria-label', v ? 'Ocultar PIN' : 'Mostrar PIN'); $('rnPin').focus(); };
    $('rnMuestra').onclick = () => { almacen(sessionStorage, CLAVE_MUESTRA, '1'); d.close(); };
    d.oncancel = () => almacen(sessionStorage, CLAVE_MUESTRA, '1');
    d.querySelector('form').onsubmit = async e => {
      e.preventDefault();
      const b = d.querySelector('.principal'), pin = $('rnPin').value; b.disabled = true; b.textContent = 'Entrando…'; $('rnErr').textContent = '';
      try { await cargarReales(await entrar($('rnNombre').value.trim(), pin)); }
      catch (x) { if (!d.open) return; $('rnErr').textContent = explicar(x); $('rnPin').value = ''; $('rnPin').focus(); b.disabled = false; b.textContent = 'Entrar'; }
    };
  }
  async function traer(sola) {
    f.innerHTML = '<strong>Leyendo tus datos de Comanda…</strong>';
    try { await cargarReales(await renovar()); }
    catch (x) { pintarFranja(); if (x instanceof Vencida) ventana(sola ? '' : 'Tu sesión terminó. Entra otra vez.'); else toast(explicar(x), true); }
  }
  function actualizar() {
    if (REAL?.probado && !confirm('Se perderá lo que probaste aquí. ¿Traer los datos de Comanda?')) return;
    if (almacen(localStorage, CLAVE_SESION)) traer(); else ventana();
  }
  async function salir() {
    try { const t = await renovar(); await pedir('/auth/v1/logout?scope=local', {}, t); } catch { /* la sesión ya no servía */ }
    almacen(localStorage, CLAVE_SESION, null); almacen(sessionStorage, CLAVE_REAL, null); almacen(sessionStorage, CLAVE_MUESTRA, null); location.reload();
  }
  pintarFranja();
  document.addEventListener('probado', pintarFranja);
  if (REAL) {
    if ($('reiniciar')) $('reiniciar').hidden = true;
    /* Al volver a la página se ponen al día solos, salvo que haya pruebas o una ventana abierta. */
    const alDia = () => { if (!document.hidden && !REAL.probado && Date.now() - REAL.hora > 5 * 60e3 && !document.querySelector('dialog[open]') && !document.activeElement?.matches('input,textarea,select') && almacen(localStorage, CLAVE_SESION)) traer(true); };
    alDia(); document.addEventListener('visibilitychange', alDia);
  } else if (!muestra) { if (haySesion) traer(true); else ventana(); }
}
