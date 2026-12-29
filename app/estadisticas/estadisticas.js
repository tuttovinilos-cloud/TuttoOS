'use strict';
/* Estadística: el orden de Comanda (resumen, cuentas por cobrar, clientes, metros) con gráficas, separado por pedido o proyecto.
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
const cualesHay = l => { const a = l.filter(esPedido).length, b = l.length - a; return [tipo !== 'proyecto' && (a || !b) && cuantos(a, 'pedido', 'pedidos'), tipo !== 'pedido' && (b || tipo === 'proyecto') && cuantos(b, 'proyecto', 'proyectos')].filter(Boolean).join(' · '); };
/* La división solo se muestra cuando hay de los dos. */
const partes = (a, b, hay = true) => tipo === 'todo' && hay ? `<dl class="partes"><div><dt>Pedidos</dt><dd>${a}</dd></div><div><dt>Proyecto</dt><dd>${b}</dd></div></dl>` : '';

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
/* Listas cortas: cinco a la vista y el resto a un toque. */
const CORTO = 5;
const recorta = (k, l) => abiertas.has(k) ? l : l.slice(0, CORTO);
const botonMas = (k, n) => n > CORTO ? `<button type="button" class="ver" data-ver="${k}" aria-expanded="${abiertas.has(k)}">${abiertas.has(k) ? 'Ver menos' : `Ver los ${n}`}</button>` : '';
const conBarra = (i, quien, valor, parte, nota) => `<li><span class="puesto">${i + 1}</span><span class="quien">${quien}</span><b>${valor}</b><i class="via"><i style="width:${Math.max(2, parte * 100)}%"></i></i><small>${nota}</small></li>`;
const NADA = '<li class="nada">Sin datos en este período</li>';
function ranking(id, l, valor, texto) {
  const top = l.filter(g => valor(g) > 0).slice(0, 10), max = Math.max(1, ...top.map(valor));
  $(id).innerHTML = `<ol class="lista">${recorta(id, top).map((g, i) => conBarra(i, nombreCli(g.c), texto(valor(g)), valor(g) / max, cualesHay(g.l))).join('') || NADA}</ol>${botonMas(id, top.length)}`;
}

/* ---------- Gráfica de columnas ----------
   Arriba se leen los valores: los del período o, al pasar o tocar un mes, los de ese mes. */
