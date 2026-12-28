'use strict';
/* Estadística: el mismo contenido de Comanda, separado por pedido o proyecto.
   "Cuentas por cobrar" pide un permiso aparte: al inicio solo administrador y supervisor. */

let tipo = 'todo';
const abiertas = new Set();
const CLASES = { todo: ['Todo', () => true], pedido: ['Pedidos', p => p.clase !== 'proyecto'], proyecto: ['Proyecto', p => p.clase === 'proyecto'] };
const NOMBRES_MES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
const n0 = n => Number(n).toLocaleString('es-VE', { maximumFractionDigits: 2 });
const cuantos = (n, uno, varios) => `${n0(n)} ${n === 1 ? uno : varios}`;
const esProyecto = CLASES.proyecto[1], esPedido = CLASES.pedido[1];
const pendiente = p => p.estado !== 'Listo';
const sumar = (l, f) => cent(l.reduce((s, p) => s + f(p), 0));
/* Los pedidos se miden en metros; los proyectos no llevan metros y se cuentan por sus trabajos. */
const metros = p => p.metros || 0, trabajos = p => p.trabajos?.length || 0;
const cantidadDe = p => tipo === 'proyecto' ? trabajos(p) : metros(p);
const conUnidad = n => tipo === 'proyecto' ? cuantos(n, 'trabajo', 'trabajos') : mts(n);
const cualesHay = l => { const a = l.filter(esPedido).length, b = l.length - a; return [tipo !== 'proyecto' && cuantos(a, 'pedido', 'pedidos'), tipo !== 'pedido' && cuantos(b, 'proyecto', 'proyectos')].filter(Boolean).join(' · '); };
const partes = (a, b) => tipo === 'todo' ? `<dl class="partes"><div><dt>Pedidos</dt><dd>${a}</dd></div><div><dt>Proyecto</dt><dd>${b}</dd></div></dl>` : '';

/* ---------- Filtros ---------- */
const buscado = p => !clave($('buscar').value) || coincide(p.cliente, $('buscar').value);
const anos = l => [...new Set(l.map(p => (p.fecha || '').slice(0, 4)).filter(a => /^\d{4}$/.test(a)))].sort().reverse();
function llenar(id, lista, valor) { $(id).innerHTML = lista.map(([v, t]) => `<option value="${v}">${t}</option>`).join(''); $(id).value = lista.some(([v]) => v === valor) ? valor : lista[0]?.[0] ?? ''; }
/* Abre en el mes actual, como Comanda. */
const ACTUAL = dia().slice(0, 4), hayActual = anos(cobrables()).includes(ACTUAL);
llenar('fMes', [['', 'Todos los meses'], ...NOMBRES_MES.map((m, i) => [String(i + 1).padStart(2, '0'), m])], hayActual ? dia().slice(5, 7) : '');
let primeraVez = true;
function pintarFiltros() {
  const l = anos(cobrables());
  llenar('fAno', [['', 'Todos los años'], ...l.map(a => [a, a])], primeraVez ? (hayActual ? ACTUAL : l[0]) : $('fAno').value); primeraVez = false;
  $('nombres').innerHTML = [...new Set(cobrables().map(p => clientePorId(p.clienteId).nombre))].sort((a, b) => a.localeCompare(b, 'es')).map(n => `<option value="${esc(n)}"></option>`).join('');
}
const enPeriodo = p => (!$('fAno').value || p.fecha.slice(0, 4) === $('fAno').value) && (!$('fMes').value || p.fecha.slice(5, 7) === $('fMes').value);

