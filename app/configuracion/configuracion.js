'use strict';
/* Configuración: el equipo, los permisos de cada rol y los cambios. Solo entra el Administrador. */
/* Las páginas se autorizan a cada persona. Lo demás viene del rol. */
const ABRIR = [['Páginas que puede abrir', { pedidos: 'Pedidos', proyectos: 'Proyecto', clientes: 'Clientes', compras: 'Compras y gastos fijos', estadisticas: 'Estadística' }]];
const PERMISOS = [
  ['Pedidos y proyectos', { crear: 'Montar pedidos y proyectos', operador: 'Elegir quién es el operador', metros: 'Poner y corregir metros', pasos: 'Marcar pasos de un proyecto', estado: 'Cambiar el estatus de cualquiera', datos: 'Corregir después de los 5 minutos' }],
  ['Dinero', { precio: 'Poner montos y precios', confirmar: 'Confirmar pagos', anular: 'Anular pagos', cuentas: 'Ver cuentas por cobrar en Estadística' }],
  ['Clientes', { desactivar: 'Desactivar clientes' }]
];
const PAGS = ABRIR[0][1];
const abre = g => g.rol === 'admin' ? 'Todas' : PAGINAS.filter(p => PAGS[p.id] && GENTE[g.id]?.[p.puede]).map(p => p.nombre).join(', ');
const soloPaginas = x => Object.fromEntries(Object.entries(x).filter(([k]) => PAGS[k]));
const NOMBRES = Object.assign({}, ...PERMISOS.map(x => x[1]));
const ENTRADA = '09:00';
const DAR = () => Object.keys(ROLES).filter(k => k !== 'admin');
let vista = 'equipo', abierto = null;