const GRAFICAS = {};
const escala = max => { const b = max / 4 || 1, m = 10 ** Math.floor(Math.log10(b)), p = [1, 2, 2.5, 5, 10].find(x => x * m >= b) * m, n = Math.max(1, Math.ceil(max / p)); return Array.from({ length: n + 1 }, (_, i) => i * p); };
const eje = n => n >= 10000 ? `${n0(n / 1000)} mil` : n0(n);
/* meses: [{ corto, largo, v: [..], aqui }]; series: [{ n, color, total, nota }]; fmt: cómo se escribe un valor. */
function grafica(id, { meses, series, fmt, periodo }) {
  GRAFICAS[id] = { meses, series, fmt, periodo };
  const t = escala(Math.max(0, ...meses.flatMap(m => m.v))), max = t.at(-1);
  $(id).innerHTML = `<div class="lee"><span class="cual"></span><div class="vals">${series.map(x => `<div><span class="et"><i class="llave ${x.color}"></i>${x.n}</span><strong></strong><small></small></div>`).join('')}</div></div>
    ${meses.length ? `<div class="graf"><div class="eje" aria-hidden="true">${t.map(n => `<span style="bottom:${n / max * 100}%">${eje(n)}</span>`).join('')}</div><div class="cols" role="group">${t.map(n => `<i class="raya" style="bottom:${n / max * 100}%"></i>`).join('')}${meses.map((m, i) => `<button type="button" data-mes="${i}"${m.aqui ? ' class="aqui"' : ''} aria-label="${esc(`${m.largo}. ${series.map((x, j) => `${x.n}: ${fmt(m.v[j])}`).join('. ')}`)}"><span class="pares">${m.v.map((v, j) => `<i class="${series[j].color}" style="height:${v ? Math.max(1, v / max * 100) : 0}%"></i>`).join('')}</span><span class="mes"><b>${m.corto}</b><b>${m.corto[0]}</b></span></button>`).join('')}</div></div>` : '<p class="nada">Todavía no hay datos</p>'}`;
  leer(id, null);
}
function leer(id, i) {
  const g = GRAFICAS[id], e = $(id), m = i === null ? null : g.meses[i]; if (!g) return;
  e.querySelector('.cual').textContent = m ? m.largo : g.periodo;
  e.querySelectorAll('.vals>div').forEach((d, j) => { const x = g.series[j]; d.children[1].textContent = g.fmt(m ? m.v[j] : x.total); d.children[2].innerHTML = m ? '' : x.nota || ''; });
  e.querySelectorAll('[data-mes]').forEach((b, j) => b.classList.toggle('viendo', j === i));
}
/* Doce meses seguidos hasta el que se mira. */
function doceMeses() {
  const a = $('fAno').value, m = $('fMes').value, hoy = dia().slice(0, 7), fin = a && m ? `${a}-${m}` : a && a < ACTUAL ? `${a}-12` : hoy, [y, k] = fin.split('-').map(Number);
  return Array.from({ length: 12 }, (_, i) => { const d = new Date(y, k - 12 + i, 1), n = d.getMonth(); return { f: `${d.getFullYear()}-${String(n + 1).padStart(2, '0')}`, corto: NOMBRES_MES[n].slice(0, 3), largo: `${NOMBRES_MES[n]} ${d.getFullYear()}` }; });
}
/* La tendencia de un indicador, en pequeño: el último mes va resaltado. */
const chispa = v => { const max = Math.max(...v); return max > 0 ? `<span class="chispa" aria-hidden="true">${v.map(x => `<i style="height:${x ? Math.max(6, x / max * 100) : 3}%"></i>`).join('')}</span>` : ''; };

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
  const e = $('ventas'), q = periodos(); e.hidden = !yo().cuentas; if (!yo().cuentas) { e.innerHTML = ''; return; }
  const vend = (k, x) => sumar(base.filter(p => p.cuenta === k && p.fecha.startsWith(x)), p => total(p) || 0), cob = (k, x) => cobrado(base, k, x), ks = Object.keys(CUENTAS), f = q?.ahora || '';
  const todos = doceMeses().map(m => ({ ...m, por: Object.fromEntries(ks.map(k => [k, [vend(k, m.f), cob(k, m.f)]])) })), desde = todos.findIndex(m => ks.some(k => m.por[k].some(Boolean))), meses = desde < 0 ? [] : todos.slice(desde);
  const falta = sinMonto(base.filter(p => p.fecha.startsWith(f)));
  e.innerHTML = `<h2>Vendido y cobrado</h2><p class="sub">Vendido, por la fecha del trabajo. Cobrado, por la fecha del pago.</p><div class="par dinero">${ks.map(k => `<section><h3>${CUENTAS[k]}</h3><div id="gr${k}"></div></section>`).join('')}</div>
    ${falta ? `<p class="ojo">Estas cifras están incompletas: ${falta === 1 ? '1 trabajo del período no tiene' : `${falta} trabajos del período no tienen`} monto.</p>` : ''}`;
  for (const k of ks) {
    const nota = g => { if (!q) return ''; const a = g(k, q.antes); return a ? `${cambio(g(k, f), a)} <span>${q.na}: ${usd(a)}</span>` : ''; };
    grafica('gr' + k, { meses: meses.map(m => ({ ...m, v: m.por[k], aqui: m.f === f })), fmt: usd, periodo: q ? `${q.n}${q.corre ? ', hasta hoy' : ''}` : 'Todos los períodos',
      series: [{ n: 'Vendido', color: 's1', total: vend(k, f), nota: nota(vend) }, { n: 'Cobrado', color: 's2', total: cob(k, f), nota: nota(cob) }] });
  }
}

