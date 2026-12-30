// ==== Versión real: cuentas y notas en la base de datos ====
const URL_NUBE = 'https://yysjedrdyvnxweduivjx.supabase.co';
// Llave pública: solo identifica el proyecto. Los permisos los decide la base de datos.
const LLAVE = 'sb_publishable_ZBijwNO_w3sz9FRddjn3ew_ay7hz83x';
if (top !== self) { document.body.textContent = ''; throw new Error('No se puede usar dentro de otra página'); }
const sb = supabase.createClient(URL_NUBE, LLAVE, { auth: { detectSessionInUrl: false, storageKey: 'notas:sesion' } });

let foto = new Map(), fila_ = Promise.resolve(), pend = 0, vivo = false, miNombre = '';
const AV = 'notas:avisado';
const leeAv = () => { try { return JSON.parse(localStorage.getItem(AV)) || {}; } catch { return {}; } };
const CAMPOS = ['titulo','detalle','desde','hasta','hora','prec','por_confirmar','hecho','grupo_id','cuenta_regresiva'];
const aFila = n => ({ titulo:n.titulo.slice(0,300), detalle:n.detalle.slice(0,5000), desde:n.cuando?.desde ?? null, hasta:n.cuando?.hasta ?? null, hora:n.cuando?.hora ?? null, prec:n.cuando?.prec ?? null, por_confirmar:!!n.cuando?.porConfirmar, hecho:n.hecho, grupo_id:n.espacio === 'yo' ? null : n.espacio, cuenta_regresiva:!!n.cuenta });
const retrato = n => ({ f:aFila(n), con:[...n.con], dueno:n.dueno });
const deFila = (r, con, cod, av) => ({ id:r.id, titulo:r.titulo, detalle:r.detalle, cuando:r.prec ? { desde:r.desde, hasta:r.hasta, prec:r.prec, hora:r.hora ? r.hora.slice(0,5) : null, porConfirmar:r.por_confirmar } : null, dueno:r.dueno, espacio:r.grupo_id || 'yo', con, hecho:r.hecho, cuenta:r.cuenta_regresiva, avisado:av || '', ...(cod ? { cod } : {}) });
const ok = r => { if (r.error) throw r.error; return r.data; };