const persona = id => equipo.gente.find(g => g.id === id);
const hoyTarde = g => g.tardes[dia()];
const h12 = t => { const [h, m] = t.split(':').map(Number); return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'a. m.' : 'p. m.'}`; };
const cambio = t => { equipo.historial.unshift({ hora: Date.now(), quien: rol, texto: t }); equipo.historial.length = Math.min(equipo.historial.length, 300); };
const especiales = g => Object.keys(g.extra).filter(k => !PAGS[k]).length;

/* ---------- Pantalla ---------- */
const VISTAS = { equipo: 'Equipo', permisos: 'Permisos', historial: 'Cambios', ...(NUBE ? { datos: 'Datos' } : {}) };
const casillas = (tiene, nombre, dato, grupos = PERMISOS) => grupos.map(([t, l]) => `<fieldset><legend>${t}</legend>${Object.entries(l).map(([k, n]) => `<label class="llave"><span>${n}</span><input type="checkbox" role="switch" data-permiso="${k}" ${dato}${tiene(k) ? ' checked' : ''}></label>`).join('')}</fieldset>`).join('');
function pintar() {
  const puede = !!yo().config;
  $('sinAcceso').hidden = puede; $('contenido').hidden = !puede;
  if (!puede) return;
  $('filtros').innerHTML = Object.entries(VISTAS).map(([k, n]) => `<button type="button" data-vista="${k}" aria-pressed="${k === vista}">${n}</button>`).join('');
  $('nuevo').hidden = $('buscar').hidden = vista !== 'equipo';
  if (vista === 'equipo') {
    const q = $('buscar').value, l = equipo.gente.filter(g => !clave(q) || coincide(`${g.nombre} ${ROLES[g.rol].nombre} ${g.telefono}`, q)).sort((a, b) => b.activo - a.activo);
    $('caja').innerHTML = `<section class="tabla"><div class="cabecera" aria-hidden="true"><span>Nombre</span><span>Rol</span><span>Páginas que abre</span><span>Llegada de hoy</span><span>Estado</span></div><div id="lista">${l.map(g => {
      const t = hoyTarde(g), lleg = t ? `<span class="tarde">Tarde, ${h12(t)}</span>` : '<span>A tiempo</span>', r = ROLES[g.rol].nombre + (especiales(g) ? ' con cambios' : '');
      return pc.matches
        ? `<article class="fila${g.activo ? '' : ' off'}" data-id="${g.id}"><button type="button" class="cli">${esc(g.nombre)}</button><span><b class="rolp r-${g.rol}">${r}</b></span><span>${g.activo ? abre(g) || '<b class="ninguna">Ninguna</b>' : '—'}</span>${g.activo ? lleg : '<span>—</span>'}<span>${g.activo ? (NUBE ? (g.acceso ? 'Con acceso' : 'Sin acceso') : 'Activo') : 'Inactivo'}</span></article>`
        : `<article class="ficha${g.activo ? '' : ' off'}" data-id="${g.id}"><div><button type="button" class="cli">${esc(g.nombre)}</button><b class="rolp r-${g.rol}">${r}</b></div><div><span class="esp">${abre(g) || '<b class="ninguna">Sin páginas</b>'}</span>${g.activo ? lleg : '<span>Inactivo</span>'}</div></article>`;
    }).join('') || '<p class="vacio">Nadie coincide con la búsqueda.</p>'}</div></section>`;
  } else if (vista === 'permisos') {
    const abiertos = new Set([...$('caja').querySelectorAll('details[open]')].map(d => d.dataset.rol));
    $('caja').innerHTML = `<div class="roles"><p class="nota">Lo que cambies aquí vale para todos los que tengan ese rol. Las páginas no van aquí: se autorizan a cada persona, en Equipo. Configuración y fusionar clientes son solo del Administrador.</p>${DAR().map(k => {
      const n = Object.keys(NOMBRES).filter(p => ROLES[k][p]).length, gente = equipo.gente.filter(g => g.rol === k && g.activo).map(g => g.nombre);
      return `<details class="rolc" data-rol="${k}"${abiertos.has(k) ? ' open' : ''}><summary><span><b>${ROLES[k].nombre}</b><small>${gente.length ? esc(gente.join(', ')) : 'Sin personas'}</small></span><small>${n} permiso${n === 1 ? '' : 's'}</small></summary>${casillas(p => ROLES[k][p], ROLES[k].nombre, `data-rol="${k}"`)}</details>`;
    }).join('')}</div>`;
  } else if (vista === 'datos') {
    $('caja').innerHTML = `<div class="roles"><section class="rolc dato"><b>Respaldo</b><p class="nota">Descarga todos los clientes, pedidos, proyectos y pagos en un archivo. Hazlo cada semana y guárdalo fuera de este equipo.</p><button type="button" class="btn principal" id="bRespaldo">Descargar respaldo</button></section>
      ${NUBE.etapa === 'prueba' ? `<section class="rolc dato"><b>Traer datos de Comanda</b><p class="nota">${NUBE.importado ? `Última vez: ${hora(NUBE.importado)}<br>` : ''}Reemplaza todo lo de TuttoOS, también los proyectos, por los clientes y pedidos de Comanda. Lo que hayas probado aquí se pierde. Comanda no cambia.</p><button type="button" class="btn" id="bComanda">Traer de nuevo</button></section>` : ''}</div>`;
    $('bRespaldo').onclick = respaldo; if ($('bComanda')) $('bComanda').onclick = hojaComanda;
  } else $('caja').innerHTML = `<div class="roles">${equipo.historial.length ? `<ol class="hist">${equipo.historial.map(h => `<li>${esc(h.texto)}<br><time>${nombreDe(h.quien)}, ${hora(h.hora)}</time></li>`).join('')}</ol>` : '<p class="vacio">Todavía no hay cambios.</p>'}</div>`;
}

/* ---------- Datos ---------- */
function respaldo() {
  const a = document.createElement('a'), u = URL.createObjectURL(new Blob([JSON.stringify({ hecho: new Date().toISOString(), equipo, datos })], { type: 'application/json' }));
  a.href = u; a.download = `TuttoOS respaldo ${dia()}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(u), 5000); toast('✓ Respaldo descargado');
}
function hojaComanda() {
  abierto = null;
  mostrar('Traer datos de Comanda', `<p>Se reemplazará todo lo que hay en TuttoOS. Se guarda una copia de lo anterior en la base.</p>${campo('Tu nombre en Comanda', '<input id="cNombre" autocomplete="off" maxlength="60">')}${campo('Tu PIN de Comanda', '<input id="cPin" type="password" autocomplete="off" maxlength="60">')}<p id="err" class="error" role="alert"></p>`, '<button type="button" class="btn principal" data-ac="comanda">Reemplazar y traer</button>');
}

