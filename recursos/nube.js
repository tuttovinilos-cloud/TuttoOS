'use strict';
/* La base de TuttoOS: entrar, traer los datos y guardar cada cambio.
   La pantalla se actualiza al momento y el cambio sale enseguida. La base revisa los permisos y, si no lo acepta, la pantalla vuelve a lo guardado. */
const BASE = 'https://qnlyowkarzvabfjiosiu.supabase.co', LLAVE = 'sb_publishable_u7__s4FH9mpPnkQV1PRqbg_HrCN0zfe';
const SESION = 'tuttoos_sesion_v2', USUARIO = 'tuttoos_usuario', MUESTRA = 'tuttoos_ver_muestra', TIPOS_FICHA = ['clientes', 'pedidos', 'proyectos', 'abonos', 'fusiones', 'proveedores', 'insumos', 'gastos', 'compras', 'cortes'];
const almacen = (a, k, v) => { try { if (v === undefined) return a.getItem(k); if (v === null) a.removeItem(k); else a.setItem(k, v); } catch { /* sin almacenamiento */ } return null; };
class Vencida extends Error {}
class Rechazo extends Error {}
const SIN_RED = 'No hay conexión. Intenta de nuevo.';
async function pedir(ruta, cuerpo, token, metodo = 'POST') {
  const r = await fetch(BASE + ruta, { method: metodo, headers: { apikey: LLAVE, 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) }, ...(metodo === 'GET' ? {} : { body: JSON.stringify(cuerpo ?? {}) }) });
  const t = await r.text(); let j = null; try { j = t ? JSON.parse(t) : null; } catch { /* respuesta que no es de la base */ }
  return { ok: r.ok, estado: r.status, j };
}

/* ---------- Sesión ---------- */
let pase = null, renovando = null;
const guardarSesion = s => { pase = { token: s.access_token, hasta: Date.now() + ((s.expires_in || 3600) - 90) * 1000 }; almacen(localStorage, SESION, s.refresh_token); };
/* Entre varias pestañas solo una renueva a la vez. */
const conTurno = f => navigator.locks ? navigator.locks.request('tuttoos-sesion', f) : f();
async function token(forzar) {
  if (!forzar && pase && pase.hasta > Date.now()) return pase.token;
  renovando ||= conTurno(async () => {
    const r = almacen(localStorage, SESION); if (!r) throw new Vencida();
    const s = await pedir('/auth/v1/token?grant_type=refresh_token', { refresh_token: r });
    if (s.j?.access_token) { guardarSesion(s.j); return pase.token; }
    if (s.estado >= 400 && s.estado < 500 && s.estado !== 429) { almacen(localStorage, SESION, null); throw new Vencida(); }
    throw new TypeError('sin red');
  }).finally(() => { renovando = null; });
  return renovando;
}
async function llamar(funcion, datosF) {
  for (let v = 0; ; v++) {
    const r = await pedir('/rest/v1/rpc/' + funcion, datosF, await token(v > 0));
    if (r.ok) return r.j;
    if (r.estado === 401 && !v) continue;
    if (r.j?.code === '42501' || r.estado === 401) throw new Vencida(r.j?.message);
    if (r.j?.code) throw new Rechazo(/^P000/.test(r.j.code) ? r.j.message : 'La base no aceptó el cambio.');
    throw new TypeError('sin red');
  }
}
const explicar = x => x instanceof Vencida ? 'Tu sesión terminó. Entra otra vez.' : x instanceof TypeError ? SIN_RED : x.name === 'QuotaExceededError' ? 'Este navegador no tiene espacio para los datos.' : x.message;