async function todas(tabla, cols, orden) {
  const l = [];
  for (let i = 0; ; i += 1000) { const x = ok(await sb.from(tabla).select(cols).order(orden[0]).order(orden[1] || orden[0]).range(i, i+999)); l.push(...x); if (x.length < 1000) return l; }
}
// trae todo lo que esta cuenta puede ver; no pisa cambios que van en camino ni una ventana abierta
async function recarga(forzar) {
  if (!vivo || (!forzar && (pend || $('dlg').open))) return;
  const antes = pend;
  const [pe, gr, mi, no, np, co] = await Promise.all([todas('personas','id,nombre',['id']), todas('grupos','id,nombre,codigo',['nombre','id']), todas('grupo_miembros','grupo_id,persona_id',['grupo_id','persona_id']), todas('notas','*',['id']), todas('nota_personas','nota_id,persona_id',['nota_id','persona_id']), todas('nota_codigos','nota_id,codigo',['nota_id'])]);
  if (!vivo || (!forzar && (pend !== antes || $('dlg').open))) return;
  const av = leeAv(), con = {}, cod = Object.fromEntries(co.map(x => [x.nota_id, x.codigo]));
  np.forEach(x => (con[x.nota_id] ||= []).push(x.persona_id));
  S.personas = pe; S.grupos = gr.map(g => ({ ...g, miembros:mi.filter(m => m.grupo_id === g.id).map(m => m.persona_id) }));
  S.notas = no.map(r => deFila(r, con[r.id] || [], cod[r.id], av[r.id]));
  foto = new Map(S.notas.map(n => [n.id, retrato(n)]));
  miNombre = persona(S.yo);
  pinta();
}
const alaFila = fn => {
  pend++;
  const p = fila_.then(fn);
  fila_ = p.catch(() => {}).finally(() => pend--);
  return p;
};
function fallo(e) {
  console.error(e?.code || e?.message);
  const red = !navigator.onLine || /fetch|network/i.test(e?.message || '');
  toast(red ? 'Sin conexión: no se guardó el último cambio' : 'No se pudo guardar ese cambio', 'Recargar', () => recarga(true).catch(() => {}));
  if (!red) fila_.then(() => recarga(true)).catch(() => {});
}
NUBE = {
  admin: false,
  // compara lo que hay en pantalla con lo último guardado y manda solo lo que cambió
  guardar() {
    const ops = [], ids = new Set(S.notas.map(n => n.id));
    try { localStorage.setItem(AV, JSON.stringify(Object.fromEntries(S.notas.filter(n => n.avisado).map(n => [n.id, n.avisado])))); } catch {}
    for (const n of S.notas) {
      const v = foto.get(n.id), h = retrato(n);
      if (!v) {
        ops.push(() => sb.from('notas').insert({ id:n.id, ...h.f }));
        h.con.forEach(p => ops.push(() => sb.from('nota_personas').insert({ nota_id:n.id, persona_id:p })));
      } else {
        const c = {}; for (const k of CAMPOS) if (h.f[k] !== v.f[k]) c[k] = h.f[k];
        if (Object.keys(c).length) ops.push(async () => { const r = await sb.from('notas').update(c).eq('id', n.id).select('id'); return !r.error && !r.data.length ? { error:{ message:'sin acceso' } } : r; });
        if (h.f.grupo_id === null) {
          h.con.filter(p => !v.con.includes(p)).forEach(p => ops.push(() => sb.from('nota_personas').insert({ nota_id:n.id, persona_id:p })));
          v.con.filter(p => !h.con.includes(p)).forEach(p => ops.push(() => sb.from('nota_personas').delete().eq('nota_id', n.id).eq('persona_id', p)));
        }
      }
      foto.set(n.id, h);
    }
    const fuera = [...foto.keys()].filter(id => !ids.has(id));
    if (fuera.length) { fuera.forEach(id => foto.delete(id)); for (let i = 0; i < fuera.length; i += 100) ops.push(() => sb.from('notas').delete().in('id', fuera.slice(i, i+100))); }
    if (persona(S.yo) !== miNombre) { miNombre = persona(S.yo); const nombre = miNombre.slice(0,60); ops.push(() => sb.from('personas').update({ nombre }).eq('id', S.yo)); }
    if (ops.length) alaFila(async () => { for (const o of ops) ok(await o()); }).catch(fallo);
  },
  async codigoNota(n) { try { n.cod = await alaFila(async () => ok(await sb.rpc('crear_codigo_nota', { nota:n.id }))); return true; } catch (e) { fallo(e); return false; } },
  async quitarCodigo(n) { try { await alaFila(async () => ok(await sb.from('nota_codigos').delete().eq('nota_id', n.id))); return true; } catch (e) { fallo(e); return false; } },
  async crearGrupo(nombre) { try { await alaFila(async () => ok(await sb.rpc('crear_grupo', { nombre:nombre.slice(0,60) }))); await recarga(true); return true; } catch (e) { fallo(e); return false; } },
  async usarCodigo(codigo) {
    try {
      const r = await alaFila(async () => ok(await sb.rpc('usar_codigo', { codigo })));
      if (!r) return { error:'Ese código no sirve. Revísalo o pide uno nuevo.' };
      await recarga(true); return r;
    } catch (e) { return { error: /demasiados/.test(e?.message) ? 'Fueron demasiados intentos. Espera una hora.' : 'No se pudo revisar el código. Checa tu conexión.' }; }
  },
  async salir() {
    await fila_;
    try { const s = await (await navigator.serviceWorker.getRegistration())?.pushManager?.getSubscription(); if (s) { await sb.rpc('desuscribir', { endpoint:s.endpoint }); await s.unsubscribe(); } } catch {}
    try { localStorage.removeItem(AV); } catch {}
    await sb.auth.signOut({ scope:'local' }); location.reload();
  },
  panel, atajo, avisos
};

