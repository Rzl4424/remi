// Entiende fechas escritas en español. No usa internet ni IA.
const MESES = ['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];
const DIAS = ['domingo','lunes','martes','miercoles','jueves','viernes','sabado'];
const M = '(enero|ene|febrero|feb|marzo|mar|abril|abr|mayo|may|junio|jun|julio|jul|agosto|ago|septiembre|setiembre|sept|sep|octubre|oct|noviembre|nov|diciembre|dic)';
const MLARGO = '(enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|setiembre|octubre|noviembre|diciembre)';
const mesNum = s => ({ene:0,feb:1,mar:2,abr:3,may:4,jun:5,jul:6,ago:7,sep:8,set:8,oct:9,nov:10,dic:11})[s.slice(0,3)];
const plano = s => s.toLowerCase().replace(/[áàä]/g,'a').replace(/[éèë]/g,'e').replace(/[íìï]/g,'i').replace(/[óòö]/g,'o').replace(/[úùü]/g,'u').replace(/ñ/g,'n');
const iso = d => d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
const fecha = s => { const [y,m,d] = s.split('-').map(Number); return new Date(y,m-1,d); };
const suma = (d,n) => new Date(d.getFullYear(), d.getMonth(), d.getDate()+n);
const sumaMes = (d,n) => { const u = new Date(d.getFullYear(), d.getMonth()+n+1, 0).getDate(); return new Date(d.getFullYear(), d.getMonth()+n, Math.min(d.getDate(),u)); };
const finMes = (y,m) => new Date(y,m+1,0);

function interpretar(texto, ahora = new Date()) {
  const hoy = new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate());
  // plano() conserva el largo, así los índices sirven para recortar el título original
  const orig = texto.normalize('NFC');
  let t = plano(orig);
  const cortes = [];
  let desde = null, hasta = null, prec = null, hora = null, porConfirmar = false;
  const busca = re => {
    const m = re.exec(t);
    if (!m) return null;
    cortes.push([m.index, m.index + m[0].length]);
    t = t.slice(0,m.index) + '·'.repeat(m[0].length) + t.slice(m.index+m[0].length);
    return m;
  };
  const pon = (a,b,p) => { desde = a; hasta = b || a; prec = p; };
  // año para un mes/día sin año: el próximo que no haya pasado
  const anio = (m, d, y) => y ? (+y < 100 ? 2000 + +y : +y) : (new Date(hoy.getFullYear(), m, d) < hoy ? hoy.getFullYear()+1 : hoy.getFullYear());
  const valida = (y,m,d) => { const f = new Date(y,m,d); return f.getMonth() === m ? f : null; };

  if (busca(/\b(sin confirmar|por confirmar|no (me )?han confirmado|tentativ[oa]|todavia no se|aun no se|quizas?|tal vez|probablemente|aprox(imadamente)?)\b/)) porConfirmar = true;

  // ---- hora ----
  const aplicaHora = (h, min, sufijo) => {
    h = +h; min = +(min || 0);
    if (h > 23 || min > 59) return false;
    if (sufijo) {
      const s = sufijo.replace(/[.\s]/g,'');
      if ((s === 'pm' || s.includes('tarde') || s.includes('noche')) && h < 12) h += 12;
      if ((s === 'am' || s.includes('manana')) && h === 12) h = 0;
    } else if (h >= 1 && h <= 6) h += 12;
    hora = String(h).padStart(2,'0') + ':' + String(min).padStart(2,'0');
    return true;
  };
  const SUF = '(a\\.?\\s?m\\.?(?![a-z])|p\\.?\\s?m\\.?(?![a-z])|de la manana|de la tarde|de la noche)';
  let h;
  if ((h = busca(new RegExp('\\b(?:a las|a la)\\s+(\\d{1,2})(?::(\\d{2}))?(?:\\s*(?:hrs?\\b|h\\b))?\\s*'+SUF+'?')))) aplicaHora(h[1],h[2],h[3]);
  else if ((h = busca(new RegExp('\\b(\\d{1,2})(?::(\\d{2}))?\\s*'+SUF)))) aplicaHora(h[1],h[2],h[3]);
  else if ((h = busca(/\b([01]?\d|2[0-3]):([0-5]\d)(\s*hrs?\b)?/))) aplicaHora(h[1],h[2],null);
  else if (busca(/\bal mediodia\b/)) hora = '12:00';

  // ---- fecha ----
  let m;
  const PARTE = '(principios|inicios|mediados|finales|fines|fin)';
  if ((m = busca(new RegExp('\\b(?:del|de el|entre el|entre)\\s+(\\d{1,2})(?:\\s+de\\s+'+M+')?\\s+(?:al|y el|a el|y)\\s+(\\d{1,2})\\s+(?:de\\s+)?'+M+'\\b(?:\\s+(?:de\\s+|del\\s+)?(20\\d\\d))?')))) {
    const m2 = mesNum(m[4]), m1 = m[2] ? mesNum(m[2]) : m2;
    const y2 = anio(m2, +m[3], m[5]); const y1 = m1 > m2 ? y2-1 : y2;
    const a = valida(y1,m1,+m[1]), b = valida(y2,m2,+m[3]);
    if (a && b && a <= b) pon(a,b,'rango');
  }
  if (!desde && (m = busca(new RegExp('\\b(?:a |para |en |por )?'+PARTE+'\\s+(?:de\\s+|del\\s+)?(?:mes\\s+de\\s+)?(?:'+M+'\\b|(este mes|mes\\b|ano\\b|el ano\\b))(?:\\s+(?:de\\s+|del\\s+)?(20\\d\\d))?')))) {
    const p = m[1].startsWith('prin') || m[1].startsWith('ini') ? 'principios' : m[1] === 'mediados' ? 'mediados' : 'finales';
    if (m[2]) {
      const mm = mesNum(m[2]);
      const ult = p === 'principios' ? 10 : p === 'mediados' ? 20 : 31;
      const y = anio(mm, Math.min(ult, finMes(hoy.getFullYear(),mm).getDate()), m[4]);
      const fin = finMes(y,mm).getDate();
      const [a,b] = p === 'principios' ? [1,10] : p === 'mediados' ? [11,20] : [21,fin];
      pon(new Date(y,mm,a), new Date(y,mm,b), p);
    } else if (m[3].includes('ano')) {
      const [a,b] = p === 'principios' ? [0,1] : p === 'mediados' ? [5,6] : [10,11];
      let y = m[4] ? +m[4] : hoy.getFullYear();
      if (!m[4] && finMes(y,b) < hoy) y++;
      pon(new Date(y,a,1), finMes(y,b), p+'-ano');
    } else {
      let y = hoy.getFullYear(), mm = hoy.getMonth();
      const rango = () => p === 'principios' ? [1,10] : p === 'mediados' ? [11,20] : [21,finMes(y,mm).getDate()];
      if (new Date(y,mm,rango()[1]) < hoy) { mm++; if (mm > 11) { mm = 0; y++; } }
      pon(new Date(y,mm,rango()[0]), new Date(y,mm,rango()[1]), p);
    }
  }
  if (!desde && (m = busca(new RegExp('\\b(?:(?:para |hasta )?el\\s+)?(?:dia\\s+)?(\\d{1,2})\\s*(?:de\\s+)?'+M+'\\b(?:\\s+(?:de\\s+|del\\s+)?(20\\d\\d))?')))) {
    const mm = mesNum(m[2]); const f = valida(anio(mm,+m[1],m[3]), mm, +m[1]); if (f) pon(f,f,'dia');
  }
  if (!desde && (m = busca(/\b(?:el\s+)?(\d{1,2})\/(\d{1,2})(?:\/(\d{4}|\d{2}))?\b/))) {
    const mm = +m[2]-1; if (mm >= 0 && mm < 12) { const f = valida(anio(mm,+m[1],m[3]), mm, +m[1]); if (f) pon(f,f,'dia'); }
  }
  if (!desde) {
    if (busca(/\bpasado manana\b/)) pon(suma(hoy,2),null,'dia');
    else if (busca(/\b(para |el dia de )?manana\b/)) pon(suma(hoy,1),null,'dia');
    else if (busca(/\b(para )?hoy\b/)) pon(hoy,null,'dia');
  }
  if (!desde && (m = busca(/\b(?:en|dentro de)\s+(\d{1,3}|un|una|dos|tres|cuatro|cinco|seis)\s+(dias?|semanas?|mes(?:es)?|anos?)\b/))) {
    const n = +m[1] || ({un:1,una:1,dos:2,tres:3,cuatro:4,cinco:5,seis:6})[m[1]];
    const u = m[2][0];
    pon(u === 'd' ? suma(hoy,n) : u === 's' ? suma(hoy,n*7) : sumaMes(hoy, u === 'm' ? n : n*12), null, 'dia');
  }
  if (!desde && (m = busca(/\b(?:(?:la )?(?:proxima|siguiente) semana|(?:la )?semana que (?:viene|entra))\b/))) {
    const lunes = suma(hoy, ((8 - hoy.getDay()) % 7) || 7); pon(lunes, suma(lunes,6), 'semana');
  }
  if (!desde && busca(/\besta semana\b/)) pon(hoy, suma(hoy, (7 - hoy.getDay()) % 7), 'semana');
  if (!desde && (m = busca(/\b(?:el\s+)?(?:(?:proximo|siguiente|este)\s+)?(lunes|martes|miercoles|jueves|viernes|sabado|domingo)\b(?:\s+que (?:viene|entra))?/))) {
    const n = ((DIAS.indexOf(m[1]) - hoy.getDay() + 7) % 7) || 7; pon(suma(hoy,n), null, 'dia');
  }
  if (!desde && (m = busca(/\b(?:el\s+)?(?:(?:proximo|siguiente) mes|mes que (?:viene|entra))\b/))) {
    const a = new Date(hoy.getFullYear(), hoy.getMonth()+1, 1); pon(a, finMes(a.getFullYear(), a.getMonth()), 'mes');
  }
  if (!desde && (m = busca(new RegExp('\\b(?:(?:en|para|durante)\\s+)?(?:el mes de\\s+)?'+MLARGO+'\\b(?:\\s+(?:de\\s+|del\\s+)?(20\\d\\d))?')))) {
    const mm = mesNum(m[1]); const y = anio(mm, finMes(hoy.getFullYear(),mm).getDate(), m[2]);
    pon(new Date(y,mm,1), finMes(y,mm), 'mes');
  }
  if (!desde && (m = busca(/\b(?:(?:en|para|durante)\s+(?:el\s+)?(?:ano\s+)?|ano\s+)(20\d\d)\b/))) pon(new Date(+m[1],0,1), new Date(+m[1],11,31), 'ano');
  if (!desde && (m = busca(/\b(?:el\s+)?(?:(?:proximo|siguiente) ano|ano que (?:viene|entra))\b/))) { const y = hoy.getFullYear()+1; pon(new Date(y,0,1), new Date(y,11,31), 'ano'); }
  if (!desde && (m = busca(/\b(?:el|dia)\s+(\d{1,2})\b/))) {
    const d = +m[1];
    if (d >= 1 && d <= 31) {
      let k = 0, f = valida(hoy.getFullYear(), hoy.getMonth(), d);
      while ((!f || f < hoy) && k < 3) { k++; const b = new Date(hoy.getFullYear(), hoy.getMonth()+k, 1); f = valida(b.getFullYear(), b.getMonth(), d); }
      if (f) pon(f,f,'dia');
    }
  }
  // solo hora: hoy, o mañana si ya pasó
  if (!desde && hora) {
    const [hh,mi] = hora.split(':').map(Number);
    pon(hh*60+mi <= ahora.getHours()*60+ahora.getMinutes() ? suma(hoy,1) : hoy, null, 'dia');
  }
  if (desde && !['dia','rango','semana'].includes(prec)) porConfirmar = true;

  // título: el texto original sin las partes de fecha
  cortes.sort((a,b) => b[0]-a[0]);
  let titulo = orig;
  for (const [a,b] of cortes) titulo = titulo.slice(0,a) + ' ' + titulo.slice(b);
  titulo = titulo.replace(/\s+/g,' ').replace(/\s+([,.;])/g,'$1').trim();
  let antes;
  do { antes = titulo; titulo = titulo.replace(/(^[,.;:\-\s]+)|([,.;:\-\s]+$)/g,'').replace(/\s+(el|la|para|en|a|de|del|al|por|pero|y|que|sera|será|es)$/i,''); } while (antes !== titulo);
  if (titulo) titulo = titulo[0].toUpperCase() + titulo.slice(1);

  return { titulo: titulo || orig.trim(), cuando: desde ? { desde: iso(desde), hasta: iso(hasta), prec, hora, porConfirmar } : null };
}

