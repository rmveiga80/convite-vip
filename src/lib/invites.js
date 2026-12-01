// Regras de negócio dos convites: lotes, geração, cancelamento, reemissão,
// validação pública e resgate transacional. Todas as funções são assíncronas
// (funcionam com SQLite e MySQL).
import { q, transaction, now, dialect } from '../db.js';
import { generateCode, hashCode, hintOf, encryptCode, decryptCode, normalizeCode } from './codes.js';
import { audit } from './audit.js';
import { cleanStr } from './util.js';

export class InviteError extends Error {
  constructor(code, message) { super(message); this.code = code; }
}

/** Cria um código único (tenta de novo em colisão, improvável). */
async function insertCode({ campaignId, batchId, seats, recipientName, company, salesRep, notes, createdBy, replacesId = null }) {
  for (let attempt = 0; attempt < 5; attempt++) {
    const code = generateCode();
    const hash = hashCode(code);
    if (await q.get('SELECT 1 AS x FROM codes WHERE code_hash = ?', hash)) continue;
    const r = await q.run(`INSERT INTO codes (campaign_id, batch_id, code_hash, code_enc, code_hint, seats, recipient_name, company, sales_rep, notes, created_by, replaces_id)
                           VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`,
      campaignId, batchId, hash, encryptCode(code), hintOf(code), seats, recipientName || null, company || null, salesRep || null, notes || null, createdBy || null, replacesId);
    return { id: Number(r.lastInsertRowid), code };
  }
  throw new Error('Não foi possível gerar um código único.');
}

/** Gera um lote de N códigos para uma campanha. Devolve os códigos em claro. */
export async function createBatch({ campaignId, name, description, quantity, seats, recipients = [], createdBy, ip }) {
  const campaign = await q.get('SELECT * FROM campaigns WHERE id = ?', campaignId);
  if (!campaign) throw new InviteError('campanha', 'Campanha não encontrada.');
  if (campaign.status === 'arquivada') throw new InviteError('campanha', 'Campanha arquivada não recebe novos convites.');
  quantity = Number(quantity);
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > 5000) throw new InviteError('quantidade', 'Quantidade deve ser entre 1 e 5000.');
  seats = Number(seats || campaign.seats_per_code || 2);
  if (!Number.isInteger(seats) || seats < 1 || seats > 20) throw new InviteError('seats', 'Convites por código deve ser entre 1 e 20.');

  return transaction(async () => {
    const b = await q.run('INSERT INTO batches (campaign_id, name, description, quantity, created_by) VALUES (?,?,?,?,?)',
      campaignId, cleanStr(name, 120) || `Lote ${now()}`, cleanStr(description, 500) || null, quantity, createdBy || null);
    const batchId = Number(b.lastInsertRowid);
    const created = [];
    for (let i = 0; i < quantity; i++) {
      const rcp = recipients[i] || {};
      const c = await insertCode({ campaignId, batchId, seats, recipientName: cleanStr(rcp.recipient_name), company: cleanStr(rcp.company), salesRep: cleanStr(rcp.sales_rep), notes: cleanStr(rcp.notes, 1000), createdBy });
      created.push({ ...c, recipient_name: rcp.recipient_name || '', company: rcp.company || '', sales_rep: rcp.sales_rep || '' });
    }
    await audit({ actorType: 'admin', actorId: createdBy, action: 'lote.criado', entity: 'batch', entityId: batchId, details: { campaignId, quantity, seats }, ip });
    return { batchId, codes: created };
  });
}

export function revealCode(row) {
  try { return decryptCode(row.code_enc); } catch { return null; }
}

export function getCode(id) {
  return q.get(`SELECT c.*, cp.name AS campaign_name, cp.slug AS campaign_slug, b.name AS batch_name
                FROM codes c JOIN campaigns cp ON cp.id = c.campaign_id LEFT JOIN batches b ON b.id = c.batch_id WHERE c.id = ?`, id);
}