/* ---------- Clientes ---------- */
function porCliente(l) {
  const m = new Map();
  for (const p of l) { if (!m.has(p.clienteId)) m.set(p.clienteId, { c: clientePorId(p.clienteId), l: [], cantidad: 0 }); const g = m.get(p.clienteId); g.l.push(p); g.cantidad = cent(g.cantidad + cantidadDe(p)); }
  return [...m.values()];
}
const nombreCli = c => yo().clientes ? `<a href="../clientes/?cliente=${c.id}">${esc(c.nombre)}</a>` : esc(c.nombre);
/* Un cliente es nuevo en el período si su primer registro cae ahí. */
function nuevos(base, filas) {
  const primera = new Map();
  for (const p of base) if (p.fecha && clave(clientePorId(p.clienteId).nombre) !== 'sincliente') { const f = primera.get(p.clienteId); if (!f || p.fecha < f) primera.set(p.clienteId, p.fecha); }
  const de = f => new Set(filas.filter(p => f(p) && primera.get(p.clienteId) === p.fecha).map(p => p.clienteId)).size, todos = de(() => true), ped = de(esPedido);
  return { todos, ped, pro: todos - ped, historicos: primera.size };
}
function ranking(id, l, valor, texto) {
  const top = l.filter(g => valor(g) > 0).slice(0, 10), max = Math.max(1, ...top.map(valor));
  $(id).innerHTML = top.map((g, i) => `<li><span class="puesto">${i + 1}</span><span class="quien">${nombreCli(g.c)}</span><b>${texto(valor(g))}</b><i class="via"><i style="width:${Math.max(2, valor(g) / max * 100)}%"></i></i><small>${cualesHay(g.l)} · ${cuantos(g.l.filter(pendiente).length, 'pendiente', 'pendientes')}</small></li>`).join('') || '<li class="nada">Sin datos en este período</li>';
}

/* ---------- Comparar con el período anterior ---------- */
/* Un mes se compara con el mes de antes; un año, con el año de antes. Con "todos" no hay con qué comparar. */
function periodos() {
  const a = $('fAno').value, m = $('fMes').value; if (!a) return null;
  if (!m) return { ahora: a, antes: String(a - 1), n: a, na: String(a - 1), corre: a === dia().slice(0, 4) };
  const d = new Date(a, m - 2, 1), ant = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  return { ahora: `${a}-${m}`, antes: ant, n: NOMBRES_MES[m - 1], na: NOMBRES_MES[d.getMonth()] + (d.getFullYear() === Number(a) ? '' : ` ${d.getFullYear()}`), corre: `${a}-${m}` === dia().slice(0, 7) };
}
const cambio = (v, antes) => { if (!antes) return ''; const p = Math.round((v / antes - 1) * 100); if (p > 999) return ''; return p ? `<em class="${p > 0 ? 'sube' : 'baja'}">${p > 0 ? '▲' : '▼'} ${n0(Math.abs(p))}%</em>` : '<em>Igual</em>'; };
const sinMonto = l => l.filter(p => !total(p)).length;
/* Cobrado es el dinero que entró, por la fecha del pago. Lo que un cliente dejó a favor también entró. */
function cobrado(base, k, f) {
  const x = base.filter(p => p.cuenta === k).reduce((s, p) => s + activos(p).reduce((t, y) => t + (y.metodo !== 'Traslado' && y.fecha.startsWith(f) ? y.monto : 0), 0), 0);
  const suelto = tipo === 'todo' ? datos.abonos.filter(a => a.cuenta === k && a.fecha.startsWith(f) && nombresDe(clientePorId(a.clienteId)).some(n => !clave($('buscar').value) || coincide(n, $('buscar').value))).reduce((s, a) => s + resto(a), 0) : 0;
  return cent(x + suelto);
}
function pintarVentas(base) {
  const q = periodos(), e = $('ventas'); e.hidden = !yo().cuentas; if (!yo().cuentas) { e.innerHTML = ''; return; }
  const f = q?.ahora || '', de = x => base.filter(p => p.fecha.startsWith(x)), vend = (k, x) => sumar(de(x).filter(p => p.cuenta === k), p => total(p) || 0), falta = sinMonto(de(f)), faltaA = q ? sinMonto(de(q.antes)) : 0;
  const caja = (t, k, v, a) => `<div class="cobrar"><span class="et">${t} · ${CUENTAS[k]}</span><strong>${usd(v)}</strong><small>${q ? `${cambio(v, a)} ${q.na}: <b>${usd(a)}</b>` : 'De todos los períodos'}</small></div>`;
  e.innerHTML = `<h2>Vendido y cobrado</h2><p class="sub">Vendido va por la fecha del trabajo; cobrado, por la fecha del pago.${q?.corre ? ` ${q.n} va hasta hoy.` : ''}</p><div class="par cuatro-v">${[['Vendido', vend], ['Cobrado', (k, x) => cobrado(base, k, x)]].map(([t, g]) => Object.keys(CUENTAS).map(k => caja(t, k, g(k, f), q ? g(k, q.antes) : 0)).join('')).join('')}</div>
    ${falta || faltaA ? `<p class="ojo">A estas cifras les falta dinero: ${[falta && `${cuantos(falta, 'trabajo', 'trabajos')}${q ? ` de ${q.n.toLowerCase()}` : ''}`, faltaA && `${cuantos(faltaA, 'trabajo', 'trabajos')} de ${q.na.toLowerCase()}`].filter(Boolean).join(' y ')} sin monto.</p>` : ''}`;
}