function textoFecha(c, ahora = new Date()) {
  if (!c) return 'Sin fecha';
  const a = fecha(c.desde), b = fecha(c.hasta);
  const y = d => d.getFullYear() === ahora.getFullYear() ? '' : ' ' + d.getFullYear();
  const mes = d => MESES[d.getMonth()];
  const corto = d => d.getDate() + ' ' + mes(d).slice(0,3);
  let s;
  if (c.prec === 'dia') s = ['Dom','Lun','Mar','Mié','Jue','Vie','Sáb'][a.getDay()] + ' ' + corto(a) + y(a);
  else if (c.prec === 'mes') s = mes(a)[0].toUpperCase() + mes(a).slice(1) + ' ' + a.getFullYear();
  else if (c.prec === 'ano') s = 'Año ' + a.getFullYear();
  else if (c.prec.endsWith('-ano')) s = c.prec.replace('-ano','').replace(/^./,x=>x.toUpperCase()) + ' de ' + a.getFullYear();
  else if (['principios','mediados','finales'].includes(c.prec)) s = c.prec[0].toUpperCase() + c.prec.slice(1) + ' de ' + mes(a) + y(a);
  else s = 'Entre el ' + corto(a) + (y(a)===y(b) ? '' : y(a)) + ' y el ' + corto(b) + y(b);
  if (c.hora) { const [h,m] = c.hora.split(':').map(Number); s += ' · ' + ((h%12)||12) + ':' + String(m).padStart(2,'0') + (h<12?' am':' pm'); }
  return s;
}

const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const PRUEBA = false; // la versión real se arma con build.py y usa nube.js
let NUBE = null;
const KEY = 'notasPRUEBA:v1';
const nuevoId = () => crypto.randomUUID();
// 8 letras y números sin los que se confunden (0 y O, 1 e I)
const ALF = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
const codigo = () => [...crypto.getRandomValues(new Uint8Array(8))].map(x => ALF[x & 31]).join('');
const verCod = c => c.length === 8 ? c.slice(0,4)+'-'+c.slice(4) : c;
const limpiaCod = t => t.toUpperCase().replace(/[^A-Z0-9]/g,'');
const hoyD = () => { const n = new Date(); return new Date(n.getFullYear(), n.getMonth(), n.getDate()); };

function inicial() {
  const n = (t, extra) => { const r = interpretar(t); return { id:nuevoId(), titulo:r.titulo, detalle:'', cuando:r.cuando, dueno:'yo', espacio:'yo', con:[], hecho:false, avisado:'', ...extra }; };
  return {
    yo:'yo',
    personas:[{id:'yo',nombre:'Yo'},{id:'p2',nombre:'Persona 2'},{id:'p3',nombre:'Persona 3'}],
    grupos:[{id:'g1',nombre:'EDANMA',miembros:['yo','p2','p3'],codigo:codigo()}],
    notas:[
      n('Reunión mediados de febrero (ejemplo)', {espacio:'g1'}),
      n('Comprar regalo mañana (ejemplo)', {con:['p2']})
    ]
  };
}
let S;
if (PRUEBA) { try { S = JSON.parse(localStorage.getItem(KEY)); } catch {} } else S = { yo:'', personas:[], grupos:[], notas:[] };
if (!S || !S.notas) S = inicial();
// se quitó la repetición: limpia lo que quedó guardado de la versión anterior
S.notas = S.notas.filter(n => n.titulo !== 'Verificar el carro (ejemplo)');
S.notas.forEach(n => delete n.rep);
let q = '';
const guarda = () => { if (NUBE) return NUBE.guardar(); try { localStorage.setItem(KEY, JSON.stringify(S)); } catch {} };

const persona = id => S.personas.find(p => p.id === id)?.nombre || '¿?';
const grupo = id => S.grupos.find(g => g.id === id);
const misGrupos = () => S.grupos.filter(g => g.miembros.includes(S.yo));
const veo = n => { const g = grupo(n.espacio); return g ? g.miembros.includes(S.yo) : n.dueno === S.yo || n.con.includes(S.yo); };

// solo aparecen las personas con las que ya compartes un grupo o una nota
const conozco = id => id !== S.yo && (S.grupos.some(g => g.miembros.includes(S.yo) && g.miembros.includes(id)) || S.notas.some(n => !grupo(n.espacio) && [n.dueno, ...n.con].includes(S.yo) && [n.dueno, ...n.con].includes(id)));
const conocidos = () => S.personas.filter(p => conozco(p.id));

let tab = 'todo';