/* ---------- Persona ---------- */
const formPersona = g => `${campo('Nombre', `<input id="pNombre" maxlength="40" autocomplete="off" value="${esc(g.nombre)}">`)}
  ${g.rol === 'admin' ? '<p class="nota">Es el Administrador: tiene todos los permisos y no se puede desactivar.</p>' : campo('Rol', `<select id="pRol">${DAR().map(k => `<option value="${k}"${k === g.rol ? ' selected' : ''}>${ROLES[k].nombre}</option>`).join('')}</select>`)}
  ${campo('Teléfono, si quieres', `<input id="pTelefono" inputmode="tel" maxlength="30" autocomplete="off" value="${esc(g.telefono)}">`)}${campo('Nota, si quieres', `<input id="pNota" maxlength="120" autocomplete="off" value="${esc(g.nota)}">`)}`;
function hojaPersona(id) {
  const g = id ? persona(id) : personaNueva('', '', 'empleado');
  abierto = id;
  const tardes = Object.entries(g.tardes).filter(([f]) => f.slice(0, 7) === dia().slice(0, 7)).sort().reverse(), t = hoyTarde(g);
  mostrar(id ? esc(g.nombre) : 'Nueva persona', `${id && g.rol !== 'admin' ? `<section class="paso paginas">${casillas(k => GENTE[id][k], g.nombre, '', ABRIR)}${abre(g) ? '' : '<p class="nota">Sin ninguna, no verá nada aunque tenga su clave.</p>'}</section>` : ''}<div class="grupo">${formPersona(g)}</div><p id="err" class="error" role="alert"></p>
    ${id && g.activo ? `<section class="paso"><h3>Llegada de hoy</h3><p>${t ? `Llegó tarde, a las ${h12(t)}` : `A tiempo (${h12(ENTRADA)}). Anótalo solo si llega tarde.`}</p><div class="linea" style="margin-top:12px">${campo('Hora', `<input id="pHora" type="time" value="${t || ''}">`)}<button type="button" class="btn" data-ac="tarde">Llegó tarde</button></div>${t ? '<button type="button" class="enlace izq" data-ac="tiempo">Fue un error: llegó a tiempo</button>' : ''}
      <p class="nota">${tardes.length ? `Este mes: ${tardes.length} vez${tardes.length === 1 ? '' : 'es'} tarde. ${tardes.map(([f, h]) => `${larga(f)}, ${h12(h)}`).join('; ')}` : 'Este mes no ha llegado tarde.'}</p></section>` : ''}
    ${id && g.rol !== 'admin' ? `<details${especiales(g) ? ' open' : ''}><summary>Lo que puede hacer</summary><p class="nota">Vienen de su rol. Cambia uno solo si es una excepción.</p>${casillas(k => GENTE[id][k], g.nombre, '')}${especiales(g) ? '<button type="button" class="btn" data-ac="igualar">Volver a los de su rol</button>' : ''}</details>
      ${NUBE && g.activo ? `<section class="paso"><h3>Acceso</h3><p>${g.acceso ? 'Ya tiene su clave. Está cifrada y nadie puede leerla, pero puedes ponerle otra cuando quieras.' : 'Todavía no puede entrar. Ponle una clave tú, o dale un código para que invente la suya.'}</p><div class="botones"><button type="button" class="btn" data-ac="clave">Ponerle una clave</button><button type="button" class="btn" data-ac="acceso">Dar un código</button><button type="button" class="btn" data-ac="como">Entrar como ${esc(g.nombre)}</button></div></section>` : ''}
      <button type="button" class="enlace izq${g.activo ? ' peligro' : ''}" data-ac="activar">${g.activo ? 'Desactivar: ya no podrá entrar' : 'Activar de nuevo'}</button>` : ''}`,
    `<button type="button" class="btn principal" data-ac="guardar">Guardar</button>`);
  if (!id) $('pNombre').focus();
}
/* El nombre también se actualiza en los pedidos y proyectos de la persona. */
function renombrar(antes, ahora) {
  cobrables().forEach(p => { if (p.operador === antes) p.operador = ahora; if (p.seguimiento?.quien === antes) p.seguimiento.quien = ahora; });
  guardar();
}
const listo = t => { guardarEquipo(); pintar(); hojaPersona(abierto); avisar(t); };
const copiar = async t => { try { await navigator.clipboard.writeText(t); toast('✓ Copiado'); } catch { toast('No se pudo copiar.', true); } };
/* Tres palabras y tres números: fácil de dictar y difícil de adivinar. */
const PALABRAS = 'arena barco bosque brisa cacao campo canela casa cielo cobre coral cristal delfin dulce faro flor fuego gaviota girasol hoja isla jardin lago laurel libro limon lirio lluvia luna mango mapa mar melon miel monte nieve nube oliva palma papel perla piedra pino playa pluma puente puerto rama rio roble rosa sal selva silla sol tambor tierra tigre trigo valle vela verde viento zafiro'.split(' ');
const claveFacil = () => { const r = crypto.getRandomValues(new Uint32Array(4)); return [0, 1, 2].map(i => PALABRAS[r[i] % PALABRAS.length]).join('-') + '-' + (100 + r[3] % 900); };
const ACCIONES = {
  async acceso(g) {
    try {
      const r = await llamar('dar_acceso', { persona: g.id }), t = `Entra a ${location.origin}/app/\nElige tu nombre: ${g.nombre}\nCódigo: ${r.codigo}\nInventa tu clave y listo.`;
      mostrar(`Acceso para ${esc(g.nombre)}`, `<p>Dale estos datos en persona o por mensaje privado. El código sirve una sola vez y vence en 24 horas.</p><dl><div><dt>Nombre</dt><dd>${esc(g.nombre)}</dd></div><div><dt>Código</dt><dd class="codigo">${esc(r.codigo)}</dd></div></dl><button type="button" class="btn" id="bCopiar">Copiar instrucciones</button>`);
      $('bCopiar').onclick = () => copiar(t);
    } catch (x) { error(explicar(x)); }
  },
  /* Ver TuttoOS como esa persona, sin su clave. */
  como(g) { if (NUBE.pend) return error('Espera a que termine de guardar.'); almacen(sessionStorage, CLAVE_COMO, g.id); irA('pedidos'); },
  clave(g) {
    mostrar(`Clave para ${esc(g.nombre)}`, `${campo('Clave', `<input id="nClave" autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="100" value="${claveFacil()}">`)}<p class="nota">Puedes dejar esta o escribir otra: al menos 10 caracteres, con letras.</p>${g.acceso ? '<p>La clave que tiene ahora dejará de servir. Se cerrarán sus sesiones y tendrá que activar Face ID otra vez.</p>' : ''}<p id="err" class="error" role="alert"></p>`, '<button type="button" class="btn principal" data-ac="poner">Guardar clave</button>');
  },
  async poner(g, b) {
    const c = $('nClave').value.trim(), m = malaClave(c); if (m) return error(m);
    b.disabled = true; $('err').textContent = '';
    try {
      const r = await pedir('/functions/v1/acceso', { accion: 'poner', persona: g.id, clave: c }, await token()); if (!r.j?.ok) throw new Error(r.j?.error || SIN_RED);
      g.acceso = true; pintar();
      const t = `Entra a ${location.origin}/app/\nElige tu nombre: ${g.nombre}\nClave: ${c}`;
      mostrar(`Listo: ${esc(g.nombre)}`, `<p>Anótala o cópiala ahora. Después no se puede volver a ver, pero puedes ponerle otra.</p><dl><div><dt>Nombre</dt><dd>${esc(g.nombre)}</dd></div><div><dt>Clave</dt><dd class="codigo">${esc(c)}</dd></div></dl><button type="button" class="btn" id="bCopiar">Copiar para enviársela</button>`);
      $('bCopiar').onclick = () => copiar(t);
    } catch (x) { b.disabled = false; error(explicar(x)); }
  },
  async comanda(g, b) {
    const n = $('cNombre').value.trim(), p = $('cPin').value; if (!n || !p) return error('Escribe tu nombre y tu PIN.');
    b.disabled = true; b.textContent = 'Trayendo…'; $('err').textContent = '';
    try { await llamar('importar', { datos: await leerComanda(n, p) }); await recargar(); } catch (x) { $('cPin').value = ''; b.disabled = false; b.textContent = 'Reemplazar y traer'; error(explicar(x)); }
  },
  cerrar() { $('hoja').close(); },
  guardar(g) {
    const nombre = limpio($('pNombre').value), otro = equipo.gente.find(x => x !== g && clave(x.nombre) === clave(nombre)), r = $('pRol')?.value || 'admin', telefono = $('pTelefono').value.trim(), nota = $('pNota').value.trim();
    if (!clave(nombre)) return error('Escribe el nombre.');
    if (otro) return error(`Ya existe ${otro.nombre}. Agrega el apellido para distinguirlos.`);
    if (!g) {
      const n = Math.max(0, ...equipo.gente.map(x => Number(/^p(\d+)$/.exec(x.id)?.[1] || 0))) + 1;
      equipo.gente.push(personaNueva('p' + n, nombre, r, { telefono, nota })); cambio(`Añadió a ${nombre}, ${ROLES[r].nombre}`);
      abierto = 'p' + n; return listo(`${nombre} añadido. Ahora elige qué páginas puede abrir`);
    }
    if (nombre === g.nombre && r === g.rol && telefono === g.telefono && nota === g.nota) return toast('No hay cambios');
    if (nombre !== g.nombre) { cambio(`Cambió el nombre: ${g.nombre} → ${nombre}`); renombrar(g.nombre, nombre); g.nombre = nombre; }
    if (r !== g.rol) { cambio(`Cambió el rol de ${nombre}: ${ROLES[g.rol].nombre} → ${ROLES[r].nombre}`); g.rol = r; g.extra = soloPaginas(g.extra); }
    if (telefono !== g.telefono || nota !== g.nota) cambio(`Cambió los datos de ${nombre}`);
    g.telefono = telefono; g.nota = nota; listo('Cambios guardados');
  },
  tarde(g) {
    const h = $('pHora').value;
    if (!h || h <= ENTRADA) return error(`La hora debe ser después de las ${h12(ENTRADA)}`);
    g.tardes[dia()] = h; cambio(`${g.nombre} llegó tarde el ${larga(dia())}, a las ${h12(h)}`); listo('Llegada anotada');
  },
  tiempo(g) { delete g.tardes[dia()]; cambio(`Corrigió la llegada de ${g.nombre} del ${larga(dia())}: a tiempo`); listo('Llegada corregida'); },
  igualar(g) { g.extra = soloPaginas(g.extra); cambio(`${g.nombre} volvió a los permisos de ${ROLES[g.rol].nombre}`); listo('Permisos de su rol'); },
  activar(g) {
    if (g.activo && !confirm(`${g.nombre} ya no podrá entrar. Su historial se conserva. ¿Desactivar?`)) return;
    g.activo = !g.activo; cambio(`${g.activo ? 'Activó' : 'Desactivó'} a ${g.nombre}`); listo(g.activo ? 'Activo de nuevo' : 'Desactivado');
  }
};

