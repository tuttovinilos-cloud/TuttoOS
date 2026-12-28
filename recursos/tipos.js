'use strict';
/* Tipos de trabajo de un proyecto. Cada uno dice qué se elige y qué pasos genera.
   Sale del informe maestro de corpóreos: solo reglas confirmadas. Los proveedores externos van sin nombre porque este repositorio es público. */
const MM = (...n) => n.map(x => `${x} mm`);
const EXTERNO = (n, quien) => ({ n, externo: quien });
const acrilico = o => o.acabado === 'Vinil impreso' ? ['Imprimir el vinil', 'Laminar el vinil sobre el acrílico', 'Cortar el acrílico con láser'] : o.acabado === 'Pintado' ? ['Pintar el acrílico', 'Cortar el acrílico con láser'] : ['Cortar el acrílico con láser'];
const ACABADOS = ['Color sólido', 'Vinil impreso', 'Pintado'];
const espesorAcrilico = o => o.acabado === 'Color sólido' ? MM(3, 5) : MM(3, 1, 2, 5, 8);
const TIPOS = {
  'Corte láser': { servicio: 1, pasos: () => ['Preparar el archivo', 'Cortar con láser'] },
  'Corte router': { servicio: 1, pasos: () => ['Preparar el archivo', 'Cortar con router'] },
  'Impresión 3D': { servicio: 1, pasos: () => ['Preparar el archivo', 'Imprimir en 3D'] },
  'Servicio de soldadura': { servicio: 1, pasos: () => [EXTERNO('Soldar', 'Soldador')] },
  'Otro servicio': { servicio: 1, pasos: () => [] },
  'PVC laminado': { campos: { espesor: ['Espesor del PVC', MM(3, 6, 9, 15, 18)], canto: ['Canto', ['Crudo', 'Pintado']] }, luz: ['Posterior'],
    pasos: o => ['Imprimir el vinil', 'Laminar el vinil sobre el PVC', 'Cortar el PVC con router', o.canto === 'Pintado' && 'Pintar el canto'] },
  'Acrílico': { campos: { acabado: ['Acabado', ACABADOS], espesor: ['Espesor', espesorAcrilico] }, luz: ['Posterior'], pasos: acrilico },
  'PVC + acrílico': { campos: { base: ['Espesor del PVC', MM(3, 6, 9, 15, 18)], canto: ['Canto del PVC', ['Crudo', 'Pintado']], acabado: ['Acabado del acrílico', ACABADOS], espesor: ['Espesor del acrílico', espesorAcrilico] }, luz: ['Posterior'],
    pasos: o => ['Cortar el PVC con router', ...acrilico(o), o.canto === 'Pintado' && 'Pintar el canto del PVC', 'Pegar el acrílico al PVC'] },
  'Automotriz': { campos: { espesor: ['Espesor del PVC', [...MM(6, 9, 15, 18), '30 mm (15 + 15)']] }, luz: ['Posterior'],
    pasos: o => ['Cortar el PVC con router', o.espesor?.startsWith('30') && 'Unir las dos láminas de 15 mm con Super Glue', EXTERNO('Pintura automotriz', 'Pintor')] },
  'Front Lit': { campos: { base: ['Base de PVC', MM(9, 5)], banda: ['Altura de la banda', ['4 cm', '6 cm', '10 cm']], acabadoBanda: ['Acabado de la banda', ['Color de stock', 'Vinil', 'Pintura']] }, luz: ['Frontal', 'Posterior', 'Ambas'],
    pasos: o => ['Cortar la base de PVC con router', 'Cortar el frontal de acrílico con láser', 'Doblar la banda de aluminio', o.acabadoBanda === 'Vinil' && 'Rotular la banda con vinil', o.acabadoBanda === 'Pintura' && 'Pintar la banda', 'Unir banda y acrílico con Super Glue', 'Reforzar la unión con silicón', 'Colocar la base de PVC'] },
  'Acero': { campos: { material: ['Material', ['Galvanizado', 'Inoxidable']], metodo: ['Construcción', ['Frontal completo', 'Con ribete y acrílico']] }, luz: o => o.metodo === 'Con ribete y acrílico' ? ['Frontal'] : ['Posterior'],
    pasos: o => o.metodo === 'Con ribete y acrílico' ? ['Cortar el frontal con ribete', 'Cortar el acrílico', 'Doblar la banda con pestaña', 'Unir la banda', 'Pegar el acrílico', 'Cortar la base de PVC', 'Atornillar la base a la pestaña'] : ['Preparar la lámina frontal', 'Doblar la banda', EXTERNO('Soldar frontal y banda', 'Soldador')] },
  'Neón': { fijaciones: ['Pernos'], plantillas: ['Sin plantilla', 'Papel bond'], integrada: 1,
    pasos: () => ['Cortar el acrílico de 8 mm con router', 'Colocar la cinta LED', 'Soldar las conexiones', 'Cablear y conectar', 'Colocar el silicón sobre la cinta', 'Preparar transformador y cable'] },
  'Caja de luz': { luz: ['Frontal'], porDefinir: 1, pasos: () => [] },
  'Otro letrero': { luz: ['Frontal', 'Posterior', 'Ambas'], porDefinir: 1, pasos: () => [] }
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
  if (!t.integrada) l.push(['luz', 'Iluminación', ['Sin luz', ...valor(t.luz, o)]]);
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
    luz && `Colocar ${o.tecnologia === 'Módulos LED' ? 'módulos' : 'cinta'} LED${o.luz === 'Ambas' ? ', frontal y posterior' : `, luz ${o.luz.toLowerCase()}`}`, luz && 'Cablear, soldar y aislar', luz && 'Calcular y conectar el transformador', conLuz && o.ambiente === 'Exterior' && 'Colocar caja de paso', conLuz && 'Probar la iluminación',
    ['Papel bond', 'Bond y cartón'].includes(o.plantilla) && 'Imprimir plantilla en bond', ['Cartón', 'Bond y cartón'].includes(o.plantilla) && 'Cortar plantilla de cartón con láser',
    !t.servicio && o.fijacion && o.fijacion !== 'Por definir' && `Preparar fijación: ${o.fijacion.toLowerCase()}`, o.instalacion === 'Sí' && 'Instalar en sitio', o.instalacion === 'Sí' && conLuz && 'Conectar y probar en sitio',
    ...x.manuales
  ].filter(Boolean).map(y => typeof y === 'string' ? { n: y } : y);
}
/* Lo que falta decidir antes de fabricar. Se avisa, no se inventa. */
const porDefinir = x => [TIPOS[x.tipo].porDefinir && !x.manuales.length && 'los pasos', !TIPOS[x.tipo].servicio && !Object.keys(x.op).length && 'la ficha', x.op.fijacion === 'Por definir' && 'la fijación', !TIPOS[x.tipo].servicio && !x.medidas && 'las medidas'].filter(Boolean);
const avance = p => { const t = p.trabajos.flatMap(x => pasosDe(x).map(y => !!x.hechos[y.n])); return [t.filter(Boolean).length, t.length]; };