// ---- dibujos ----
const NOM = {solo:'Personal',grupo:'De grupo',invita:'Por invitación',hecho:'Hecha'};
const tipo = n => grupo(n.espacio) ? 'grupo' : n.con.length || n.cod ? 'invita' : 'solo';
function ico(k, w = 40) {
  const P = (x, y, s, c = 'f') => `<circle class="${c}" cx="${x}" cy="${y}" r="${4.5*s}"/><path class="${c}" d="M${x-7*s} ${y+17*s}v${-4*s}a${6*s} ${6*s} 0 0 1 ${6*s} ${-6*s}h${2*s}a${6*s} ${6*s} 0 0 1 ${6*s} ${6*s}v${4*s}a${2*s} ${2*s} 0 0 1 ${-2*s} ${2*s}h${-10*s}a${2*s} ${2*s} 0 0 1 ${-2*s} ${-2*s}z"/>`;
  const env = c => `<rect class="${c}" x="13" y="16" width="14" height="10" rx="2"/>`;
  const g = k === 'solo' ? P(20,8,1.1)
    : k === 'grupo' ? P(8,8,.85)+P(32,8,.85)+P(20,9,1.05,'z')+P(20,9,1.05)
    : k === 'invita' ? P(8,7,.95)+P(32,7,.95)+env('z')+env('f')+'<path d="M13.500 17.500l6.500 4.500 6.500-4.500"/>'
    : '<circle class="f" cx="20" cy="16" r="12"/><path d="M14.500 16.500l4 4 7-8"/>';
  return `<svg class="ico" role="img" aria-label="${NOM[k]}" width="${w}" height="${w*.8}" viewBox="0 0 40 32">${g}</svg>`;
}
// barrita del mes (o del año): qué parte abarca
function barra(p, alto, fondo, color) {
  const [x,w] = p.startsWith('principios') ? [0,24] : p.startsWith('mediados') ? [24,24] : p.startsWith('finales') ? [48,24] : [0,72];
  return `<svg aria-hidden="true" width="72" height="${alto}" viewBox="0 0 72 ${alto}"><rect width="72" height="${alto}" rx="${alto/2}" fill="${fondo}"/><rect x="${x}" width="${w}" height="${alto}" rx="${alto/2}" fill="${color}"/></svg>`;
}
const barraBoton = p => barra(p, 16, '#a48fe6', '#201a36');
const may = s => s[0].toUpperCase() + s.slice(1);
const DIAN = ['Domingo','Lunes','Martes','Miércoles','Jueves','Viernes','Sábado'];
const esAprox = c => !!c && !['dia','rango','semana'].includes(c.prec);
const hora12 = h => { const [a,b] = h.split(':').map(Number); return ((a%12)||12)+':'+String(b).padStart(2,'0')+(a<12?' am':' pm'); };
const fechaLarga = c => textoFecha(c).replace(' · ', ', ');

function cuandoTexto(n, sec) {
  const c = n.cuando; if (!c) return '';
  if (esAprox(c)) return c.prec === 'mes' ? 'Cualquier día' : c.prec === 'ano' ? 'Cualquier mes' : 'A ' + c.prec.replace('-ano','');
  if (c.prec !== 'dia') return fechaLarga(c);
  const d = fecha(c.desde), dif = Math.round((d - hoyD())/864e5), h = c.hora ? ', '+hora12(c.hora) : '';
  if (sec === 'Hoy') return c.hora ? hora12(c.hora) : 'Sin hora';
  if (dif === 0) return 'Hoy'+h;
  if (dif === 1) return 'Mañana'+h;
  if (dif > 1 && dif < 8) return DIAN[d.getDay()]+' '+d.getDate()+h;
  return fechaLarga(c);
}
function quienTexto(n) {
  const g = grupo(n.espacio);
  return g ? g.nombre : n.dueno !== S.yo ? 'de '+persona(n.dueno) : n.con.length ? 'con '+n.con.map(persona).join(', ') : n.cod ? 'esperando a quien invitaste' : '';
}
function seccion(n) {
  if (n.hecho) return 'Hechos';
  const c = n.cuando; if (!c) return 'Sin fecha';
  const h = hoyD(), a = fecha(c.desde), b = fecha(c.hasta);
  if (b < h) return 'Atrasados';
  if (esAprox(c)) return 'Falta el día exacto';
  if (a <= h) return 'Hoy';
  return a <= suma(h,7) ? 'Próximos 7 días' : 'Más adelante';
}
const COLOR = {'Atrasados':'--mal','Próximos 7 días':'--azul','Más adelante':'--azul','Falta el día exacto':'--mor','Sin fecha':'--sub','Hechos':'--sub'};
function fila(n, sec) {
  const c = n.cuando, sub = [cuandoTexto(n, sec), quienTexto(n)].filter(Boolean).join(', ');
  let abajo = '';
  if (sec === 'Hoy' && c.hora && c.prec === 'dia') abajo = `<div class="s"><span class="hr">${hora12(c.hora)}</span>${quienTexto(n)?' '+esc(quienTexto(n)):''}</div>`;
  else if (esAprox(c)) {
    const d = fecha(c.desde), lejos = (d - hoyD())/864e5 > 330;
    const cu = c.prec.includes('ano') ? c.desde.slice(0,4) : may(MESES[d.getMonth()]) + (lejos ? ' '+d.getFullYear() : '');
    abajo = `<div class="s apx" title="${esc(fechaLarga(c))}">${barra(c.prec, 8, '#574c79', '#c9b8ff').replace('aria-hidden="true"',`role="img" aria-label="${cuandoTexto(n,sec)}"`)}<span>${esc([cu, quienTexto(n)].filter(Boolean).join(', '))}</span></div>`;
  } else if (sub) abajo = `<div class="s">${esc(may(sub))}</div>`;
  const est = n.hecho || !c ? '' : c.porConfirmar ? 'prev' : 'conf', puede = est && !esAprox(c);
  const di = est === 'prev' ? 'Previsto' : est === 'conf' ? 'Confirmado' : NOM[tipo(n)];
  return `<div class="n ${n.hecho?'done':''}" data-id="${n.id}"><button class="k ${est}" title="${di}" aria-label="${di}. ${!puede?'Abrir':est==='prev'?'Marcar como confirmada':'Regresar a previsto'}: ${esc(n.titulo)}">${ico(tipo(n), 36)}</button><div class="b" tabindex="0" role="button"><div class="t">${esc(n.titulo)}</div>${abajo}</div><button class="mk" aria-pressed="${n.hecho}" title="Ya se hizo" aria-label="Ya se hizo: ${esc(n.titulo)}"><i><svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.500" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.500l5 5L19 7.500"/></svg></i></button></div>`;
}
function pinta() {
  const h = hoyD();
  $('fecha').textContent = DIAN[h.getDay()]+' '+h.getDate();
  if (PRUEBA) $('yo').innerHTML = S.personas.map(p => `<option value="${p.id}" ${p.id===S.yo?'selected':''}>Ver como: ${esc(p.nombre)}</option>`).join('');
  if (!['todo','mias'].includes(tab) && !misGrupos().some(g => g.id === tab)) tab = 'todo';
  $('filtro').innerHTML = [['todo','Todo'],['mias','Mías'],...misGrupos().map(g=>[g.id,g.nombre])].map(([id,t]) => `<option value="${id}" ${tab===id?'selected':''}>${esc(t)}</option>`).join('');
  const pal = plano(q).split(/\s+/).filter(Boolean), texto = n => plano([n.titulo, n.detalle, fechaLarga(n.cuando), quienTexto(n)].join(' '));
  const orden = n => (n.cuando?.desde||'')+(n.cuando?.hora||'99');
  const l = S.notas.filter(n => veo(n) && (tab==='todo' || (tab==='mias' && n.espacio==='yo') || n.espacio===tab)).filter(n => { const x = pal.length && texto(n); return pal.every(w => x.includes(w)); }).sort((x,y) => orden(x).localeCompare(orden(y)));
  const de = sec => l.filter(n => seccion(n) === sec);
  const hoy = de('Hoy');
  $('hoy').hidden = pal.length > 0 && !hoy.length;
  $('hoy').innerHTML = `<div class="top"><h2>Hoy</h2><b>${hoy.length}</b></div>${hoy.map(n=>fila(n,'Hoy')).join('') || '<div>Nada para hoy.</div>'}`;
  $('lista').innerHTML = Object.keys(COLOR).map(sec => { const x = de(sec); return x.length ? `<section><h2 style="color:var(${COLOR[sec]})">${sec}</h2>${x.map(n=>fila(n,sec)).join('')}${sec==='Hechos'&&!pal.length?`<div class="limp">${botonBorrar('limpia','Borrar los hechos')}${ayudaBorrar}</div>`:''}</section>` : ''; }).join('');
  if (pal.length && !l.length) $('lista').innerHTML = `<p class="nada">No hay notas con “${esc(q.trim())}”.</p>`;
  if ($('limpia')) mantener($('limpia'), () => {
    const ids = [...$('lista').querySelectorAll('.n.done')].map(x => x.dataset.id);
    // las notas privadas de otra persona no se borran
    const habia = S.notas.length;
    S.notas = S.notas.filter(n => !(ids.includes(n.id) && (n.dueno === S.yo || grupo(n.espacio))));
    guarda(); pinta();
    const k = habia - S.notas.length; if (k) avisoBorrado(k === 1 ? 'Se eliminó 1 nota' : `Se eliminaron ${k} notas`);
  });
}