/* ---------- Copia local ---------- */
const sinVinculo = d => JSON.stringify(d);
/* Desde que se decide recargar, la copia nueva ya no se toca. */
let saliendo = false, sueltas = () => [];
const persistir = () => { if (saliendo) return; NUBE.sueltas = sueltas(); try { sessionStorage.setItem(CLAVE_NUBE, JSON.stringify(NUBE)); } catch { /* sin espacio: se vuelve a leer al abrir */ } };
const equipoDe = r => ({ gente: r.gente, roles: r.roles || {}, historial: r.historial || [] });
/* Primera lectura: arma la copia y abre la página con ella. */
async function abrir() {
  const r = await llamar('leer', { desde: 0, generacion: 0 });
  const n = { yo: r.yo, usuario: r.usuario, gen: r.gen, rev: r.rev, etapa: r.etapa, importado: r.importado, hora: Date.now(), equipo: equipoDe(r), revs: {}, pend: null, datos: Object.fromEntries(TIPOS_FICHA.map(t => [t, []])) };
  r.fichas.forEach(f => { n.datos[f.t].push(f.d); n.revs[f.t + '/' + f.i] = f.r; });
  sessionStorage.setItem(CLAVE_NUBE, JSON.stringify(n)); almacen(sessionStorage, MUESTRA, null);
}
const recargar = async () => { await abrir(); saliendo = true; location.reload(); };