/* ---------- Cargar el equipo desde un enlace privado ----------
   Los nombres viajan después del #, que el navegador nunca envía al servidor. */
function importar() {
  if (NUBE) return;
  const m = /^#equipo=([\w-]+)$/.exec(location.hash); if (!m) return;
  history.replaceState(null, '', location.pathname);
  try {
    const l = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(m[1].replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)))).map(([nombre, r]) => [limpio(nombre), r]);
    if (!l.length || l.length > 60 || l.filter(x => x[1] === 'admin').length !== 1 || l.some(([n, r]) => !clave(n) || !Object.hasOwn(ROLES, r)) || new Set(l.map(x => clave(x[0]))).size !== l.length) throw 0;
    if (!confirm(`¿Cargar este equipo?\n\n${l.map(([n, r]) => `${n}: ${ROLES[r].nombre}`).join('\n')}`)) return;
    /* La primera persona de cada rol toma los datos de ejemplo de ese rol. */
    const usados = new Set(), viejos = Object.fromEntries(equipo.gente.map(g => [g.id, g.nombre]));
    equipo.gente = l.map(([nombre, r]) => { let id = r, i = 1; while (usados.has(id)) id = r + ++i; usados.add(id); return deMuestra(id, nombre, r); });
    equipo.gente.forEach(g => { if (viejos[g.id] && viejos[g.id] !== g.nombre) renombrar(viejos[g.id], g.nombre); });
    rol = 'admin'; try { localStorage.setItem('tuttoos_muestra_rol', rol); } catch { /* sin almacenamiento */ }
    cambio(`Cargó el equipo: ${l.length} personas`); guardarEquipo(); toast(`✓ Equipo cargado: ${l.length} personas`);
  } catch { toast('El enlace del equipo no es válido.', true); }
}

