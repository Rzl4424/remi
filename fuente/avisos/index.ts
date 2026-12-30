// @ts-nocheck
// Manda las notificaciones. Solo obedece al reloj de la base de datos (cabecera x-reloj).
import { createClient } from 'npm:@supabase/supabase-js@2';
import webpush from 'npm:web-push@3.6.7';

const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false, autoRefreshToken: false } });
const di = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'Content-Type': 'application/json' } });
const igual = (a, b) => { const x = new TextEncoder().encode(a), y = new TextEncoder().encode(b); if (x.length !== y.length) return false; let d = 0; for (let i = 0; i < x.length; i++) d |= x[i] ^ y[i]; return d === 0; };
const hora = (h) => { const [a, b] = h.split(':').map(Number); return ((a % 12) || 12) + ':' + String(b).padStart(2, '0') + (a < 12 ? ' am' : ' pm'); };
const DIA = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];

function texto(a) {
  if (a.tipo === 'prueba') return { t: 'Remi', c: 'Listo, los avisos ya funcionan en este equipo.' };
  const t = a.titulo + (a.grupo ? ' (' + a.grupo + ')' : ''), p = a.previsto ? '. Es previsto, ¿ya está confirmado?' : '';
  const aprox = !['dia', 'rango', 'semana'].includes(a.prec), varios = a.desde !== a.hasta, h = a.hora ? ' a las ' + hora(a.hora) : '';
  if (a.tipo.startsWith('faltan')) {
    const f = new Date(a.desde + 'T12:00:00Z'), n = a.tipo.slice(6);
    return { t, c: 'Faltan ' + n + ' días' + (aprox ? ' para estas fechas. ¿Ya tienes el día exacto?' : varios ? ', empieza el ' + DIA[f.getUTCDay()] + ' ' + f.getUTCDate() + p : ', es el ' + DIA[f.getUTCDay()] + ' ' + f.getUTCDate() + h + p) };
  }
  if (a.tipo === 'periodo') return { t, c: '¿Ya tienes la fecha exacta? Es por estos días.' };
  if (a.tipo === 'antes') return { t, c: (aprox ? 'Mañana empiezan estas fechas. ¿Ya tienes el día exacto?' : (varios ? 'Empieza mañana' : 'Es mañana') + h + p) };
  if (a.tipo === 'pronto') return { t, c: 'En 30 minutos,' + h };
  return { t, c: a.hora ? 'Ahorita, ' + hora(a.hora) : (varios ? 'Empieza hoy' : 'Es hoy') + p };
}

Deno.serve(async (req) => {
  const { data: cfg, error } = await db.rpc('avisos_config');
  if (error) { console.error(error.message); return di({ error: 'config' }, 500); }
  if (!igual(req.headers.get('x-reloj') ?? '', cfg.reloj)) return di({ error: 'no' }, 403);
  if (!cfg.vapid_publica) {
    const k = webpush.generateVAPIDKeys();
    const r = await db.rpc('avisos_guardar_llaves', { p_publica: k.publicKey, p_privada: k.privateKey });
    if (r.error) { console.error(r.error.message); return di({ error: 'llaves' }, 500); }
    return di({ llaves: 'creadas' });
  }
  const { data: avisos, error: e2 } = await db.rpc('avisos_tomar');
  if (e2) { console.error(e2.message); return di({ error: 'tomar' }, 500); }
  const muertas = []; let bien = 0, mal = 0;
  const envios = avisos.flatMap((a) => { const { t, c } = texto(a); const cuerpo = JSON.stringify({ t: t.slice(0, 200), c, nota: a.nota ?? null, tag: a.nota ?? 'prueba' }); return a.a.map((s) => ({ s, cuerpo })); });
  for (let i = 0; i < envios.length; i += 20) await Promise.all(envios.slice(i, i + 20).map(async ({ s, cuerpo }) => {
    try {
      const d = webpush.generateRequestDetails({ endpoint: s.endpoint, keys: s.keys }, cuerpo, { TTL: 3600, urgency: 'high', vapidDetails: { subject: 'https://rzl4424.github.io/remi/', publicKey: cfg.vapid_publica, privateKey: cfg.vapid_privada } });
      const r = await fetch(d.endpoint, { method: 'POST', headers: d.headers, body: d.body, redirect: 'manual', signal: AbortSignal.timeout(10000) });
      if (r.ok) bien++; else { mal++; console.error('envio', new URL(s.endpoint).host, r.status, (await r.text()).slice(0, 200)); if (r.status === 404 || r.status === 410) muertas.push(s.id); }
    } catch (e) { mal++; console.error('envio', e.message); }
  }));
  if (muertas.length) await db.rpc('avisos_quitar', { p_ids: muertas });
  return di({ bien, mal });
});