/* ---------- Guardar ---------- */
if (NUBE) {
  /* La foto es lo último que se mandó o llegó. Comparar con ella dice qué cambió. */
  const fotos = new Map(), mapas = {};
  let enviando = false, sucio = false, espera = 0, porPintar = false;
  const todas = f => TIPOS_FICHA.forEach(t => datos[t].forEach(d => f(t, d)));
  /* Lo que quedó sin mandar antes de recargar no tiene foto: así se vuelve a mandar. */
  const faltaban = new Set(NUBE.sueltas || []);
  todas((t, d) => { if (!faltaban.has(t + '/' + d.id)) fotos.set(t + '/' + d.id, sinVinculo(d)); });
  sueltas = () => { const l = []; todas((t, d) => { if (fotos.get(t + '/' + d.id) !== sinVinculo(d)) l.push(t + '/' + d.id); }); return l; };
  const deTipo = t => mapas[t] ||= new Map(datos[t].map(d => [String(d.id), d]));
  /* El punto de arriba: verde en línea, amarillo sin internet, rojo si algo no se guardó. */
  const estado = (t, c = '') => { const e = $('sinc'); if (!e || (e.textContent === t && e.className === c)) return; if (c === 'sin' && e.className !== 'sin') toast('Sin internet. Lo que cambies se guarda cuando vuelva.'); e.textContent = t; e.className = c; };
  const enLinea = () => estado('En línea'), sinInternet = () => estado('Sin internet', 'sin');
  const repintar = () => {
    /* No se repinta mientras alguien escribe en la lista o tiene una ventana abierta. */
    if (document.querySelector('dialog[open]') || document.activeElement?.matches('#lista input,#lista select')) { porPintar = true; return; }
    porPintar = false; document.dispatchEvent(new Event('cambiodatos'));
  };
  $('hoja').addEventListener('close', () => { if (porPintar) setTimeout(repintar); });
  $('lista')?.addEventListener('focusout', () => { if (porPintar) setTimeout(repintar, 50); });
  /* Pone una ficha que llegó de la base, conservando el mismo objeto que usa la pantalla. */
  function poner(f) {
    const vieja = f.de ? f.t + '/' + f.de : null, k = f.t + '/' + f.i, o = deTipo(f.t).get(String(f.de ?? f.i)), ahora = o && sinVinculo(o);
    if (vieja) { NUBE.revs[k] = f.r; delete NUBE.revs[vieja]; fotos.delete(vieja); mapas[f.t].delete(String(f.de)); mapas[f.t].set(String(f.i), o); }
    if (!f.de && (NUBE.revs[k] || 0) >= f.r) return false;
    NUBE.revs[k] = f.r;
    if (o) { Object.keys(o).forEach(x => delete o[x]); Object.assign(o, f.d); } else { datos[f.t].push(f.d); mapas[f.t].set(String(f.i), f.d); if (['pedidos', 'proyectos'].includes(f.t)) vincular(f.d); }
    fotos.set(k, sinVinculo(f.d)); return ahora !== sinVinculo(f.d);
  }
  function juntarCambios() {
    const l = [];
    datos.fusiones.forEach(f => { f.id ||= nuevoGrupo('F'); });
    TIPOS_FICHA.forEach(t => { mapas[t] = null; });
    todas((t, d) => { const k = t + '/' + d.id, j = sinVinculo(d); if (fotos.get(k) !== j) l.push({ t, i: String(d.id), r: NUBE.revs[k] ?? null, d: JSON.parse(j) }); });
    return l;
  }
  async function enviar() {
    if (enviando) { sucio = true; return; }
    enviando = true;
    try {
      do {
        sucio = false;
        if (!NUBE.pend) { const c = juntarCambios(); if (!c.length) break; NUBE.pend = { op: crypto.randomUUID(), cambios: c }; }
        persistir(); estado('Guardando…');
        const mandado = new Map(NUBE.pend.cambios.map(c => [c.t + '/' + c.i, JSON.stringify(c.d)])), r = await llamar('guardar', { op: NUBE.pend.op, cambios: NUBE.pend.cambios });
        NUBE.pend = null; espera = 0; let otro = false;
        for (const f of r) {
          const k = f.t + '/' + (f.de ?? f.i), o = deTipo(f.t).get(String(f.de ?? f.i));
          if (f.de && ['pedidos', 'proyectos'].includes(f.t)) toast(`Otra persona usó ese número: quedó como ${f.t === 'proyectos' ? 'P-' + f.d.numero : '#' + f.i}`);
          /* Si se siguió cambiando mientras se guardaba, eso va en el próximo envío. */
          if (!f.de && o && sinVinculo(o) !== mandado.get(k)) { NUBE.revs[k] = f.r; fotos.set(k, sinVinculo(f.d)); sucio = true; } else if (poner(f)) otro = true;
        }
        if (sueltas().length) sucio = true;
        indice = null; persistir(); enLinea();
        if (otro) repintar();
      } while (sucio);
    } catch (x) {
      if (x instanceof TypeError) { espera = Math.min(espera ? espera * 2 : 3000, 60000); persistir(); sinInternet(); setTimeout(enviar, espera); }
      else if (x instanceof Vencida) { persistir(); estado('Sin guardar', 'mal'); entrada('Tu sesión terminó. Entra otra vez y se guarda lo que faltó.'); }
      else { NUBE.pend = null; await deshacer(x.message); }
    } finally { enviando = false; }
  }
  /* La base no lo aceptó: se vuelve a lo guardado y se dice por qué. */
  async function deshacer(motivo) {
    almacen(sessionStorage, 'tuttoos_aviso', motivo);
    try { await recargar(); } catch { saliendo = true; almacen(sessionStorage, CLAVE_NUBE, null); location.reload(); }
  }
  const aviso = almacen(sessionStorage, 'tuttoos_aviso');
  if (aviso) { almacen(sessionStorage, 'tuttoos_aviso', null); setTimeout(() => toast('No se guardó. ' + aviso, true), 100); }
  document.addEventListener('guardar', () => { enviar(); });
  /* Equipo y permisos */
  const vistos = new WeakSet(equipo.historial);
  document.addEventListener('equipo', async () => {
    const h = equipo.historial.filter(x => !vistos.has(x)); h.forEach(x => vistos.add(x)); persistir(); estado('Guardando…');
    try { await llamar('guardar_equipo', { gente: equipo.gente, cambios_roles: equipo.roles, textos: h.map(x => x.texto).reverse() }); enLinea(); } catch (x) { if (x instanceof Rechazo) deshacer(x.message); else { if (x instanceof TypeError) sinInternet(); else estado('Sin guardar', 'mal'); toast('No se guardó. ' + explicar(x), true); h.forEach(y => vistos.delete(y)); } }
  });

  /* ---------- Cambios de los demás ---------- */
  async function traer() {
    if (enviando || NUBE.pend || document.hidden || saliendo) return;
    try {
      const r = await llamar('leer', { desde: NUBE.rev, generacion: NUBE.gen });
      if (enviando || NUBE.pend) return;
      if (r.todo && r.gen !== NUBE.gen) { if (document.querySelector('dialog[open]')) return; return recargar(); }
      let algo = false;
      r.fichas.forEach(f => { const o = deTipo(f.t).get(f.i); if (!o || fotos.get(f.t + '/' + f.i) === sinVinculo(o)) { if (poner(f)) algo = true; } });
      NUBE.rev = r.rev; NUBE.hora = Date.now();
      const e = JSON.stringify(equipoDe(r)), abre = () => PAGINAS.map(p => !!yo()[p.puede]).join(), antes = abre();
      if (e !== JSON.stringify(equipo) && !document.querySelector('dialog[open]')) { NUBE.equipo = equipo = JSON.parse(e); equipo.historial.forEach(x => vistos.add(x)); armarEquipo(); /* Si cambió lo que puede abrir, se trae todo otra vez: la base decide qué manda. */ if (antes !== abre()) return recargar(); pintarRol(); pintarMenu(); algo = true; }
      if (algo) { indice = null; completarCatalogos(); persistir(); repintar(); }
      enLinea();
    } catch (x) { if (x instanceof Vencida) { persistir(); entrada(x.message && x.message !== 'No tienes acceso.' ? x.message : 'Tu sesión terminó. Entra otra vez.'); } else if (x instanceof TypeError) sinInternet(); }
  }
  setInterval(traer, 15000); document.addEventListener('visibilitychange', traer); addEventListener('online', () => { if (NUBE.pend) enviar(); else traer(); }); addEventListener('offline', sinInternet);
  setTimeout(() => { if (NUBE.pend || faltaban.size) enviar(); else traer(); }, 300);
  addEventListener('beforeunload', e => { if (!saliendo && (enviando || NUBE.pend)) { persistir(); e.preventDefault(); } });
}