// ---- pantallas de entrada ----
function puerta(html) {
  $('puerta').innerHTML = html; $('puerta').hidden = false; document.querySelector('.wrap').hidden = true;
  if ($('dlg').open) $('dlg').close();
  $('puerta').querySelector('input')?.focus();
}
const err = t => { const e = $('pe'); if (e) e.textContent = t; };
const campo = (id, t, x) => `<label for="${id}">${t}</label><input id="${id}" ${x}>`;
async function ocupado(b, fn) { b.disabled = true; try { await fn(); } catch (e) { console.error(e?.code || e?.message); err('No se pudo conectar. Checa tu internet e intenta otra vez.'); } finally { b.disabled = false; } }

function pideEntrar(aviso = '') {
  puerta(`<form id="pf"><h1>Remi</h1><p class="hint">Entra con tu cuenta.</p>${campo('co','Correo','type="email" autocomplete="username" inputmode="email" required')}${campo('cl','Contraseña','type="password" autocomplete="current-password" required')}<p class="err" id="pe" role="alert">${esc(aviso)}</p><button class="p">Entrar</button><button type="button" id="nu">Tengo un código de invitación</button></form>`);
  $('nu').onclick = pideCuenta;
  $('pf').onsubmit = e => { e.preventDefault(); ocupado(e.submitter || $('pf').querySelector('.p'), async () => {
    err(''); const { error } = await sb.auth.signInWithPassword({ email:$('co').value.trim(), password:$('cl').value });
    if (error) return err(error.status === 429 ? 'Fueron demasiados intentos. Espera unos minutos.' : error.status ? 'El correo o la contraseña no coinciden.' : 'No se pudo conectar. Checa tu internet.');
    await sigue();
  }); };
}
const ERR = { codigo:'Ese código no sirve o ya venció. Pide uno nuevo.', espera:'Fueron demasiados intentos. Espera una hora.', correo:'Revisa el correo. Si estás recuperando tu cuenta, usa el mismo de siempre.', correo_usado:'Ese correo ya tiene cuenta. Entra con tu contraseña.', clave_corta:'La contraseña debe tener al menos 12 caracteres.', clave_filtrada:'Esa contraseña ya se filtró en internet. Escoge otra.' };
function pideCuenta() {
  puerta(`<form id="pf"><h1>Crea tu cuenta</h1><p class="hint">Usa el código que te mandaron. Si estás recuperando tu cuenta, también es aquí.</p>${campo('ci','Código de invitación','autocomplete="off" autocapitalize="characters" placeholder="XXXX-XXXX-XXXX" required')}${campo('co','Correo','type="email" autocomplete="username" inputmode="email" required')}${campo('cl','Contraseña (12 caracteres o más)','type="password" autocomplete="new-password" minlength="12" required')}${campo('c2','Repite la contraseña','type="password" autocomplete="new-password" required')}<p class="err" id="pe" role="alert"></p><button class="p">Crear cuenta</button><button type="button" id="at">Ya tengo cuenta</button></form>`);
  $('at').onclick = () => pideEntrar();
  $('pf').onsubmit = e => { e.preventDefault(); ocupado(e.submitter || $('pf').querySelector('.p'), async () => {
    err(''); const correo = $('co').value.trim(), clave = $('cl').value;
    if (clave !== $('c2').value) return err('Las contraseñas no son iguales.');
    if (clave.length < 12) return err(ERR.clave_corta);
    const r = await fetch(URL_NUBE+'/functions/v1/registro', { method:'POST', headers:{ 'content-type':'application/json' }, body:JSON.stringify({ codigo:$('ci').value, correo, clave }) });
    const j = await r.json(); if (j.error) return err(ERR[j.error] || 'No se pudo crear la cuenta. Intenta otra vez.');
    const { error } = await sb.auth.signInWithPassword({ email:correo, password:clave });
    if (error) return pideEntrar('Tu cuenta quedó lista. Entra con tu contraseña.');
    await sigue();
  }); };
}
const campo6 = '<label for="c6">Código de 6 números</label><input id="c6" class="seis" inputmode="numeric" autocomplete="one-time-code" maxlength="7" placeholder="000 000" required>';
const seis = () => $('c6').value.replace(/\D/g,'');
async function pideAuth() {
  const fs = ok(await sb.auth.mfa.listFactors());
  for (const f of fs.all.filter(f => f.status !== 'verified')) await sb.auth.mfa.unenroll({ factorId:f.id });
  const f = ok(await sb.auth.mfa.enroll({ factorType:'totp', issuer:'Remi', friendlyName:'App de códigos' }));
  puerta(`<form id="pf"><h1>Protege tu cuenta</h1><p class="hint">Se hace una sola vez en cada cuenta.</p><ol><li>Instala <b>Google Authenticator</b> desde la tienda de tu celular.</li><li>Conéctala con Remi:<div class="qr"><img alt="Código QR para tu app de códigos" width="200" height="200"></div><a class="bt" id="ua">Estoy en mi celular: abrir la app</a><p class="hint">Si no abre, en Authenticator toca + y “Ingresar clave de configuración”, y copia esta:</p><output id="se"></output></li><li>Escribe aquí el número que te muestra:</li></ol>${campo6}<p class="err" id="pe" role="alert"></p><button class="p">Listo</button><button type="button" id="sa">Salir</button></form>`);
  $('puerta').querySelector('img').src = f.totp.qr_code; $('ua').href = f.totp.uri; $('se').textContent = f.totp.secret.match(/.{1,4}/g).join(' ');
  scrollTo(0,0); verifica(f.id);
}
function pideCodigo(id) {
  puerta(`<form id="pf"><h1>Falta tu código</h1><p class="hint">Abre tu app de códigos y escribe el número de Remi.</p>${campo6}<p class="err" id="pe" role="alert"></p><button class="p">Entrar</button><button type="button" id="sa">Salir</button></form>`);
  verifica(id);
}
function verifica(factorId) {
  $('sa').onclick = () => NUBE.salir();
  $('pf').onsubmit = e => { e.preventDefault(); ocupado($('pf').querySelector('.p'), async () => {
    err(''); if (seis().length !== 6) return err('Son 6 números.');
    const { error } = await sb.auth.mfa.challengeAndVerify({ factorId, code:seis() });
    if (error) { $('c6').value = ''; return err(error.status === 429 ? 'Fueron demasiados intentos. Espera unos minutos.' : 'Ese número no es. Espera a que cambie y escribe el nuevo.'); }
    await sigue();
  }); };
}
// decide qué pantalla toca según la sesión
async function sigue() {
  const { data:{ session } } = await sb.auth.getSession();
  if (!session) return pideEntrar();
  const n = ok(await sb.auth.mfa.getAuthenticatorAssuranceLevel());
  if (n.currentLevel !== 'aal2') {
    const f = ok(await sb.auth.mfa.listFactors()).totp[0];
    return f ? pideCodigo(f.id) : pideAuth();
  }
  S.yo = session.user.id;
  const yo = ok(await sb.from('personas').select('es_admin').eq('id', S.yo));
  if (!yo.length) { await sb.auth.signOut({ scope:'local' }); return pideEntrar('Tu cuenta no está activa. Habla con el administrador.'); }
  NUBE.admin = yo[0].es_admin; vivo = true;
  await recarga(true);
  $('puerta').hidden = true; $('puerta').innerHTML = ''; document.querySelector('.wrap').hidden = false;
  arranca();
  ofreceAvisos();
  const deAviso = new URLSearchParams(location.search).get('nota');
  if (deAviso) { history.replaceState(null, '', location.pathname); abreNota(deAviso); }
  // desde el acceso directo “Anotar” del ícono
  if (new URLSearchParams(location.search).has('anotar')) { history.replaceState(null, '', location.pathname); nueva(); }
  setInterval(() => { if (!document.hidden) recarga().catch(() => {}); }, 20000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) recarga().catch(() => {}); });
}
sb.auth.onAuthStateChange(ev => { if (ev === 'SIGNED_OUT' && vivo) location.reload(); });