/* ---------- Clientes que dejaron de venir y material más usado ---------- */
const DIAS = 60, VECES = 5, hace = f => Math.round((new Date(dia() + 'T12:00') - new Date(f + 'T12:00')) / 864e5);
function pintarDormidos(base) {
  const l = porCliente(base).map(g => ({ ...g, u: g.l.reduce((m, p) => p.fecha > m ? p.fecha : m, '') })).filter(g => g.l.length >= VECES && g.c.activo && clave(g.c.nombre) !== 'sincliente' && g.u && hace(g.u) > DIAS).sort((a, b) => b.l.length - a.l.length || b.u.localeCompare(a.u));
  $('dormidos').innerHTML = `<h2>Dejaron de venir</h2><p class="sub">Pedían seguido y llevan más de ${DIAS} días sin pedir.</p><ol class="lista junta">${recorta('dormidos', l).map((g, i) => `<li><span class="puesto">${i + 1}</span><span class="quien">${nombreCli(g.c)}</span><b>${hace(g.u)} días</b><small>${cualesHay(g.l)}${yo().clientes && g.c.telefono ? ` · <a href="tel:${esc(g.c.telefono.replace(/[^\d+]/g, ''))}">${esc(g.c.telefono)}</a>` : ''}</small></li>`).join('') || '<li class="nada">Ninguno por ahora</li>'}</ol>${botonMas('dormidos', l.length)}`;
}
function pintarMaterial(l) {
  const pr = tipo === 'proyecto', m = new Map(), pon = (n, v) => { if (v > 0) m.set(n, cent((m.get(n) || 0) + v)); };
  if (pr) l.forEach(p => p.trabajos.forEach(t => pon(t.tipo, 1))); else l.filter(esPedido).forEach(p => pon(p.material, metros(p)));
  const x = [...m].sort((a, b) => b[1] - a[1]), t = x.reduce((s, y) => s + y[1], 0), max = x[0]?.[1] || 1;
  $('tMaterial').textContent = pr ? 'Trabajos más pedidos' : 'Material más usado'; $('sMaterial').textContent = pr ? 'Por tipo, en el período.' : 'Por metros de los pedidos del período.';
  $('material').innerHTML = `<ol class="lista">${recorta('material', x.slice(0, 10)).map(([n, v], i) => conBarra(i, esc(n), pr ? cuantos(v, 'trabajo', 'trabajos') : mts(v), v / max, `${n0(Math.round(v / t * 1000) / 10)}% del total`)).join('') || NADA}</ol>${botonMas('material', Math.min(10, x.length))}`;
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
  return t ? `<div class="tira" aria-hidden="true">${x.map(([, v], i) => v ? `<i class="ed${i}" style="flex-grow:${v / t}"></i>` : '').join('')}</div><ul class="edades">${x.map(([n, v], i) => `<li><i class="llave ed${i}"></i><span>${n}</span><b>${usd(v)}</b></li>`).join('')}</ul>` : '';
}
const nombresDe = c => [c.nombre, ...c.sucursales.map(s => nombreCompleto(c, s.id))];
function pintarFinanzas() {
  $('finanzas').hidden = !yo().cuentas; if (!yo().cuentas) { $('finanzas').innerHTML = ''; return; }
  const q = $('buscar').value, saldo = g => tipo === 'pedido' ? g.pedidos : tipo === 'proyecto' ? g.proyectos : cent(g.pedidos + g.proyectos);
  const cs = Object.keys(CUENTAS).map(k => { const l = cuentasDe(k).filter(g => !clave(q) || nombresDe(g.c).some(n => coincide(n, q))); return { k, l, deben: l.filter(g => saldo(g) > 0).sort((a, b) => saldo(b) - saldo(a) || a.c.nombre.localeCompare(b.c.nombre, 'es')) }; });
  $('finanzas').innerHTML = `<h2>Cuentas por cobrar</h2><p class="sub">Lo que te deben hoy y desde cuándo.</p>
    <div class="par">${cs.map(({ k, l }) => `<div class="cobrar"><span class="et">${CUENTAS[k]}</span><strong>${usd(sumar(l, saldo))}</strong>${partes(usd(sumar(l, g => g.pedidos)), usd(sumar(l, g => g.proyectos)), sumar(l, g => g.proyectos) > 0)}${edades(l)}${sumar(l, g => g.favor) ? `<small>A favor de clientes: <b>${usd(sumar(l, g => g.favor))}</b></small>` : ''}</div>`).join('')}</div>
    <p class="sub">BCV está en dólares a tasa BCV. El saldo a favor ya está descontado en su misma cuenta.</p>
    <h3>Quién debe</h3>
    <div class="par">${cs.map(({ k, deben }) => { return `<section class="deudas" aria-label="Clientes con deuda en ${CUENTAS[k]}"><header><b>${CUENTAS[k]}</b><span>${cuantos(deben.length, 'cliente', 'clientes')}</span></header><ol>${recorta(k, deben).map((g, i) => {
      const suyos = g.deben.filter(CLASES[tipo][1]), a = suyos.filter(esPedido).length, b = suyos.length - a, vieja = suyos[0]?.fecha;
      return `<li><span class="puesto">${i + 1}</span><span class="quien">${nombreCli(g.c)}</span><b>${usd(saldo(g))}</b><small>${[a && cuantos(a, 'pedido', 'pedidos'), b && cuantos(b, 'proyecto', 'proyectos'), vieja && `desde ${larga(suyos.reduce((m, p) => p.fecha < m ? p.fecha : m, vieja))}`].filter(Boolean).join(' · ')}</small></li>`;
    }).join('') || '<li class="nada">Sin deudas en esta cuenta</li>'}</ol>${botonMas(k, deben.length)}</section>`; }).join('')}</div>`;
}

