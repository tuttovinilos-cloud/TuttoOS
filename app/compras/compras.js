'use strict';
/* Compras: lo mismo que en Comanda. General, facturas y notas, materiales, proveedores, gastos fijos y estadísticas.
   El último precio de un material no se escribe: sale siempre de sus compras. */
{
  const VISTAS = { general: 'General', documentos: 'Facturas y notas', materiales: 'Materiales', proveedores: 'Proveedores', gastos: 'Gastos fijos', resumen: 'Estadísticas' };
  const BUSCAR = { general: 'Proveedor, material, número o gasto', documentos: 'Proveedor, material o número', materiales: 'Material, código o proveedor', proveedores: 'Nombre, RIF o teléfono', gastos: 'Buscar gasto', resumen: 'Proveedor o material' };
  const CATEGORIAS_GASTO = ['Alquiler', 'Nómina', 'Internet', 'Electricidad', 'Condominio', 'Software', 'Contabilidad', 'Mantenimiento', 'Impuestos', 'Otros'];
  const FRECUENCIAS = { Mensual: 'Mensual', Quincenal: 'Quincenal', Viernes: 'Todos los viernes' };
  const NOMBRES_MES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
  let vista = 'general', abierto = null, borrador = null, sucia = false;
  const plegados = new Set();

  /* ---------- Datos ---------- */
  const mes = () => dia().slice(0, 7);
  const n2 = n => Number(n).toLocaleString('es-VE', { maximumFractionDigits: 3 });
  const paraCampo = n => n === null || n === undefined ? '' : Number(n).toLocaleString('es-VE', { maximumFractionDigits: 4, useGrouping: false });
  const plural = (n, uno, varios) => `${n.toLocaleString('es-VE')} ${n === 1 ? uno : varios}`;
  const suma = (l, f) => cent(l.reduce((s, x) => s + f(x), 0));
  const ficha = (t, id) => datos[t].find(x => x.id === id);
  /* Un repetido apunta al que quedó. */
  const vigente = (t, id) => { let o = ficha(t, id), n = 0; while (o?.fusionado && n++ < 20) o = ficha(t, o.fusionado); return o; };
  const vivos = t => datos[t].filter(x => !x.fusionado);
  const prov = c => vigente('proveedores', c.proveedorId) || { id: 0, nombre: 'Sin proveedor', rif: '' };
  const mat = l => vigente('insumos', l.materialId) || { id: 0, nombre: 'Material', categoria: 'Otro', unidad: '', proveedores: [] };
  const gasto = k => ficha('gastos', k.gastoId) || { nombre: 'Gasto fijo', categoria: 'Otros' };
  const deLinea = l => cent(l.cantidad * l.precio), totalDe = c => suma(c.lineas, deLinea);
  const compras = () => datos.compras.filter(c => !c.anulado), cortes = () => datos.cortes.filter(k => !k.anulado);
  const documento = c => `${c.tipo === 'F' ? 'Factura' : 'Nota'} ${c.numero || 'sin número'}`;
  const recientes = (a, b) => b.fecha.localeCompare(a.fecha) || b.id - a.id;
  const siguiente = t => Math.max(0, ...datos[t].map(x => x.id)) + 1;
  const porNombre = (a, b) => a.nombre.localeCompare(b.nombre, 'es');
  /* Todas las veces que se compró cada material, de la más reciente a la más antigua. */
  let precios = null;
  const historialDe = id => {
    if (!precios) { precios = new Map(); [...compras()].sort(recientes).forEach(c => c.lineas.forEach(l => { const m = mat(l).id; if (!precios.has(m)) precios.set(m, []); precios.get(m).push({ c, l }); })); }
    return precios.get(id) || [];
  };
  const categorias = () => [...new Set(vivos('insumos').map(m => m.categoria))].sort((a, b) => a.localeCompare(b, 'es'));

  /* ---------- Filtros ---------- */
  const nombreMes = p => `${NOMBRES_MES[p.slice(5, 7) - 1]} ${p.slice(0, 4)}`;
  function llenar(id, l, v) { $(id).innerHTML = l.map(([k, t]) => `<option value="${esc(k)}">${esc(t)}</option>`).join(''); $(id).value = l.some(([k]) => k === v) ? v : l[0][0]; }
  function pintarFiltros() {
    const v = $('fPeriodo').value, primera = !$('fPeriodo').options.length, g = vista === 'gastos';
    const con = new Set([mes(), ...compras().map(c => c.fecha.slice(0, 7)), ...cortes().map(k => k.fecha.slice(0, 7))]);
    if (g) { const d = new Date(); for (let i = -11; i < 2; i++) { const x = new Date(d.getFullYear(), d.getMonth() + i, 1); con.add(`${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}`); } }
    const meses = [...con].sort().reverse().map(p => [p, nombreMes(p)]);
    llenar('fPeriodo', g ? meses : [['', 'Todos los meses'], ...meses, ['rango', 'Elegir fechas']], primera || (g && !/^\d/.test(v)) ? mes() : v);
    llenar('fTipo', vista === 'general' ? [['', 'Tipo'], ['compra', 'Compras'], ['F', 'Solo facturas'], ['N', 'Solo notas'], ['gasto', 'Gastos fijos']] : [['', 'Tipo'], ['F', 'Facturas'], ['N', 'Notas']], $('fTipo').value);
    llenar('fEstado', [['', 'Estado'], ['Pendiente', 'Pendiente'], ['Pagado', 'Pagado']], $('fEstado').value);
    llenar('fCategoria', [['', 'Categoría'], ...[...new Set([...categorias(), ...(vista === 'general' ? CATEGORIAS_GASTO : [])])].map(c => [c, c])], $('fCategoria').value);
    const ver = { fPeriodo: vista !== 'materiales', fTipo: ['general', 'documentos', 'resumen'].includes(vista), fEstado: ['general', 'documentos'].includes(vista), fCategoria: !['gastos', 'proveedores'].includes(vista) };
    Object.entries(ver).forEach(([k, si]) => { $(k).hidden = !si; });
    $('fDesde').hidden = $('fHasta').hidden = !(ver.fPeriodo && $('fPeriodo').value === 'rango');
    $('verFiltros').hidden = !(ver.fTipo || ver.fEstado || ver.fCategoria || !$('fDesde').hidden);
    $('buscar').placeholder = BUSCAR[vista]; $('nuevo').textContent = vista === 'gastos' ? 'Nuevo gasto fijo' : 'Nueva compra';
  }
  const enPeriodo = f => { const p = $('fPeriodo').value; return !p || (p === 'rango' ? (!$('fDesde').value || f >= $('fDesde').value) && (!$('fHasta').value || f <= $('fHasta').value) : f.slice(0, 7) === p); };
  const filtro = id => $(id).hidden ? '' : $(id).value;
  const textoDe = c => `${prov(c).nombre} ${c.numero} ${c.lineas.map(l => `${mat(l).nombre} ${l.codigo} ${l.alias}`).join(' ')}`;
  const halla = t => !clave($('buscar').value) || coincide(t, $('buscar').value);
  const comprasVistas = () => compras().filter(c => { const t = filtro('fTipo'), e = filtro('fEstado'), k = filtro('fCategoria'); return enPeriodo(c.fecha) && t !== 'gasto' && (!'FN'.includes(t) || !t || c.tipo === t) && (!e || c.estado === e) && (!k || c.lineas.some(l => mat(l).categoria === k)) && halla(textoDe(c)); }).sort(recientes);
  const cortesVistos = () => cortes().filter(k => { const t = filtro('fTipo'), e = filtro('fEstado'), c = filtro('fCategoria'), g = gasto(k); return enPeriodo(k.fecha) && (!t || t === 'gasto') && (!e || k.estado === e) && (!c || g.categoria === c) && halla(`${g.nombre} ${g.categoria}`); }).sort(recientes);

  /* ---------- Piezas ---------- */
  const kpi = (n, v, nota = '') => `<article class="kpi-t"><span class="et">${n}</span><strong>${v}</strong><small>${nota}</small></article>`;
  const botonEstado = (t, x) => `<button type="button" class="estatus ${x.estado === 'Pagado' ? 'si' : 'no'}" data-pagar="${t}/${x.id}" title="${x.estado === 'Pagado' ? 'Volver a pendiente' : 'Marcar como pagado'}">${x.estado}</button>`;
  const cabecera = (g, l) => `<div class="cabecera ${g}" aria-hidden="true">${l.map(n => `<span>${n}</span>`).join('')}</div>`;
  const lista = (g, cols, filas, nada) => `<section class="tabla">${cabecera(g, cols)}<div id="lista">${tanda(filas).join('') || `<p class="vacio">${nada}</p>`}</div>${verMas(filas)}</section>`;
  const resumenLineas = c => mat(c.lineas[0]).nombre + (c.lineas.length > 1 ? ` y ${c.lineas.length - 1} más` : '');
  const filaCompra = c => pc.matches
    ? `<article class="fila g-general" data-abrir="compras/${c.id}"><span class="fec">${larga(c.fecha)}</span><span><i class="tipo compra">Compra</i></span><button type="button" class="cli" title="${esc(c.lineas.map(l => mat(l).nombre).join(', '))}">${esc(resumenLineas(c))}</button><span class="corta">${esc(prov(c).nombre)}</span><span class="corta">${esc(documento(c))}</span>${botonEstado('compras', c)}<b class="din">${usd(totalDe(c))}</b></article>`
    : `<article class="ficha" data-abrir="compras/${c.id}"><div><button type="button" class="cli">${esc(prov(c).nombre)}</button><b class="din">${usd(totalDe(c))}</b></div><div><span class="esp">${esc(resumenLineas(c))}</span>${botonEstado('compras', c)}</div><div><span class="esp">${larga(c.fecha)} · ${esc(documento(c))}</span></div></article>`;
  const filaCorte = k => { const g = gasto(k); return pc.matches
    ? `<article class="fila g-general" data-abrir="cortes/${k.id}"><span class="fec">${larga(k.fecha)}</span><span><i class="tipo gasto">Gasto</i></span><button type="button" class="cli">${esc(g.nombre)}</button><span class="corta">${esc(g.categoria)}</span><span class="corta">Corte ${larga(k.fecha)}</span>${botonEstado('cortes', k)}<b class="din">${usd(k.monto)}</b></article>`
    : `<article class="ficha" data-abrir="cortes/${k.id}"><div><button type="button" class="cli">${esc(g.nombre)}</button><b class="din">${usd(k.monto)}</b></div><div><span class="esp">Gasto fijo · ${esc(g.categoria)}</span>${botonEstado('cortes', k)}</div><div><span class="esp">Corte ${larga(k.fecha)}</span></div></article>`; };

  /* ---------- Vistas ---------- */
  const PINTAR = {
    general() {
      const c = comprasVistas(), k = cortesVistos(), tc = suma(c, totalDe), tk = suma(k, x => x.monto), debe = l => l.filter(x => x.estado === 'Pendiente');
      const todo = cent(suma(debe(compras()), totalDe) + suma(debe(cortes()), x => x.monto));
      const filas = [...c.map(x => [x, filaCompra]), ...k.map(x => [x, filaCorte])].sort((a, b) => recientes(a[0], b[0]));
      return `<div class="kpis juntas">${kpi('Compras', usd(tc), plural(c.length, 'documento', 'documentos'))}${kpi('Gastos fijos', usd(tk), plural(k.length, 'corte', 'cortes'))}${kpi('Total general', usd(cent(tc + tk)), 'Del período elegido')}${kpi('Pendiente', usd(cent(suma(debe(c), totalDe) + suma(debe(k), x => x.monto))), `De todos los meses: ${usd(todo)}`)}</div>`
        + lista('g-general', ['Fecha', 'Tipo', 'Descripción', 'Proveedor', 'Documento', 'Estado', 'Monto'], filas.map(([x, f]) => f(x)), 'Sin movimientos en este período');
    },
    documentos() {
      const m = new Map(); comprasVistas().forEach(c => { const p = prov(c); if (!m.has(p.id)) m.set(p.id, { p, l: [] }); m.get(p.id).l.push(c); });
      const g = [...m.values()].map(x => ({ ...x, t: suma(x.l, totalDe), d: suma(x.l.filter(c => c.estado === 'Pendiente'), totalDe) })).sort((a, b) => b.t - a.t);
      return `<div class="zona">${g.map(({ p, l, t, d }) => `<details class="grupo-p" data-grupo="${p.id}"${plegados.has(p.id) ? ' open' : ''}><summary><span class="esp"><b>${esc(p.nombre)}</b><small>${plural(l.length, 'documento', 'documentos')}${d ? ` · <em>Debes ${usd(d)}</em>` : ''}</small></span><b class="din">${usd(t)}</b></summary>${l.map(c => `<div class="doc" data-abrir="compras/${c.id}"><button type="button" class="cli">${esc(documento(c))}</button><span class="esp">${larga(c.fecha)} · ${esc(resumenLineas(c))}</span>${botonEstado('compras', c)}<b class="din">${usd(totalDe(c))}</b></div>`).join('')}</details>`).join('') || '<p class="vacio">Sin facturas ni notas en este período</p>'}</div>`;
    },
    materiales() {
      const k = filtro('fCategoria'), l = vivos('insumos').map(m => ({ m, refs: refsDe(m), h: historialDe(m.id) })).filter(({ m, refs }) => (!k || m.categoria === k) && halla(`${m.nombre} ${m.categoria} ${m.unidad} ${m.codigo} ${refs.map(r => `${r.p.nombre} ${r.codigo} ${r.alias}`).join(' ')}`))
        .sort((a, b) => b.m.activo - a.m.activo || b.m.favorito - a.m.favorito || a.m.categoria.localeCompare(b.m.categoria, 'es') || porNombre(a.m, b.m));
      return lista('g-material', ['Material', 'Categoría', 'Unidad', 'Proveedor y código', 'Último precio', 'Existencia'], l.map(({ m, refs, h }) => {
        const u = h[0], est = m.stock === null ? '' : n2(m.stock), nom = `${m.favorito ? '<i class="fav" title="Favorito">★</i> ' : ''}${esc(m.nombre)}${m.activo ? '' : ' <i class="marca-i">Inactivo</i>'}`, rs = refs.slice(0, 2).map(r => `<span class="corta"><b>${esc(r.p.nombre)}</b>${r.alias || r.codigo ? ` · ${esc([r.alias, r.codigo].filter(Boolean).join(' · '))}` : ''}</span>`).join('') + (refs.length > 2 ? `<span class="corta">y ${refs.length - 2} más</span>` : '');
        return pc.matches ? `<article class="fila g-material" data-abrir="insumos/${m.id}"><button type="button" class="cli">${nom}</button><span class="corta">${esc(m.categoria)}</span><span class="corta">${esc(m.unidad)}</span><span class="refs">${rs || '<span class="corta">Sin proveedor</span>'}</span><span class="din">${u ? `<b>${usd(u.l.precio)}</b>${cambioPrecio(h)}` : '—'}</span><span class="din">${est || '—'}</span></article>`
          : `<article class="ficha" data-abrir="insumos/${m.id}"><div><button type="button" class="cli">${nom}</button><b class="din">${u ? usd(u.l.precio) : ''}</b></div><div><span class="esp">${esc(m.categoria)} · ${esc(m.unidad)}${est ? ` · Hay ${est}` : ''}</span>${cambioPrecio(h)}</div>${refs.length ? `<div><span class="esp">${esc(refs.map(r => r.p.nombre).join(', '))}</span></div>` : ''}</article>`;
      }), 'Sin materiales con esa búsqueda');
    },
    proveedores() {
      const l = vivos('proveedores').filter(p => halla(`${p.nombre} ${p.rif} ${p.telefono} ${p.contacto} ${p.correo} ${p.direccion} ${p.nota}`)).map(p => { const c = compras().filter(x => prov(x).id === p.id), d = c.filter(x => enPeriodo(x.fecha)); return { p, n: d.length, t: suma(d, totalDe), debe: suma(c.filter(x => x.estado === 'Pendiente'), totalDe) }; }).sort((a, b) => b.p.activo - a.p.activo || b.t - a.t || porNombre(a.p, b.p)), max = Math.max(1, ...l.map(x => x.t));
      return lista('g-proveedor', ['Proveedor', 'Contacto', 'Compras del período', 'Total', 'Debes'], l.map(({ p, n, t, debe }) => {
        const con = [p.contacto, p.telefono, p.correo].filter(Boolean).join(' · ') || 'Sin teléfono ni correo', via = `<i class="via"><i style="width:${t ? Math.max(2, t / max * 100) : 0}%"></i></i>`, nom = `${esc(p.nombre)}${p.activo ? '' : ' <i class="marca-i">Inactivo</i>'}`;
        return pc.matches ? `<article class="fila g-proveedor" data-abrir="proveedores/${p.id}"><span class="quien"><button type="button" class="cli">${nom}</button><small>${esc(p.rif || 'Sin RIF')}</small></span><span class="corta">${esc(con)}</span><span class="barra-p">${via}<small>${plural(n, 'documento', 'documentos')}</small></span><b class="din">${usd(t)}</b><span class="din">${debe ? `<b class="rojo-t">${usd(debe)}</b>` : '—'}</span></article>`
          : `<article class="ficha" data-abrir="proveedores/${p.id}"><div><button type="button" class="cli">${nom}</button><b class="din">${usd(t)}</b></div><div><span class="esp">${esc(p.rif || 'Sin RIF')} · ${plural(n, 'documento', 'documentos')}</span>${debe ? `<b class="rojo-t">Debes ${usd(debe)}</b>` : ''}</div><div>${via}</div></article>`;
      }), 'Sin proveedores con esa búsqueda');
    },
    gastos() {
      const p = $('fPeriodo').value, k = cortes().filter(x => x.fecha.slice(0, 7) === p).sort((a, b) => a.fecha.localeCompare(b.fecha) || a.id - b.id), t = suma(k, x => x.monto), pag = suma(k.filter(x => x.estado === 'Pagado'), x => x.monto);
      const g = datos.gastos.filter(x => halla(`${x.nombre} ${x.categoria}`)).sort((a, b) => b.activo - a.activo || porNombre(a, b)), faltan = faltantes(p), vistos = k.filter(x => halla(`${gasto(x).nombre} ${gasto(x).categoria}`));
      return `<div class="kpis juntas">${kpi('Total del mes', usd(t), nombreMes(p))}${kpi('Pagado', usd(pag))}${kpi('Pendiente', usd(cent(t - pag)))}${kpi('Cortes agregados', k.length, faltan.length ? `Faltan ${faltan.length}` : 'Completo')}</div>
      <div class="zona"><section class="tarj"><div class="con-boton"><div><h2>Gastos guardados</h2><p class="sub">Toca una fecha para agregar ese corte al mes.</p></div>${faltan.length ? `<button type="button" class="btn" data-faltan>Agregar los ${faltan.length} que faltan · ${usd(suma(faltan, ([x]) => x.monto))}</button>` : ''}</div>
        <div class="gastos">${g.map(x => `<article class="gasto${x.activo ? '' : ' apagado'}"><div class="g-dat"><button type="button" class="cli" data-abrir="gastos/${x.id}">${esc(x.nombre)}</button><small>${esc(x.categoria)} · ${x.activo ? descripcion(x) : 'Desactivado'}</small></div><b class="din">${usd(x.monto)}<small>por corte</small></b><div class="fechas">${x.activo ? fechasDe(x, p).map(f => { const n = k.filter(y => y.gastoId === x.id && y.fecha === f).length; return `<button type="button" class="fecha${n ? ' ya' : ''}" data-corte="${x.id}/${f}" aria-label="${n ? 'Agregado' : 'Agregar'} ${esc(x.nombre)}, ${larga(f)}">${n ? '✓' : '+'} ${larga(f)}${n > 1 ? ` (${n})` : ''}</button>`; }).join('') : ''}</div></article>`).join('') || '<p class="nada">Todavía no hay gastos guardados</p>'}</div></section>
      <section class="tarj"><h2>Agregados en ${nombreMes(p).toLowerCase()}</h2><div class="gastos">${vistos.map(x => { const o = gasto(x); return `<article class="gasto dos-l" data-abrir="cortes/${x.id}"><div class="g-dat"><button type="button" class="cli">${esc(o.nombre)}</button><small>Corte ${larga(x.fecha)}</small></div><b class="din">${usd(x.monto)}</b>${botonEstado('cortes', x)}</article>`; }).join('') || '<p class="nada">Todavía no has agregado cortes a este mes</p>'}</div></section></div>`;
    },
    resumen() {
      const k = filtro('fCategoria'), ls = comprasVistas().flatMap(c => c.lineas.map(l => ({ c, l, m: mat(l) }))).filter(x => (!k || x.m.categoria === k) && (halla(`${x.m.nombre} ${x.l.codigo} ${x.l.alias}`) || halla(`${prov(x.c).nombre} ${x.c.numero}`))), v = x => deLinea(x.l), t = suma(ls, v);
      const fijos = suma($('buscar').value.trim() || k || filtro('fTipo') ? [] : cortes().filter(x => enPeriodo(x.fecha)), x => x.monto), tinta = suma(ls.filter(x => esTinta(x.m)), v), sus = suma(ls.filter(x => esSustrato(x.m)), v);
      const agrupa = f => { const m = new Map(); ls.forEach(x => m.set(f(x), cent((m.get(f(x)) || 0) + v(x)))); return [...m].sort((a, b) => b[1] - a[1]); };
      const barras = l => { const max = Math.max(1, ...l.map(x => x[1])), s = suma(l, x => x[1]); return `<ul class="barras">${l.map(([n, x]) => `<li><span>${esc(n)}</span><b>${usd(x)}<small>${s ? Math.round(x / s * 100) : 0}%</small></b><i class="via"><i style="width:${x ? Math.max(1.5, x / max * 100) : 0}%"></i></i></li>`).join('') || '<li class="nada">Sin datos en este período</li>'}</ul>`; };
      const sube = subidas();
      return `<div class="kpis juntas">${kpi('Compras de materiales', usd(t), plural(ls.length, 'línea', 'líneas'))}${kpi('Gastos fijos', usd(fijos))}${kpi('Total general', usd(cent(t + fijos)))}${kpi('Tinta', usd(tinta), t ? `${Math.round(tinta / t * 100)}% de las compras` : '')}</div>
      <div class="zona"><div class="par"><section class="tarj"><h2>En qué se va</h2><p class="sub">Compras y gastos del período elegido.</p>${barras([['Tinta', tinta], ['Sustratos', sus], ['Otros materiales', Math.max(0, cent(t - tinta - sus))], ['Gastos fijos', fijos]])}</section><section class="tarj"><h2>Por categoría</h2><p class="sub">Solo materiales.</p>${barras(agrupa(x => x.m.categoria).slice(0, 10))}</section></div>
      <div class="par"><section class="tarj"><h2>Por proveedor</h2><p class="sub">A quién le compras más.</p>${barras(agrupa(x => prov(x.c).nombre).slice(0, 10))}</section><section class="tarj"><h2>Precios que subieron</h2><p class="sub">Última compra comparada con la anterior, de todos los meses.</p><ul class="barras">${sube.map(({ m, a, u, p }) => `<li><button type="button" class="cli" data-abrir="insumos/${m.id}">${esc(m.nombre)}</button><b class="rojo-t">+${p}%</b><small>${usd(a.l.precio)} → ${usd(u.l.precio)} · ${larga(u.c.fecha)}</small></li>`).join('') || '<li class="nada">Ningún precio subió</li>'}</ul></section></div></div>`;
    }
  };
  /* Igual que en Comanda: tinta es la que se compra por litro; sustrato, lo que se imprime. */
  const esTinta = m => /^tintas?$/.test(clave(m.categoria)) && /litro|pote/.test(clave(m.unidad));
  const esSustrato = m => !esTinta(m) && (/rollo|metro/.test(clave(m.unidad)) || /vinil|canvas|pet|lona|papel|pvc|acrilico|lamina|pelicula/.test(clave(`${m.categoria} ${m.nombre}`)));
  const variacion = h => h.length > 1 && h[1].l.precio > 0 ? Math.round((h[0].l.precio / h[1].l.precio - 1) * 100) : 0;
  const cambioPrecio = h => { const p = variacion(h); return p ? `<small class="${p > 0 ? 'rojo-t' : 'verde-t'}">${p > 0 ? '▲' : '▼'} ${Math.abs(p)}%</small>` : ''; };
  const subidas = () => vivos('insumos').map(m => { const h = historialDe(m.id); return { m, u: h[0], a: h[1], p: variacion(h) }; }).filter(x => x.p > 0).sort((a, b) => recientes(a.u.c, b.u.c)).slice(0, 8);
  /* Con qué código y nombre vende cada proveedor este material. */
  const refsDe = m => { const v = new Map(); m.proveedores.forEach(r => { const p = vigente('proveedores', r.proveedorId); if (p && !v.has(p.id)) v.set(p.id, { ...r, p }); }); return [...v.values()].sort((a, b) => porNombre(a.p, b.p)); };
  const descripcion = g => g.frecuencia === 'Quincenal' ? `Días ${g.dia} y ${g.dia2}` : g.frecuencia === 'Viernes' ? 'Todos los viernes' : `Día ${g.dia} de cada mes`;
  function fechasDe(g, p) {
    const [a, m] = p.split('-').map(Number), ult = new Date(a, m, 0).getDate(), f = d => `${p}-${String(Math.min(d, ult)).padStart(2, '0')}`;
    if (g.frecuencia === 'Viernes') return Array.from({ length: ult }, (_, i) => i + 1).filter(d => new Date(a, m - 1, d).getDay() === 5).map(f);
    return [...new Set(g.frecuencia === 'Quincenal' ? [f(g.dia), f(g.dia2)] : [f(g.dia)])].sort();
  }
  const faltantes = p => { const ya = new Set(cortes().map(k => `${k.gastoId}/${k.fecha}`)); return datos.gastos.filter(g => g.activo).flatMap(g => fechasDe(g, p).filter(f => !ya.has(`${g.id}/${f}`)).map(f => [g, f])); };
  function crearCorte(g, fecha) { const k = { id: siguiente('cortes'), gastoId: g.id, fecha, monto: g.monto, estado: 'Pendiente', pagado: '', nota: '', emite: rol, creado: Date.now(), historial: [] }; datos.cortes.push(k); anotar(k, 'Agregó el corte'); }

  function pintar() {
    const puede = !!yo().compras;
    $('sinAcceso').hidden = puede; $('contenido').hidden = !puede;
    if (!puede) { $('caja').innerHTML = ''; return; }
    precios = null; pintarFiltros();
    $('filtros').innerHTML = Object.entries(VISTAS).map(([k, n]) => `<button type="button" data-vista="${k}" aria-pressed="${k === vista}">${n}</button>`).join('');
    $('caja').innerHTML = PINTAR[vista]();
  }
  const guardarYa = t => { guardar(); pintar(); if (t) toast(t); };

  /* ---------- Pagado o pendiente ---------- */
  function cambiarPago(t, id) {
    const x = ficha(t, id), pagar = x.estado !== 'Pagado', que = t === 'compras' ? `${documento(x)} de ${prov(x).nombre}` : `${gasto(x).nombre}, corte ${larga(x.fecha)}`;
    if (!pagar && !confirm(`¿Volver a poner como pendiente ${que}?`)) return false;
    x.estado = pagar ? 'Pagado' : 'Pendiente'; x.pagado = pagar ? dia() : ''; anotar(x, pagar ? 'Marcó como pagado' : 'Volvió a pendiente');
    guardarYa(pagar ? '✓ Marcado como pagado' : 'Quedó como pendiente'); return true;
  }

  /* ---------- Fichas ---------- */
  const dato = (n, v) => v ? `<div><dt>${n}</dt><dd>${esc(v)}</dd></div>` : '';
  const historia = x => x.historial.length ? `<details><summary>Historial</summary><ul class="hist">${x.historial.map(h => `<li>${esc(h.texto)} <time>${nombreDe(h.rol)}, ${hora(h.hora)}</time></li>`).join('')}</ul></details>` : '';
  const pestanas = (l, v) => `<nav class="filtros">${l.map(([k, n]) => `<button type="button" data-ac="pestana" data-v="${k}" aria-pressed="${k === v}">${n}</button>`).join('')}</nav>`;
  const enlaceDoc = (c, der) => `<li><button type="button" class="cli" data-abrir="compras/${c.id}">${esc(documento(c))}</button><b>${der}</b>`;
  const ABRIR = {
    compras(c) {
      mostrar(esc(documento(c)), `<dl>${dato('Proveedor', prov(c).nombre)}${dato('RIF', prov(c).rif)}${dato('Fecha', larga(c.fecha))}${dato('Estado', c.anulado ? 'Anulada' : c.estado)}${dato('Pagado el', c.pagado && larga(c.pagado))}${dato('La registró', c.emite && (GENTE[c.emite]?.nombre || c.emite))}${dato('Nota', c.nota)}</dl>
        <section><h3>Materiales</h3><ul class="lineas-v">${c.lineas.map(l => `<li><span><b>${esc(mat(l).nombre)}</b><small>${n2(l.cantidad)} ${esc(l.unidad || mat(l).unidad)} × ${usd(l.precio)}${l.alias || l.codigo ? ` · ${esc([l.alias, l.codigo].filter(Boolean).join(' · '))}` : ''}</small></span><b class="din">${usd(deLinea(l))}</b></li>`).join('')}<li class="tot"><span>Total</span><b class="din">${usd(totalDe(c))}</b></li></ul></section>${historia(c)}`,
        c.anulado ? '' : `<button type="button" class="btn" data-ac="anular">Anular</button><button type="button" class="btn" data-ac="editar">Editar</button><button type="button" class="btn principal" data-ac="pagar">${c.estado === 'Pagado' ? 'Volver a pendiente' : 'Marcar pagado'}</button>`);
    },
    cortes(k) {
      const g = gasto(k);
      mostrar(esc(g.nombre), `<dl>${dato('Categoría', g.categoria)}${dato('Corte', larga(k.fecha))}${dato('Estado', k.anulado ? 'Quitado' : k.estado)}${dato('Pagado el', k.pagado && larga(k.pagado))}</dl>${k.anulado ? '' : `<div class="dos">${campo('Monto de este corte ($)', `<input id="kMonto" inputmode="decimal" autocomplete="off" value="${paraCampo(k.monto)}">`)}${campo('Nota (opcional)', `<input id="kNota" maxlength="200" autocomplete="off" value="${esc(k.nota)}">`)}</div><p id="err" class="error" role="alert"></p>`}${historia(k)}`,
        k.anulado ? '' : `<button type="button" class="btn" data-ac="anular">Quitar</button><button type="button" class="btn" data-ac="pagar">${k.estado === 'Pagado' ? 'Volver a pendiente' : 'Marcar pagado'}</button><button type="button" class="btn principal" data-ac="corte">Guardar</button>`);
    },
    gastos(g) {
      const x = g || { nombre: '', categoria: 'Alquiler', monto: null, frecuencia: 'Mensual', dia: 1, dia2: 30, nota: '', activo: true, historial: [] };
      mostrar(g ? esc(g.nombre) : 'Nuevo gasto fijo', `<div class="dos">${campo('Nombre', `<input id="xNombre" maxlength="80" autocomplete="off" placeholder="Ej.: Internet" value="${esc(x.nombre)}">`)}${campo('Categoría', `<select id="xCategoria">${opciones([...new Set([...CATEGORIAS_GASTO, x.categoria])], x.categoria)}</select>`)}${campo('Monto por corte ($)', `<input id="xMonto" inputmode="decimal" autocomplete="off" value="${paraCampo(x.monto)}">`)}
        ${campo('Frecuencia', `<select id="xFrecuencia">${Object.entries(FRECUENCIAS).map(([k, n]) => `<option value="${k}"${k === x.frecuencia ? ' selected' : ''}>${n}</option>`).join('')}</select>`)}<div id="cajaD1">${campo('Día de corte', `<input id="xDia" inputmode="numeric" maxlength="2" value="${x.dia}">`)}</div><div id="cajaD2">${campo('Segundo corte', `<input id="xDia2" inputmode="numeric" maxlength="2" value="${x.dia2 || 30}">`)}</div>${campo('Nota (opcional)', `<input id="xNota" maxlength="200" autocomplete="off" value="${esc(x.nota)}">`)}</div>
        ${g ? '<p class="nota">Si cambias el monto, los cortes ya agregados conservan el suyo.</p>' : ''}<p id="err" class="error" role="alert"></p>${historia(x)}`,
        `${g ? `<button type="button" class="btn" data-ac="activo">${g.activo ? 'Desactivar' : 'Activar'}</button>` : ''}<button type="button" class="btn principal" data-ac="gasto">Guardar</button>`);
      verFrecuencia();
    },
    insumos(m, v = 'precios') {
      const h = historialDe(m.id), pr = h.map(x => x.l.precio), cant = h.reduce((s, x) => s + x.l.cantidad, 0), val = suma(h, x => deLinea(x.l)), refs = refsDe(m);
      mostrar(esc(m.nombre), pestanas([['precios', 'Precios'], ['datos', 'Datos']], v) + (v === 'precios' ? `<dl class="cuatro">${[['Último', pr[0]], ['Más bajo', Math.min(...pr)], ['Más alto', Math.max(...pr)], ['Promedio', cant ? val / cant : 0]].map(([n, x]) => `<div><dt>${n}</dt><dd>${h.length ? usd(x) : '—'}</dd></div>`).join('')}</dl>
        ${h.length ? `<p class="nota">Compraste ${n2(cant)} ${esc(m.unidad)} por ${usd(val)} en ${plural(h.length, 'vez', 'veces')}.</p><ul class="lineas-v docs">${h.slice(0, 100).map(({ c, l }) => `${enlaceDoc(c, usd(l.precio))}<small>${larga(c.fecha)} · ${esc(prov(c).nombre)} · ${n2(l.cantidad)} ${esc(l.unidad || m.unidad)}</small></li>`).join('')}</ul>` : '<p class="vacio">Todavía no tiene compras.</p>'}`
        : `<div class="dos">${campo('Nombre', `<input id="xNombre" maxlength="80" autocomplete="off" value="${esc(m.nombre)}">`)}${campo('Categoría', `<input id="xCategoria" list="lCat" maxlength="60" autocomplete="off" value="${esc(m.categoria)}">`)}${campo('Unidad', `<input id="xUnidad" list="lUni" maxlength="30" autocomplete="off" value="${esc(m.unidad)}">`)}${campo('Código propio (opcional)', `<input id="xCodigo" maxlength="40" autocomplete="off" value="${esc(m.codigo)}">`)}${campo('Existencia contada', `<input id="xStock" inputmode="decimal" autocomplete="off" value="${paraCampo(m.stock)}">`)}</div>${listas()}
        ${m.stockFecha ? `<p class="nota">Contado el ${larga(m.stockFecha)}. Se anota a mano: las compras no lo cambian.</p>` : '<p class="nota">La existencia se anota a mano: las compras no la cambian.</p>'}
        <label class="llave-f"><input type="checkbox" id="xFavorito"${m.favorito ? ' checked' : ''}> Favorito: sale primero al buscar</label>
        ${refs.length ? `<section><h3>Cómo lo llama cada proveedor</h3>${refs.map(r => `<div class="ref" data-ref="${r.p.id}"><b>${esc(r.p.nombre)}</b><div class="dos">${campo('Nombre', `<input data-r="alias" maxlength="80" autocomplete="off" value="${esc(r.alias)}">`)}${campo('Código', `<input data-r="codigo" maxlength="40" autocomplete="off" value="${esc(r.codigo)}">`)}</div></div>`).join('')}</section>` : ''}<p id="err" class="error" role="alert"></p>${union('insumos', m)}${historia(m)}`),
        v === 'datos' ? `<button type="button" class="btn" data-ac="activo">${m.activo ? 'Desactivar' : 'Activar'}</button><button type="button" class="btn principal" data-ac="insumo">Guardar</button>` : '');
    },
    proveedores(p, v = 'compras') {
      const c = compras().filter(x => prov(x).id === p.id).sort(recientes), d = suma(c.filter(x => x.estado === 'Pendiente'), totalDe);
      mostrar(esc(p.nombre), pestanas([['compras', 'Compras'], ['datos', 'Datos']], v) + (v === 'compras' ? `<dl class="cuatro"><div><dt>Comprado</dt><dd>${usd(suma(c, totalDe))}</dd></div><div><dt>Debes</dt><dd${d ? ' class="rojo-t"' : ''}>${usd(d)}</dd></div><div><dt>Documentos</dt><dd>${c.length}</dd></div></dl>
        ${c.length ? `<ul class="lineas-v docs">${c.slice(0, 200).map(x => `${enlaceDoc(x, usd(totalDe(x)))}<small>${larga(x.fecha)} · ${esc(resumenLineas(x))}${x.estado === 'Pendiente' ? ' · <em>Pendiente</em>' : ''}</small></li>`).join('')}</ul>` : '<p class="vacio">Todavía no tiene compras.</p>'}`
        : `<div class="dos">${[['Nombre', 'nombre', 80], ['RIF o cédula', 'rif', 20], ['Teléfono', 'telefono', 40], ['Correo', 'correo', 80], ['Persona de contacto', 'contacto', 60], ['Dirección', 'direccion', 200], ['Nota', 'nota', 200]].map(([n, k, x]) => campo(n, `<input data-p="${k}" maxlength="${x}" autocomplete="off" value="${esc(p[k])}">`)).join('')}</div><p id="err" class="error" role="alert"></p>${union('proveedores', p)}${historia(p)}`),
        v === 'datos' ? `<button type="button" class="btn" data-ac="activo">${p.activo ? 'Desactivar' : 'Activar'}</button><button type="button" class="btn principal" data-ac="proveedor">Guardar</button>` : '');
    }
  };
  const listas = () => `<datalist id="lCat">${categorias().map(c => `<option value="${esc(c)}"></option>`).join('')}</datalist><datalist id="lUni">${[...new Set(vivos('insumos').map(m => m.unidad))].sort().map(c => `<option value="${esc(c)}"></option>`).join('')}</datalist>`;
  function verFrecuencia() { const f = $('xFrecuencia').value; $('cajaD1').hidden = f === 'Viernes'; $('cajaD2').hidden = f !== 'Quincenal'; }
  /* Unir repetidos: el otro pasa a apuntar a este. Las compras no se tocan y se puede separar. */
  const union = (t, o) => !yo().fusionar ? '' : `<details class="paso plegado"><summary>Unir un repetido a este</summary><div class="linea">${campo('El repetido', `<select id="uOtro"><option value="">Elegir…</option>${vivos(t).filter(x => x.id !== o.id).sort(porNombre).map(x => `<option value="${x.id}">${esc(x.nombre)}</option>`).join('')}</select>`)}<button type="button" class="btn" data-ac="unir">Unir</button></div><p class="nota">Sus compras pasan a ${esc(o.nombre)}. Se puede deshacer.</p></details>
    ${datos[t].filter(x => x.fusionado === o.id).map(x => `<div class="unido"><span>Incluye a <b>${esc(x.nombre)}</b></span><button type="button" class="btn" data-ac="separar" data-id="${x.id}">Separar</button></div>`).join('')}`;
  function abrir(ruta, v) { const [t, id] = ruta.split('/'), o = ficha(t, Number(id)); if (!o) return; abierto = { t, id: o.id }; ancha(false); ABRIR[t](o, v); }
  const ancha = si => $('hoja').classList.toggle('ancha', si);

  /* ---------- Nueva compra ---------- */
  const lineaVacia = m => ({ materialId: m.id, nombre: m.nombre, nuevo: false, categoria: m.categoria, unidad: m.unidad, codigo: '', alias: '', cantidad: '1', precio: '' });
  function nuevaCompra(c) {
    borrador = c ? { id: c.id, prov: prov(c).nombre, rif: prov(c).rif, tipo: c.tipo, numero: c.numero, fecha: c.fecha, estado: c.estado, nota: c.nota, lineas: c.lineas.map(l => { const m = mat(l); return { ...lineaVacia(m), unidad: l.unidad || m.unidad, codigo: l.codigo, alias: l.alias, cantidad: paraCampo(l.cantidad), precio: paraCampo(l.precio) }; }) }
      : { id: null, prov: '', rif: '', tipo: 'N', numero: '', fecha: dia(), estado: 'Pagado', nota: '', lineas: [] };
    abierto = { t: 'nueva', id: borrador.id }; sucia = false; ancha(true);
    const b = borrador, seg = (n, k, l) => `<div class="campo"><span>${n}</span><div class="seg" role="group" aria-label="${n}">${l.map(([v, t]) => `<button type="button" data-ac="seg" data-k="${k}" data-v="${v}" aria-pressed="${b[k] === v}">${t}</button>`).join('')}</div></div>`;
    mostrar(c ? `Editar ${esc(documento(c)).toLowerCase()}` : 'Nueva compra', `<section class="dos tres"><div class="combo">${campo('Proveedor', `<input id="nProv" maxlength="80" autocomplete="off" placeholder="Buscar o escribir uno nuevo" value="${esc(b.prov)}">`)}<div id="sProv" class="sug"></div></div>
      ${seg('Documento', 'tipo', [['N', 'Nota'], ['F', 'Factura']])}${seg('Estado', 'estado', [['Pagado', 'Pagado'], ['Pendiente', 'Pendiente']])}
      <label class="campo"><span id="tNumero"></span><input id="nNumero" maxlength="40" autocomplete="off" value="${esc(b.numero)}"></label><label class="campo"><span id="tRif"></span><input id="nRif" maxlength="20" autocomplete="off" placeholder="J-00000000-0" value="${esc(b.rif)}"></label>${campo('Fecha', `<input id="nFecha" type="date" max="${dia()}" value="${b.fecha}">`)}</section>
      <section><h3>Materiales</h3><div id="lineas"></div><div class="combo"><input id="nMat" type="search" autocomplete="off" maxlength="80" aria-label="Buscar material" placeholder="Añadir material: tinta, vinil, código…"><div id="sMat" class="sug"></div></div></section>
      ${campo('Nota (opcional)', `<input id="nNota" maxlength="200" autocomplete="off" value="${esc(b.nota)}">`)}${listas()}<p id="err" class="error" role="alert"></p>`,
      `<div class="total-c"><small>Total</small><b id="nTotal"></b></div><button type="button" class="btn principal" data-ac="compra">${c ? 'Guardar cambios' : 'Guardar compra'}</button>`);
    verTipo(); pintarLineas(); if (!c) $('nProv').focus();
  }
  const provBorrador = () => { const k = clave($('nProv').value), p = k && datos.proveedores.find(x => clave(x.nombre) === k); return p ? vigente('proveedores', p.id) : null; };
  function verTipo() { const f = borrador.tipo === 'F'; $('tNumero').textContent = f ? 'Número de la factura' : 'Número (opcional)'; $('tRif').textContent = f ? 'RIF o cédula' : 'RIF o cédula (opcional)'; }
  const valorLinea = l => { const c = num(l.cantidad), p = num(l.precio); return c > 0 && p >= 0 ? cent(c * p) : 0; };
  const verTotal = () => { $('nTotal').textContent = usd(suma(borrador.lineas, valorLinea)); };
  /* El precio anterior queda a la vista, y se avisa si el nuevo es muy distinto: así se atrapa un cero de más. */
  function pista(l) {
    const h = l.nuevo ? [] : historialDe(l.materialId).filter(x => x.c.id !== borrador.id), p = provBorrador(), u = (p && h.find(x => prov(x.c).id === p.id)) || h[0]; if (!u) return l.nuevo ? 'Material nuevo' : 'Primera compra';
    const v = num(l.precio), d = u.l.precio > 0 && v > 0 ? Math.round((v / u.l.precio - 1) * 100) : 0;
    return `Antes ${usd(u.l.precio)}, ${larga(u.c.fecha)}${d ? ` · <b class="${Math.abs(d) >= 40 ? 'rojo-t' : ''}">${d > 0 ? '+' : ''}${d}%${Math.abs(d) >= 40 ? ', revisa el precio' : ''}</b>` : ''}`;
  }
  function pintarLineas() {
    $('lineas').innerHTML = borrador.lineas.map((l, i) => { const c = (k, n, mas = '') => campo(n, `<input data-l="${k}" value="${esc(l[k])}" autocomplete="off" ${mas}>`); return `<article class="linea-c" data-i="${i}"><div class="lc-n"><span><b>${esc(l.nombre)}</b><small class="pista">${pista(l)}</small></span><button type="button" class="cerrar" data-ac="quitar" aria-label="Quitar ${esc(l.nombre)}">×</button></div>
      ${l.nuevo ? `<div class="dos tres">${c('nombre', 'Nombre', 'maxlength="80"')}${c('categoria', 'Categoría', 'maxlength="60" list="lCat"')}${c('unidad', 'Unidad', 'maxlength="30" list="lUni"')}</div>` : ''}
      <div class="lc-d">${c('cantidad', `Cantidad${l.nuevo ? '' : ` (${esc(l.unidad)})`}`, 'inputmode="decimal"')}${c('precio', 'Precio unitario ($)', 'inputmode="decimal"')}<div class="lc-t"><small>Total</small><b>${usd(valorLinea(l))}</b></div></div>
      <details${l.nuevo ? ' open' : ''}><summary>Cómo lo llama el proveedor</summary><div class="dos">${c('alias', 'Nombre', 'maxlength="80"')}${c('codigo', 'Código', 'maxlength="40"')}</div></details></article>`; }).join('') || '<p class="nota sin-l">Busca abajo cada material que compraste.</p>';
    verTotal();
  }
  function sugerirProv() {
    const v = $('nProv').value, l = clave(v) ? vivos('proveedores').filter(p => p.activo && clave(p.nombre) !== clave(v) && coincide(`${p.nombre} ${p.rif}`, v)).sort(primeroLosQueEmpiezan(v, p => p.nombre)).slice(0, 6) : [];
    $('sProv').innerHTML = l.map(p => `<button type="button" data-prov="${p.id}">${esc(p.nombre)}</button>`).join('');
  }
  const textoMat = m => `${m.nombre} ${m.codigo} ${m.categoria} ${m.proveedores.map(r => `${r.codigo} ${r.alias}`).join(' ')}`;
  /* El mismo material puede llegar con el nombre o el código del proveedor. */
  const exacto = v => { const k = clave(v), m = k && (datos.insumos.find(x => clave(x.nombre) === k) || datos.insumos.find(x => clave(x.codigo) === k || x.proveedores.some(r => clave(r.codigo) === k || clave(r.alias) === k))); return m ? vigente('insumos', m.id) : null; };
  function sugerirMat() {
    const v = $('nMat').value, l = clave(v) ? vivos('insumos').filter(m => m.activo && coincide(textoMat(m), v)).sort((a, b) => b.favorito - a.favorito || primeroLosQueEmpiezan(v, m => m.nombre)(a, b)).slice(0, 8) : [];
    $('sMat').innerHTML = l.map(m => { const u = historialDe(m.id)[0]; return `<button type="button" data-mat="${m.id}">${m.favorito ? '★ ' : ''}${esc(m.nombre)}<small>${u ? usd(u.l.precio) : 'Sin compras'} · ${esc(m.unidad)}</small></button>`; }).join('') + (clave(v) && !exacto(v) ? `<button type="button" data-mat="nuevo">+ Crear “${esc(v.trim())}”</button>` : '');
  }
  function ponerMaterial(id) {
    const v = $('nMat').value.trim();
    if (id === 'nuevo') borrador.lineas.push({ ...lineaVacia({ id: null, nombre: v, categoria: '', unidad: 'Und' }), nuevo: true, alias: v });
    else {
      const m = ficha('insumos', Number(id)), p = provBorrador(), r = p && refsDe(m).find(x => x.p.id === p.id), h = historialDe(m.id), u = (p && h.find(x => prov(x.c).id === p.id)) || h[0];
      borrador.lineas.push({ ...lineaVacia(m), codigo: r?.codigo || '', alias: r?.alias || '', precio: u ? paraCampo(u.l.precio) : '' });
    }
    sucia = true; $('nMat').value = ''; $('sMat').innerHTML = ''; pintarLineas();
    const ult = $('lineas').lastElementChild, i = ult.querySelector(id === 'nuevo' ? '[data-l=categoria]' : '[data-l=cantidad]'); i.focus(); i.select(); ult.scrollIntoView({ block: 'nearest' });
  }
  function guardarCompra() {
    const b = borrador, nombre = $('nProv').value.trim().replace(/\s+/g, ' '), rif = $('nRif').value.trim().toUpperCase(), numero = $('nNumero').value.trim(), fecha = $('nFecha').value, nota = $('nNota').value.trim(), f = b.tipo === 'F';
    if (!clave(nombre)) return error('Escribe el proveedor.');
    if (!fecha || fecha > dia()) return error('Revisa la fecha: no puede ser futura.');
    if (f && !clave(numero)) return error('La factura necesita su número.');
    if (f && clave(rif).length < 5) return error('La factura necesita el RIF o la cédula del proveedor.');
    if (!b.lineas.length) return error('Añade al menos un material.');
    let p = provBorrador(); const dueno = clave(rif) && vivos('proveedores').find(x => clave(x.rif) === clave(rif));
    if (dueno && dueno !== p) return error(`Ese RIF ya es de ${dueno.nombre}.`);
    if (p && clave(numero)) { const r = compras().find(x => x.id !== b.id && prov(x).id === p.id && x.tipo === b.tipo && clave(x.numero) === clave(numero)); if (r) return error(`${documento(r)} ya está registrada para ${p.nombre}, el ${larga(r.fecha)}.`); }
    const nuevos = new Map();
    for (const l of b.lineas) {
      const n = l.nombre.trim();
      if (!clave(n)) return error('Escribe el nombre del material nuevo.');
      if (!(num(l.cantidad) > 0)) return error(`Revisa la cantidad de ${n}: debe ser mayor que cero.`);
      if (!(num(l.precio) >= 0)) return error(`Escribe el precio de ${n}.`);
    }
    if (!suma(b.lineas, valorLinea) && !confirm('El total es cero. ¿Guardar así?')) return;
    /* Todo está bien: desde aquí se guarda junto, o no se guarda nada. */
    if (!p) { p = { id: siguiente('proveedores'), nombre, rif, telefono: '', correo: '', contacto: '', direccion: '', nota: '', activo: true, historial: [] }; datos.proveedores.push(p); anotar(p, 'Creó el proveedor'); }
    else { if (clave(rif) && clave(rif) !== clave(p.rif)) { anotar(p, `Cambió el RIF: ${p.rif || 'sin RIF'} → ${rif}`); p.rif = rif; } if (!p.activo) { p.activo = true; anotar(p, 'Se reactivó al registrar una compra'); } }
    const lineas = b.lineas.map(l => {
      let m = l.nuevo ? nuevos.get(clave(l.nombre)) || exacto(l.nombre) : ficha('insumos', l.materialId);
      if (!m) { m = { id: siguiente('insumos'), nombre: l.nombre.trim().replace(/\s+/g, ' '), categoria: l.categoria.trim() || 'Otro', unidad: l.unidad.trim() || 'Und', codigo: '', stock: null, stockFecha: '', favorito: false, activo: true, proveedores: [], historial: [] }; datos.insumos.push(m); anotar(m, 'Creó el material'); nuevos.set(clave(l.nombre), m); }
      if (!m.activo) { m.activo = true; anotar(m, 'Se reactivó al registrar una compra'); }
      const codigo = l.codigo.trim(), alias = l.alias.trim(), r = m.proveedores.find(x => vigente('proveedores', x.proveedorId)?.id === p.id);
      if (!r) m.proveedores.push({ proveedorId: p.id, codigo, alias }); else { if (codigo) r.codigo = codigo; if (alias) r.alias = alias; }
      return { materialId: m.id, codigo, alias, unidad: l.nuevo ? m.unidad : l.unidad, cantidad: num(l.cantidad), precio: num(l.precio) };
    });
    let c = b.id && ficha('compras', b.id); const antes = c && totalDe(c);
    if (c) { if (c.estado !== b.estado) c.pagado = b.estado === 'Pagado' ? dia() : ''; Object.assign(c, { proveedorId: p.id, tipo: b.tipo, numero, fecha, estado: b.estado, nota, lineas }); anotar(c, `Editó la compra${antes === totalDe(c) ? '' : `: total ${usd(antes)} → ${usd(totalDe(c))}`}`); }
    else { c = { id: siguiente('compras'), proveedorId: p.id, tipo: b.tipo, numero, fecha, estado: b.estado, pagado: b.estado === 'Pagado' ? fecha : '', nota, lineas, emite: rol, creado: Date.now(), historial: [] }; datos.compras.push(c); anotar(c, 'Registró la compra'); }
    sucia = false; $('hoja').close();
    /* Que se vea dónde quedó. */
    if (!['general', 'documentos'].includes(vista)) vista = 'general';
    guardar(); pintarFiltros(); if (!enPeriodo(fecha)) $('fPeriodo').value = fecha.slice(0, 7);
    pintar(); toast(`✓ ${documento(c)} guardada, ${usd(totalDe(c))}`);
  }

  /* ---------- Acciones de la ventana ---------- */
  const actual = () => abierto && ficha(abierto.t, abierto.id);
  const repetido = (t, o, nombre) => vivos(t).find(x => x !== o && clave(x.nombre) === clave(nombre));
  const refrescar = (t, v) => { guardarYa(); abrir(`${abierto.t}/${abierto.id}`, v); avisar(t); };
  const ACCIONES = {
    cerrar() { cerrarHoja(); },
    pestana(b) { abrir(`${abierto.t}/${abierto.id}`, b.dataset.v); },
    pagar() { if (cambiarPago(abierto.t, abierto.id)) abrir(`${abierto.t}/${abierto.id}`); },
    editar() { nuevaCompra(actual()); },
    seg(b) { borrador[b.dataset.k] = b.dataset.v; sucia = true; b.parentElement.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b)); verTipo(); },
    quitar(b) { borrador.lineas.splice(Number(b.closest('[data-i]').dataset.i), 1); sucia = true; pintarLineas(); },
    compra() { guardarCompra(); },
    anular() {
      const x = actual(), compra = abierto.t === 'compras', motivo = prompt(compra ? `¿Por qué anulas ${documento(x)} de ${usd(totalDe(x))}?` : `¿Por qué quitas el corte de ${gasto(x).nombre}, ${larga(x.fecha)}?`)?.trim();
      if (!motivo) return;
      x.anulado = true; anotar(x, `${compra ? 'Anuló la compra' : 'Quitó el corte'}. Motivo: ${motivo}`); $('hoja').close(); guardarYa(compra ? 'Compra anulada' : 'Corte quitado del mes');
    },
    corte() {
      const k = actual(), m = num($('kMonto').value), nota = $('kNota').value.trim(); if (!(m >= 0)) return error('Escribe el monto.');
      if (m === k.monto && nota === k.nota) return toast('No hay cambios');
      if (m !== k.monto) anotar(k, `Cambió el monto: ${usd(k.monto)} → ${usd(m)}`); else anotar(k, 'Cambió la nota'); k.monto = cent(m); k.nota = nota; refrescar('Cambios guardados');
    },
    gasto() {
      const g = actual(), nombre = $('xNombre').value.trim(), monto = num($('xMonto').value), frecuencia = $('xFrecuencia').value; let d1 = Number($('xDia').value), d2 = Number($('xDia2').value);
      if (!clave(nombre)) return error('Escribe el nombre del gasto.');
      if (repetido('gastos', g, nombre)) return error(`Ya existe ${nombre}.`);
      if (!(monto >= 0)) return error('Escribe el monto.');
      const bien = d => Number.isInteger(d) && d >= 1 && d <= 31;
      if (frecuencia === 'Viernes') { d1 = 1; d2 = null; } else if (!bien(d1)) return error('El día de corte va del 1 al 31.'); else if (frecuencia === 'Mensual') d2 = null;
      else { if (!bien(d2) || d1 === d2) return error('Los dos cortes deben ser días distintos, del 1 al 31.'); if (d1 > d2) [d1, d2] = [d2, d1]; }
      const v = { nombre, categoria: $('xCategoria').value, monto: cent(monto), frecuencia, dia: d1, dia2: d2, nota: $('xNota').value.trim() };
      if (!g) { const x = { id: siguiente('gastos'), ...v, activo: true, historial: [] }; datos.gastos.push(x); anotar(x, 'Creó el gasto'); $('hoja').close(); return guardarYa(`✓ ${nombre} guardado`); }
      if (Object.keys(v).every(k => v[k] === g[k])) return toast('No hay cambios');
      anotar(g, v.monto === g.monto ? 'Cambió los datos' : `Cambió el monto: ${usd(g.monto)} → ${usd(v.monto)}`); Object.assign(g, v); refrescar('Cambios guardados');
    },
    insumo() {
      const m = actual(), nombre = $('xNombre').value.trim(), t = $('xStock').value.trim(), stock = t ? num(t) : null;
      if (!clave(nombre)) return error('Escribe el nombre.');
      const r = repetido('insumos', m, nombre); if (r) return error(`Ya existe ${r.nombre}. Si son el mismo, únelos abajo.`);
      if (t && !(stock >= 0)) return error('Revisa la existencia.');
      const v = { nombre, categoria: $('xCategoria').value.trim() || 'Otro', unidad: $('xUnidad').value.trim() || 'Und', codigo: $('xCodigo').value.trim(), favorito: $('xFavorito').checked }, cambios = [];
      if (m.nombre !== nombre) cambios.push(`nombre: ${m.nombre} → ${nombre}`); if (m.stock !== stock) { cambios.push(`existencia: ${m.stock ?? 'sin contar'} → ${stock ?? 'sin contar'}`); m.stock = stock; m.stockFecha = stock === null ? '' : dia(); }
      let otros = ['categoria', 'unidad', 'codigo', 'favorito'].some(k => v[k] !== m[k]);
      $('hoja').querySelectorAll('[data-ref]').forEach(e => { const x = m.proveedores.find(y => vigente('proveedores', y.proveedorId)?.id === Number(e.dataset.ref)); e.querySelectorAll('[data-r]').forEach(i => { const n = i.value.trim(); if (x[i.dataset.r] !== n) { x[i.dataset.r] = n; otros = true; } }); });
      if (!cambios.length && !otros) return toast('No hay cambios');
      Object.assign(m, v); anotar(m, `Cambió ${cambios.join(', ') || 'los datos'}`); refrescar('Cambios guardados', 'datos');
    },
    proveedor() {
      const p = actual(), v = Object.fromEntries([...$('hoja').querySelectorAll('[data-p]')].map(i => [i.dataset.p, i.value.trim()]));
      if (!clave(v.nombre)) return error('Escribe el nombre.');
      const r = repetido('proveedores', p, v.nombre); if (r) return error(`Ya existe ${r.nombre}. Si son el mismo, únelos abajo.`);
      const d = clave(v.rif) && vivos('proveedores').find(x => x !== p && clave(x.rif) === clave(v.rif)); if (d) return error(`Ese RIF ya es de ${d.nombre}.`);
      if (Object.keys(v).every(k => v[k] === p[k])) return toast('No hay cambios');
      anotar(p, v.nombre === p.nombre ? 'Cambió los datos' : `Cambió el nombre: ${p.nombre} → ${v.nombre}`); Object.assign(p, v); refrescar('Cambios guardados', 'datos');
    },
    activo() { const x = actual(); x.activo = !x.activo; anotar(x, x.activo ? 'Lo activó' : 'Lo desactivó'); refrescar(x.activo ? 'Activado' : 'Desactivado', 'datos'); },
    unir() {
      const o = actual(), x = ficha(abierto.t, Number($('uOtro').value)); if (!x) return error('Elige el repetido.');
      const n = abierto.t === 'insumos' ? historialDe(x.id).length : compras().filter(c => prov(c).id === x.id).length;
      if (!confirm(`${x.nombre} pasará a ser ${o.nombre}, junto con ${plural(n, 'compra', 'compras')}.${abierto.t === 'insumos' && clave(x.unidad) !== clave(o.unidad) ? `\n\nOjo: se compran por unidades distintas (${x.unidad} y ${o.unidad}). El promedio de precios los mezclará.` : ''}\n\n¿Unir?`)) return;
      x.fusionado = o.id; anotar(x, `Se unió a ${o.nombre}`); anotar(o, `Se le unió ${x.nombre}`); refrescar(`${x.nombre} quedó unido`, 'datos');
    },
    separar(b) {
      const o = actual(), x = ficha(abierto.t, Number(b.dataset.id)), r = repetido(abierto.t, x, x.nombre); if (r) return error(`Ya hay otro llamado ${r.nombre}.`);
      delete x.fusionado; anotar(x, `Se separó de ${o.nombre}`); anotar(o, `Se separó ${x.nombre}`); refrescar(`${x.nombre} quedó separado`, 'datos');
    }
  };
  function cerrarHoja() { if (abierto?.t === 'nueva' && sucia && !confirm('Hay una compra sin guardar. ¿Cerrar y perderla?')) return; sucia = false; $('hoja').close(); }

  /* ---------- Eventos ---------- */
  $('filtros').onclick = e => { const b = e.target.closest('[data-vista]'); if (!b) return; vista = b.dataset.vista; tope = 100; $('buscar').value = ''; pintar(); const a = $('filtros').querySelector(`[data-vista=${vista}]`); a.focus(); a.scrollIntoView({ inline: 'center', block: 'nearest' }); };
  $('verFiltros').onclick = () => { const v = $('barra').classList.toggle('ver'); $('verFiltros').setAttribute('aria-expanded', v); };
  $('buscar').oninput = $('barra').onchange = $('fPeriodo').onchange = () => { tope = 100; pintar(); };
  $('nuevo').onclick = () => { if (vista === 'gastos') { abierto = { t: 'gastos', id: null }; ancha(false); ABRIR.gastos(null); } else nuevaCompra(); };
  $('caja').onclick = e => {
    const p = e.target.closest('[data-pagar]'), c = e.target.closest('[data-corte]'), a = e.target.closest('[data-abrir]');
    if (p) { const [t, id] = p.dataset.pagar.split('/'); return cambiarPago(t, Number(id)); }
    if (c) { const [id, f] = c.dataset.corte.split('/'), g = ficha('gastos', Number(id)); if (c.classList.contains('ya') && !confirm(`${g.nombre} ya tiene el corte ${larga(f)}. ¿Agregar otro?`)) return; crearCorte(g, f); return guardarYa(`✓ ${g.nombre}, corte ${larga(f)}`); }
    if (e.target.closest('[data-faltan]')) { const l = faltantes($('fPeriodo').value); if (!confirm(`Se agregan ${plural(l.length, 'corte', 'cortes')} como pendientes, por ${usd(suma(l, ([g]) => g.monto))}. ¿Seguir?`)) return; l.forEach(([g, f]) => crearCorte(g, f)); return guardarYa(`✓ ${plural(l.length, 'corte agregado', 'cortes agregados')}`); }
    if (a) abrir(a.dataset.abrir);
  };
  $('caja').addEventListener('toggle', e => { const id = Number(e.target.dataset?.grupo); if (id) e.target.open ? plegados.add(id) : plegados.delete(id); }, true);
  $('hoja').onclick = e => {
    if (e.target === $('hoja')) return cerrarHoja();
    const b = e.target.closest('[data-ac]'), a = e.target.closest('[data-abrir]'), p = e.target.closest('[data-prov]'), m = e.target.closest('[data-mat]');
    if (p) { const x = ficha('proveedores', Number(p.dataset.prov)); $('nProv').value = x.nombre; $('nRif').value = x.rif; $('sProv').innerHTML = ''; sucia = true; return pintarLineas(); }
    if (m) return ponerMaterial(m.dataset.mat);
    if (a) return abrir(a.dataset.abrir);
    if (b) ACCIONES[b.dataset.ac](b);
  };
  $('hoja').oninput = e => {
    const t = e.target; if (abierto?.t === 'nueva') sucia = true;
    if (t.id === 'xFrecuencia') verFrecuencia();
    if (t.id === 'nProv') { sugerirProv(); const p = provBorrador(); if (p) $('nRif').value = p.rif; }
    if (t.id === 'nMat') sugerirMat();
    if (t.dataset.l) { const f = t.closest('[data-i]'), l = borrador.lineas[f.dataset.i]; l[t.dataset.l] = t.value; f.querySelector('.lc-t b').textContent = usd(valorLinea(l)); f.querySelector('.pista').innerHTML = pista(l); verTotal(); }
  };
  $('hoja').onkeydown = e => { if (e.key === 'Enter' && e.target.id === 'nMat') { e.preventDefault(); $('sMat').querySelector('button')?.click(); } };
  $('hoja').oncancel = e => { e.preventDefault(); cerrarHoja(); };
  $('hoja').addEventListener('close', () => { abierto = borrador = null; });
  document.addEventListener('cambiorol', pintar);
  document.addEventListener('cambiodatos', () => { if (!$('hoja').open) pintar(); });
  document.addEventListener('vermas', pintar);
  pc.onchange = pintar;
  pintar();
}