// ---- Atajo de iPhone: cada quien con su llave, que solo sirve para agregar notas ----
async function atajo(llave = '') {
  const r = await sb.rpc('tengo_llave'); if (r.error) return fallo(r.error);
  const copia = async t => { try { await navigator.clipboard.writeText(t); $('cm').textContent = 'Copiado.'; } catch { $('cm').textContent = 'No se pudo copiar solo. Mantén presionado el texto para copiarlo.'; } };
  const dir = URL_NUBE+'/functions/v1/anotar';
  abre(`<h3>Anotar rápido</h3><p class="hint">Con un Atajo en el Centro de control del iPhone anotas sin abrir Remi.</p>
  ${llave ? `<div class="codigo"><div>Tu llave personal</div><output id="lv" style="font-size:20px;line-height:32px;overflow-wrap:anywhere">${llave.match(/.{1,4}/g).join('-')}</output><div class="s">Cópiala ahora, porque no se vuelve a mostrar. No la compartas. Solo sirve para agregar notas a tu cuenta.</div><div class="bs"><button id="c1">Copiar llave</button><button id="c2">Copiar dirección</button></div><div class="s" id="cm" role="status"></div></div>
  <h4>Cómo armar el Atajo</h4><ol><li>En la app <b>Atajos</b> toca <b>+</b> y ponle de nombre Remi.</li><li>Agrega <b>Solicitar entrada</b>, de texto: ¿Qué quieres anotar?</li><li>Agrega <b>Lista</b> con: Hoy, Mañana, Ya la escribí, Sin fecha.</li><li>Agrega <b>Seleccionar de la lista</b>: ¿Para cuándo?</li><li>Agrega <b>Obtener contenido de URL</b> y pega la dirección. En método pon <b>POST</b> y en cuerpo <b>JSON</b>, con tres textos: <b>llave</b> (tu llave), <b>texto</b> (la entrada) y <b>cuando</b> (el ítem seleccionado).</li><li>Agrega <b>Mostrar notificación</b> con el contenido de la URL.</li></ol>`
  : `<p class="hint">${r.data ? 'Ya tienes una llave activa. Si creas otra, la anterior deja de servir.' : 'Primero crea tu llave personal.'}</p><button class="p" id="lc" style="width:100%;margin-top:16px">${r.data ? 'Crear otra llave' : 'Crear mi llave'}</button>${r.data ? '<button id="lq" style="width:100%;margin-top:8px">Quitar la llave</button>' : ''}`}
  <div class="row" style="margin-top:24px;justify-content:flex-end"><button ${llave?'class="p"':''} id="x">Listo</button></div>`);
  $('x').onclick = () => $('dlg').close();
  if (llave) { $('c1').onclick = () => copia(llave); $('c2').onclick = () => copia(dir); return; }
  $('lc').onclick = async () => { $('lc').disabled = true; const k = await sb.rpc('crear_llave'); if (k.error) { $('dlg').close(); return fallo(k.error); } atajo(k.data); };
  if ($('lq')) $('lq').onclick = async () => { $('lq').disabled = true; const k = await sb.rpc('quitar_llave'); if (k.error) { $('dlg').close(); return fallo(k.error); } atajo(); };
}