/* ---------- Metros por mes y por año ---------- */
function pintarTendencias(base) {
  const conAlgo = base.filter(p => cantidadDe(p) > 0), l = anos(conAlgo), a = $('fAno').value || l[0] || ACTUAL, b = String(a - 1), porMes = new Map();
  conAlgo.forEach(p => { const k = p.fecha.slice(0, 7); porMes.set(k, cent((porMes.get(k) || 0) + cantidadDe(p))); });
  const de = (y, i) => porMes.get(`${y}-${String(i + 1).padStart(2, '0')}`) || 0, ano = y => cent(NOMBRES_MES.reduce((s, _, i) => s + de(y, i), 0)), hayAntes = ano(b) > 0;
  let meses = NOMBRES_MES.map((n, i) => ({ corto: n.slice(0, 3), largo: n, v: hayAntes ? [de(b, i), de(a, i)] : [de(a, i)], aqui: $('fMes').value === String(i + 1).padStart(2, '0') }));
  if (!hayAntes) meses = meses.slice(0, meses.findLastIndex(m => m.v[0]) + 1);
  const esta = { n: a, color: 's1', total: ano(a) };
  grafica('porMes', { meses, fmt: conUnidad, periodo: 'Total del año', series: hayAntes ? [{ n: b, color: 's0', total: ano(b) }, esta] : [esta] });
  $('sMes').textContent = hayAntes ? `${a} comparado con ${b}.` : `Año ${a}.`;
  const max = Math.max(1, ...l.map(ano));
  $('porAno').innerHTML = l.map(y => `<li><span>${y}</span><b>${conUnidad(ano(y))}</b><i class="via"><i style="width:${Math.max(1.5, ano(y) / max * 100)}%"></i></i></li>`).join('') || '<li class="nada">Sin datos</li>';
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
  const kpi = (n, v, nota, a, b, mas, hay) => `<article class="kpi-t"><span class="et">${n}</span><strong>${v}</strong><small>${nota}</small>${mas}${partes(a, b, hay)}</article>`;
  const doce = doceMeses(), pendientes = l.filter(pendiente), porMes = new Map(doce.map(m => [m.f, []])); base.filter(deTipo).forEach(p => porMes.get(p.fecha.slice(0, 7))?.push(p));
  const linea = f => chispa(doce.map(m => f(porMes.get(m.f)))), historia = cobrables().filter(deTipo), ESTADO = ['Solicitud', 'En curso', 'Revisado'], porEstado = ESTADO.map(x => pendientes.filter(p => p.estado === x).length);
  $('kpis').innerHTML = (tipo === 'proyecto' ? kpi('Trabajos en proyectos', n0(sumar(pro, trabajos)), frente(sumar(pro, trabajos), sumar(ant, trabajos)) || 'En el período', 0, 0, linea(x => sumar(x, trabajos))) : kpi('Cantidad de metros', n0(sumar(l, metros)), frente(sumar(l, metros), sumar(ant, metros)) || 'En el período', mts(sumar(ped, metros)), cuantos(sumar(pro, trabajos), 'trabajo', 'trabajos'), linea(x => sumar(x, metros)), pro.length))
    + kpi(cosa, n0(l.length), frente(l.length, ant.length) || 'En el período', n0(ped.length), n0(pro.length), linea(x => x.length), pro.length)
    + kpi(tipo === 'proyecto' ? 'Proyectos pendientes' : tipo === 'pedido' ? 'Pedidos pendientes' : 'Pendientes', n0(pendientes.length), 'Por terminar', n0(ped.filter(pendiente).length), n0(pro.filter(pendiente).length), pendientes.length ? `<div class="estados"><div class="tira" aria-hidden="true">${porEstado.map((v, i) => v ? `<i class="es${i}" style="flex-grow:${v}"></i>` : '').join('')}</div><p>${ESTADO.map((x, i) => `<span><i class="llave es${i}"></i>${x} <b>${porEstado[i]}</b></span>`).join('')}</p></div>` : '', pro.some(pendiente))
    + kpi('Clientes nuevos', n0(nv.todos), `De ${n0(nv.historicos)} en total`, n0(nv.ped), n0(nv.pro), linea(x => nuevos(historia, x).todos), nv.pro);
  const g = porCliente(l), nombre = (a, b) => a.c.nombre.localeCompare(b.c.nombre, 'es');
  $('info').hidden = !$('buscar').value.trim(); $('info').textContent = `Cliente: ${$('buscar').value.trim()}. ${cuantos(g.length, 'coincide', 'coinciden')} en el período.`;
  /* Depender de un solo cliente es un riesgo que conviene ver. */
  const grande = [...g].sort((a, b) => b.cantidad - a.cantidad)[0], parte = grande ? grande.cantidad / g.reduce((s, x) => s + x.cantidad, 0) : 0;
  $('ojo').hidden = !(g.length > 2 && parte >= .4); $('ojo').innerHTML = $('ojo').hidden ? '' : `Un solo cliente, <b>${nombreCli(grande.c)}</b>, hizo el ${Math.round(parte * 100)}% de los ${tipo === 'proyecto' ? 'trabajos' : 'metros'} del período.`;
  pintarVentas(base.filter(deTipo)); pintarFinanzas(); pintarDormidos(base.filter(deTipo)); pintarMaterial(l);
  const que = tipo === 'proyecto' ? 'trabajos' : 'metros';
  $('tCantidad').textContent = 'Clientes por cantidad'; $('sCantidad').textContent = `Quién pide más ${que}. ${cuantos(g.length, 'cliente', 'clientes')} en el período.`;
  $('sRecurrentes').textContent = 'Quién pide más veces.';
  ranking('porCantidad', [...g].sort((a, b) => b.cantidad - a.cantidad || nombre(a, b)), x => x.cantidad, conUnidad);
  ranking('recurrentes', [...g].sort((a, b) => b.l.length - a.l.length || b.cantidad - a.cantidad || nombre(a, b)), x => x.l.length, v => tipo === 'pedido' ? cuantos(v, 'pedido', 'pedidos') : tipo === 'proyecto' ? cuantos(v, 'proyecto', 'proyectos') : cuantos(v, 'vez', 'veces'));
  $('tMes').textContent = tipo === 'proyecto' ? 'Trabajos por mes' : 'Metros por mes'; $('tAno').textContent = tipo === 'proyecto' ? 'Trabajos por año' : 'Metros por año';
  pintarTendencias(base.filter(deTipo));
}
const todo = () => { pintarFiltros(); pintar(); };