/* ---------- Clientes que dejaron de venir y material más usado ---------- */
const DIAS = 60, VECES = 5, hace = f => Math.round((new Date(dia() + 'T12:00') - new Date(f + 'T12:00')) / 864e5);
function pintarDormidos(base) {
  const l = porCliente(base).map(g => ({ ...g, u: g.l.reduce((m, p) => p.fecha > m ? p.fecha : m, '') })).filter(g => g.l.length >= VECES && g.c.activo && clave(g.c.nombre) !== 'sincliente' && g.u && hace(g.u) > DIAS).sort((a, b) => b.l.length - a.l.length || b.u.localeCompare(a.u)), todos = abiertas.has('dormidos') || l.length <= 10;
  $('dormidos').innerHTML = `<h2>Dejaron de venir</h2><p class="sub">Pidieron ${VECES} veces o más y llevan más de ${DIAS} días sin pedir.</p><ol class="lista junta">${(todos ? l : l.slice(0, 10)).map((g, i) => `<li><span class="puesto">${i + 1}</span><span class="quien">${nombreCli(g.c)}</span><b>${hace(g.u)} días</b><small>${cualesHay(g.l)} · último ${larga(g.u)}${yo().clientes && g.c.telefono ? ` · <a href="tel:${esc(g.c.telefono.replace(/[^\d+]/g, ''))}">${esc(g.c.telefono)}</a>` : ''}</small></li>`).join('') || '<li class="nada">Ninguno por ahora</li>'}</ol>${l.length > 10 ? `<button type="button" class="ver" data-ver="dormidos" aria-expanded="${todos}">${todos ? 'Ver menos' : `Ver los ${l.length}`}</button>` : ''}`;
}
function pintarMaterial(l) {
  const pr = tipo === 'proyecto', m = new Map(), pon = (n, v) => { if (v > 0) m.set(n, cent((m.get(n) || 0) + v)); };
  if (pr) l.forEach(p => p.trabajos.forEach(t => pon(t.tipo, 1))); else l.filter(esPedido).forEach(p => pon(p.material, metros(p)));
  const x = [...m].sort((a, b) => b[1] - a[1]), t = x.reduce((s, y) => s + y[1], 0), max = x[0]?.[1] || 1;
  $('tMaterial').textContent = pr ? 'Trabajos más pedidos' : 'Material más usado'; $('sMaterial').textContent = pr ? 'Por tipo, en el período.' : 'Por metros de los pedidos del período.';
  $('material').innerHTML = x.slice(0, 10).map(([n, v], i) => `<li><span class="puesto">${i + 1}</span><span class="quien">${esc(n)}</span><b>${pr ? cuantos(v, 'trabajo', 'trabajos') : mts(v)}</b><i class="via"><i style="width:${Math.max(2, v / max * 100)}%"></i></i><small>${n0(Math.round(v / t * 1000) / 10)}% del total</small></li>`).join('') || '<li class="nada">Sin datos en este período</li>';
}