/* ---------- Face ID o huella ---------- */
const b64 = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const de64 = t => Uint8Array.from(atob(t.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)).buffer;
const opcionesLlave = o => { const p = { ...(o.publicKey || o) }; p.challenge = de64(p.challenge); if (p.user) p.user = { ...p.user, id: de64(p.user.id) }; ['allowCredentials', 'excludeCredentials'].forEach(k => { if (p[k]) p[k] = p[k].map(c => ({ ...c, id: de64(c.id) })); }); return p; };
const llaveJSON = c => { const r = c.response, x = { clientDataJSON: b64(r.clientDataJSON) }; if (r.attestationObject) Object.assign(x, { attestationObject: b64(r.attestationObject), transports: r.getTransports?.() || [] }); else Object.assign(x, { authenticatorData: b64(r.authenticatorData), signature: b64(r.signature), ...(r.userHandle ? { userHandle: b64(r.userHandle) } : {}) }); return { id: c.id, rawId: b64(c.rawId), type: c.type, authenticatorAttachment: c.authenticatorAttachment || undefined, clientExtensionResults: c.getClientExtensionResults(), response: x }; };
const hayLlaves = !!window.PublicKeyCredential && isSecureContext;
async function activarLlave() {
  const t = await token(), o = await pedir('/auth/v1/passkeys/registration/options', {}, t);
  if (!o.ok) throw new Error(o.j?.error_code === 'passkey_disabled' ? 'Face ID todavía no está encendido en Supabase.' : 'No se pudo activar. Intenta más tarde.');
  const c = await navigator.credentials.create({ publicKey: opcionesLlave(o.j.options) }), v = await pedir('/auth/v1/passkeys/registration/verify', { challenge_id: o.j.challenge_id, credential: llaveJSON(c) }, t);
  if (!v.ok) throw new Error('No se pudo registrar este equipo.');
}

