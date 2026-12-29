'use strict';
/* Tipos de trabajo de un proyecto. Cada uno dice qué se elige y qué etapas genera.
   Sale del informe maestro de corpóreos: solo reglas confirmadas. Los proveedores externos van sin nombre porque este repositorio es público. */
const MM = (...n) => n.map(x => `${x} mm`);
/* Cada paso se escribe "Etapa|Paso". La etapa es lo único que se marca; los pasos dicen qué incluye. */
const EXTERNO = (n, quien) => { const [e, m] = n.split('|'); return { e, n: m, externo: quien }; };
const acrilico = o => o.acabado === 'Vinil impreso' ? ['Impresión|Imprimir el vinil', 'Impresión|Laminar el vinil sobre el acrílico', 'Corte|Cortar el acrílico con láser'] : o.acabado === 'Pintado' ? ['Pintura|Pintar el acrílico', 'Corte|Cortar el acrílico con láser'] : ['Corte|Cortar el acrílico con láser'];
const ACABADOS = ['Color sólido', 'Vinil impreso', 'Pintado'];
const espesorAcrilico = o => o.acabado === 'Color sólido' ? MM(3, 5) : MM(3, 1, 2, 5, 8);
const TIPOS = {
  'Corte láser': { servicio: 1, pasos: () => ['Corte|Preparar el archivo', 'Corte|Cortar con láser'] },
  'Corte router': { servicio: 1, pasos: () => ['Corte|Preparar el archivo', 'Corte|Cortar con router'] },
  'Impresión 3D': { servicio: 1, pasos: () => ['Impresión 3D|Preparar el archivo', 'Impresión 3D|Imprimir en 3D'] },
  'Servicio de soldadura': { servicio: 1, pasos: () => [EXTERNO('Soldadura|Soldar', 'Soldador')] },
  'Otro servicio': { servicio: 1, pasos: () => ['Trabajo|Hacer el trabajo'] },
  'PVC laminado': { campos: { espesor: ['Espesor del PVC', MM(3, 6, 9, 15, 18)], canto: ['Canto', ['Crudo', 'Pintado']] }, luz: ['Posterior'],
    pasos: o => ['Impresión|Imprimir el vinil', 'Impresión|Laminar el vinil sobre el PVC', 'Corte|Cortar el PVC con router', o.canto === 'Pintado' && 'Canto|Pintar el canto'] },
  'Acrílico': { campos: { acabado: ['Acabado', ACABADOS], espesor: ['Espesor', espesorAcrilico] }, luz: ['Posterior'], pasos: acrilico },
  'PVC + acrílico': { campos: { base: ['Espesor del PVC', MM(3, 6, 9, 15, 18)], canto: ['Canto del PVC', ['Crudo', 'Pintado']], acabado: ['Acabado del acrílico', ACABADOS], espesor: ['Espesor del acrílico', espesorAcrilico] }, luz: ['Posterior'],
    pasos: o => ['Corte|Cortar el PVC con router', ...acrilico(o), o.canto === 'Pintado' && 'Canto|Pintar el canto del PVC', 'Armado|Pegar el acrílico al PVC'] },
  'Automotriz': { campos: { espesor: ['Espesor del PVC', [...MM(6, 9, 15, 18), '30 mm (15 + 15)']] }, luz: ['Posterior'],
    pasos: o => ['Corte|Cortar el PVC con router', o.espesor?.startsWith('30') && 'Armado|Unir las dos láminas de 15 mm con Super Glue', EXTERNO('Pintura|Pintura automotriz', 'Pintor')] },
  'Front Lit': { campos: { base: ['Base de PVC', MM(9, 5)], banda: ['Altura de la banda', ['4 cm', '6 cm', '10 cm']], acabadoBanda: ['Acabado de la banda', ['Color de stock', 'Vinil', 'Pintura']] }, luz: ['Frontal', 'Posterior', 'Ambas'],
    pasos: o => ['Corte|Cortar la base de PVC con router', 'Corte|Cortar el frontal de acrílico con láser', 'Banda|Doblar la banda de aluminio', o.acabadoBanda === 'Vinil' && 'Banda|Rotular la banda con vinil', o.acabadoBanda === 'Pintura' && 'Banda|Pintar la banda', 'Armado|Unir banda y acrílico con Super Glue', 'Armado|Reforzar la unión con silicón', 'Armado|Colocar la base de PVC'] },
  'Acero': { campos: { material: ['Material', ['Galvanizado', 'Inoxidable']], metodo: ['Construcción', ['Frontal completo', 'Con ribete y acrílico']] }, luz: o => o.metodo === 'Con ribete y acrílico' ? ['Frontal'] : ['Posterior'],
    pasos: o => o.metodo === 'Con ribete y acrílico' ? ['Corte|Cortar el frontal con ribete', 'Corte|Cortar el acrílico', 'Banda|Doblar la banda con pestaña', 'Armado|Unir la banda', 'Armado|Pegar el acrílico', 'Armado|Cortar la base de PVC', 'Armado|Atornillar la base a la pestaña'] : ['Corte|Preparar la lámina frontal', 'Banda|Doblar la banda', EXTERNO('Soldadura|Soldar frontal y banda', 'Soldador')] },
  'Neón': { fijaciones: ['Pernos'], plantillas: ['Sin plantilla', 'Papel bond'], integrada: 1,
    pasos: () => ['Corte|Cortar el acrílico de 8 mm con router', 'Luz|Colocar la cinta LED', 'Luz|Soldar las conexiones', 'Luz|Cablear y conectar', 'Luz|Colocar el silicón sobre la cinta', 'Luz|Preparar transformador y cable'] },
  /* Etapas generales de la caja de luz; el detalle fino falta confirmarlo en el taller. */
  'Caja de luz': { luz: ['Frontal'], siempreLuz: 1, pasos: () => ['Impresión|Imprimir y laminar la gráfica', 'Corte|Cortar PVC, perfiles y acrílico', 'Armado|Armar la caja'] },
  'Otro letrero': { luz: ['Frontal', 'Posterior', 'Ambas'], pasos: () => ['Fabricación|Fabricar'] }
};
const FIJACIONES = ['Por definir', 'Cinta doble faz', 'Pernos', 'Tornillos', 'Separadores', 'Silicón', 'Estructura de soporte'];
const PLANTILLAS = ['Sin plantilla', 'Papel bond', 'Cartón', 'Bond y cartón'];
const LED = { 'Cinta LED': ['3.000 K', '4.500 K', '10.000 K'], 'Módulos LED': ['3.500 K', '6.500 K'] };
const valor = (x, o) => typeof x === 'function' ? x(o) : x;
/* Campos que se muestran según lo elegido. Lo que no aplica, no aparece. */
function camposDe(tipo, o) {
  const t = TIPOS[tipo], l = Object.entries(t.campos || {}).map(([k, [n, v]]) => [k, n, valor(v, o)]);
  if (t.servicio) return l;
  l.push(['ambiente', 'Ubicación', ['Interior', 'Exterior']]);
  if (!t.integrada) l.push(['luz', 'Iluminación', [...(t.siempreLuz ? [] : ['Sin luz']), ...valor(t.luz, o)]]);
  if (!t.integrada && o.luz && o.luz !== 'Sin luz') { l.push(['tecnologia', 'Tipo de LED', o.ambiente === 'Exterior' ? ['Módulos LED', 'Cinta LED'] : ['Cinta LED', 'Módulos LED']]); l.push(['temperatura', 'Color de luz', LED[o.tecnologia] || LED['Cinta LED']]); }
  l.push(['fijacion', 'Fijación', t.fijaciones || FIJACIONES], ['plantilla', 'Plantilla', t.plantillas || PLANTILLAS], ['instalacion', 'Lo instalamos nosotros', ['No', 'Sí']]);
  return l;
}
/* Deja solo opciones válidas: si algo cambia, lo incompatible vuelve a la primera opción. */
function ajustar(tipo, o) {
  const n = { ...o };
  for (let i = 0; i < 3; i++) for (const [k, , v] of camposDe(tipo, n)) if (!v.includes(n[k])) n[k] = v[0];
  const hay = new Set(camposDe(tipo, n).map(x => x[0]));
  return Object.fromEntries(Object.entries(n).filter(([k]) => hay.has(k)));
}
function pasosDe(x) {
  const t = TIPOS[x.tipo], o = x.op, luz = !t.servicio && !t.integrada && o.luz && o.luz !== 'Sin luz', conLuz = luz || t.integrada;
  return [...t.pasos(o),
    luz && `Luz|Colocar ${o.tecnologia === 'Módulos LED' ? 'módulos' : 'cinta'} LED${o.luz === 'Ambas' ? ', frontal y posterior' : `, luz ${o.luz.toLowerCase()}`}`, luz && 'Luz|Cablear, soldar y aislar', luz && 'Luz|Calcular y conectar el transformador', conLuz && o.ambiente === 'Exterior' && 'Luz|Colocar caja de paso', conLuz && 'Luz|Probar la iluminación',
    ['Papel bond', 'Bond y cartón'].includes(o.plantilla) && 'Fijación|Imprimir plantilla en bond', ['Cartón', 'Bond y cartón'].includes(o.plantilla) && 'Fijación|Cortar plantilla de cartón con láser',
    !t.servicio && o.fijacion && o.fijacion !== 'Por definir' && `Fijación|Preparar fijación: ${o.fijacion.toLowerCase()}`, o.instalacion === 'Sí' && 'Instalación|Instalar en sitio', o.instalacion === 'Sí' && conLuz && 'Instalación|Conectar y probar en sitio',
    ...x.manuales.map(n => ({ e: n, n }))
  ].filter(Boolean).map(y => { if (typeof y !== 'string') return y; const [e, n] = y.split('|'); return { e, n }; });
}
/* Lo que falta decidir antes de fabricar. Se avisa, no se inventa. */
const porDefinir = x => [!TIPOS[x.tipo].servicio && !Object.keys(x.op).length && 'la ficha', x.op.fijacion === 'Por definir' && 'la fijación', !TIPOS[x.tipo].servicio && !x.medidas && 'las medidas'].filter(Boolean);
/* Etapas de un trabajo, en el orden en que terminan. "fuera" dice desde cuándo la tiene el proveedor:
   se guarda junto a lo hecho para que la base también lo firme. */
const AFUERA = 'Afuera: ';
function etapasDe(x) {
  const m = new Map();
  for (const y of pasosDe(x)) { const e = m.get(y.e) || { n: y.e, pasos: [] }; m.delete(y.e); m.set(y.e, e); e.pasos.push(y.n); if (y.externo) e.externo = y.externo; }
  return [...m.values()].map(e => { const h = e.pasos.map(n => x.hechos[n]); return { ...e, hecho: h.every(Boolean) ? h.reduce((a, b) => b.hora > a.hora ? b : a) : null, fuera: x.hechos[AFUERA + e.n] || null }; });
}
/* Lo que ya no aplica no puede quedar como hecho. */
function limpiarHechos(x) { const hay = new Set(etapasDe(x).flatMap(e => [...e.pasos, AFUERA + e.n])); Object.keys(x.hechos).forEach(n => { if (!hay.has(n)) delete x.hechos[n]; }); }
const avance = p => { const t = p.trabajos.flatMap(etapasDe); return [t.filter(e => e.hecho).length, t.length]; };