/* ---------- Cuentas por cobrar ---------- */
/* El saldo a favor se descuenta dentro de su misma cuenta: primero de los pedidos y luego de los proyectos. */
function cuentasDe(cuenta) {
  const l = [];
  for (const c of datos.clientes) {
    if (c.fusionado) continue;
    const { debe, favor } = saldos(c, cuenta); if (!debe && !favor) continue;
    const deben = conDeuda(c, cuenta), bruto = f => sumar(deben.filter(f), p => pago(p).saldo), ped = bruto(esPedido), pro = bruto(esProyecto);
    const pedidos = Math.max(cent(ped - favor), 0), proyectos = Math.max(cent(pro - Math.max(cent(favor - ped), 0)), 0);
    let f = favor; const quedan = [...deben.filter(esPedido), ...deben.filter(esProyecto)].map(p => { const s = pago(p).saldo, u = Math.min(f, s); f = cent(f - u); return [p, cent(s - u)]; });
    l.push({ c, deben, quedan, pedidos, proyectos, favor: Math.max(cent(favor - debe), 0) });
  }
  return l;
}
/* Cuánto lleva esperando lo que te deben, por la fecha del trabajo. */
const EDADES = [['Hasta 30 días', 0, 30], ['De 31 a 60', 31, 60], ['Más de 60', 61, Infinity]];
function edades(l) {
  const q = l.flatMap(g => g.quedan).filter(([p, s]) => s > 0 && CLASES[tipo][1](p)), x = EDADES.map(([n, a, b]) => [n, cent(q.reduce((t, [p, s]) => { const d = Math.max(0, hace(p.fecha)); return t + (d >= a && d <= b ? s : 0); }, 0))]), t = x.reduce((s, y) => s + y[1], 0);
  return t ? `<ul class="edades">${x.map(([n, v], i) => `<li class="ed${i}"><span>${n}</span><i class="via"><i style="width:${v ? Math.max(2, v / t * 100) : 0}%"></i></i><b>${usd(v)}</b></li>`).join('')}</ul>` : '';
}
const nombresDe = c => [c.nombre, ...c.sucursales.map(s => nombreCompleto(c, s.id))];
function pintarFinanzas() {
  $('finanzas').hidden = !yo().cuentas; if (!yo().cuentas) { $('finanzas').innerHTML = ''; return; }
  const q = $('buscar').value, saldo = g => tipo === 'pedido' ? g.pedidos : tipo === 'proyecto' ? g.proyectos : cent(g.pedidos + g.proyectos);
  const cs = Object.keys(CUENTAS).map(k => { const l = cuentasDe(k).filter(g => !clave(q) || nombresDe(g.c).some(n => coincide(n, q))); return { k, l, deben: l.filter(g => saldo(g) > 0).sort((a, b) => saldo(b) - saldo(a) || a.c.nombre.localeCompare(b.c.nombre, 'es')) }; });
  $('finanzas').innerHTML = `<h2>Cuentas por cobrar</h2><p class="sub">Saldo actual de todos los períodos. La búsqueda de cliente sí se aplica.</p>
    <div class="par">${cs.map(({ k, l }) => `<div class="cobrar"><span class="et">Por cobrar · ${CUENTAS[k]}</span><strong>${usd(sumar(l, saldo))}</strong>${partes(usd(sumar(l, g => g.pedidos)), usd(sumar(l, g => g.proyectos)))}<small>Saldo a favor de clientes: <b>${usd(sumar(l, g => g.favor))}</b></small>${edades(l)}</div>`).join('')}</div>
    <p class="sub">BCV está en dólares a tasa BCV. El saldo a favor ya está descontado en su misma cuenta.</p>
    <h3>Clientes con deuda, de mayor a menor</h3>
    <div class="par">${cs.map(({ k, deben }) => { const todos = abiertas.has(k) || deben.length <= 10; return `<section class="deudas" aria-label="Clientes con deuda en ${CUENTAS[k]}"><header><b>${CUENTAS[k]}</b><span>${cuantos(deben.length, 'cliente', 'clientes')}</span></header><ol>${(todos ? deben : deben.slice(0, 10)).map((g, i) => {
      const suyos = g.deben.filter(CLASES[tipo][1]), a = suyos.filter(esPedido).length, b = suyos.length - a, vieja = suyos[0]?.fecha;
      return `<li><span class="puesto">${i + 1}</span><span class="quien">${nombreCli(g.c)}</span><b>${usd(saldo(g))}</b><small>${[a && cuantos(a, 'pedido', 'pedidos'), b && cuantos(b, 'proyecto', 'proyectos'), vieja && `desde ${larga(suyos.reduce((m, p) => p.fecha < m ? p.fecha : m, vieja))}`].filter(Boolean).join(' · ')}</small></li>`;
    }).join('') || '<li class="nada">Sin deudas en esta cuenta</li>'}</ol>${deben.length > 10 ? `<button type="button" class="ver" data-ver="${k}" aria-expanded="${todos}">${todos ? 'Ver menos' : `Ver los ${deben.length}`}</button>` : ''}</section>`; }).join('')}</div>`;
}

