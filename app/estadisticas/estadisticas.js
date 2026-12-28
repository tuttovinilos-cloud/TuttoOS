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

/* ---------- Cuentas por cobrar ---------- */
/* El saldo a favor se descuenta dentro de su misma cuenta: primero de los pedidos y luego de los proyectos. */
function cuentasDe(cuenta) {
  const l = [];
  for (const c of datos.clientes) {
    if (c.fusionado) continue;
    const { debe, favor } = saldos(c, cuenta); if (!debe && !favor) continue;
    const deben = conDeuda(c, cuenta), bruto = f => sumar(deben.filter(f), p => pago(p).saldo), ped = bruto(esPedido), pro = bruto(esProyecto);
    const pedidos = Math.max(cent(ped - favor), 0), proyectos = Math.max(cent(pro - Math.max(cent(favor - ped), 0)), 0);
    l.push({ c, deben, pedidos, proyectos, favor: Math.max(cent(favor - debe), 0) });
  }
  return l;
}
const nombresDe = c => [c.nombre, ...c.sucursales.map(s => nombreCompleto(c, s.id))];
function pintarFinanzas() {
  $('finanzas').hidden = !yo().cuentas; if (!yo().cuentas) { $('finanzas').innerHTML = ''; return; }
  const q = $('buscar').value, saldo = g => tipo === 'pedido' ? g.pedidos : tipo === 'proyecto' ? g.proyectos : cent(g.pedidos + g.proyectos);
  const cs = Object.keys(CUENTAS).map(k => { const l = cuentasDe(k).filter(g => !clave(q) || nombresDe(g.c).some(n => coincide(n, q))); return { k, l, deben: l.filter(g => saldo(g) > 0).sort((a, b) => saldo(b) - saldo(a) || a.c.nombre.localeCompare(b.c.nombre, 'es')) }; });
  $('finanzas').innerHTML = `<h2>Cuentas por cobrar</h2><p class="sub">Saldo actual de todos los períodos. La búsqueda de cliente sí se aplica.</p>
    <div class="par">${cs.map(({ k, l }) => `<div class="cobrar"><span class="et">Por cobrar · ${CUENTAS[k]}</span><strong>${usd(sumar(l, saldo))}</strong>${partes(usd(sumar(l, g => g.pedidos)), usd(sumar(l, g => g.proyectos)))}<small>Saldo a favor de clientes: <b>${usd(sumar(l, g => g.favor))}</b></small></div>`).join('')}</div>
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
  if (!puede) { $('finanzas').innerHTML = ''; return; }
  const deTipo = CLASES[tipo][1], base = cobrables().filter(buscado), periodo = base.filter(enPeriodo), l = periodo.filter(deTipo);
  $('filtros').innerHTML = Object.entries(CLASES).map(([k, [n, f]]) => `<button type="button" data-tipo="${k}" aria-pressed="${k === tipo}">${n}<i>${n0(periodo.filter(f).length)}</i></button>`).join('');
  const ped = l.filter(esPedido), pro = l.filter(esProyecto), nv = nuevos(cobrables().filter(deTipo), l), cosa = { todo: 'Pedidos y proyectos', pedido: 'Pedidos tomados', proyecto: 'Proyectos tomados' }[tipo];
  const kpi = (n, v, nota, a, b) => `<article class="kpi-t"><span class="et">${n}</span><strong>${v}</strong><small>${nota}</small>${partes(a, b)}</article>`;
  $('kpis').innerHTML = (tipo === 'proyecto' ? kpi('Trabajos en proyectos', n0(sumar(pro, trabajos)), 'Letreros y servicios del período') : kpi('Cantidad de metros', n0(sumar(l, metros)), 'Metros registrados en el período', mts(sumar(ped, metros)), cuantos(sumar(pro, trabajos), 'trabajo', 'trabajos')))
    + kpi(cosa, n0(l.length), 'Tomados en el período', n0(ped.length), n0(pro.length))
    + kpi(tipo === 'proyecto' ? 'Proyectos pendientes' : tipo === 'pedido' ? 'Pedidos pendientes' : 'Pendientes', n0(l.filter(pendiente).length), 'Solicitados, en curso y revisados', n0(ped.filter(pendiente).length), n0(pro.filter(pendiente).length))
    + kpi('Clientes nuevos', n0(nv.todos), `De ${cuantos(nv.historicos, 'cliente histórico', 'clientes históricos')}`, n0(nv.ped), n0(nv.pro));
  const g = porCliente(l), nombre = (a, b) => a.c.nombre.localeCompare(b.c.nombre, 'es');
  $('info').textContent = `${$('buscar').value.trim() ? `Cliente: ${$('buscar').value.trim()}. ` : ''}${cuantos(g.length, 'cliente', 'clientes')} en el período. Lo pendiente es por trabajo, no por pago.`;
  pintarFinanzas();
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
$('finanzas').onclick = e => { const b = e.target.closest('[data-ver]'); if (!b) return; const k = b.dataset.ver; if (!abiertas.delete(k)) abiertas.add(k); pintarFinanzas(); $('finanzas').querySelector(`[data-ver=${k}]`).focus(); };
document.addEventListener('cambiorol', pintar);
document.addEventListener('cambiodatos', todo);
todo();