// ---- buscador y mantener presionado: iguales a los de Almacén EDANMA ----
const BUSCA_MS = 600;
const buscador = input => `<div class="buscar${/ value="[^"]/.test(input) ? ' abierto' : ''}"><div class="buscar-in"><button class="lupa" type="button" data-busca="abrir" aria-label="Buscar" title="Buscar"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5 21 21"/></svg></button>${input}<button class="lupa" type="button" data-busca="cerrar" aria-label="Cerrar búsqueda" title="Cerrar búsqueda">✕</button></div></div>`;
function moverBuscador(box, abrir) {
  if (box.classList.contains('abierto') === abrir) return;
  const pill = box.firstElementChild, barra = box.closest('.toolbar'), otros = barra ? [...barra.children].filter(x => x !== box) : [];
  const pos = x => x.getBoundingClientRect(), w0 = pos(pill).width, h0 = barra ? pos(barra).height : 0, r0 = otros.map(pos);
  for (const x of [pill, barra, ...otros]) if (x) x.getAnimations().forEach(a => { if (a.id === 'busca') a.cancel(); });
  box.classList.toggle('abierto', abrir);
  if (sinMov()) return;
  const op = {duration: BUSCA_MS, easing: 'cubic-bezier(.4,0,.2,1)', id: 'busca'};
  const w1 = pos(pill).width, h1 = barra ? pos(barra).height : 0, r1 = otros.map(pos);
  pill.animate([{width: w0 + 'px'}, {width: w1 + 'px'}], op);
  if (barra && Math.abs(h0 - h1) > 1) barra.animate([{height: h0 + 'px'}, {height: h1 + 'px'}], op);
  otros.forEach((x, i) => { const dx = r0[i].left - r1[i].left, dy = r0[i].top - r1[i].top; if (r0[i].width && (dx || dy)) x.animate([{transform: `translate(${dx}px,${dy}px)`}, {transform: 'none'}], op); });
}
function cerrarBuscador(box) {
  const inp = box.querySelector('input');
  if (inp.value) { inp.value = ''; inp.dispatchEvent(new Event('input', {bubbles: true})); }
  moverBuscador(box, false); box.querySelector('[data-busca="abrir"]').focus({preventScroll: true});
}
document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('[data-busca]'); if (!b) return;
  const box = b.closest('.buscar');
  if (b.dataset.busca === 'cerrar') { cerrarBuscador(box); return; }
  moverBuscador(box, true); box.querySelector('input').focus({preventScroll: true});
});
document.addEventListener('keydown', e => {
  const box = e.key === 'Escape' && e.target.closest && e.target.closest('.buscar.abierto'); if (!box) return;
  e.preventDefault(); e.stopImmediatePropagation(); cerrarBuscador(box);
}, true);
const sinMov = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
/* Mantener para confirmar: 1 segundo con mouse, dedo o tecla. Si se suelta antes, se vacía. */
function mantener(b, listo) {
  const fill = b.querySelector('.fill'), ayuda = b.parentElement.querySelector('.hold-ayuda'); let an = null, hecho = false, tecla = false;
  const avance = () => new DOMMatrix(getComputedStyle(fill).transform).a;
  const empieza = () => {
    if (hecho || b.classList.contains('on')) return; const x = avance(); if (an) an.cancel(); b.classList.add('on');
    an = fill.animate([{transform: `scaleX(${x})`}, {transform: 'scaleX(1)'}], {duration: 1000 * (1 - x), fill: 'forwards'});
    an.onfinish = () => { if (hecho) return; hecho = true; listo(); };
  };
  const suelta = () => {
    if (hecho || !b.classList.contains('on')) return; const x = avance(); an.onfinish = null; an.cancel(); b.classList.remove('on');
    an = fill.animate([{transform: `scaleX(${x})`}, {transform: 'scaleX(0)'}], {duration: 220, easing: 'ease-out'});
    if (ayuda) { ayuda.textContent = 'Soltaste antes. Mantén presionado el botón 1 segundo.'; ayuda.classList.add('ojo'); }
  };
  b.addEventListener('pointerdown', e => { if (e.button) return; try { b.setPointerCapture(e.pointerId); } catch (err) {} empieza(); });
  b.addEventListener('pointermove', e => { const r = b.getBoundingClientRect(), m = 12; if (e.clientX < r.left - m || e.clientX > r.right + m || e.clientY < r.top - m || e.clientY > r.bottom + m) suelta(); });
  for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture', 'blur']) b.addEventListener(ev, suelta);
  b.addEventListener('contextmenu', e => e.preventDefault());
  const esTecla = e => e.key === 'Enter' || e.key === ' ';
  b.addEventListener('keydown', e => { if (!esTecla(e)) return; e.preventDefault(); tecla = true; if (!e.repeat) empieza(); });
  b.addEventListener('keyup', e => { if (!esTecla(e)) return; e.preventDefault(); suelta(); setTimeout(() => { tecla = false; }, 0); });
  // Un lector de pantalla no puede mantener presionado: su activación llega como clic sin puntero ni tecla.
  b.addEventListener('click', e => { if (e.detail === 0 && !tecla && !hecho) { hecho = true; listo(); } });
}
const botonBorrar = (id, t) => `<button type="button" class="hold" id="${id}"><span class="fill"></span><span class="txt">${t}</span></button>`;
const ayudaBorrar = '<p class="hold-ayuda" role="status">Mantén presionado el botón 1 segundo.</p>';