$('filtros').onclick = e => { const b = e.target.closest('[data-tipo]'); if (b) { tipo = b.dataset.tipo; pintar(); $('filtros').querySelector(`[data-tipo=${tipo}]`).focus(); } };
$('fAno').onchange = $('fMes').onchange = $('buscar').oninput = pintar;
$('contenido').onclick = e => {
  const m = e.target.closest('[data-mes]'); if (m) return leer(m.closest('.graf').parentElement.id, Number(m.dataset.mes));
  const b = e.target.closest('[data-ver]'); if (!b) return; const k = b.dataset.ver; if (!abiertas.delete(k)) abiertas.add(k); pintar(); document.querySelector(`[data-ver=${k}]`)?.focus();
};
/* Con el mouse o el teclado basta pasar por el mes; al salir vuelve el período. */
$('contenido').onpointerover = e => { const m = e.pointerType === 'mouse' && e.target.closest('[data-mes]'); if (m) leer(m.closest('.graf').parentElement.id, Number(m.dataset.mes)); };
$('contenido').onpointerout = e => { const g = e.pointerType === 'mouse' && e.target.closest('.graf'); if (g && !g.contains(e.relatedTarget)) leer(g.parentElement.id, null); };
$('contenido').addEventListener('focusin', e => { const m = e.target.closest('[data-mes]'); if (m?.matches(':focus-visible')) leer(m.closest('.graf').parentElement.id, Number(m.dataset.mes)); });
$('contenido').addEventListener('focusout', e => { const g = e.target.closest('.graf'); if (g && !g.contains(e.relatedTarget)) leer(g.parentElement.id, null); });
document.addEventListener('cambiorol', pintar);
document.addEventListener('cambiodatos', todo);
todo();
