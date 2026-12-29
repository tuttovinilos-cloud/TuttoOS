'use strict';
/* Datos y reglas de dinero que comparten todas las páginas. Inventados y guardados solo en este equipo. */

const CLAVE = 'tuttoos_muestra_v9';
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
/* Qué pide cada método. Los que se ofrecen dependen de la cuenta, igual que en Comanda. */
const METODOS = { 'Efectivo': [], 'Pago móvil': ['banco', 'ref'], 'Transferencia': ['banco', 'ref'], 'Zelle': ['ref'], 'Binance': ['ref'] };
const METODOS_DE = { USD: ['Efectivo', 'Zelle', 'Binance', 'Transferencia'], BCV: ['Pago móvil', 'Transferencia'] };

/* Nombre de quien hizo algo. En los datos de Comanda puede haber gente que no está en el equipo. */
const nombreDe = q => esc(GENTE[q]?.nombre || q || 'Comanda');
/* Con miles de filas se muestran por tandas; la búsqueda siempre mira en todas. */
let tope = 100;
const tanda = l => l.slice(0, tope);
const verMas = l => l.length > tope ? `<button type="button" class="btn mas" data-mas>Ver más, quedan ${(l.length - tope).toLocaleString('es-VE')}</button>` : '';
document.addEventListener('click', e => { if (e.target.closest('[data-mas]')) { tope += 200; document.dispatchEvent(new Event('vermas')); } });
/* Los del equipo activo y cualquier otro que aparezca en los datos. */
const operadores = () => [...new Set([...quienes, ...cobrables().map(p => p.operador)])];
const usd = n => '$' + Number(n).toLocaleString('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const mts = n => Number(n).toLocaleString('es-VE', { maximumFractionDigits: 2 }) + ' m';
const dia = (mas = 0) => { const d = new Date(); d.setDate(d.getDate() + mas); return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map(x => String(x).padStart(2, '0')).join('-'); };
const estilo = c => `background-color:${c[1]};color:${c[2]}`;
const chip = (cat, v) => `<span class="chip" style="${estilo(cat[v])}">${esc(v)}</span>`;
const selColor = (id, cat, v) => `<select id="${id}" class="color" style="${estilo(cat[v])}">${Object.keys(cat).map(o => `<option style="${estilo(cat[o])}"${o === v ? ' selected' : ''}>${esc(o)}</option>`).join('')}</select>`;
const sugerido = (mat, imp) => MATERIALES[mat][0] + IMPRESIONES[imp][0];
const pc = matchMedia('(min-width:1000px)');
const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const larga = f => f ? `${Number(f.slice(8))} ${MESES[f.slice(5, 7) - 1]}${f.slice(0, 4) === dia().slice(0, 4) ? '' : ' ' + f.slice(2, 4)}` : 'Sin fecha';
const opciones = (lista, actual) => lista.map(o => `<option${o === actual ? ' selected' : ''}>${esc(o)}</option>`).join('');
const hora = h => new Date(h).toLocaleString('es-VE', { dateStyle: 'short', timeStyle: 'short' });
function mostrar(titulo, cuerpo, pie = '') {
  $('hoja').innerHTML = `<div class="hoja"><header><h2 id="tituloHoja">${titulo}</h2><button type="button" class="cerrar" data-ac="cerrar" aria-label="Cerrar">×</button></header><div class="cuerpo">${cuerpo}</div>${pie ? `<div class="pie">${pie}</div>` : ''}</div>`;
  if (!$('hoja').open) { $('hoja').showModal(); abrirDesde($('hoja')); }
}
const campo = (n, html) => `<label class="campo"><span>${n}</span>${html}</label>`;
const error = t => { $('err').textContent = t; $('err').scrollIntoView({ block: 'center' }); };

/* Una sucursal tiene su propio RIF, razón social y persona de contacto, pero la cuenta es del cliente. */
const sucursalVacia = () => ({ nombre: '', razon: '', rif: '', contacto: '', telefono: '', correo: '', direccion: '', activa: true });
const clienteVacio = () => ({ nombre: '', razon: '', rif: '', contacto: '', telefono: '', correo: '', direccion: '', notas: '', activo: true, sucursales: [], historial: [] });

/* ---------- Datos de ejemplo ---------- */
function ejemplo() {
  const viejo = Date.now() - 3600e3 * 5, atras = n => viejo - 864e5 * n;
  const c = (id, nombre, mas = {}) => ({ ...clienteVacio(), id, nombre, ...mas });
  const p = (id, emite, clienteId, trabajo, material, impresion, metros, precio, estado, dias, entrega, pagos = [], cuenta = 'USD') => ({
    id, emite, operador: GENTE[emite].nombre, clienteId, trabajo, material, impresion, metros, precio, monto: metros && precio ? cent(metros * precio) : null, estado, entrega, cuenta, fecha: dia(-dias),
    tipoEntrega: ENTREGAS[1], creado: atras(dias), pagos: pagos.map(([monto, metodo, ref, confirmado = true], i) => ({ id: i + 1, grupo: `P${id}-${i + 1}`, monto, metodo, banco: metodo === 'Pago móvil' ? 'Banesco' : '', ref, nota: '', fecha: dia(-dias), tasa: cuenta === 'BCV' ? TASA_EJEMPLO : null, quien: 'ventas', hora: atras(dias), confirmado })),
    sucursalId: null, propuesta: null, historial: [{ hora: atras(dias), rol: emite, texto: 'Montó el pedido' }]
  });
  return {
    clientes: [
      c(1, 'LM7', { telefono: '0400-0000001', notas: 'Siempre pide rollos de 10 m' }), c(2, 'Café Nube', { telefono: '0400-0000002', correo: 'compras@cafenube.example' }),
      c(3, 'Panadería Sol'), c(4, 'Ferretería Norte', { rif: 'J-00000000-0', razon: 'Ferretería Norte, C.A.', contacto: 'Pedro' }), c(5, 'Estudio Coral', { notas: 'Paga en bolívares' }),
      c(6, 'Panaderia el Sol'), c(7, 'Taller Viejo', { activo: false }),
      c(8, 'Tiendas Aurora', { sucursales: [
        { ...sucursalVacia(), id: 1, nombre: 'Centro', razon: 'Inversiones Alba, C.A.', rif: 'J-00000001-1', contacto: 'María', telefono: '0400-0000081' },
        { ...sucursalVacia(), id: 2, nombre: 'Norte', razon: 'Comercial Boreal, C.A.', rif: 'J-00000002-2', contacto: 'José' }
      ] }),
      c(9, 'Aurora Sur (Grupo Austral, C.A.)', { rif: 'J-00000003-3' })
    ],
    abonos: [], fusiones: [], ...comprasEjemplo(atras),
    proyectos: proyectosEjemplo(atras),
    pedidos: [
      p(108, 'supervisor', 1, '250 etiquetas redondas\n\nMedidas:\n  5 × 5 cm, 150 unidades\n  8 × 8 cm, 100 unidades\n\nTroquel redondo, entregar en rollos.', 'Blanco mate', 'Barniz', null, null, 'Solicitud', 0, dia(1)),
      p(107, 'ventas', 2, 'Etiquetas para bolsas de 500 g', 'Clear mate', 'Base blanco', 6, null, 'En curso', 0, dia(1)),
      p(106, 'ventas', 3, 'Lona para la entrada', 'Lona', 'Normal', 4, 15, 'En curso', 0, dia(-1)),
      p(105, 'supervisor', 4, 'Rótulos de precio', 'Blanco brillante', 'Normal', 10, 15, 'Listo', 0, dia(), [[80, 'Zelle', 'ZL-4471', false]]),
      p(104, 'empleado', 5, 'Stickers holográficos', 'Holográfico', 'Normal', 5, 18, 'Listo', 0, dia(), [[90, 'Pago móvil', 'PM-1001']], 'BCV'),
      p(103, 'supervisor', 1, 'Etiquetas rectangulares', 'Blanco mate', 'Normal', 8, 15, 'Listo', 2, dia(-2), [[150, 'Binance', 'BN-9920']]),
      p(102, 'ventas', 4, 'Vinil para vitrina', 'Vinil de corte', 'Vinil de corte', 6, 10, 'Listo', 6, dia(-4)),
      p(101, 'supervisor', 1, 'Etiquetas de prueba', 'Bond', 'Normal', 10, 6, 'Listo', 9, dia(-7)),
      p(100, 'ventas', 5, 'Stickers troquelados', 'Clear brillante', 'Barniz', 3, 16, 'Listo', 12, dia(-10), [], 'BCV'),
      p(99, 'ventas', 6, 'Aviso de horario', 'Blanco mate', 'Normal', 2, 15, 'Listo', 20, dia(-18)),
      { ...p(98, 'supervisor', 8, 'Vinil de vitrina', 'Microperforado', 'Normal', 5, 12, 'Listo', 22, dia(-20)), sucursalId: 1 },
      { ...p(97, 'supervisor', 8, 'Habladores de precio', 'Blanco mate', 'Barniz', 4, 10, 'Listo', 25, dia(-22)), sucursalId: 2 },
      p(96, 'ventas', 9, 'Lona de temporada', 'Lona', 'Normal', 5, 5, 'Listo', 30, dia(-28))
    ]
  };
}

function comprasEjemplo(atras) {
  const c = (id, proveedorId, tipo, numero, dias, estado, lineas) => ({ id, proveedorId, tipo, numero, fecha: dia(-dias), estado, pagado: estado === 'Pagado' ? dia(-dias) : '', nota: '', emite: 'contador', creado: atras(dias), historial: [{ hora: atras(dias), rol: 'contador', texto: 'Registró la compra' }], lineas: lineas.map(([materialId, cantidad, precio, codigo = '', alias = '']) => ({ materialId, codigo, alias, unidad: '', cantidad, precio })) });
  const m = (id, nombre, categoria, unidad, stock = null, proveedores = [], favorito = false) => ({ id, nombre, categoria, unidad, codigo: '', stock, stockFecha: stock === null ? '' : dia(-5), favorito, activo: true, proveedores: proveedores.map(([proveedorId, codigo, alias]) => ({ proveedorId, codigo, alias })), historial: [] });
  const g = (id, nombre, categoria, monto, frecuencia, d1, d2 = null) => ({ id, nombre, categoria, monto, frecuencia, dia: d1, dia2: d2, nota: '', activo: true, historial: [] });
  const v = (id, nombre, rif = '', telefono = '') => ({ id, nombre, rif, telefono, correo: '', contacto: '', direccion: '', nota: '', activo: true, historial: [] });
  return {
    proveedores: [v(1, 'Insumos del Centro, C.A.', 'J-00000011-1', '0400-0000011'), v(2, 'Acrílicos Bahía', 'J-00000012-2'), v(3, 'Ferretería La Tuerca')],
    insumos: [m(1, 'Tinta Cyan 1L', 'Tinta', 'Litro', 3, [[1, 'TC-1L', 'Cyan UV']], true), m(2, 'Tinta Magenta 1L', 'Tinta', 'Litro', 2, [[1, 'TM-1L', '']]), m(3, 'Vinil blanco mate', 'Vinil', 'Rollo', 4, [[1, 'VB-50', '']]), m(4, 'Acrílico 3 mm blanco', 'Acrílico', 'Lámina', 6, [[2, '', 'Acrílico opal']]), m(5, 'Tornillos', 'Herrajes', 'Caja')],
    compras: [c(6, 1, 'F', '00-1182', 1, 'Pendiente', [[1, 1, 80, 'TC-1L', 'Cyan UV'], [2, 2, 78, 'TM-1L']]), c(5, 2, 'N', 'A-310', 3, 'Pagado', [[4, 4, 62.5, '', 'Acrílico opal']]), c(4, 3, 'N', '', 8, 'Pagado', [[5, 2, 6]]), c(3, 1, 'N', '7741', 15, 'Pendiente', [[3, 3, 110, 'VB-50']]), c(2, 1, 'F', '00-1033', 40, 'Pagado', [[1, 2, 70, 'TC-1L'], [3, 2, 105, 'VB-50']]), c(1, 2, 'N', 'A-201', 62, 'Pagado', [[4, 5, 60]])],
    gastos: [g(1, 'Alquiler del local', 'Alquiler', 500, 'Mensual', 1), g(2, 'Internet', 'Internet', 40, 'Mensual', 5), g(3, 'Ayudante', 'Nómina', 90, 'Quincenal', 15, 30)],
    cortes: [{ id: 1, gastoId: 1, fecha: dia().slice(0, 8) + '01', monto: 500, estado: 'Pagado', pagado: dia().slice(0, 8) + '01', nota: '', emite: 'contador', creado: atras(2), historial: [] }]
  };
}
function proyectosEjemplo(atras) {
  const t = (id, nombre, tipo, op, monto, hechos = 0, mas = {}) => { const x = { id, nombre, tipo, cantidad: 1, medidas: '', op, monto, nota: '', manuales: [], hechos: {}, ...mas }; pasosDe(x).slice(0, hechos).forEach(y => { x.hechos[y.n] = { quien: 'operador', hora: atras(1) }; }); return x; };
  const p = (numero, expres, clienteId, nombre, dias, entrega, estado, trabajos, pagos = [], seg = {}) => ({
    clase: 'proyecto', numero, id: 900000 + numero, expres, emite: 'supervisor', operador: 'Supervisor', clienteId, sucursalId: null, nombre, fecha: dia(-dias), entrega, estado, cuenta: 'USD',
    monto: trabajos.some(x => x.monto) ? trabajos.reduce((s, x) => s + (x.monto || 0), 0) : null, trabajos: expres ? trabajos.map(x => ({ ...x, monto: null })) : trabajos, creado: atras(dias), seguimiento: { accion: '', quien: '', fecha: '', espera: '', ...seg },
    pagos: pagos.map(([monto, metodo, r], i) => ({ id: i + 1, grupo: `Y${numero}-${i + 1}`, monto, metodo, banco: '', ref: r, nota: '', fecha: dia(-dias), tasa: null, quien: 'ventas', hora: atras(dias), confirmado: true })),
    historial: [{ hora: atras(dias), rol: 'supervisor', texto: 'Creó el proyecto' }]
  });
  return [
    p(3, true, 1, 'Corte de 40 piezas en acrílico del cliente', 0, dia(1), 'Solicitud', [t(1, 'Corte láser', 'Corte láser', {}, 25)]),
    p(2, false, 4, 'Fachada principal', 6, dia(5), 'En curso', [
      t(1, 'Letras grandes', 'Front Lit', { base: '9 mm', banda: '6 cm', acabadoBanda: 'Color de stock', ambiente: 'Exterior', luz: 'Frontal', tecnologia: 'Módulos LED', temperatura: '6.500 K', fijacion: 'Tornillos', plantilla: 'Papel bond', instalacion: 'Sí' }, 900, 3, { cantidad: 8, medidas: '40 cm de alto' }),
      t(2, 'Placa de horario', 'Acrílico', { acabado: 'Color sólido', espesor: '3 mm', ambiente: 'Interior', luz: 'Sin luz', fijacion: 'Separadores', plantilla: 'Sin plantilla', instalacion: 'Sí' }, 150)
    ], [[500, 'Zelle', 'ZL-7001']], { accion: 'Confirmar fecha de instalación', quien: 'Supervisor', fecha: dia(1) }),
    p(1, false, 2, 'Letrero de recepción', 12, dia(-1), 'En curso', [
      t(1, 'Logo', 'Automotriz', { espesor: '30 mm (15 + 15)', ambiente: 'Interior', luz: 'Sin luz', fijacion: 'Cinta doble faz', plantilla: 'Papel bond', instalacion: 'No' }, null, 2)
    ], [], { accion: 'Llamar para saber si aprobó el color', quien: 'Ventas', fecha: dia(-1), espera: 'Aprobación del cliente', desde: dia(-4) })
  ];
}

let datos;
/* Lo que se cobra: pedidos y proyectos. Comparten las mismas reglas de dinero. */
const cobrables = () => [...datos.pedidos, ...datos.proyectos];
const cobrable = id => cobrables().find(p => p.id === id);
const folio = p => p.clase === 'proyecto' ? `P-${p.numero}` : `#${p.id}`;
const enlace = p => p.clase === 'proyecto' ? `../proyectos/?proyecto=${p.numero}` : `../pedidos/?pedido=${p.id}`;
const pedidosDe = c => [...(indexar().de.get(c.id) || [])];
const sucursalDe = (c, id) => c.sucursales.find(s => s.id === id);
const nombreCompleto = (c, sucId) => c.nombre + (sucId && sucursalDe(c, sucId) ? ' · ' + sucursalDe(c, sucId).nombre : '');
/* Índice para no recorrer miles de filas en cada consulta. Se rehace cada vez que algo se guarda. */
let indice = null;
const indexar = () => {
  if (indice) return indice;
  indice = { clientes: new Map(datos.clientes.map(c => [c.id, c])), de: new Map() };
  for (const p of cobrables()) { const l = indice.de.get(p.clienteId); if (l) l.push(p); else indice.de.set(p.clienteId, [p]); }
  return indice;
};
const clientePorId = id => indexar().clientes.get(id) || datos.clientes.find(c => c.id === id);
/* El pedido guarda el número del cliente, no su nombre: si el nombre cambia, cambia en todas partes. */
const vincular = p => { if (p.clase === 'proyecto') Object.defineProperty(p, 'trabajo', { configurable: true, get() { return this.nombre; } }); return Object.defineProperty(p, 'cliente', { configurable: true, get() { return nombreCompleto(clientePorId(this.clienteId), this.sucursalId); } }); };
/* Un material que venga en los datos y no esté en la lista se muestra en gris. */
const completarCatalogos = () => datos.pedidos.forEach(p => { MATERIALES[p.material] ||= [0, '#E5E7EB', '#111827']; IMPRESIONES[p.impresion] ||= [0, '#E5E7EB', '#111827']; });
function cargarDatos(nuevos) {
  datos = indice = null;
  if (NUBE) { datos = NUBE.datos; [MATERIALES, IMPRESIONES].forEach(cat => Object.values(cat).forEach(v => { v[0] = 0; })); completarCatalogos(); } else if (!nuevos) try { const g = JSON.parse(localStorage.getItem(CLAVE)); if (g?.pedidos && g?.clientes && g?.proyectos) datos = g; } catch { /* sin almacenamiento */ }
  datos ||= ejemplo();
  /* Una copia abierta antes de que existiera Compras no trae estas listas. */
  ['proveedores', 'insumos', 'gastos', 'compras', 'cortes'].forEach(t => { datos[t] ||= []; });
  cobrables().forEach(vincular);
}
cargarDatos();
const guardar = () => { indice = null; if (NUBE) return document.dispatchEvent(new Event('guardar')); try { localStorage.setItem(CLAVE, JSON.stringify(datos)); } catch { /* sin almacenamiento */ } };
/* Si otra pestaña guarda algo, esta se pone al día. */
addEventListener('storage', e => { if (e.key === CLAVE && !NUBE) { cargarDatos(); document.dispatchEvent(new Event('cambiodatos')); } });

/* ---------- Clientes ---------- */
/* El buscador de todo TuttoOS: ignora espacios, mayúsculas, acentos y signos, y acepta las palabras en cualquier orden. */
function coincide(texto, buscado) {
  const t = clave(texto), q = clave(buscado);
  return !!q && (t.includes(q) || buscado.trim().split(/\s+/).map(clave).filter(Boolean).every(w => t.includes(w)));
}
const primeroLosQueEmpiezan = (q, nombre = x => x) => (a, b) => clave(nombre(b)).startsWith(clave(q)) - clave(nombre(a)).startsWith(clave(q)) || nombre(a).localeCompare(nombre(b), 'es');
/* A quién se refiere un nombre exacto: "lm 7", "Lm7" y "L.M.7" son el mismo. Puede ser un cliente o una de sus sucursales. */
function buscarDestino(nombre) {
  const q = clave(nombre);
  if (!q) return null;
  let c = datos.clientes.find(x => !x.fusionado && clave(x.nombre) === q);
  if (c) return { c, suc: null };
  for (const x of datos.clientes) if (!x.fusionado) { const s = x.sucursales.find(y => clave(x.nombre + y.nombre) === q); if (s) return { c: x, suc: s.id }; }
  /* Un nombre ya fusionado lleva al cliente, o a la sucursal, que quedó. */
  c = datos.clientes.find(x => clave(x.nombre) === q);
  let suc = null;
  while (c?.fusionado) { suc = c.fusionadoSuc ?? suc; c = clientePorId(c.fusionado); }
  return c ? { c, suc: suc && sucursalDe(c, suc) ? suc : null } : null;
}
const buscarCliente = nombre => buscarDestino(nombre)?.c || null;
function crearCliente(nombre) {
  const c = { ...clienteVacio(), id: Math.max(0, ...datos.clientes.map(x => x.id)) + 1, nombre: nombre.trim().replace(/\s+/g, ' ') };
  datos.clientes.push(c); anotar(c, 'Creó el cliente');
  return c;
}
function crearSucursal(c, valores) {
  const s = { ...sucursalVacia(), ...valores, id: Math.max(0, ...datos.clientes.flatMap(x => x.sucursales.map(y => y.id))) + 1 };
  c.sucursales.push(s); return s;
}
/* Al montar un pedido: usa el que existe, lo reactiva si estaba inactivo, o lo crea. */
function asegurarDestino(nombre) {
  const d = buscarDestino(nombre);
  if (!d) return { clienteId: crearCliente(nombre).id, sucursalId: null };
  if (!d.c.activo) { d.c.activo = true; anotar(d.c, 'Se reactivó al montar un pedido'); }
  if (d.suc) sucursalDe(d.c, d.suc).activa = true;
  return { clienteId: d.c.id, sucursalId: d.suc };
}
/* Clientes y sucursales que se ofrecen al escribir en un pedido. */
const nombresActivos = () => datos.clientes.filter(c => c.activo && !c.fusionado).flatMap(c => [c.nombre, ...c.sucursales.filter(s => s.activa).map(s => nombreCompleto(c, s.id))]);
function sugerir(pre) {
  const v = $(pre + 'Cliente').value, q = clave(v), caja = $(pre === 'f' ? 'sug' : 'rSug');
  caja.innerHTML = q && !nombresActivos().includes(v) ? nombresActivos().filter(c => coincide(c, v)).sort(primeroLosQueEmpiezan(v)).slice(0, 8).map(c => `<button type="button" data-cliente="${esc(c)}">${esc(c)}</button>`).join('') : '';
}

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
  if (s === 0) return { c: 'verde', t: t ? `Pagado ${usd(a)}` : 'Pagado', saldo: 0 };
  return a > 0 ? { c: 'amarillo', t: `Resta ${usd(s)}`, saldo: s } : { c: 'rojo', t: `Debe ${usd(s)}`, saldo: s };
}