// ---- calendario propio ----
const ISEM = ['Dom','Lun','Mar','Mié','Jue','Vie','Sáb'];
const FLE = d => `<svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="${d}"/></svg>`;
// est: {a, b} fechas elegidas; rango: elige dos; pasado: deja escoger días que ya pasaron
function calendario(el, est, { rango = false, pasado = false, alElegir }) {
  let v = est.v || (est.a ? fecha(est.a) : hoyD()); v = new Date(v.getFullYear(), v.getMonth(), 1);
  const dib = foco => {
    est.v = v;
    const y = v.getFullYear(), m = v.getMonth(), hoy = iso(hoyD()), b = est.b || est.a;
    let d = '<span></span>'.repeat(v.getDay());
    for (let i = 1; i <= finMes(y,m).getDate(); i++) {
      const f = iso(new Date(y,m,i)), sel = f === est.a || f === b, en = !sel && est.a && f > est.a && f < b;
      d += `<button type="button" data-dia="${f}" class="${sel?'sel':en?'en':''}${f===hoy&&!sel?' es':''}" aria-pressed="${sel}" aria-label="${i} de ${MESES[m]}${f===hoy?', hoy':''}" ${!pasado && f < hoy ? 'disabled' : ''}>${i}</button>`;
    }
    el.className = 'cal';
    el.innerHTML = `<div class="cab"><button type="button" data-nav="-1" aria-label="Mes anterior" ${!pasado && v <= hoyD() ? 'disabled' : ''}>${FLE('M15 5l-7 7 7 7')}</button><div aria-live="polite">${may(MESES[m])} ${y}</div><button type="button" data-nav="1" aria-label="Mes siguiente">${FLE('M9 5l7 7-7 7')}</button></div><div class="dias">${ISEM.map(x=>`<span>${x}</span>`).join('')}${d}</div>`;
    if (foco) el.querySelector(foco)?.focus({ focusVisible: conTecla });
  };
  el.onclick = e => {
    const n = e.target.closest('[data-nav]'), d = e.target.closest('[data-dia]');
    if (n) { v = new Date(v.getFullYear(), v.getMonth() + +n.dataset.nav, 1); return dib(`[data-nav="${n.dataset.nav}"]`); }
    if (!d) return;
    const f = d.dataset.dia;
    if (rango && est.a && !est.b && f >= est.a) est.b = f; else { est.a = f; est.b = null; }
    dib(`[data-dia="${f}"]`); alElegir?.();
  };
  dib();
}
// ---- campo de hora: siempre de 1 a 12, con am o pm ----
// pone los dos puntos solo: 130 -> 1:30, 1030 -> 10:30, "1 " -> 1:
function formatoHora(t) {
  const sep = /^\s*(\d{1,2})\s*[:.,;\s]\s*(\d*)/.exec(t), d = t.replace(/\D/g,'');
  if (sep && sep[2].length <= 2) return sep[1]+':'+sep[2];
  if (d.length <= 2) return d.length < 2 || (+d >= 10 && +d <= 12) ? d : d[0] === '0' ? d[1] : d[0]+':'+d[1];
  if (d.length === 3) return d[0]+':'+d.slice(1);
  const dos = +d.slice(0,2);
  return dos >= 10 && dos <= 12 ? d.slice(0,2)+':'+d.slice(2,4) : d[0]+':'+d.slice(1,3);
}
let AP = null; // am o pm escogido a mano
// null si está vacía, undefined si no es una hora
function leeHora(t) {
  if (!t.trim()) return null;
  const m = /^(\d{1,2})(?::(\d{2})?)?$/.exec(t.trim()); if (!m) return undefined;
  const h = +m[1], mi = +(m[2]||0); if (h < 1 || h > 12 || mi > 59) return undefined;
  const pm = AP ? AP === 'p' : h < 7 || h === 12;
  return String(h%12 + (pm ? 12 : 0)).padStart(2,'0')+':'+String(mi).padStart(2,'0');
}
const campoHora = h => `<div class="hh"><input id="fh" inputmode="numeric" autocomplete="off" enterkeyhint="done" aria-label="Hora, de 1 a 12" placeholder="1:30" value="${h ? hora12(h).split(' ')[0] : ''}"><button type="button" data-ap="a" aria-pressed="false">am</button><button type="button" data-ap="p" aria-pressed="false">pm</button></div><p class="err" id="fe" role="alert"></p>`;
function activaHora(h, alCambiar) {
  const i = $('fh'); AP = h ? (+h.slice(0,2) < 12 ? 'a' : 'p') : null;
  const ve = () => {
    const x = leeHora(i.value);
    $('dlg').querySelectorAll('[data-ap]').forEach(b => b.setAttribute('aria-pressed', x ? (b.dataset.ap === 'a') === (+x.slice(0,2) < 12) : b.dataset.ap === AP));
    $('fe').textContent = ''; alCambiar?.();
  };
  i.oninput = e => {
    const l = /[ap]/i.exec(i.value); if (l) AP = l[0].toLowerCase();
    if (!i.value.trim()) AP = null;
    const borra = e.inputType?.startsWith('delete');
    if (l || (!borra && i.selectionStart === i.value.length)) i.value = formatoHora(i.value);
    ve();
  };
  // tocar otra vez el campo también pone los dos puntos
  i.onpointerdown = () => { if (document.activeElement === i && /^([1-9]|1[0-2])$/.test(i.value)) setTimeout(() => { i.value += ':'; i.setSelectionRange(9,9); ve(); }); };
  $('dlg').querySelectorAll('[data-ap]').forEach(b => b.onclick = () => { AP = b.dataset.ap; ve(); });
  ve();
}
function horaMal() { $('fe').textContent = 'Revisa la hora: va de 1 a 12, por ejemplo 1:30.'; $('fh').focus(); }