// ---- avisos con la app cerrada ----
const esIphone = () => /iPhone|iPad/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const puedeAvisar = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
const aBytes = t => Uint8Array.from(atob(t.replace(/-/g,'+').replace(/_/g,'/')), c => c.charCodeAt(0));
async function suscribe() {
  const reg = await navigator.serviceWorker.ready, llave = ok(await sb.rpc('llave_avisos'));
  let s = await reg.pushManager.getSubscription();
  const igual = s?.options?.applicationServerKey && btoa(String.fromCharCode(...new Uint8Array(s.options.applicationServerKey))) === btoa(String.fromCharCode(...aBytes(llave)));
  if (s && !igual) { await s.unsubscribe(); s = null; }
  s ||= await reg.pushManager.subscribe({ userVisibleOnly:true, applicationServerKey:aBytes(llave) });
  const j = s.toJSON(); ok(await sb.rpc('suscribir', { endpoint:j.endpoint, p256dh:j.keys.p256dh, auth:j.keys.auth }));
}
async function avisos(di) {
  if (!puedeAvisar()) return di(esIphone() ? 'En iPhone primero agrega Remi a tu pantalla de inicio (Compartir, Agregar a inicio) y ábrela desde ese ícono.' : 'Este navegador no permite avisos. Prueba con Chrome.');
  if (Notification.permission === 'denied') return di('Los avisos están bloqueados. Permítelos en los ajustes de tu equipo para Remi y vuelve a intentar.');
  if (await Notification.requestPermission() !== 'granted') return di('Sin tu permiso Remi no puede avisarte.');
  di('Activando…');
  try { await suscribe(); ok(await sb.rpc('probar_aviso')); $('ava').hidden = true; di('Listo. En un minuto te llega un aviso de prueba; cierra Remi para comprobarlo.'); }
  catch (e) { console.error(e?.code || e?.name || e?.message); di('No se pudieron activar. Checa tu internet e intenta otra vez.'); }
}
// si ya había permiso, renueva este equipo; si no, lo ofrece en el inicio
function ofreceAvisos() {
  if (puedeAvisar() && Notification.permission === 'granted') return suscribe().catch(e => console.error(e?.code || e?.name));
  $('ava').hidden = false;
  $('ava').innerHTML = '<div role="status" id="avt">Activa los avisos para que Remi te recuerde aunque esté cerrada.</div><button id="avb">Activar avisos</button>';
  $('avb').onclick = () => avisos(t => { if ($('avt')) $('avt').textContent = t; if ($('ava').hidden) toast(t, 'Va', () => {}); });
}
function abreNota(id) {
  recarga().catch(() => {}).then(() => { const n = S.notas.find(n => n.id === id); if (n && !$('dlg').open) editaNota(n); });
}
if ('serviceWorker' in navigator) navigator.serviceWorker.addEventListener('message', e => { if (vivo && e.data?.nota) abreNota(e.data.nota); });

