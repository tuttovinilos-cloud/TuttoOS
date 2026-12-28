'use strict';
/* La ventana de pago. Es una sola para Pedidos y Proyectos: cada página solo pone "pintar" y "abierto". */

/* Todo el dinero del pedido en una sola ventana: lo que debe, el abono y los movimientos. */
function hojaPago(p) {
  abierto = p.id;
  const r = yo(), t = total(p), g = pago(p), a = pagado(p), dinero = (n, v) => `<div><dt>${n}</dt><dd>${v}</dd></div>`;
  const por = p.precio ?? (t === null && p.metros ? sugerido(p.material, p.impresion) || null : null), sumado = !!p.trabajos?.some(x => x.monto);
  mostrar(`Pago de ${folio(p)} ${esc(p.cliente)}`, `<span class="pill ${g.c}">${g.t}</span>
    ${t === null ? '' : `<dl class="kpi">${dinero('Total', usd(t))}${dinero('Pagado', usd(a))}${g.saldo < 0 ? dinero('A favor', usd(-g.saldo)) : dinero('Saldo', usd(g.saldo))}</dl>`}
    ${r.precio ? `<section class="paso"><h3>Lo que debe</h3>${sumado ? '<p class="nota" style="margin:0 0 10px">Es la suma de los montos de sus trabajos.</p>' : ''}<div class="dos">${campo('Monto ($)', `<input id="iMonto" inputmode="decimal" autocomplete="off"${sumado ? ' readonly' : ''} value="${p.monto ?? (p.metros ? cent(p.metros * por) : '')}">`)}${campo('Tipo', `<select id="iCuenta" ${activos(p).length ? 'disabled' : ''}>${Object.entries(CUENTAS).map(([k, n]) => `<option value="${k}"${k === p.cuenta ? ' selected' : ''}>${n}</option>`).join('')}</select>`)}${p.metros ? campo(`Por metro ($), son ${mts(p.metros)}`, `<input id="iPrecio" inputmode="decimal" autocomplete="off" value="${por === null ? '' : cent(por)}">`) : ''}</div></section>` : t === null ? '<p class="nota">Un supervisor debe poner el monto.</p>' : ''}
    <section><h3>Registrar abono</h3>${htmlCobro()}</section>
    ${p.pagos.length ? `<section><h3>Movimientos</h3>${htmlMovimientos(movimientos([p]))}</section>` : ''}
    <p id="err" class="error" role="alert"></p>`,
    `<button type="button" class="btn" data-ac="volver">${p.clase === 'proyecto' ? 'Ver proyecto' : 'Ver pedido'}</button><button type="button" class="btn principal" data-ac="pagar">Guardar</button>`);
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
  const p = cobrable(abierto);
  if (!p?.metros) return;
  const v = num($(campoTocado).value), otro = campoTocado === 'iPrecio' ? 'iMonto' : 'iPrecio';
  $(otro).value = v > 0 ? cent(campoTocado === 'iPrecio' ? v * p.metros : v / p.metros) : '';
}

const COBRO = {
  cobrar(p) { hojaPago(p); },
  completo(p) { const q = cent((montoEscrito(p) || 0) - pagado(p)); if (q > 0) { $('gMonto').value = q; camposPago(p); } else error('No hay saldo por cobrar.'); },
  pagar(p) {
    const debe = montoEscrito(p), cuenta = cuentaElegida(p), cambia = yo().precio && (debe !== p.monto || cuenta !== p.cuenta);
    if (cambia && !(debe > 0)) return error('El monto que debe tiene que ser un número mayor que cero.');
    const escrito = $('gMonto').value.trim(), monto = escrito ? cent(num(escrito)) : 0;
    if (escrito && !(monto > 0)) return error('El abono debe ser un número mayor que cero.');
    if (!cambia && !monto) return toast('No hay cambios');
    const cobro = monto ? leerCobro(cuenta) : null;
    if (monto && !cobro) return;
    if (monto && !confirmarExceso(debe === null ? 0 : cent(pagado(p) + monto - debe), debe === null)) return;
    if (cambia) { anotar(p, `Monto: ${p.monto === null ? 'vacío' : usd(p.monto)} → ${usd(debe)}, ${CUENTAS[cuenta]}`); p.monto = debe; p.precio = p.metros ? debe / p.metros : null; p.cuenta = cuenta; }
    if (monto) { agregarPago(p, { grupo: nuevoGrupo('P'), monto, ...cobro, quien: rol, hora: Date.now(), confirmado: false }); anotar(p, `Registró abono de ${usd(monto)}, ${cobro.metodo}${cobro.tasa ? `, tasa ${cobro.tasa}` : ''}`); }
    guardar(); pintar(); hojaPago(p);
    avisar(monto ? `Abono de ${usd(monto)} guardado` : 'Monto guardado', monto ? detallePago(cobro, `${folio(p)} queda: ${pago(p).t}.`) : `${folio(p)} queda: ${pago(p).t}.`);
  },
  anular(p, b) { if (yo().anular && anularPago(b.dataset.grupo)) { pintar(); hojaPago(p); avisar('Pago anulado'); } },
  confirmar(p, b) { confirmarPago(b.dataset.grupo); pintar(); hojaPago(p); avisar('Pago confirmado'); }
};