// ---- editor de fecha y nota ----
const PRECS = [['dia','Día exacto'],['principios','Principios de mes'],['mediados','Mediados de mes'],['finales','Finales de mes'],['mes','Solo el mes'],['ano','Solo el año'],['rango','De una fecha a otra'],['','Sin fecha']];
function camposFecha(c) {
  const p = !c ? '' : c.prec === 'semana' ? 'rango' : c.prec.endsWith('-ano') ? 'rango' : c.prec;
  const d = c?.desde || iso(hoyD());
  return `<label for="fp">Cuándo</label><select id="fp">${PRECS.map(([v,t])=>`<option value="${v}" ${v===p?'selected':''}>${t}</option>`).join('')}</select>
  <div data-f="dia rango" style="margin-top:16px"><div id="ecal"></div></div>
  <div data-f="principios mediados finales mes"><label for="fm">Mes</label><input type="month" id="fm" value="${d.slice(0,7)}"></div>
  <div data-f="ano"><label for="fa">Año</label><input type="number" id="fa" min="2000" max="2100" value="${d.slice(0,4)}"></div>
  <div data-f="dia rango"><label for="fh">Hora (opcional)</label>${campoHora(c?.hora)}</div>
  <div data-f="dia rango">${pregConf(!!c && !c.porConfirmar)}</div>`;
}
const pregCuenta = si => `<label class="pre cta"><input type="checkbox" id="cr" ${si?'checked':''}><span><b>Recordarme toda la semana antes</b><span class="no">Solo un día antes y el mero día</span><span class="ya">Cada día te dice cuántos días faltan</span></span></label>`;
const pregConf = ok => `<label class="pre"><input type="checkbox" id="fc" ${ok?'checked':''}><span><b>¿Todo está confirmado?</b><span class="no">Se guarda como previsto</span><span class="ya">Confirmado</span></span></label>`;
let EC;
function activaFecha(c) {
  activaHora(c?.hora);
  EC = { a: c?.desde || iso(hoyD()), b: c && c.hasta !== c.desde ? c.hasta : null };
  const v = () => {
    const p = $('fp').value;
    $('dlg').querySelectorAll('[data-f]').forEach(e => e.hidden = !e.dataset.f.split(' ').includes(p));
    if (p === 'dia') EC.b = null;
    if (p === 'dia' || p === 'rango') calendario($('ecal'), EC, { rango: p === 'rango', pasado: true });
  };
  $('fp').onchange = v; v();
}
function leeFecha() {
  const p = $('fp').value; if (!p) return null;
  let a, b;
  if (p === 'dia' || p === 'rango') { a = EC.a; b = p === 'rango' && EC.b || a; }
  else if (p === 'ano') { const y = +$('fa').value; if (!y) return null; a = y+'-01-01'; b = y+'-12-31'; }
  else { if (!$('fm').value) return null; const [y,m] = $('fm').value.split('-').map(Number); const r = {principios:[1,10],mediados:[11,20],finales:[21,0],mes:[1,0]}[p]; a = iso(new Date(y,m-1,r[0])); b = iso(r[1] ? new Date(y,m-1,r[1]) : finMes(y,m-1)); }
  if (!a || !b) return null;
  return { desde:a, hasta:b, prec:p, hora: (p==='dia'||p==='rango') && leeHora($('fh').value) || null, porConfirmar: !(p==='dia'||p==='rango') || !$('fc').checked };
}
function abre(html) { $('dlg').innerHTML = html; $('dlg').showModal(); }
function editaNota(n) {
  const mia = n.dueno === S.yo;
  abre(`<h3>Editar nota</h3><label for="et">Nota</label><input id="et" value="${esc(n.titulo)}">
  <label for="ed">Detalles (opcional)</label><textarea id="ed" rows="3">${esc(n.detalle)}</textarea>
  ${camposFecha(n.cuando)}
  <div data-f="dia rango principios mediados finales mes ano">${pregCuenta(n.cuenta)}</div>
  ${mia ? `<label for="ee">Dónde</label><select id="ee"><option value="yo">Solo yo (y quien elija)</option>${misGrupos().map(g=>`<option value="${g.id}" ${g.id===n.espacio?'selected':''}>${esc(g.nombre)}</option>`).join('')}</select>
  <div id="quien">${conocidos().length?'<label>Que también la vea</label>':''}${conocidos().map(p=>`<label class="ck"><input type="checkbox" value="${p.id}" ${n.con.includes(p.id)?'checked':''}>${esc(p.nombre)}</label>`).join('')}<div id="ecod"></div></div>`:''}
  <div class="row" style="margin-top:24px;flex-wrap:wrap">${mia?botonBorrar('del','Borrar'):grupo(n.espacio)?'':'<button id="dejar">Dejar de verla</button>'}<span style="margin-right:auto"></span><button id="x">Cancelar</button><button class="p" id="ok">Guardar</button>${mia?ayudaBorrar.replace('el botón','Borrar'):''}</div>`);
  activaFecha(n.cuando);
  if (mia) { const q = () => $('quien').hidden = $('ee').value !== 'yo'; $('ee').onchange = q; q(); }
  if (mia) pintaCodigo($('ecod'), n);
  if ($('dejar')) $('dejar').onclick = () => { n.con = n.con.filter(p => p !== S.yo); guarda(); $('dlg').close(); pinta(); };
  $('x').onclick = () => $('dlg').close();
  $('ok').onclick = () => {
    if (['dia','rango'].includes($('fp').value) && leeHora($('fh').value) === undefined) return horaMal();
    const c = leeFecha();
    if (JSON.stringify(c) !== JSON.stringify(n.cuando)) n.avisado = '';
    Object.assign(n, { titulo:$('et').value.trim() || n.titulo, detalle:$('ed').value, cuando:c, cuenta:!!c && $('cr').checked });
    if (mia) { n.espacio = $('ee').value; const antes = n.con; n.con = n.espacio === 'yo' ? [...$('quien').querySelectorAll('input:checked')].map(i=>i.value) : [];
      // si quitas a alguien, el código viejo deja de servir para que no vuelva a entrar
      if (n.espacio !== 'yo' || antes.some(p => !n.con.includes(p))) delete n.cod; }
    guarda(); $('dlg').close(); pinta();
  };
  if (mia) mantener($('del'), () => { S.notas = S.notas.filter(x => x !== n); guarda(); $('dlg').close(); pinta(); avisoBorrado('Se eliminó “' + n.titulo + '”'); });
}
// ---- código de invitación de una sola nota ----
function pintaCodigo(el, n) {
  if (!n.cod) {
    el.innerHTML = '<label>Invitar a alguien más</label><button type="button" id="cc">Crear código para esta nota</button>';
    $('cc').onclick = async () => { $('cc').disabled = true; if (NUBE) { if (!await NUBE.codigoNota(n)) return pintaCodigo(el, n); } else n.cod = codigo(); guarda(); pinta(); pintaCodigo(el, n); };
    return;
  }
  el.innerHTML = `<div class="codigo"><div>Código de esta nota</div><output id="cv">${verCod(n.cod)}</output><div class="s">Quien lo escriba en su app verá solo esta nota.</div><div class="bs"><button type="button" id="cp">Mandar invitación</button><button type="button" id="cn">Quitar código</button></div><div class="s" id="cm" role="status"></div></div>`;
  $('cp').onclick = async () => {
    const t = `Te comparto el código de “${n.titulo}”. El código es: ${verCod(n.cod)}`;
    try { if (navigator.share && matchMedia('(pointer:coarse)').matches) { await navigator.share({ text: t }); return; } } catch (e) { if (e.name === 'AbortError') return; }
    try { await navigator.clipboard.writeText(t); $('cm').textContent = 'Invitación copiada. Pégala en WhatsApp o donde quieras.'; }
    catch { getSelection().selectAllChildren($('cv')); $('cm').textContent = 'Aquí no se pudo copiar solo. Ya quedó seleccionado el código para que lo copies.'; }
  };
  $('cn').onclick = async () => { if (NUBE && !await NUBE.quitarCodigo(n)) return; delete n.cod; guarda(); pinta(); pintaCodigo(el, n); };
}
function muestraCodigo(n) {
  abre(`<div class="paso">${esc(n.titulo)}</div><h3>Invita con este código</h3><div id="ecod"></div><div class="row" style="margin-top:24px;justify-content:flex-end"><button class="p" id="x">Listo</button></div>`);
  pintaCodigo($('ecod'), n); $('x').onclick = () => $('dlg').close();
}
function grupos() {
  abre(`<h3>Grupos y códigos</h3><label for="gj">¿Te invitaron? Escribe el código</label><div class="row"><input id="gj" placeholder="Ej. K7MP-3QXA" autocomplete="off" autocapitalize="characters"><button id="gu">Entrar</button></div><p class="err" id="ge" role="alert"></p>${misGrupos().map(g=>`<div class="gr"><div class="t">${esc(g.nombre)}</div><div class="s">${g.miembros.map(persona).map(esc).join(', ')}</div><div>Código del grupo: <b>${verCod(g.codigo)}</b></div></div>`).join('')||'<p class="hint">Sin grupos.</p>'}
  <label for="gn">Crear grupo (Familia, Amigos…)</label><div class="row"><input id="gn" placeholder="Nombre del grupo"><button id="gc">Crear</button></div>
  ${PRUEBA ? '<label for="pn">Agregar persona de prueba</label><div class="row"><input id="pn" placeholder="Nombre"><button id="pa">Agregar</button></div>' : ''}
  <label for="mn">Cambiar mi nombre</label><div class="row"><input id="mn" value="${esc(persona(S.yo))}"><button id="mg">Cambiar</button></div>
  <p class="hint" id="gm"></p>${NUBE ? '<button id="atj" style="width:100%;margin-top:16px">Anotar rápido desde el iPhone</button>' : ''}${NUBE?.admin ? '<button id="adm" style="width:100%;margin-top:16px">Administrar la app</button>' : ''}
  <div class="row" style="margin-top:24px"><button id="av">Activar avisos</button>${NUBE ? '<button id="sal">Salir</button>' : ''}<span style="margin-right:auto"></span><button class="p" id="x">Listo</button></div>`);
  const otra = () => { guarda(); pinta(); $('dlg').close(); grupos(); };
  if ($('atj')) $('atj').onclick = () => NUBE.atajo();
  if ($('adm')) $('adm').onclick = () => NUBE.panel();
  if ($('sal')) $('sal').onclick = () => NUBE.salir();
  $('gc').onclick = async () => { const v = $('gn').value.trim(); if (v && NUBE) { $('gc').disabled = true; if (await NUBE.crearGrupo(v)) otra(); else $('gc').disabled = false; } else if (v) { S.grupos.push({id:'g'+nuevoId(),nombre:v,miembros:[S.yo],codigo:codigo()}); otra(); } };
  $('gj').oninput = () => $('ge').textContent = '';
  $('gu').onclick = async () => {
    if (NUBE) {
      const c = limpiaCod($('gj').value); if (!c) return $('ge').textContent = 'Escribe el código que te mandaron.';
      $('gu').disabled = true; const r = await NUBE.usarCodigo(c); if ($('gu')) $('gu').disabled = false;
      if (r.error) return $('ge').textContent = r.error;
      if (r.tipo === 'grupo') return otra();
      const n = S.notas.find(n => n.id === r.id); tab = 'todo'; $('dlg').close(); pinta();
      if (n) toast('Ya puedes ver: ' + n.titulo, 'Abrir', () => editaNota(n));
      return;
    }
    const c = limpiaCod($('gj').value), g = c && S.grupos.find(g => g.codigo === c), n = c && S.notas.find(n => n.cod === c);
    if (!g && !n) return $('ge').textContent = c ? 'Ese código no sirve. Revísalo o pide uno nuevo.' : 'Escribe el código que te mandaron.';
    if (g) { if (!g.miembros.includes(S.yo)) g.miembros.push(S.yo); return otra(); }
    if (n.dueno === S.yo) return $('ge').textContent = 'Ese código es de una nota tuya.';
    if (!n.con.includes(S.yo)) n.con.push(S.yo);
    tab = 'todo'; guarda(); $('dlg').close(); pinta(); toast('Ya puedes ver: ' + n.titulo, 'Abrir', () => editaNota(n));
  };
  if (PRUEBA) $('pa').onclick = () => { const v = $('pn').value.trim(); if (v) { S.personas.push({id:'p'+nuevoId(),nombre:v}); otra(); } };
  $('mg').onclick = () => { const v = $('mn').value.trim(); if (v) { S.personas.find(p=>p.id===S.yo).nombre = v; otra(); } };
  $('av').onclick = async () => {
    if (NUBE) return NUBE.avisos(t => { if ($('gm')) $('gm').textContent = t; });
    let r = 'no';
    try { r = await Notification.requestPermission(); } catch {}
    $('gm').textContent = r === 'granted' ? 'Avisos activados en este equipo.' : 'Aquí no se permiten avisos del sistema; verás el aviso dentro de la app.';
    sonido();
  };
  $('x').onclick = () => $('dlg').close();
}