/* ---------- Pantalla de entrada ---------- */
const dlg = document.createElement('dialog'); dlg.className = 'entrada'; dlg.setAttribute('aria-labelledby', 'tituloEntrada'); document.body.append(dlg);
const cajaClave = (id, n, auto, ph = '') => `<div class="campo"><label for="${id}"><span>${n}</span></label><div class="pin"><input id="${id}" type="password" autocomplete="${auto}" autocapitalize="off" spellcheck="false" maxlength="100" placeholder="${ph}" required><button type="button" class="btn" data-ver="${id}" aria-label="Mostrar" aria-pressed="false">Ver</button></div></div>`;
function marco(titulo, cuerpo) {
  dlg.innerHTML = `<form class="tarjeta"><header><img src="${RAIZ}recursos/logo-tutto.svg" alt="Tutto Vinilos" width="150" height="45"><h2 id="tituloEntrada">${titulo}</h2></header>${cuerpo}</form>`;
  if (!dlg.open) dlg.showModal();
}
dlg.addEventListener('click', e => {
  const b = e.target.closest('[data-ver]'); if (!b) return;
  const i = $(b.dataset.ver), v = i.type === 'password'; i.type = v ? 'text' : 'password'; b.textContent = v ? 'Ocultar' : 'Ver'; b.setAttribute('aria-pressed', v); b.setAttribute('aria-label', v ? 'Ocultar' : 'Mostrar'); i.focus();
});
/* Ejecuta el envío del formulario con el botón ocupado y el error a la vista. */
function alEnviar(f) {
  dlg.querySelector('form').onsubmit = async e => {
    e.preventDefault(); const b = dlg.querySelector('.principal'), t = b.textContent; b.disabled = true; b.textContent = 'Un momento…'; $('enErr').textContent = '';
    try { await f(p => { b.textContent = p; }); } catch (x) { $('enErr').textContent = explicar(x); b.disabled = false; b.textContent = t; }
  };
}
const malaClave = c => c.length < 10 ? 'La clave debe tener al menos 10 letras o números.' : /^\d+$/.test(c) ? 'Usa también letras, no solo números.' : new Set(c).size < 5 ? 'Esa clave es muy fácil. Usa una frase corta.' : '';
async function conClave(usuario, clv) {
  const s = await pedir('/auth/v1/token?grant_type=password', { email: `${clave(usuario)}@equipo.tuttovinilos.com`, password: clv });
  if (!s.j?.access_token) throw new Error(s.estado === 429 ? 'Demasiados intentos. Espera unos minutos.' : s.estado < 500 ? 'La clave no es correcta.' : SIN_RED);
  await dentro(s.j, usuario);
}
async function dentro(s, usuario) {
  guardarSesion(s); if (usuario) almacen(localStorage, USUARIO, usuario.trim());
  /* Con cambios sin guardar y la misma persona, se sigue donde estaba. */
  if (NUBE?.pend) { const r = await llamar('leer', { desde: NUBE.rev, generacion: NUBE.gen }); if (r.yo === NUBE.yo) return location.reload(); }
  await recargar();
}
const acceso = async c => { const r = await pedir('/functions/v1/acceso', c); if (!r.j?.session) throw new Error(r.j?.error || SIN_RED); return r.j; };
const reglaClave = '<p class="nota">Al menos 10 caracteres, con letras. Una frase corta es fácil de recordar.</p>';
const err = t => `<p id="enErr" class="error" role="alert">${esc(t || '')}</p>`;

/* Una sola pantalla: se elige el nombre y ella pide lo que falta.
   Con clave: la clave. Sin clave todavía: el administrador usa su PIN de Comanda; los demás, el código que él les da. */