/* ---------- Eventos ---------- */
document.addEventListener('cambiorol', () => { if ($('hoja').open) $('hoja').close(); pintar(); });
$('buscar').oninput = pintar; pc.onchange = pintar;
$('nuevo').onclick = () => hojaPersona(null);
$('filtros').onclick = e => { const b = e.target.closest('[data-vista]'); if (b) { vista = b.dataset.vista; pintar(); } };
$('caja').onclick = e => { const f = e.target.closest('[data-id]'); if (f) hojaPersona(f.dataset.id); };
$('caja').onchange = e => {
  const { rol: r, permiso: p } = e.target.dataset; if (!p) return;
  const si = e.target.checked;
  (equipo.roles[r] ||= {})[p] = si; cambio(`${ROLES[r].nombre}: ${si ? 'puede' : 'ya no puede'} ${NOMBRES[p].toLowerCase()}`);
  guardarEquipo(); pintar(); $('caja').querySelector(`input[data-rol="${r}"][data-permiso="${p}"]`).focus(); toast('✓ Permiso guardado');
};
$('hoja').onclick = e => { if (e.target === $('hoja')) return $('hoja').close(); const b = e.target.closest('[data-ac]'); if (b) ACCIONES[b.dataset.ac](persona(abierto), b); };
$('hoja').onchange = e => {
  const p = e.target.dataset.permiso; if (!p) return;
  const g = persona(abierto), si = e.target.checked, plegado = $('hoja').querySelector('details').open, y = $('hoja').querySelector('.cuerpo').scrollTop;
  if (!!ROLES[g.rol][p] === si) delete g.extra[p]; else g.extra[p] = si;
  cambio(PAGS[p] ? `${g.nombre}: ${si ? 'puede' : 'ya no puede'} abrir ${PAGS[p]}` : `${g.nombre}: ${si ? 'puede' : 'ya no puede'} ${NOMBRES[p].toLowerCase()}`); guardarEquipo(); pintar(); hojaPersona(abierto);
  $('hoja').querySelector('details').open = plegado; $('hoja').querySelector('.cuerpo').scrollTop = y; $('hoja').querySelector(`[data-permiso="${p}"]`).focus({ preventScroll: true }); toast('✓ Permiso guardado');
};
$('hoja').onclose = () => { abierto = null; };
importar(); pintar();