// ---- avisos (mientras la app está abierta) ----
let ctx;
function sonido() {
  try { ctx ||= new AudioContext(); ctx.resume(); const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = 880; g.gain.setValueAtTime(.15,ctx.currentTime); g.gain.exponentialRampToValueAtTime(.001,ctx.currentTime+.6); o.connect(g).connect(ctx.destination); o.start(); o.stop(ctx.currentTime+.6); } catch {}
}
function avisa() {
  const ahora = new Date(); let hubo = false;
  for (const n of S.notas) {
    const c = n.cuando; if (!c || n.hecho || !veo(n)) continue;
    const [h,m] = (c.hora || '09:00').split(':').map(Number), a = fecha(c.desde); a.setHours(h,m);
    const marca = c.desde + (c.hora||'') + '|' + S.yo;
    if (ahora < a || fecha(c.hasta) < hoyD() || (n.avisado||'').includes(marca)) continue;
    n.avisado = (n.avisado||'') + marca + ';'; hubo = true;
    const msg = esAprox(c) ? `${n.titulo}: ${fechaLarga(c)}. ¿Ya tienes fecha exacta?` : c.porConfirmar ? `${n.titulo}, ${fechaLarga(c)}. Es previsto, ¿ya está confirmado?` : `${n.titulo}, ${fechaLarga(c)}`;
    toast(msg, 'Ver', () => editaNota(n));
    try { if (!NUBE && Notification.permission === 'granted') new Notification('Recordatorio', {body:msg}); } catch {}
  }
  if (hubo) { guarda(); sonido(); }
}
// confirma que ya se borró: 1.7 segundos y se quita sola
function avisoBorrado(msg) {
  const d = document.createElement('div'); d.className = 'elim'; d.innerHTML = `<span>${esc(msg)}</span>`;
  $('toast').replaceChildren(d);
  if (!sinMov()) d.animate([{opacity:0,transform:'translateY(16px)'},{opacity:1,transform:'none',offset:.1},{opacity:1,transform:'none',offset:.88},{opacity:0,transform:'none'}], {duration:1700, easing:'ease-out'});
  setTimeout(() => d.remove(), 1700);
}
function toast(msg, boton, fn) {
  const d = document.createElement('div'); d.innerHTML = `<span>${esc(msg)}</span><button>${boton}</button>`;
  d.lastChild.onclick = () => { d.remove(); fn(); };
  while ($('toast').children.length > 1) $('toast').firstChild.remove();
  $('toast').append(d); setTimeout(() => d.remove(), 8000);
}

