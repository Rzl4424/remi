// @ts-nocheck
// Puerta del Atajo de iPhone: recibe {llave, texto, cuando} y guarda una nota personal.
// No pide sesión: la llave personal es la autorización y solo permite agregar.
import { createClient } from 'npm:@supabase/supabase-js@2';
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

const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false, autoRefreshToken: false } });
const di = (t: string, status = 200) => new Response(t, { status, headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' } });
Deno.serve(async (req: Request) => {
  if (req.method !== 'POST') return di('Remi: usa el Atajo.', 405);
  let llave = '', texto = '', cuando = '';
  try {
    const t = await req.text(); if (t.length > 4096) return di('La nota es muy larga.', 413);
    const b = JSON.parse(t); llave = String(b.llave ?? ''); texto = String(b.texto ?? '').replace(/\s+/g, ' ').trim(); cuando = String(b.cuando ?? '').replace(/\s+/g, ' ').trim();
  } catch { return di('El Atajo está mal configurado.', 400); }
  if (!llave || llave.length > 60) return di('Falta tu llave de Remi en el Atajo.', 400);
  if (!texto) return di('No escribiste nada, así que no guardé ninguna nota.', 400);
  if (texto.length > 300) return di('La nota es muy larga.', 413);
  // la hora del servidor es otra: se usa la de México
  const ahora = new Date(new Date().toLocaleString('en-US', { timeZone: 'America/Mexico_City' }));
  const extra = /^(ya la escrib|sin fecha|$)/i.test(cuando) ? '' : cuando;
  const solo = interpretar(texto, ahora), junto = extra ? interpretar(texto + ' ' + extra, ahora) : solo;
  const r = junto.cuando ? junto : solo;
  const { data, error } = await db.rpc('atajo_anotar', { p_llave: llave, p_ip: (req.headers.get('x-forwarded-for') ?? '?').split(',')[0].trim().slice(0, 64), p_titulo: r.titulo.slice(0, 300), p_cuando: r.cuando });
  if (error) { console.error(error.message); return di('No se pudo guardar. Intenta otra vez.', 500); }
  if (data === 'llave') return di('Tu llave de Remi ya no sirve. Crea otra en la app.', 403);
  if (data === 'espera') return di('Fueron demasiadas seguidas. Espera un rato.', 429);
  return di('Guardada: ' + r.titulo + (r.cuando ? '. ' + textoFecha(r.cuando, ahora).replace(' · ', ', ') : ', sin fecha'));
});