/* ---------- Tendencias: tienen su propio año y no dependen del período de arriba ---------- */
function barras(id, filas) {
  const max = Math.max(1, ...filas.map(f => f[1]));
  $(id).innerHTML = filas.map(([n, v, l]) => `<li title="${esc(`${n}: ${cualesHay(l)}`)}"><span>${n}</span><i class="via"><i style="width:${v ? Math.max(1.5, v / max * 100) : 0}%"></i></i><b>${conUnidad(v)}</b></li>`).join('') || '<li class="nada">Sin datos</li>';
}
function pintarTendencias(base) {
  const conAlgo = base.filter(p => cantidadDe(p) > 0), l = anos(conAlgo);
  llenar('anoMes', l.map(a => [a, a]), $('anoMes').value); $('anoMes').hidden = !l.length;
  const a = $('anoMes').value, meses = NOMBRES_MES.map((n, i) => { const x = conAlgo.filter(p => p.fecha.slice(0, 7) === `${a}-${String(i + 1).padStart(2, '0')}`); return [n, sumar(x, cantidadDe), x]; });
  const ultimoMes = meses.findLastIndex(m => m[1] > 0);
  barras('porMes', meses.slice(0, ultimoMes + 1));
  barras('porAno', l.reverse().map(y => { const x = conAlgo.filter(p => p.fecha.slice(0, 4) === y); return [y, sumar(x, cantidadDe), x]; }));
}