/* Lo que queda sin usar de un abono general. */
const resto = a => a.anulado ? 0 : cent(a.monto - pedidosDe({ id: a.clienteId }).reduce((s, p) => s + activos(p).reduce((t, x) => t + (x.grupo === a.id ? x.monto : 0), 0), 0));
const viejoPrimero = (a, b) => a.fecha.localeCompare(b.fecha) || a.id - b.id;
const conDeuda = (c, cuenta, suc) => pedidosDe(c).filter(p => (!suc || p.sucursalId === suc) && p.cuenta === cuenta && total(p) !== null && pago(p).saldo > 0).sort(viejoPrimero);
/* Divisa y BCV son cuentas aparte: nunca se compensan entre sí. */
function saldos(c, cuenta, suc) {
  const mios = pedidosDe(c).filter(p => (!suc || p.sucursalId === suc) && p.cuenta === cuenta && total(p) !== null);
  const debe = cent(mios.reduce((s, p) => s + Math.max(pago(p).saldo, 0), 0));
  const favor = cent(mios.reduce((s, p) => s + Math.max(-pago(p).saldo, 0), 0) + datos.abonos.filter(a => !suc && a.clienteId === c.id && a.cuenta === cuenta).reduce((s, a) => s + resto(a), 0));
  return { debe, favor };
}
/* Reparte un monto del pedido más viejo al más nuevo. */
/* "primero" dice adónde va antes el dinero: 'pedidos' o 'proyectos'. Lo que sobra pasa al otro grupo. */
function repartir(c, cuenta, monto, suc, primero = 'pedidos') {
  const partes = [], turno = p => (p.clase === 'proyecto') === (primero === 'proyectos') ? 0 : 1;
  for (const p of conDeuda(c, cuenta, suc).sort((a, b) => turno(a) - turno(b))) {
    if (monto <= 0) break;
    const q = cent(Math.min(monto, pago(p).saldo));
    partes.push([p, q]); monto = cent(monto - q);
  }
  return { partes, sobra: cent(monto) };
}
const nuevoGrupo = l => `${l}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
const agregarPago = (p, x) => p.pagos.push({ id: Math.max(0, ...p.pagos.map(y => y.id)) + 1, ...x });
/* Resumen de un pago para la confirmación. */
const detallePago = (cobro, resto) => [`${cobro.metodo}${cobro.banco ? ' ' + cobro.banco : ''}${cobro.ref ? ', referencia ' + cobro.ref : ''}, fecha ${larga(cobro.fecha)}.`, resto].filter(Boolean).join(' ');
/* Un pago mayor que la deuda siempre se confirma: así se evita un cero de más. */
const confirmarExceso = (sobra, sinMonto) => sinMonto ? confirm('Todavía no tiene monto. El pago quedará como adelanto. ¿Continuar?') : sobra <= 0 || confirm(`El pago supera lo que debe: quedarán ${usd(sobra)} a favor. ¿El monto está bien?`);
function abonar(c, cuenta, monto, cobro, suc, primero) {
  const a = { id: nuevoGrupo('A'), clienteId: c.id, cuenta, monto, ...cobro, quien: rol, hora: Date.now(), confirmado: false };
  const { partes } = repartir(c, cuenta, monto, suc, primero);
  datos.abonos.push(a);
  const { id, clienteId, cuenta: _c, monto: _m, ...igual } = a;
  partes.forEach(([p, q]) => { agregarPago(p, { ...igual, grupo: id, monto: q }); anotar(p, `Recibió ${usd(q)} de un abono general de ${usd(monto)}`); });
  anotar(c, `Registró abono de ${usd(monto)}, ${CUENTAS[cuenta]}, ${cobro.metodo}${suc ? ', sucursal ' + sucursalDe(c, suc).nombre : ''}`);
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
      const x = { grupo: nuevoGrupo('T'), metodo: 'Traslado', banco: '', ref: '', nota: '', fecha: dia(), tasa: null, quien: rol, hora: Date.now(), confirmado: true };
      agregarPago(o, { ...x, monto: -q }); agregarPago(p, { ...x, monto: q });
      anotar(o, `Pasó ${usd(q)} de saldo a favor a ${folio(p)}`); anotar(p, `Usó ${usd(q)} de saldo a favor de ${folio(o)}`); usado += q;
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
const delGrupo = g => [...datos.abonos.filter(a => a.id === g), ...cobrables().flatMap(p => p.pagos.filter(x => x.grupo === g))];
/* Nadie confirma un pago que recibió él mismo. */
const puedeConfirmar = m => !!yo().confirmar && !m.anulado && !m.confirmado && m.quien !== rol;
function confirmarPago(g) { delGrupo(g).forEach(x => { x.confirmado = true; }); cobrables().filter(p => p.pagos.some(x => x.grupo === g)).forEach(p => anotar(p, 'Confirmó un pago')); guardar(); }
function anularPago(g) {
  const todos = delGrupo(g), general = datos.abonos.find(a => a.id === g), monto = general ? general.monto : Math.abs(todos[0].monto);
  const motivo = prompt(general ? `Es un abono general de ${usd(monto)}: se anulará completo, en todos sus pedidos. ¿Por qué lo anulas?` : `¿Por qué anulas este pago de ${usd(monto)}?`)?.trim();
  if (!motivo) return false;
  todos.forEach(x => { x.anulado = true; });
  cobrables().filter(p => p.pagos.some(x => x.grupo === g)).forEach(p => anotar(p, `Anuló pago de ${usd(monto)}. Motivo: ${motivo}`));
  if (general) anotar(clientePorId(general.clienteId), `Anuló abono de ${usd(monto)}. Motivo: ${motivo}`);
  guardar(); return true;
}
function htmlMovimientos(lista, conPedidos) {
  return `<ul class="pagos">${lista.map(m => {
    const det = conPedidos || m.general || m.metodo === 'Traslado' ? m.partes.filter(([, q]) => q > 0).map(([p, q]) => `${folio(p)} ${usd(q)}`).join(', ') : '';
    const linea = (n, v) => v ? `<div><dt>${n}</dt><dd>${esc(v)}</dd></div>` : '';
    return `<li class="${m.anulado ? 'nulo' : ''}"><div class="mov"><div class="cab"><b>${usd(Math.abs(m.monto))}</b><span>${m.metodo === 'Traslado' ? 'Saldo a favor aplicado' : esc(m.metodo)}${conPedidos ? ', ' + CUENTAS[m.cuenta] : ''}</span></div>
      <dl>${linea('Fecha', larga(m.fecha))}${linea('Referencia', m.ref)}${linea('Banco', m.banco)}${linea('Tasa', m.tasa && String(m.tasa))}${linea(m.general ? 'Repartido en' : 'Aplicado a', det)}${linea('Nota', m.nota)}</dl><small>Lo registró ${nombreDe(m.quien)}, ${hora(m.hora)}</small></div>
      <span class="hacer">${m.anulado ? '<em class="rj">Anulado</em>' : (m.confirmado ? '<em class="vd">Confirmado</em>' : puedeConfirmar(m) ? `<button type="button" class="btn" data-ac="confirmar" data-grupo="${m.grupo}">Confirmar</button>` : '<em>Por confirmar</em>') + (yo().anular ? `<button type="button" class="btn" data-ac="anular" data-grupo="${m.grupo}">Anular</button>` : '')}</span></li>`;
  }).join('')}</ul>`;
}

/* ---------- Formulario de cobro ---------- */
const htmlCobro = () => `<div class="dos"><div class="linea">${campo('Monto recibido ($)', '<input id="gMonto" inputmode="decimal" autocomplete="off" placeholder="2.000,25">')}<button type="button" class="btn" data-ac="completo">Todo</button></div>${campo('Fecha del pago', `<input id="gFecha" type="date" value="${dia()}" max="${dia()}">`)}
  ${campo('Método de pago', '<select id="gMetodo"></select>')}${campo('Referencia', '<input id="iRef" autocomplete="off" maxlength="40">')}
  <div id="gBanco">${campo('Banco', '<input id="iBanco" autocomplete="off" maxlength="40" placeholder="Ej.: Banesco">')}</div><div id="gTasaCaja">${campo(NUBE ? 'Tasa BCV' : 'Tasa BCV (ejemplo)', `<input id="gTasa" inputmode="decimal" autocomplete="off" value="${NUBE ? '' : TASA_EJEMPLO}">`)}</div></div>
  <div style="margin-top:16px">${campo('Nota (opcional)', '<input id="iNota" autocomplete="off" maxlength="120">')}</div>
  <p id="gNota" class="nota" style="margin-top:12px"></p>`;
function verCobro(cuenta) {
  const sel = $('gMetodo');
  if (sel.dataset.cuenta !== cuenta) { const v = sel.value; sel.dataset.cuenta = cuenta; sel.innerHTML = '<option value="">Seleccionar…</option>' + opciones(METODOS_DE[cuenta], v); }
  const m = METODOS[sel.value] || [], monto = num($('gMonto').value) || 0, tasa = num($('gTasa').value), bcv = cuenta === 'BCV';
  $('gBanco').hidden = !m.includes('banco'); $('gTasaCaja').hidden = !bcv;
  $('iRef').placeholder = sel.value && !m.includes('ref') ? 'Opcional' : 'Número de referencia';
  return monto > 0 && bcv && tasa > 0 ? `Son Bs ${cent(monto * tasa).toLocaleString('es-VE', { minimumFractionDigits: 2 })}. ` : '';
}
/* Devuelve los datos del cobro, o nada si falta algo. */
function leerCobro(cuenta) {
  const metodo = $('gMetodo').value, fecha = $('gFecha').value;
  if (!fecha || fecha > dia()) return error('Revisa la fecha del pago: no puede ser futura.');
  if (!metodo) return error('Selecciona el método de pago.');
  const pide = METODOS[metodo], banco = pide.includes('banco') ? $('iBanco').value.trim() : '', ref = $('iRef').value.trim(), tasa = cuenta === 'BCV' ? num($('gTasa').value) : null;
  if (pide.includes('banco') && !banco) return error('Escribe el banco.');
  if (pide.includes('ref') && !clave(ref)) return error('Escribe la referencia.');
  const igual = x => !x.anulado && x.metodo === metodo && clave(x.ref) === clave(ref) && clave(x.banco) === clave(banco);
  if (clave(ref)) {
    const p = cobrables().find(o => o.pagos.some(igual)), a = datos.abonos.find(igual);
    if (p || a) return error(`Esa referencia ya está registrada ${p ? `en ${folio(p)}` : `en un abono de ${clientePorId(a.clienteId).nombre}`}.`);
  }
  if (tasa !== null && !(tasa > 0)) return error('Escribe la tasa BCV.');
  return { metodo, banco, ref, tasa, fecha, nota: $('iNota').value.trim() };
}