// ---- panel del administrador ----
// las acciones delicadas piden otra vez el código si pasaron más de 10 minutos
async function comoAdmin(fn) {
  let r = await fn();
  if (r.error?.code !== 'P0002') return r;
  const f = ok(await sb.auth.mfa.listFactors()).totp[0];
  if (!await new Promise(si => {
    abre(`<form id="pf"><h3>Confirma que eres tú</h3><p class="hint">Escribe el número de tu app de códigos.</p>${campo6}<p class="err" id="pe" role="alert"></p><div class="pie"><button type="button" class="lig" id="x">Cancelar</button><button class="p">Confirmar</button></div></form>`);
    $('c6').focus(); $('x').onclick = () => si(false); $('dlg').addEventListener('cancel', () => si(false), { once:true });
    $('pf').onsubmit = e => { e.preventDefault(); ocupado($('pf').querySelector('.p'), async () => { const { error } = await sb.auth.mfa.challengeAndVerify({ factorId:f.id, code:seis() }); if (error) return err('Ese número no es. Espera a que cambie y escribe el nuevo.'); si(true); }); };
  })) return { cancelado:true };
  return fn();
}
const verCod3 = c => c.match(/.{1,4}/g).join('-');
const cuandoFue = t => new Date(t).toLocaleString('es-MX', { day:'numeric', month:'short', hour:'numeric', minute:'2-digit', hour12:true });
const HIZO = { 'invitar':'Invitaste a', 'recuperar cuenta':'Código de recuperación para', 'dar de baja':'Diste de baja a', 'reactivar':'Reactivaste a', 'cancelar invitacion':'Cancelaste la invitación de', 'creo su cuenta':'Creó su cuenta:', 'recupero su cuenta':'Recuperó su cuenta:' };
async function panel(aviso = '') {
  const r = await sb.rpc('admin_panel'); if (r.error) return fallo(r.error);
  const p = r.data;
  abre(`<h3>Administrar</h3><label for="in">Invitar a la app</label><div class="row"><input id="in" maxlength="60" placeholder="Nombre de la persona" autocomplete="off"><button id="ib" class="p">Invitar</button></div><p class="err" id="ae" role="alert">${esc(aviso)}</p>
  ${p.invitaciones.length ? `<h4>Invitaciones sin usar</h4>${p.invitaciones.map(i => `<div class="gr row" data-i="${i.id}"><div style="flex:1;min-width:0"><div class="t">${esc(i.nombre)}</div><div class="s">${i.recupera?'Para recuperar su cuenta. ':''}Vence ${esc(cuandoFue(i.vence))}</div></div><button data-a="cancelar">Cancelar</button></div>`).join('')}` : ''}
  <h4>Personas</h4>${p.personas.map(x => `<div class="gr" data-p="${x.id}"><div class="t">${esc(x.nombre)}${x.admin?' (admin)':x.activo?'':' (de baja)'}</div><div class="s">Desde el ${esc(cuandoFue(x.desde))}</div>${x.admin?'':`<div class="row" style="flex-wrap:wrap;margin-top:8px">${x.activo?`<button data-a="recuperar">Recuperar cuenta</button>${botonBorrar('b'+x.id,'Dar de baja')}<p class="hold-ayuda" role="status">Para dar de baja, mantén presionado 1 segundo.</p>`:'<button data-a="activar">Reactivar</button>'}</div>`}</div>`).join('')}
  <h4>Actividad</h4><div class="s" style="padding:0 8px">${p.actividad.map(a => `<div>${esc(cuandoFue(a.cuando))}: ${esc(HIZO[a.que]||a.que)} ${esc(a.detalle||'')}</div>`).join('') || 'Todavía nada.'}</div>
  <div class="row" style="margin-top:24px;justify-content:flex-end"><button class="p" id="x">Listo</button></div>`);
  $('x').onclick = () => $('dlg').close();
  const haz = async (fn, bien) => { const r = await comoAdmin(fn); if (r.cancelado) return panel(); if (r.error) { console.error(r.error.code); return panel('No se pudo hacer. Intenta otra vez.'); } return bien ? bien(r.data) : panel(); };
  $('ib').onclick = () => { const nombre = $('in').value.trim(); if (!nombre) return $('in').focus(); $('ib').disabled = true; haz(() => sb.rpc('admin_invitar', { nombre }), c => muestraInvitacion(nombre, c, false)); };
  $('dlg').querySelectorAll('[data-a]').forEach(b => b.onclick = () => {
    const a = b.dataset.a, id = b.closest('[data-p]')?.dataset.p, x = p.personas.find(x => x.id === id); b.disabled = true;
    if (a === 'cancelar') haz(() => sb.rpc('admin_cancelar', { invitacion:b.closest('[data-i]').dataset.i }));
    if (a === 'activar') haz(() => sb.rpc('admin_activar', { persona:id, activo:true }));
    if (a === 'recuperar') haz(() => sb.rpc('admin_recuperar', { persona:id }), c => muestraInvitacion(x.nombre, c, true));
  });
  p.personas.filter(x => !x.admin && x.activo).forEach(x => mantener($('b'+x.id), () => haz(() => sb.rpc('admin_activar', { persona:x.id, activo:false }))));
}
function muestraInvitacion(nombre, c, recupera) {
  const t = recupera ? `Para recuperar tu cuenta de Remi entra aquí: ${location.origin+location.pathname}\nTu código es: ${verCod3(c)}` : `Te invito a Remi. Entra aquí: ${location.origin+location.pathname}\nTu código de invitación es: ${verCod3(c)}`;
  abre(`<div class="paso">${esc(nombre)}</div><h3>${recupera?'Código para recuperar':'Código de invitación'}</h3><div class="codigo"><output id="cv">${verCod3(c)}</output><div class="s">Sirve una sola vez y vence en 48 horas. Cópialo ahora, porque no se vuelve a mostrar.</div><div class="bs"><button type="button" id="cp">Mandar</button></div><div class="s" id="cm" role="status"></div></div><div class="row" style="margin-top:24px;justify-content:flex-end"><button class="p" id="x">Listo</button></div>`);
  $('cp').onclick = async () => {
    try { if (navigator.share && matchMedia('(pointer:coarse)').matches) { await navigator.share({ text:t }); return; } } catch (e) { if (e.name === 'AbortError') return; }
    try { await navigator.clipboard.writeText(t); $('cm').textContent = 'Copiado. Pégalo en WhatsApp, solo a esa persona.'; } catch { getSelection().selectAllChildren($('cv')); $('cm').textContent = 'Copia el código que quedó seleccionado.'; }
  };
  $('x').onclick = () => panel();
}
sigue().catch(e => { console.error(e?.code || e?.message); pideEntrar('No se pudo conectar. Checa tu internet y vuelve a abrir la app.'); });
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