/* ---------- Pantalla ---------- */
function pintar() {
  const puede = !!yo().estadisticas;
  $('sinAcceso').hidden = puede; $('contenido').hidden = !puede;
  if (!puede) { $('finanzas').innerHTML = $('ventas').innerHTML = ''; return; }
  const deTipo = CLASES[tipo][1], base = cobrables().filter(buscado), periodo = base.filter(enPeriodo), l = periodo.filter(deTipo);
  $('filtros').innerHTML = Object.entries(CLASES).map(([k, [n, f]]) => `<button type="button" data-tipo="${k}" aria-pressed="${k === tipo}">${n}<i>${n0(periodo.filter(f).length)}</i></button>`).join('');
  const ped = l.filter(esPedido), pro = l.filter(esProyecto), nv = nuevos(cobrables().filter(deTipo), l), cosa = { todo: 'Pedidos y proyectos', pedido: 'Pedidos tomados', proyecto: 'Proyectos tomados' }[tipo];
  const q = periodos(), ant = q ? base.filter(p => deTipo(p) && p.fecha.startsWith(q.antes)) : [], frente = (v, a) => q && a ? `${cambio(v, a)} ${q.na}: ${n0(a)}` : '';
  const kpi = (n, v, nota, a, b) => `<article class="kpi-t"><span class="et">${n}</span><strong>${v}</strong><small>${nota}</small>${partes(a, b)}</article>`;
  $('kpis').innerHTML = (tipo === 'proyecto' ? kpi('Trabajos en proyectos', n0(sumar(pro, trabajos)), 'Letreros y servicios del período') : kpi('Cantidad de metros', n0(sumar(l, metros)), frente(sumar(l, metros), sumar(ant, metros)) || 'Metros registrados en el período', mts(sumar(ped, metros)), cuantos(sumar(pro, trabajos), 'trabajo', 'trabajos')))
    + kpi(cosa, n0(l.length), frente(l.length, ant.length) || 'Tomados en el período', n0(ped.length), n0(pro.length))
    + kpi(tipo === 'proyecto' ? 'Proyectos pendientes' : tipo === 'pedido' ? 'Pedidos pendientes' : 'Pendientes', n0(l.filter(pendiente).length), 'Solicitados, en curso y revisados', n0(ped.filter(pendiente).length), n0(pro.filter(pendiente).length))
    + kpi('Clientes nuevos', n0(nv.todos), `De ${cuantos(nv.historicos, 'cliente histórico', 'clientes históricos')}`, n0(nv.ped), n0(nv.pro));
  const g = porCliente(l), nombre = (a, b) => a.c.nombre.localeCompare(b.c.nombre, 'es');
  $('info').textContent = `${$('buscar').value.trim() ? `Cliente: ${$('buscar').value.trim()}. ` : ''}${cuantos(g.length, 'cliente', 'clientes')} en el período. Lo pendiente es por trabajo, no por pago.`;
  /* Depender de un solo cliente es un riesgo que conviene ver. */
  const grande = [...g].sort((a, b) => b.cantidad - a.cantidad)[0], parte = grande ? grande.cantidad / g.reduce((s, x) => s + x.cantidad, 0) : 0;
  $('ojo').hidden = !(g.length > 2 && parte >= .4); $('ojo').innerHTML = $('ojo').hidden ? '' : `Un solo cliente, <b>${nombreCli(grande.c)}</b>, hizo el ${Math.round(parte * 100)}% de los ${tipo === 'proyecto' ? 'trabajos' : 'metros'} del período.`;
  pintarVentas(base.filter(deTipo)); pintarFinanzas(); pintarDormidos(base.filter(deTipo)); pintarMaterial(l);
  const que = tipo === 'proyecto' ? 'trabajos' : 'metros';
  $('tCantidad').textContent = 'Clientes por cantidad'; $('sCantidad').textContent = `Los 10 con más ${que} en el período.`;
  $('sRecurrentes').textContent = `Los 10 que más ${{ todo: 'pedidos y proyectos', pedido: 'pedidos', proyecto: 'proyectos' }[tipo]} hicieron.`;
  ranking('porCantidad', [...g].sort((a, b) => b.cantidad - a.cantidad || nombre(a, b)), x => x.cantidad, conUnidad);
  ranking('recurrentes', [...g].sort((a, b) => b.l.length - a.l.length || b.cantidad - a.cantidad || nombre(a, b)), x => x.l.length, v => tipo === 'pedido' ? cuantos(v, 'pedido', 'pedidos') : tipo === 'proyecto' ? cuantos(v, 'proyecto', 'proyectos') : cuantos(v, 'vez', 'veces'));
  $('tMes').textContent = tipo === 'proyecto' ? 'Trabajos por mes' : 'Metros por mes'; $('tAno').textContent = tipo === 'proyecto' ? 'Trabajos por año' : 'Metros por año';
  pintarTendencias(base.filter(deTipo));
}
const todo = () => { pintarFiltros(); pintar(); };

$('filtros').onclick = e => { const b = e.target.closest('[data-tipo]'); if (b) { tipo = b.dataset.tipo; pintar(); $('filtros').querySelector(`[data-tipo=${tipo}]`).focus(); } };
$('fAno').onchange = $('fMes').onchange = $('anoMes').onchange = $('buscar').oninput = pintar;
$('dormidos').onclick = $('finanzas').onclick = e => { const b = e.target.closest('[data-ver]'); if (!b) return; const k = b.dataset.ver; if (!abiertas.delete(k)) abiertas.add(k); pintar(); document.querySelector(`[data-ver=${k}]`)?.focus(); };
document.addEventListener('cambiorol', pintar);
document.addEventListener('cambiodatos', todo);
todo();