let nombres = null;
async function entrada(aviso = '') {
  marco('Iniciar sesión', `<button type="button" class="btn huella" id="enLlave" hidden>Entrar con Face ID o huella</button>
    ${campo('Usuario', '<select id="enUsuario" autocomplete="username" required><option value="">Cargando nombres…</option></select>')}<div id="enPide" class="pide"></div>
    ${err(aviso)}<button type="submit" class="btn principal" disabled>Entrar</button><div class="opciones"><button type="button" class="enlace" id="enOlvido" hidden>Olvidé mi clave</button><button type="button" class="enlace" id="enMuestra">Ver la muestra</button></div>`);
  $('enMuestra').onclick = verMuestra;
  dlg.querySelector('form').onsubmit = e => e.preventDefault();
  prepararLlave();
  try { const r = await pedir('/rest/v1/rpc/usuarios'); if (!Array.isArray(r.j)) throw new TypeError(); nombres = r.j; } catch {
    if (!$('enPide')) return;
    $('enUsuario').innerHTML = '<option value="">Sin conexión</option>'; $('enPide').innerHTML = '<button type="button" class="btn" id="enOtra">Intentar de nuevo</button>'; $('enOtra').onclick = () => entrada(aviso); return;
  }
  if (!$('enPide')) return;
  const ultimo = almacen(localStorage, USUARIO);
  $('enUsuario').innerHTML = '<option value="">Elige tu nombre</option>' + nombres.map(p => `<option value="${esc(p.usuario)}"${p.usuario === ultimo ? ' selected' : ''}>${esc(p.nombre)}</option>`).join('');
  $('enUsuario').onchange = () => { $('enErr').textContent = ''; pideDe(); };
  if ($('enUsuario').value) pideDe(); else $('enUsuario').focus();
}
function pideDe(olvido) {
  const p = nombres.find(x => x.usuario === $('enUsuario').value), b = dlg.querySelector('.principal'), nueva = p && (!p.listo || olvido);
  b.disabled = !p || (olvido && p.admin); $('enOlvido').hidden = !p || !p.listo; $('enOlvido').textContent = olvido ? 'Volver' : 'Olvidé mi clave'; $('enOlvido').onclick = () => { $('enErr').textContent = ''; pideDe(!olvido); };
  b.textContent = nueva && !b.disabled ? 'Crear mi clave y entrar' : 'Entrar';
  $('enPide').innerHTML = !p ? '' : !nueva ? cajaClave('enClave', 'Clave', 'current-password')
    : p.admin && olvido ? '<p>Por seguridad, la clave del administrador solo se cambia desde tu cuenta de Supabase: proyecto TuttoOS, Authentication, Users.</p>'
    : p.admin ? `<p><b>Hola, ${esc(p.nombre)}. Todavía no tienes clave.</b> Créala ahora: demuestra que eres tú con tu PIN de Comanda.</p>${cajaClave('enPin', 'Tu PIN de Comanda', 'off')}${cajaClave('enNueva', 'Inventa tu clave nueva', 'new-password')}${reglaClave}`
    : `<p>${olvido ? '' : `<b>Hola, ${esc(p.nombre)}. Todavía no tienes clave.</b> `}Pide un código al administrador y crea tu clave aquí.</p>${campo('Código', '<input id="enCodigo" autocomplete="one-time-code" autocapitalize="characters" spellcheck="false" maxlength="20" required>')}${cajaClave('enNueva', 'Inventa tu clave nueva', 'new-password')}${reglaClave}`;
  $('enPide').querySelector('input')?.focus();
  if (!p) return;
  alEnviar(async paso => {
    if (!nueva) return conClave(p.usuario, $('enClave').value);
    const c = $('enNueva').value, m = malaClave(c); if (m) throw new Error(m);
    if (!p.admin) { const r = await acceso({ accion: 'activar', usuario: p.usuario, codigo: $('enCodigo').value, clave: c }); return dentro(r.session, r.usuario); }
    const r = await acceso({ accion: 'primera', nombre: p.nombre, pin: $('enPin').value, clave: c });
    guardarSesion(r.session); almacen(localStorage, USUARIO, r.usuario);
    paso('Trayendo tus datos…');
    try {
      /* Los nombres de Comanda se reconocen con el equipo que ya está en la base. */
      const g = await llamar('leer', { desde: 0, generacion: 0 }); equipo = equipoDe(g); armarEquipo();
      await llamar('importar', { datos: await traerComanda(r.comanda) });
    } catch (x) { almacen(sessionStorage, 'tuttoos_aviso', 'Tu clave quedó creada, pero faltó traer los datos: ' + explicar(x) + ' Hazlo desde Configuración.'); }
    await recargar();
  });
}
/* El reto se pide antes para que el teléfono muestre Face ID al primer toque. */
function prepararLlave() {
  if (!hayLlaves) return;
  let reto = null;
  const pedirReto = async () => { try { const r = await pedir('/auth/v1/passkeys/authentication/options', {}); reto = r.ok ? r.j : null; } catch { reto = null; } if ($('enLlave')) $('enLlave').hidden = !reto; };
  pedirReto();
  $('enLlave').onclick = async () => {
    const o = reto; $('enErr').textContent = '';
    try {
      const c = await navigator.credentials.get({ publicKey: opcionesLlave(o.options) }), v = await pedir('/auth/v1/passkeys/authentication/verify', { challenge_id: o.challenge_id, credential: llaveJSON(c) }), s = v.j?.session || v.j;
      if (!s?.access_token) throw new Error('Este equipo no está registrado. Entra con tu clave y actívalo.');
      await dentro(s);
    } catch (x) { if ($('enErr')) $('enErr').textContent = x.name === 'NotAllowedError' ? 'No se completó. Intenta otra vez o usa tu clave.' : explicar(x); pedirReto(); }
  };
}
const verMuestra = () => { almacen(sessionStorage, MUESTRA, '1'); if (NUBE) { saliendo = true; almacen(sessionStorage, CLAVE_NUBE, null); location.reload(); } else dlg.close(); };