export async function updateCodeMeta(id, { recipient_name, company, sales_rep, notes, sent_at, seats }, actor) {
  const row = await getCode(id);
  if (!row) throw new InviteError('nao_encontrado', 'Convite não encontrado.');
  const newSeats = seats != null && seats !== '' ? Number(seats) : row.seats;
  if (!Number.isInteger(newSeats) || newSeats < 1 || newSeats > 20) throw new InviteError('seats', 'Convites por código deve ser entre 1 e 20.');
  let status = row.status;
  const sent = sent_at ? String(sent_at).slice(0, 16).replace('T', ' ') : null;
  if (status === 'disponivel' && sent) status = 'enviado';
  if (status === 'enviado' && !sent) status = 'disponivel';
  await q.run(`UPDATE codes SET recipient_name=?, company=?, sales_rep=?, notes=?, sent_at=?, seats=?, status=?, updated_at=datetime('now') WHERE id=?`,
    cleanStr(recipient_name) || null, cleanStr(company) || null, cleanStr(sales_rep) || null, cleanStr(notes, 2000) || null, sent, newSeats, status, id);
  await audit({ actorType: 'admin', actorId: actor.id, actorLabel: actor.email, action: 'convite.editado', entity: 'code', entityId: id, details: { recipient_name, company, sales_rep, sent_at: sent, seats: newSeats, status }, ip: actor.ip });
}

export async function markSent(id, actor, when = null) {
  const row = await getCode(id);
  if (!row) throw new InviteError('nao_encontrado', 'Convite não encontrado.');
  if (row.status !== 'disponivel' && row.status !== 'enviado') throw new InviteError('status', `Convite com status "${row.status}" não pode ser marcado como enviado.`);
  const ts = when || now();
  await q.run("UPDATE codes SET status='enviado', sent_at=?, updated_at=datetime('now') WHERE id=?", ts, id);
  await audit({ actorType: 'admin', actorId: actor.id, actorLabel: actor.email, action: 'convite.enviado', entity: 'code', entityId: id, details: { sent_at: ts }, ip: actor.ip });
}

export async function cancelCode(id, reason, actor) {
  const row = await getCode(id);
  if (!row) throw new InviteError('nao_encontrado', 'Convite não encontrado.');
  if (row.status === 'resgatado') throw new InviteError('status', 'Convite já resgatado não pode ser cancelado. Cancele o cadastro do convidado, se for o caso.');
  if (row.status === 'cancelado' || row.status === 'reemitido') throw new InviteError('status', 'Convite já está inativo.');
  await q.run("UPDATE codes SET status='cancelado', cancelled_at=datetime('now'), cancel_reason=?, updated_at=datetime('now') WHERE id=?", cleanStr(reason, 500) || null, id);
  await audit({ actorType: 'admin', actorId: actor.id, actorLabel: actor.email, action: 'convite.cancelado', entity: 'code', entityId: id, details: { reason }, ip: actor.ip });
}

/** Reemite: o antigo vira "reemitido" (histórico preservado) e um novo código herda os dados do destinatário. */
export async function reissueCode(id, reason, actor) {
  const row = await getCode(id);
  if (!row) throw new InviteError('nao_encontrado', 'Convite não encontrado.');
  if (row.status === 'resgatado') throw new InviteError('status', 'Convite já resgatado não pode ser reemitido.');
  if (row.status === 'reemitido') throw new InviteError('status', 'Este convite já foi reemitido.');
  return transaction(async () => {
    const created = await insertCode({ campaignId: row.campaign_id, batchId: row.batch_id, seats: row.seats, recipientName: row.recipient_name, company: row.company, salesRep: row.sales_rep, notes: row.notes, createdBy: actor.id, replacesId: id });
    await q.run("UPDATE codes SET status='reemitido', replaced_by_id=?, cancelled_at=datetime('now'), cancel_reason=?, updated_at=datetime('now') WHERE id=?", created.id, cleanStr(reason, 500) || 'Reemissão', id);
    await audit({ actorType: 'admin', actorId: actor.id, actorLabel: actor.email, action: 'convite.reemitido', entity: 'code', entityId: id, details: { novo_id: created.id, reason }, ip: actor.ip });
    await audit({ actorType: 'admin', actorId: actor.id, actorLabel: actor.email, action: 'convite.criado', entity: 'code', entityId: created.id, details: { substitui: id }, ip: actor.ip });
    return created;
  });
}

// ---------------------------------------------------------------------------
// Fluxo público

/** Localiza o código e classifica a situação. Nunca revela se o código existe em outra campanha. */
export async function lookupPublic(rawCode, { campaignSlug = null } = {}) {
  const code = normalizeCode(rawCode);
  if (!code) return { ok: false, reason: 'inexistente' };
  const row = await q.get(`SELECT c.*, cp.status AS campaign_status, cp.redeem_deadline, cp.slug AS campaign_slug, cp.name AS campaign_name,
                                  cp.headline, cp.message, cp.theme, cp.cover_image, cp.seats_per_code, cp.company_id
                           FROM codes c JOIN campaigns cp ON cp.id = c.campaign_id WHERE c.code_hash = ?`, hashCode(code));
  if (!row) return { ok: false, reason: 'inexistente' };
  if (campaignSlug && row.campaign_slug !== campaignSlug) return { ok: false, reason: 'inexistente' };
  if (row.status === 'resgatado') return { ok: false, reason: 'utilizado', row };
  if (row.status === 'cancelado' || row.status === 'reemitido') return { ok: false, reason: 'cancelado', row };
  if (row.campaign_status !== 'ativa') return { ok: false, reason: 'indisponivel', row };
  if (row.redeem_deadline && String(row.redeem_deadline) < now()) return { ok: false, reason: 'prazo', row };
  return { ok: true, row, code };
}

