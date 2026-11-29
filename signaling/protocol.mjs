// Shared by the development server and the per-room Cloudflare Durable Object.
export const CODE = /^\d{24}$/;
export const TOKEN = /^[a-f\d]{32}$/;
export const roomCode = () => {
  let code = '';
  while (code.length < 24) {
    for (const n of crypto.getRandomValues(new Uint8Array(32))) {
      if (n < 250) code += String(n % 10);
      if (code.length === 24) return code;
    }
  }
  return code;
};
const token = () => crypto.randomUUID().replaceAll('-', '');
export const MAX_BODY = 48 * 1024;
const HOST_TTL = 90_000, NEGOTIATION_TTL = 60_000;
const desc = (data, type) => data?.type === type && typeof data.sdp === 'string' &&
  data.sdp.startsWith('v=0') && data.sdp.length <= 16 * 1024;

export function signal(state, body, now = Date.now()) {
  let room = state?.expires > now ? state : null;
  let changed=Boolean(state && !room);
  const reply = (status, data) => ({ room, status, data, changed });
  const fail = (status, error) => reply(status, { error });
  if (room?.pending.some(p=>p.expires<=now)) {
    changed=true;room.pending=room.pending.filter(p=>p.expires>now);
  }
  if (body.action === 'create') {
    if (room) return fail(409, 'El código ya existe.');
    changed=true;room = { listed: body.listed === true, host: token(), expires: now + HOST_TTL, pending: [] };
    return reply(201, { host: room.host });
  }
  if (!room) return fail(404, 'La invitación no existe o el anfitrión se desconectó.');
  if (body.action === 'reserve') {
    if (room.pending.length >= 31) return fail(409, 'Hay demasiadas conexiones en curso.');
    const id = token();
    changed=true;room.pending.push({ id, expires: now + NEGOTIATION_TTL });
    return reply(201, { ticket: id });
  }
  if (['poll','answer','close'].includes(body.action)) {
    if (room.host !== body.host) return fail(403, 'Solo el anfitrión puede realizar esta acción.');
    if (body.action === 'close') { changed=true;room = null; return reply(200, { ok:true }); }
    if(room.expires-now<60000){changed=true;room.expires=now+HOST_TTL;}
    if (body.action === 'poll') return reply(200, {
      offers: room.pending.filter(p => p.offer && !p.answer).map(p => ({ ticket:p.id, offer:p.offer })),
    });
  }
  const p = room.pending.find(p => p.id === body.ticket);
  if (!p) return fail(404, 'La conexión inicial caducó. Intenta unirte otra vez.');
  if (body.action === 'offer' && !p.offer && desc(body.offer,'offer')) p.offer = body.offer;
  else if (body.action === 'answer' && p.offer && !p.answer && desc(body.answer,'answer')) p.answer = body.answer;
  else if (body.action === 'result') return reply(200, { answer:p.answer ?? null });
  else if (body.action === 'release') room.pending = room.pending.filter(x=>x!==p);
  else return fail(400, 'Mensaje de señalización inválido.');
  changed=true;return reply(200, { ok:true });
}