/* ---------- Mi cuenta y punto de conexión ---------- */
async function salir() {
  if (NUBE?.pend && !confirm('Hay cambios sin guardar. Si sales ahora se pierden. ¿Salir?')) return;
  try { await pedir('/auth/v1/logout?scope=local', {}, await token()); } catch { /* la sesión ya no servía */ }
  saliendo = true;
  [SESION].forEach(k => almacen(localStorage, k, null)); [CLAVE_NUBE, MUESTRA].forEach(k => almacen(sessionStorage, k, null)); location.reload();
}
function miCuenta() {
  marco(esc(yo().nombre), `<p class="nota">${esc(yo().rol)} · Usuario: ${esc(NUBE.usuario || '')}</p>${NUBE.etapa === 'prueba' ? '<p class="nota">Etapa de prueba: lo que cambies se guarda en TuttoOS, no en Comanda.</p>' : ''}${hayLlaves ? '<button type="button" class="btn principal" id="cuLlave">Activar Face ID o huella en este equipo</button>' : ''}
    <button type="button" class="btn" id="cuClave">Cambiar mi clave</button><button type="button" class="btn" id="cuSalir">Salir</button>${err()}<button type="button" class="enlace" id="cuCerrar">Cerrar</button>`);
  $('cuCerrar').onclick = () => dlg.close(); $('cuSalir').onclick = salir; dlg.querySelector('form').onsubmit = e => e.preventDefault();
  if ($('cuLlave')) $('cuLlave').onclick = async e => { const b = e.target; b.disabled = true; $('enErr').textContent = ''; try { await activarLlave(); dlg.close(); toast('✓ Listo. La próxima vez entra con Face ID o huella'); } catch (x) { $('enErr').textContent = x.name === 'InvalidStateError' ? 'Este equipo ya está activado.' : x.name === 'NotAllowedError' ? 'No se completó.' : explicar(x); b.disabled = false; } };
  $('cuClave').onclick = () => {
    marco('Cambiar mi clave', `${cajaClave('enVieja', 'Tu clave actual', 'current-password')}${cajaClave('enNueva', 'Tu clave nueva', 'new-password')}${reglaClave}${err()}<button type="submit" class="btn principal">Cambiar</button><button type="button" class="enlace" id="enVolver">Volver</button>`);
    $('enVolver').onclick = miCuenta; $('enVieja').focus();
    alEnviar(async () => {
      const c = $('enNueva').value, m = malaClave(c); if (m) throw new Error(m);
      const s = await pedir('/auth/v1/token?grant_type=password', { email: `${NUBE.usuario}@equipo.tuttovinilos.com`, password: $('enVieja').value }); if (!s.j?.access_token) throw new Error('La clave actual no es correcta.');
      guardarSesion(s.j); const r = await pedir('/auth/v1/user', { password: c }, pase.token, 'PUT'); if (!r.ok) throw new Error('No se pudo cambiar. Prueba con otra clave.');
      dlg.close(); toast('✓ Clave cambiada');
    });
  };
}
{
  const f = document.querySelector('.aviso');
  if (NUBE) {
    f.hidden = true; $('cuenta').insertAdjacentHTML('beforebegin', `<span id="sinc" role="status">En línea</span>`);
    if ($('reiniciar')) $('reiniciar').hidden = true;
    $('cuenta').onclick = miCuenta;
  } else {
    f.innerHTML = '<strong>Muestra.</strong> Los datos son inventados. <button type="button" id="verReales">Entrar a TuttoOS</button>'; $('verReales').onclick = () => entrada();
    if (almacen(localStorage, SESION)) { marco('Abriendo TuttoOS…', '<p class="nota">Trayendo tus datos.</p>'); recargar().catch(x => entrada(explicar(x))); } else if (!almacen(sessionStorage, MUESTRA)) entrada();
  }
  /* Escape no puede saltarse la entrada cuando la sesión terminó. */
  dlg.oncancel = e => { if (NUBE && !$('cuCerrar')) e.preventDefault(); else if (!NUBE) almacen(sessionStorage, MUESTRA, '1'); };
}