/**
 * Consome o código e grava o convidado de forma atômica. O UPDATE condicional
 * garante uso único mesmo sob concorrência: se outra requisição resgatou antes,
 * `changes` é 0 e a transação é desfeita.
 */
export function redeem({ codeId, fullName, email, phone, companionName, ip, userAgent, consentVersion }) {
  return transaction(async () => {
    const row = await q.get(`SELECT c.*, cp.status AS campaign_status, cp.redeem_deadline FROM codes c JOIN campaigns cp ON cp.id = c.campaign_id WHERE c.id = ?`, codeId);
    if (!row) throw new InviteError('inexistente', 'Código não reconhecido.');
    if (row.status === 'resgatado') throw new InviteError('utilizado', 'Este convite já foi resgatado.');
    if (row.status !== 'disponivel' && row.status !== 'enviado') throw new InviteError('cancelado', 'Este convite não está mais disponível.');
    if (row.campaign_status !== 'ativa') throw new InviteError('indisponivel', 'Esta campanha não está aberta para resgates.');
    if (row.redeem_deadline && String(row.redeem_deadline) < now()) throw new InviteError('prazo', 'O prazo de resgate deste convite terminou.');

    const upd = await q.run(`UPDATE codes SET status='resgatado', redeemed_at=datetime('now'), updated_at=datetime('now')
                             WHERE id=? AND status IN ('disponivel','enviado')`, codeId);
    if (Number(upd.changes) !== 1) throw new InviteError('utilizado', 'Este convite já foi resgatado.');

    const g = await q.run(`INSERT INTO guests (code_id, campaign_id, full_name, email, phone, consent_at, consent_version, consent_ip, user_agent)
                           VALUES (?,?,?,?,?,datetime('now'),?,?,?)`,
      codeId, row.campaign_id, fullName, email, phone, consentVersion, ip, String(userAgent || '').slice(0, 300));
    const guestId = Number(g.lastInsertRowid);
    if (companionName) await q.run('INSERT INTO companions (guest_id, full_name) VALUES (?,?)', guestId, companionName);
    await audit({ actorType: 'publico', action: 'convite.resgatado', entity: 'code', entityId: codeId, details: { guestId, companion: Boolean(companionName) }, ip });
    return { guestId, row };
  });
}

// ---------------------------------------------------------------------------
// Consultas administrativas

function whereFrom(filters, { withStatus = true } = {}) {
  const where = [];
  const params = [];
  if (filters.company_id) { where.push('c.campaign_id IN (SELECT id FROM campaigns WHERE company_id = ?)'); params.push(Number(filters.company_id)); }
  if (filters.campaign_id) { where.push('c.campaign_id = ?'); params.push(Number(filters.campaign_id)); }
  if (filters.batch_id) { where.push('c.batch_id = ?'); params.push(Number(filters.batch_id)); }
  if (withStatus && filters.status) { where.push('c.status = ?'); params.push(filters.status); }
  if (filters.company) { where.push('c.company LIKE ?'); params.push(`%${filters.company}%`); }
  if (filters.sales_rep) { where.push('c.sales_rep LIKE ?'); params.push(`%${filters.sales_rep}%`); }
  if (filters.from) { where.push('c.created_at >= ?'); params.push(filters.from + ' 00:00:00'); }
  if (filters.to) { where.push('c.created_at <= ?'); params.push(filters.to + ' 23:59:59'); }
  return { where, params };
}