// ---- agregar paso a paso ----
let W;
const IDEAS = ['Reunión','Tarea','Comprar','Pagar','Llamar','Cumpleaños','Cita'];
const boton = (v, t, c='') => `<button type="button" data-v="${v}" class="${c}">${esc(t)}</button>`;
function nueva() {
  W = { titulo:'', espacio: grupo(tab) ? tab : 'yo', con:[], cuando:null, ok:false, inv:false, cuenta:false, rg:{a:null,b:null}, fr:Math.floor(Math.random()*4), pasos:['que'] };
  abre(''); paso();
}
function sig(p) { W.pasos.push(p); paso(); }
function vuelve() { while (!['que','cuando'].includes(W.pasos[W.pasos.length-1])) W.pasos.pop(); paso(); }
function despuesDeFecha(c) {
  W.cuando = c;
  if (c && c.prec === 'dia' && !c.hora) return sig('hora');
  guardaNueva();
}
// las preguntas cambian de una nota a otra; en grupo hablan en plural
const varios = () => W.espacio !== 'yo' || W.con.length > 0 || W.inv;
const pregDia = () => ['¿Para cuándo?', varios() ? '¿Ya saben qué día?' : '¿Ya sabes qué día?', '¿Qué día?', '¿Cuándo es?'][W.fr];
const pregHora = () => [varios() ? '¿Ya saben a qué hora?' : '¿Ya sabes a qué hora?', '¿Hay hora?', '¿A qué hora?', '¿Tiene hora?'][W.fr];
function paraQuien() { const l = W.con.map(persona); if (W.inv) l.push('con código'); return l.length ? l.join(', ') : W.espacio === 'yo' ? 'Solo yo' : grupo(W.espacio).nombre; }
const extras = () => `<div class="chips"><button type="button" data-v="_quien" aria-label="Para: ${esc(paraQuien())}. Cambiar">${ico(W.con.length||W.inv?'invita':W.espacio==='yo'?'solo':'grupo',30)}Para: ${esc(paraQuien())}<span class="cam"><svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2.500" stroke-linecap="round" stroke-linejoin="round"><path d="M4 6l4 4 4-4"/></svg></span></button></div>`;
const tile = (v, dibujo, t, c) => `<button type="button" data-v="${v}" class="o ${c}">${dibujo}${esc(t)}</button>`;
function paso() {
  const p = W.pasos[W.pasos.length-1];
  let t, h = '', listo = false;
  if (p === 'que') {
    t = '¿Qué quieres anotar?';
    h = `<input id="wt" value="${esc(W.texto||'')}" placeholder="Escríbelo o escoge uno" enterkeyhint="next"><div class="chips">${IDEAS.map(i=>boton(i,i)).join('')}</div>${extras()}`;
    listo = true;
  } else if (p === 'quien') {
    t = '¿Para quién es?';
    const op = (v, k, t, si) => `<button type="button" data-v="${v}" aria-pressed="${si}">${ico(k)}${esc(t)}${si?'<svg class="si" aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#c9b8ff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.500l5 5L19 7.500"/></svg>':''}</button>`;
    const gs = misGrupos();
    h = `<div class="lin">${op('yo','solo','Solo yo',W.espacio==='yo'&&!W.con.length&&!W.inv)}${op('personas','invita',W.con.length||W.inv?'Yo y '+paraQuien():'Yo y quien yo elija',W.con.length>0||W.inv)}</div>${gs.length?`<h4>Todo un grupo</h4><div class="lin">${gs.map(g=>op(g.id,'grupo',g.nombre,W.espacio===g.id)).join('')}</div>`:''}`;
  } else if (p === 'personas') {
    t = '¿Quién más la ve?';
    const cs = conocidos();
    h = cs.map(x=>`<label class="ck"><input type="checkbox" value="${x.id}" ${W.con.includes(x.id)?'checked':''}>${esc(x.nombre)}</label>`).join('') + `<label class="pre"><input type="checkbox" id="inv" ${W.inv||!cs.length?'checked':''}><span><b>Invitar con un código</b><span style="color:var(--sub);font-weight:400">Te lo damos al guardar la nota</span></span></label>`;
    listo = true;
  } else if (p === 'cuando') {
    t = pregDia();
    const n = hoyD();
    h = `<div class="g3">${tile('hoy',`<b>${n.getDate()}</b>`,'Hoy','nar')}${tile('manana',`<b>${suma(n,1).getDate()}</b>`,'Mañana','nar')}${tile('dia','<svg aria-hidden="true" width="32" height="32" viewBox="0 0 32 32" fill="none" stroke="#201a36" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="6" width="24" height="22" rx="5"/><path d="M4 13h24M11 3v6M21 3v6"/></svg>','Otro día','azu')}</div>
    <h4>No sé el día exacto</h4>
    <div class="g3">${[['principios','Principios de'],['mediados','Mediados de'],['finales','Finales de'],['mes','Un mes']].map(([v,x])=>tile(v,`<i>${barraBoton(v)}</i>`,x,'mor')).join('')}${tile('ano',`<b>${n.getFullYear()+1}</b>`,'Un año','mor')}${tile('rango','<i><svg aria-hidden="true" width="72" height="16" viewBox="0 0 72 16"><path d="M8 8h56" stroke="#201a36" stroke-width="4"/><circle cx="8" cy="8" r="8" fill="#201a36"/><circle cx="64" cy="8" r="8" fill="#201a36"/></svg></i>','De tal a tal','mor')}</div>${extras()}`;
  } else if (p === 'mes') {
    t = {principios:'¿A principios de…?',mediados:'¿A mediados de…?',finales:'¿A finales de…?',mes:'¿Qué mes?'}[W.tipo];
    const n = hoyD(); let ops = '', ya = 0;
    for (let i=0, k=0; k<12; i++) {
      const d = new Date(n.getFullYear(), n.getMonth()+i, 1);
      const ultimo = {principios:10,mediados:20}[W.tipo] || finMes(d.getFullYear(),d.getMonth()).getDate();
      if (new Date(d.getFullYear(), d.getMonth(), ultimo) < n) continue;
      if (d.getFullYear() !== ya) { ops += `${ya?'</div>':''}<h4>${ya = d.getFullYear()}</h4><div class="g3">`; }
      ops += `<button type="button" class="o mor" data-v="${iso(d).slice(0,7)}">${may(MESES[d.getMonth()])}${barraBoton(W.tipo)}</button>`; k++;
    }
    h = ops + '</div>';
  } else if (p === 'ano') {
    t = '¿Qué año?'; const y = hoyD().getFullYear();
    h = `<div class="g3">${[y,y+1,y+2].map(a=>tile(a,`<i>${barraBoton('ano')}</i>`,a,'mor')).join('')}</div>`;
  } else if (p === 'dia' || p === 'rango') {
    t = p === 'dia' ? '¿Qué día?' : !W.rg.a ? '¿Desde qué día?' : !W.rg.b ? '¿Hasta qué día?' : '¿Estos días?';
    h = `<div id="wcal"></div>${p==='rango'?(W.rg.b ? pregConf(W.ok)+pregCuenta(W.cuenta) : ''):''}`;
    listo = p === 'rango' && !!W.rg.b;
  } else {
    t = pregHora();
    h = `${campoHora()}
    <div class="g3" style="margin-top:8px">${['09:00','10:00','12:00','14:00','17:00','19:00'].map(x=>boton(x,hora12(x).replace(':00',''))).join('')}</div>
    ${pregConf(W.ok)}${W.cuando.desde > iso(suma(hoyD(),1)) ? pregCuenta(W.cuenta) : ''}`;
    listo = true;
  }
  const atras = W.pasos.length > 1;
  $('dlg').innerHTML = `<form id="wf"><div class="paso">${W.titulo && p!=='que' ? esc(W.titulo)+(p==='hora'?', '+esc(fechaLarga(W.cuando)):p==='rango'&&W.rg.b?', '+esc(fechaLarga({desde:W.rg.a,hasta:W.rg.b,prec:W.rg.a===W.rg.b?'dia':'rango'}).toLowerCase()):'') : 'Nueva nota'}</div><h3>${t}</h3>${h}
    <div class="pie"><button type="button" class="lig" id="wa">${atras?'Atrás':'Cancelar'}</button>${p==='cuando'?boton('nada','Guardar sin fecha'):''}${listo?`<button class="p" id="wok">${p==='hora'?'Guardar sin hora':p==='personas'?'Listo':p==='rango'?'Guardar':'Siguiente'}</button>`:''}</div></form>`;
  if (p === 'que') $('wt').focus();
  if ($('fc')) $('fc').onchange = () => W.ok = $('fc').checked;
  if ($('cr')) $('cr').onchange = () => W.cuenta = $('cr').checked;
  if (p === 'dia') { const e = { a:null, b:null }; calendario($('wcal'), e, { alElegir: () => despuesDeFecha({desde:e.a,hasta:e.a,prec:'dia',hora:null,porConfirmar:false}) }); }
  if (p === 'rango') calendario($('wcal'), W.rg, { rango:true, alElegir: () => paso() });
  if (p === 'hora') {
    const i = $('fh');
    activaHora(null, () => { $('wok').textContent = i.value.trim() ? 'Guardar' : 'Guardar sin hora'; });
    if (matchMedia('(pointer:fine)').matches) i.focus();
  }
  $('wa').onclick = () => {
    if (!atras) return $('dlg').close();
    W.pasos.pop();
    paso();
  };
  $('wf').onsubmit = e => { e.preventDefault(); siguiente(p); };
  $('wf').onclick = e => { const b = e.target.closest('[data-v]'); if (b) elige(p, b.dataset.v); };
}
function elige(p, v) {
  const h = hoyD(), dia = d => ({desde:iso(d),hasta:iso(d),prec:'dia',hora:null,porConfirmar:false});
  if (v === '_quien') { if ($('wt')) W.texto = $('wt').value; return sig(v.slice(1)); }
  if (p === 'que') { const i = $('wt'); i.value = v + ' '; return i.focus(); }
  if (p === 'quien') {
    if (v === 'personas') return sig('personas');
    W.espacio = v; W.con = []; W.inv = false; return vuelve();
  }
  if (p === 'cuando') {
    if (v === 'hoy') return despuesDeFecha(dia(h));
    if (v === 'manana') return despuesDeFecha(dia(suma(h,1)));
    if (v === 'nada') return despuesDeFecha(null);
    if (['dia','rango','ano'].includes(v)) return sig(v);
    W.tipo = v; return sig('mes');
  }
  if (p === 'mes') {
    const [y,m] = v.split('-').map(Number), r = {principios:[1,10],mediados:[11,20],finales:[21,0],mes:[1,0]}[W.tipo];
    return despuesDeFecha({desde:iso(new Date(y,m-1,r[0])), hasta:iso(r[1]?new Date(y,m-1,r[1]):finMes(y,m-1)), prec:W.tipo, hora:null, porConfirmar:true});
  }
  if (p === 'ano') return despuesDeFecha({desde:v+'-01-01', hasta:v+'-12-31', prec:'ano', hora:null, porConfirmar:true});
  if (p === 'hora') { W.cuando.hora = v; W.cuando.porConfirmar = !W.ok; guardaNueva(); }
}
function siguiente(p) {
  if (p === 'que') {
    const v = $('wt').value.trim(); if (!v) return $('wt').focus();
    const r = interpretar(v);
    W.texto = v; W.titulo = r.titulo; if (r.cuando) { r.cuando.porConfirmar = true; return despuesDeFecha(r.cuando); } return sig('cuando');
  }
  if (p === 'personas') { W.espacio = 'yo'; W.con = [...$('wf').querySelectorAll('.ck input:checked')].map(i=>i.value); W.inv = $('inv').checked; return vuelve(); }
  if (p === 'rango') { const { a, b } = W.rg; return despuesDeFecha({desde:a, hasta:b, prec:a===b?'dia':'rango', hora:null, porConfirmar:!W.ok}); }
  if (p === 'hora') {
    const x = leeHora($('fh').value);
    if (x === undefined) return horaMal();
    W.cuando.hora = x; W.cuando.porConfirmar = !W.ok; guardaNueva();
  }
}
function guardaNueva() {
  const n = { id:nuevoId(), titulo:W.titulo, detalle:'', cuando:W.cuando && {...W.cuando}, dueno:S.yo, espacio:W.espacio, con:W.con, cuenta:!!W.cuando && W.cuenta, hecho:false, avisado:'' };
  if (W.inv && !NUBE) n.cod = codigo();
  S.notas.push(n); guarda(); $('dlg').close();
  if (q) { q = $('q').value = ''; moverBuscador($('barra').firstElementChild, false); }
  if (tab !== 'todo' && tab !== (n.espacio === 'yo' ? 'mias' : n.espacio)) tab = 'todo';
  pinta(); avisa();
  if (W.inv && NUBE) return NUBE.codigoNota(n).then(ok => { if (ok) { pinta(); muestraCodigo(n); } });
  if (n.cod) return muestraCodigo(n);
  const pv = n.cuando?.porConfirmar && !esAprox(n.cuando);
  toast((pv ? 'Previsto: ' : 'Guardada: ') + fechaLarga(n.cuando), pv ? 'Confirmar' : 'Editar', () => { if (!pv) return editaNota(n); n.cuando.porConfirmar = false; guarda(); pinta(); });
}
$('add').onclick = nueva;
// al cerrar con el dedo o el mouse no se queda el marco en la nota
let conTecla = false;
addEventListener('keydown', () => conTecla = true, true);
addEventListener('pointerdown', () => conTecla = false, true);
$('dlg').addEventListener('close', () => { if (!conTecla) document.activeElement?.blur(); });
$('barra').innerHTML = buscador('<input id="q" type="search" placeholder="Buscar nota" aria-label="Buscar nota" autocomplete="off" enterkeyhint="search">') + '<select id="filtro" aria-label="Qué notas ver"></select>';
$('q').oninput = () => { q = $('q').value; pinta(); };
$('filtro').onchange = () => { tab = $('filtro').value; pinta(); };
document.querySelector('.wrap').addEventListener('click', e => {
  const el = e.target.closest('.n'); if (!el) return;
  const n = S.notas.find(x => x.id === el.dataset.id);
  if (e.target.closest('.mk')) {
    n.hecho = !n.hecho; guarda(); pinta();
    if (n.hecho) toast('Hecha: ' + n.titulo, 'Deshacer', () => { n.hecho = false; guarda(); pinta(); });
    return;
  }
  const c = n.cuando;
  if (!e.target.closest('.k') || n.hecho || !c || esAprox(c)) return editaNota(n);
  const antes = c.porConfirmar; c.porConfirmar = !antes; guarda(); pinta();
  toast((antes ? 'Confirmada: ' : 'Previsto: ') + n.titulo, 'Deshacer', () => { c.porConfirmar = antes; guarda(); pinta(); });
});
document.querySelector('.wrap').addEventListener('keydown', e => { if (['Enter',' '].includes(e.key) && e.target.classList.contains('b')) { e.preventDefault(); e.target.click(); } });
if (PRUEBA) $('yo').onchange = () => { S.yo = $('yo').value; tab = 'todo'; guarda(); pinta(); avisa(); };
$('ajustes').onclick = grupos;
function arranca() {
  pinta(); avisa(); setInterval(avisa, 20000);
  let dia = iso(hoyD()); setInterval(() => { if (iso(hoyD()) !== dia) { dia = iso(hoyD()); pinta(); } }, 30000);
}
if (PRUEBA) arranca();