export async function listCodes(filters = {}, { limit = 100, offset = 0 } = {}) {
  const { where, params } = whereFrom(filters);
  if (filters.q) {
    const term = `%${filters.q}%`;
    const norm = normalizeCode(filters.q);
    if (norm) { where.push('c.code_hash = ?'); params.push(hashCode(norm)); }
    else { where.push('(c.recipient_name LIKE ? OR c.company LIKE ? OR c.sales_rep LIKE ? OR g.full_name LIKE ? OR g.email LIKE ? OR c.code_hint LIKE ?)'); params.push(term, term, term, term, term, term); }
  }
  const w = where.length ? 'WHERE ' + where.join(' AND ') : '';
  const rows = await q.all(`SELECT c.*, cp.name AS campaign_name, b.name AS batch_name, g.full_name AS guest_name, g.email AS guest_email, g.phone AS guest_phone,
                                   (SELECT full_name FROM companions WHERE guest_id = g.id ORDER BY id LIMIT 1) AS companion_name
                            FROM codes c JOIN campaigns cp ON cp.id = c.campaign_id LEFT JOIN batches b ON b.id = c.batch_id LEFT JOIN guests g ON g.code_id = c.id
                            ${w} ORDER BY c.id DESC LIMIT ? OFFSET ?`, ...params, limit, offset);
  const total = Number((await q.get(`SELECT COUNT(*) AS n FROM codes c LEFT JOIN guests g ON g.code_id = c.id ${w}`, ...params)).n);
  return { rows, total };
}

export async function stats(filters = {}) {
  const { where, params } = whereFrom(filters);
  const w = where.length ? 'WHERE ' + where.join(' AND ') : '';
  const s = await q.get(`SELECT COUNT(*) AS gerados,
      SUM(CASE WHEN c.status IN ('enviado','resgatado') OR c.sent_at IS NOT NULL THEN 1 ELSE 0 END) AS enviados,
      SUM(CASE WHEN c.status = 'resgatado' THEN 1 ELSE 0 END) AS resgatados,
      SUM(CASE WHEN c.status = 'disponivel' THEN 1 ELSE 0 END) AS disponiveis,
      SUM(CASE WHEN c.status = 'enviado' THEN 1 ELSE 0 END) AS aguardando,
      SUM(CASE WHEN c.status IN ('cancelado','reemitido') THEN 1 ELSE 0 END) AS cancelados,
      SUM(CASE WHEN c.status = 'resgatado' THEN c.seats ELSE 0 END) AS lugares_confirmados,
      SUM(CASE WHEN c.status IN ('disponivel','enviado') THEN c.seats ELSE 0 END) AS lugares_disponiveis
    FROM codes c ${w}`, ...params);
  for (const k of Object.keys(s)) s[k] = Number(s[k] || 0);
  const guests = await q.get(`SELECT COUNT(*) AS n FROM guests g JOIN codes c ON c.id = g.code_id ${w}`, ...params);
  const comps = await q.get(`SELECT COUNT(*) AS n FROM companions co JOIN guests g ON g.id = co.guest_id JOIN codes c ON c.id = g.code_id ${w}`, ...params);
  const principais = Number(guests.n), acomp = Number(comps.n);
  const conversao = s.enviados ? Math.round((s.resgatados / s.enviados) * 1000) / 10 : 0;
  const byStatus = await q.all(`SELECT c.status, COUNT(*) AS n FROM codes c ${w} GROUP BY c.status`, ...params);
  const byDay = await q.all(`SELECT ${dialect.dateOnly('c.redeemed_at')} AS dia, COUNT(*) AS n FROM codes c ${w ? w + ' AND' : 'WHERE'} c.redeemed_at IS NOT NULL GROUP BY dia ORDER BY dia DESC LIMIT 14`, ...params);
  const byCompany = await q.all(`SELECT COALESCE(c.company,'(sem empresa)') AS empresa, COUNT(*) AS gerados, SUM(CASE WHEN c.status='resgatado' THEN 1 ELSE 0 END) AS resgatados FROM codes c ${w} GROUP BY empresa ORDER BY gerados DESC LIMIT 10`, ...params);
  const byRep = await q.all(`SELECT COALESCE(c.sales_rep,'(sem responsável)') AS responsavel, COUNT(*) AS gerados, SUM(CASE WHEN c.status IN ('enviado','resgatado') THEN 1 ELSE 0 END) AS enviados, SUM(CASE WHEN c.status='resgatado' THEN 1 ELSE 0 END) AS resgatados FROM codes c ${w} GROUP BY responsavel ORDER BY gerados DESC LIMIT 10`, ...params);
  const num = (rows) => rows.map((r) => Object.fromEntries(Object.entries(r).map(([k, v]) => [k, typeof v === 'string' && /^\d+$/.test(v) && k !== 'dia' ? Number(v) : v])));
  return { ...s, convidados_principais: principais, acompanhantes: acomp, convidados_confirmados: principais + acomp, conversao, byStatus: num(byStatus), byDay: num(byDay), byCompany: num(byCompany), byRep: num(byRep) };
}

export function codeHistory(id) {
  return q.all(`SELECT * FROM audit_log WHERE entity = 'code' AND entity_id = ? ORDER BY id ASC`, id);
}
