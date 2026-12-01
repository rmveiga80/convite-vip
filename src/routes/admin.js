// Painel administrativo: autenticação, setup inicial, dashboard, campanhas,
// lotes, convites, convidados, exportação, usuários, auditoria e backup.
import { Router } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { q, transaction, now, backupTo, dialect } from '../db.js';
import { config, ROOT } from '../config.js';
import { createSession, destroySession, findUserByEmail, verifyPassword, requireAuth, requireRole, requireCsrf, createUser, hashPassword, validatePasswordStrength, countUsers } from '../lib/auth.js';
import { limiter } from '../lib/ratelimit.js';
import { audit, auditAdmin } from '../lib/audit.js';
import * as inv from '../lib/invites.js';
import { renderInviteHtml, renderInvitePng, chromeAvailable } from '../lib/invite-art.js';
import { getBrand, saveBrand } from '../lib/brand.js';
import { slugify, cleanStr, toCsv, formatPhone, STATUS_LABEL, CAMPAIGN_STATUS_LABEL, wrap, siteBaseUrl, sitePublicHost } from '../lib/util.js';

const r = Router();

function flash(req, res, type, text) {
  res.cookie('hc_flash', encodeURIComponent(JSON.stringify({ type, text })), { httpOnly: true, sameSite: 'lax', path: '/admin', maxAge: 60 * 1000 });
}
r.use((req, res, next) => {
  res.locals.flash = null;
  if (req.cookies.hc_flash) {
    try { res.locals.flash = JSON.parse(decodeURIComponent(req.cookies.hc_flash)); } catch {}
    res.clearCookie('hc_flash', { path: '/admin' });
  }
  res.locals.STATUS_LABEL = STATUS_LABEL;
  res.locals.CAMPAIGN_STATUS_LABEL = CAMPAIGN_STATUS_LABEL;
  res.locals.formatPhone = formatPhone;
  res.locals.path = req.path;
  res.locals.query = req.query;
  res.locals.chromeAvailable = chromeAvailable();
  res.locals.siteBaseUrl = siteBaseUrl(req);
  next();
});

// Setup inicial (primeiro administrador) ----------------------------------------
// Disponível apenas enquanto não existe nenhum usuário e com SETUP_TOKEN definido no ambiente.
const setupLimiter = limiter({ bucket: 'setup', max: 5, windowMs: 15 * 60 * 1000, onLimit: (req, res) => res.status(429).render('admin/setup', { title: 'Configuração inicial', error: 'Muitas tentativas. Aguarde 15 minutos.', done: false }) });
r.get('/setup', wrap(async (req, res) => {
  if (await countUsers()) return res.status(404).render('admin/error', { title: 'Indisponível', message: 'A configuração inicial já foi feita.' });
  if (!config.setupToken) return res.status(404).render('admin/error', { title: 'Indisponível', message: 'Defina a variável de ambiente SETUP_TOKEN para habilitar a configuração inicial.' });
  res.render('admin/setup', { title: 'Configuração inicial', error: null, done: false });
}));
r.post('/setup', setupLimiter, wrap(async (req, res) => {
  if (await countUsers()) return res.status(404).render('admin/error', { title: 'Indisponível', message: 'A configuração inicial já foi feita.' });
  const token = String(req.body.token || '');
  const ok = config.setupToken && token.length === config.setupToken.length && crypto.timingSafeEqual(Buffer.from(token), Buffer.from(config.setupToken));
  if (!ok) { await audit({ actorType: 'sistema', action: 'setup.token_invalido', ip: req.ip }); return res.status(403).render('admin/setup', { title: 'Configuração inicial', error: 'Token de configuração inválido.', done: false }); }
  try {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(req.body.email || '')) throw new Error('E-mail inválido.');
    const id = await createUser({ name: cleanStr(req.body.name, 120) || 'Administrador', email: req.body.email, password: req.body.password, role: 'admin' });
    await audit({ actorType: 'sistema', action: 'setup.admin_criado', entity: 'user', entityId: id, details: { email: cleanStr(req.body.email, 160) }, ip: req.ip });
    res.render('admin/setup', { title: 'Configuração inicial', error: null, done: true });
  } catch (e) { res.status(422).render('admin/setup', { title: 'Configuração inicial', error: e.message, done: false }); }
}));

// Login ----------------------------------------------------------------------
const loginLimiter = limiter({ bucket: 'login', ...config.rateLimit.loginPerIp, onLimit: async (req, res) => {
  await audit({ actorType: 'sistema', action: 'login.bloqueado_rate_limit', ip: req.ip });
  res.status(429).render('admin/login', { title: 'Entrar', error: 'Muitas tentativas. Aguarde 15 minutos.', next: req.body?.next || '' });
} });

r.get('/login', wrap(async (req, res) => {
  if (req.user) return res.redirect('/admin');
  if (!(await countUsers()) && config.setupToken) return res.redirect('/admin/setup');
  res.render('admin/login', { title: 'Entrar', error: null, next: cleanStr(req.query.next, 200) });
}));
r.post('/login', loginLimiter, wrap(async (req, res) => {
  const user = await findUserByEmail(req.body.email);
  const ok = user && user.active && verifyPassword(String(req.body.password || ''), user.password_hash);
  if (!ok) {
    await audit({ actorType: 'sistema', action: 'login.falhou', details: { email: cleanStr(req.body.email, 160) }, ip: req.ip });
    return res.status(401).render('admin/login', { title: 'Entrar', error: 'E-mail ou senha inválidos.', next: cleanStr(req.body.next, 200) });
  }
  await createSession(res, user, req);
  await audit({ actorType: 'admin', actorId: user.id, actorLabel: user.email, action: 'login.ok', ip: req.ip });
  const next = String(req.body.next || '');
  res.redirect(next.startsWith('/admin') && !next.includes('//') ? next : '/admin');
}));
r.post('/logout', wrap(async (req, res) => {
  if (req.user) await auditAdmin(req, 'logout', null, null, null);
  await destroySession(req, res);
  res.redirect('/admin/login');
}));

// A partir daqui, tudo exige autenticação e CSRF em mutações ------------------
r.use(requireAuth, wrap(requireCsrf));

const campaignsAll = () => q.all('SELECT * FROM campaigns ORDER BY is_default DESC, created_at DESC');
function filtersFrom(query) {
  return {
    campaign_id: query.campanha || '', batch_id: query.lote || '', status: query.status || '', company: cleanStr(query.empresa, 100), sales_rep: cleanStr(query.responsavel, 100),
    from: /^\d{4}-\d{2}-\d{2}$/.test(query.de || '') ? query.de : '', to: /^\d{4}-\d{2}-\d{2}$/.test(query.ate || '') ? query.ate : '', q: cleanStr(query.q, 100),
  };
}
const batchesFor = (campaignId) => campaignId ? q.all('SELECT id, name FROM batches WHERE campaign_id = ? ORDER BY id DESC', campaignId) : q.all('SELECT id, name FROM batches ORDER BY id DESC LIMIT 100');

// Dashboard ------------------------------------------------------------------
r.get('/', wrap(async (req, res) => {
  const filters = filtersFrom(req.query);
  const [stats, campaigns, batches, recent] = await Promise.all([
    inv.stats(filters), campaignsAll(), batchesFor(filters.campaign_id), inv.listCodes({ ...filters, status: filters.status || 'resgatado' }, { limit: 8 }).then((x) => x.rows),
  ]);
  res.render('admin/dashboard', { title: 'Painel', stats, filters, campaigns, batches, recent });
}));

// Campanhas ------------------------------------------------------------------
r.get('/campanhas', wrap(async (req, res) => {
  const rows = await q.all(`SELECT cp.*, (SELECT COUNT(*) FROM codes c WHERE c.campaign_id = cp.id) AS n_codes,
    (SELECT COUNT(*) FROM codes c WHERE c.campaign_id = cp.id AND c.status = 'resgatado') AS n_redeemed FROM campaigns cp ORDER BY is_default DESC, created_at DESC`);
  res.render('admin/campaigns', { title: 'Campanhas', rows });
}));
r.get('/campanhas/nova', requireRole('operador'), (req, res) => {
  res.render('admin/campaign-form', { title: 'Nova campanha', c: { seats_per_code: 2, status: 'rascunho', theme: 'carioca' }, errors: {} });
});
function campaignFromBody(b, existing = {}) {
  const c = {
    name: cleanStr(b.name, 120), slug: slugify(b.slug || b.name), description: cleanStr(b.description, 2000), headline: cleanStr(b.headline, 160), message: cleanStr(b.message, 1000), gift_text: cleanStr(b.gift_text, 300),
    theme: ['carioca', 'carnaval', 'noite', 'jantar'].includes(b.theme) ? b.theme : 'carioca', cover_image: cleanStr(b.cover_image, 300),
    event_date: /^\d{4}-\d{2}-\d{2}$/.test(b.event_date || '') ? b.event_date : null, event_time: /^\d{2}:\d{2}$/.test(b.event_time || '') ? b.event_time : null, event_location: cleanStr(b.event_location, 300),
    reveal_details: b.reveal_details ? 1 : 0, seats_per_code: Number(b.seats_per_code || 2), total_invites: b.total_invites ? Number(b.total_invites) : null,
    redeem_deadline: /^\d{4}-\d{2}-\d{2}/.test(b.redeem_deadline || '') ? b.redeem_deadline.slice(0, 16).replace('T', ' ') + ':00' : null,
    status: ['rascunho', 'ativa', 'encerrada', 'arquivada'].includes(b.status) ? b.status : (existing.status || 'rascunho'),
  };
  const errors = {};
  if (c.name.length < 3) errors.name = 'Informe o nome da campanha.';
  if (!Number.isInteger(c.seats_per_code) || c.seats_per_code < 1 || c.seats_per_code > 20) errors.seats_per_code = 'Entre 1 e 20.';
  if (c.cover_image && !/^(\/img\/|https?:\/\/)/.test(c.cover_image)) errors.cover_image = 'Use um caminho em /img/... ou uma URL https.';
  return { c, errors };
}
r.post('/campanhas', requireRole('operador'), wrap(async (req, res) => {
  const { c, errors } = campaignFromBody(req.body);
  if (await q.get('SELECT 1 AS x FROM campaigns WHERE slug = ?', c.slug)) errors.slug = 'Já existe uma campanha com este identificador.';
  if (Object.keys(errors).length) return res.status(422).render('admin/campaign-form', { title: 'Nova campanha', c, errors });
  const rr = await q.run(`INSERT INTO campaigns (slug, name, description, headline, message, gift_text, theme, cover_image, event_date, event_time, event_location, reveal_details, seats_per_code, total_invites, redeem_deadline, status)
                          VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`, c.slug, c.name, c.description, c.headline, c.message, c.gift_text || null, c.theme, c.cover_image || null, c.event_date, c.event_time, c.event_location || null, c.reveal_details, c.seats_per_code, c.total_invites, c.redeem_deadline, c.status);
  const id = Number(rr.lastInsertRowid);
  if (!(await q.get('SELECT 1 AS x FROM campaigns WHERE is_default = 1'))) await q.run('UPDATE campaigns SET is_default = 1 WHERE id = ?', id);
  await auditAdmin(req, 'campanha.criada', 'campaign', id, { name: c.name, slug: c.slug });
  flash(req, res, 'ok', 'Campanha criada.');
  res.redirect(`/admin/campanhas/${id}`);
}));
r.get('/campanhas/:id', wrap(async (req, res) => {
  const c = await q.get('SELECT * FROM campaigns WHERE id = ?', req.params.id);
  if (!c) return res.status(404).render('admin/error', { title: 'Não encontrada', message: 'Campanha não encontrada.' });
  const batches = await q.all(`SELECT b.*, u.name AS created_by_name, (SELECT COUNT(*) FROM codes WHERE batch_id = b.id AND status='resgatado') AS n_redeemed FROM batches b LEFT JOIN admin_users u ON u.id = b.created_by WHERE b.campaign_id = ? ORDER BY b.id DESC`, c.id);
  res.render('admin/campaign-form', { title: c.name, c, errors: {}, batches, stats: await inv.stats({ campaign_id: c.id }) });
}));
r.post('/campanhas/:id', requireRole('operador'), wrap(async (req, res) => {
  const existing = await q.get('SELECT * FROM campaigns WHERE id = ?', req.params.id);
  if (!existing) return res.status(404).render('admin/error', { title: 'Não encontrada', message: 'Campanha não encontrada.' });
  const { c, errors } = campaignFromBody(req.body, existing);
  if (await q.get('SELECT 1 AS x FROM campaigns WHERE slug = ? AND id != ?', c.slug, existing.id)) errors.slug = 'Já existe uma campanha com este identificador.';
  if (Object.keys(errors).length) return res.status(422).render('admin/campaign-form', { title: existing.name, c: { ...existing, ...c }, errors, batches: [], stats: await inv.stats({ campaign_id: existing.id }) });
  await q.run(`UPDATE campaigns SET slug=?, name=?, description=?, headline=?, message=?, gift_text=?, theme=?, cover_image=?, event_date=?, event_time=?, event_location=?, reveal_details=?, seats_per_code=?, total_invites=?, redeem_deadline=?, status=?, updated_at=datetime('now') WHERE id=?`,
    c.slug, c.name, c.description, c.headline, c.message, c.gift_text || null, c.theme, c.cover_image || null, c.event_date, c.event_time, c.event_location || null, c.reveal_details, c.seats_per_code, c.total_invites, c.redeem_deadline, c.status, existing.id);
  if (req.body.is_default) await q.run('UPDATE campaigns SET is_default = CASE WHEN id = ? THEN 1 ELSE 0 END', existing.id);
  await auditAdmin(req, 'campanha.editada', 'campaign', existing.id, { status: c.status, slug: c.slug });
  flash(req, res, 'ok', 'Campanha atualizada.');
  res.redirect(`/admin/campanhas/${existing.id}`);
}));

// Lotes ----------------------------------------------------------------------
r.get('/lotes', wrap(async (req, res) => {
  const rows = await q.all(`SELECT b.*, cp.name AS campaign_name, u.name AS created_by_name,
    (SELECT COUNT(*) FROM codes WHERE batch_id = b.id AND status='resgatado') AS n_redeemed,
    (SELECT COUNT(*) FROM codes WHERE batch_id = b.id AND status IN ('enviado','resgatado')) AS n_sent
    FROM batches b JOIN campaigns cp ON cp.id = b.campaign_id LEFT JOIN admin_users u ON u.id = b.created_by ORDER BY b.id DESC`);
  res.render('admin/batches', { title: 'Lotes', rows });
}));
r.get('/lotes/novo', requireRole('operador'), wrap(async (req, res) => {
  const campaigns = (await campaignsAll()).filter((c) => c.status !== 'arquivada');
  res.render('admin/batch-form', { title: 'Gerar lote de convites', campaigns, selected: Number(req.query.campanha || 0), errors: {}, values: { quantity: 10 } });
}));
/** Aceita colagem "Nome;Empresa;Responsável;Observações" (uma linha por convite). */
function parseRecipients(text) {
  return String(text || '').split(/\r?\n/).map((l) => l.trim()).filter(Boolean).map((l) => {
    const [recipient_name, company, sales_rep, notes] = l.split(/;|\t/).map((s) => (s || '').trim());
    return { recipient_name, company, sales_rep, notes };
  });
}
r.post('/lotes', requireRole('operador'), wrap(async (req, res) => {
  const recipients = parseRecipients(req.body.recipients);
  const quantity = recipients.length ? recipients.length : Number(req.body.quantity);
  try {
    const result = await inv.createBatch({ campaignId: Number(req.body.campaign_id), name: req.body.name, description: req.body.description, quantity, seats: req.body.seats, recipients, createdBy: req.user.id, ip: req.ip });
    flash(req, res, 'ok', `${result.codes.length} código(s) gerado(s).`);
    res.redirect(`/admin/lotes/${result.batchId}?novo=1`);
  } catch (e) {
    if (!(e instanceof inv.InviteError)) throw e;
    const campaigns = (await campaignsAll()).filter((c) => c.status !== 'arquivada');
    res.status(422).render('admin/batch-form', { title: 'Gerar lote de convites', campaigns, selected: Number(req.body.campaign_id || 0), errors: { geral: e.message }, values: req.body });
  }
}));
r.get('/lotes/:id', wrap(async (req, res) => {
  const b = await q.get('SELECT b.*, cp.name AS campaign_name, cp.slug AS campaign_slug FROM batches b JOIN campaigns cp ON cp.id = b.campaign_id WHERE b.id = ?', req.params.id);
  if (!b) return res.status(404).render('admin/error', { title: 'Não encontrado', message: 'Lote não encontrado.' });
  const { rows } = await inv.listCodes({ batch_id: b.id }, { limit: 5000 });
  const reveal = req.user.role !== 'leitura';
  if (reveal) await auditAdmin(req, 'lote.codigos_visualizados', 'batch', b.id, { n: rows.length });
  res.render('admin/batch', { title: b.name, b, rows: rows.map((x) => ({ ...x, code: reveal ? inv.revealCode(x) : null })), novo: req.query.novo === '1' });
}));
r.get('/lotes/:id/codigos.csv', requireRole('operador'), wrap(async (req, res) => {
  const b = await q.get('SELECT * FROM batches WHERE id = ?', req.params.id);
  if (!b) return res.sendStatus(404);
  const { rows } = await inv.listCodes({ batch_id: b.id }, { limit: 5000 });
  await auditAdmin(req, 'lote.exportado', 'batch', b.id, { n: rows.length });
  const csv = toCsv(rows, [
    { label: 'Código', get: (x) => inv.revealCode(x) }, { label: 'Destinatário', key: 'recipient_name' }, { label: 'Empresa', key: 'company' }, { label: 'Responsável comercial', key: 'sales_rep' },
    { label: 'Convites', key: 'seats' }, { label: 'Status', get: (x) => STATUS_LABEL[x.status] }, { label: 'Link de resgate', get: (x) => `${siteBaseUrl(req)}/?codigo=${inv.revealCode(x)}` }, { label: 'Observações', key: 'notes' },
  ]);
  res.set('Content-Type', 'text/csv; charset=utf-8').set('Content-Disposition', `attachment; filename="lote-${b.id}-codigos.csv"`).send(csv);
}));

// Convites -------------------------------------------------------------------
r.get('/convites', wrap(async (req, res) => {
  const filters = filtersFrom(req.query);
  const page = Math.max(1, Number(req.query.pagina || 1));
  const limit = 50;
  const [{ rows, total }, campaigns, batches] = await Promise.all([inv.listCodes(filters, { limit, offset: (page - 1) * limit }), campaignsAll(), batchesFor(filters.campaign_id)]);
  res.render('admin/codes', { title: 'Convites', rows, total, page, pages: Math.max(1, Math.ceil(total / limit)), filters, campaigns, batches });
}));
r.get('/convites/:id', wrap(async (req, res) => {
  const c = await inv.getCode(req.params.id);
  if (!c) return res.status(404).render('admin/error', { title: 'Não encontrado', message: 'Convite não encontrado.' });
  const guest = await q.get('SELECT * FROM guests WHERE code_id = ?', c.id);
  const companions = guest ? await q.all('SELECT * FROM companions WHERE guest_id = ? ORDER BY id', guest.id) : [];
  const reveal = req.user.role !== 'leitura';
  if (reveal) await auditAdmin(req, 'convite.codigo_visualizado', 'code', c.id, null);
  const history = await inv.codeHistory(c.id);
  const replaced = c.replaced_by_id ? await inv.getCode(c.replaced_by_id) : null;
  const replaces = c.replaces_id ? await inv.getCode(c.replaces_id) : null;
  res.render('admin/code', { title: `Convite ${c.code_hint}`, c, code: reveal ? inv.revealCode(c) : null, guest, companions, history, replaced, replaces });
}));
const actor = (req) => ({ ...req.user, ip: req.ip });
r.post('/convites/:id', requireRole('operador'), wrap(async (req, res) => {
  try { await inv.updateCodeMeta(Number(req.params.id), req.body, actor(req)); flash(req, res, 'ok', 'Convite atualizado.'); }
  catch (e) { if (!(e instanceof inv.InviteError)) throw e; flash(req, res, 'erro', e.message); }
  res.redirect(`/admin/convites/${req.params.id}`);
}));
r.post('/convites/:id/enviado', requireRole('operador'), wrap(async (req, res) => {
  try { await inv.markSent(Number(req.params.id), actor(req)); flash(req, res, 'ok', 'Convite marcado como enviado.'); }
  catch (e) { if (!(e instanceof inv.InviteError)) throw e; flash(req, res, 'erro', e.message); }
  const back = String(req.body.back || '');
  res.redirect(back.startsWith('/admin') && !back.includes('//') ? back : `/admin/convites/${req.params.id}`);
}));
r.post('/convites/:id/cancelar', requireRole('operador'), wrap(async (req, res) => {
  try { await inv.cancelCode(Number(req.params.id), req.body.reason, actor(req)); flash(req, res, 'ok', 'Convite cancelado.'); }
  catch (e) { if (!(e instanceof inv.InviteError)) throw e; flash(req, res, 'erro', e.message); }
  res.redirect(`/admin/convites/${req.params.id}`);
}));
r.post('/convites/:id/reemitir', requireRole('operador'), wrap(async (req, res) => {
  try {
    const created = await inv.reissueCode(Number(req.params.id), req.body.reason, actor(req));
    flash(req, res, 'ok', `Novo código emitido: ${created.code}`);
    return res.redirect(`/admin/convites/${created.id}`);
  } catch (e) { if (!(e instanceof inv.InviteError)) throw e; flash(req, res, 'erro', e.message); res.redirect(`/admin/convites/${req.params.id}`); }
}));
const ART_CSP = "default-src 'self' data:; style-src 'unsafe-inline' https://use.typekit.net; img-src 'self' data:; font-src 'self' https://use.typekit.net";
async function inviteArt(req, res, format) {
  const c = await inv.getCode(req.params.id);
  if (!c) return res.sendStatus(404);
  const campaign = await q.get('SELECT * FROM campaigns WHERE id = ?', c.campaign_id);
  const code = inv.revealCode(c);
  const blank = req.query.matriz === '1';
  const opts = { campaign, brand: res.locals.brand, code: blank ? null : code, recipientName: blank ? null : c.recipient_name, seats: c.seats, baseUrl: siteBaseUrl(req), publicHost: sitePublicHost(req) };
  await auditAdmin(req, 'convite.arte_gerada', 'code', c.id, { format, blank });
  if (format === 'png') {
    try {
      const png = await renderInvitePng(opts);
      return res.set('Content-Type', 'image/png').set('Content-Disposition', `${req.query.baixar ? 'attachment' : 'inline'}; filename="convite-${c.code_hint.replace(/[^A-Z0-9]/gi, '')}.png"`).send(png);
    } catch (e) { return res.status(500).render('admin/error', { title: 'Geração de PNG indisponível', message: e.message }); }
  }
  res.set('Content-Security-Policy', ART_CSP).send(await renderInviteHtml(opts));
}
r.get('/convites/:id/arte', requireRole('operador'), wrap((req, res) => inviteArt(req, res, 'html')));
r.get('/convites/:id/arte.png', requireRole('operador'), wrap((req, res) => inviteArt(req, res, 'png')));

// Arte matriz por campanha (sem nome e sem código)
r.get('/campanhas/:id/matriz', requireRole('operador'), wrap(async (req, res) => {
  const campaign = await q.get('SELECT * FROM campaigns WHERE id = ?', req.params.id);
  if (!campaign) return res.sendStatus(404);
  const opts = { campaign, brand: res.locals.brand, code: null, recipientName: null, baseUrl: siteBaseUrl(req), publicHost: sitePublicHost(req) };
  if (req.query.png === '1') {
    try {
      const png = await renderInvitePng(opts);
      return res.set('Content-Type', 'image/png').set('Content-Disposition', `attachment; filename="matriz-${campaign.slug}.png"`).send(png);
    } catch (e) { return res.status(500).render('admin/error', { title: 'Geração de PNG indisponível', message: e.message }); }
  }
  res.set('Content-Security-Policy', ART_CSP).send(await renderInviteHtml(opts));
}));

// Convidados -----------------------------------------------------------------
r.get('/convidados', wrap(async (req, res) => {
  const filters = filtersFrom(req.query);
  const where = ['c.status = ?']; const params = ['resgatado'];
  if (filters.campaign_id) { where.push('c.campaign_id = ?'); params.push(Number(filters.campaign_id)); }
  if (filters.company) { where.push('c.company LIKE ?'); params.push(`%${filters.company}%`); }
  if (filters.sales_rep) { where.push('c.sales_rep LIKE ?'); params.push(`%${filters.sales_rep}%`); }
  if (filters.from) { where.push('g.created_at >= ?'); params.push(filters.from + ' 00:00:00'); }
  if (filters.to) { where.push('g.created_at <= ?'); params.push(filters.to + ' 23:59:59'); }
  if (filters.q) { const t = `%${filters.q}%`; where.push('(g.full_name LIKE ? OR g.email LIKE ? OR g.phone LIKE ? OR c.recipient_name LIKE ? OR c.company LIKE ?)'); params.push(t, t, t, t, t); }
  const rows = await q.all(`SELECT g.*, c.code_hint, c.company, c.sales_rep, c.recipient_name, c.seats, cp.name AS campaign_name,
      (SELECT ${dialect.groupConcat('full_name', ', ')} FROM companions WHERE guest_id = g.id) AS companions
      FROM guests g JOIN codes c ON c.id = g.code_id JOIN campaigns cp ON cp.id = c.campaign_id WHERE ${where.join(' AND ')} ORDER BY g.id DESC LIMIT 1000`, ...params);
  res.render('admin/guests', { title: 'Convidados', rows, filters, campaigns: await campaignsAll() });
}));
r.post('/convidados/:id/anonimizar', requireRole('admin'), wrap(async (req, res) => {
  const g = await q.get('SELECT * FROM guests WHERE id = ?', req.params.id);
  if (!g) return res.sendStatus(404);
  await transaction(async () => {
    await q.run("UPDATE guests SET full_name='[dados eliminados]', email='eliminado@lgpd.invalid', phone='0', consent_ip=NULL, user_agent=NULL WHERE id=?", g.id);
    await q.run("UPDATE companions SET full_name='[dados eliminados]' WHERE guest_id=?", g.id);
  });
  await auditAdmin(req, 'convidado.anonimizado', 'guest', g.id, { code_id: g.code_id, motivo: cleanStr(req.body.reason, 300) });
  flash(req, res, 'ok', 'Dados pessoais do convidado eliminados (LGPD). O convite permanece como resgatado.');
  res.redirect('/admin/convidados');
}));

// Exportação -----------------------------------------------------------------
r.get('/exportar.csv', wrap(async (req, res) => {
  const filters = filtersFrom(req.query);
  const tipo = req.query.tipo === 'convidados' ? 'convidados' : 'convites';
  const { rows } = await inv.listCodes(tipo === 'convidados' ? { ...filters, status: 'resgatado' } : filters, { limit: 50000 });
  await auditAdmin(req, 'exportacao.csv', null, null, { tipo, n: rows.length, filters });
  const reveal = req.user.role !== 'leitura';
  const cols = [
    { label: 'ID', key: 'id' }, { label: 'Campanha', key: 'campaign_name' }, { label: 'Lote', key: 'batch_name' },
    { label: 'Código', get: (x) => (reveal ? inv.revealCode(x) : x.code_hint) }, { label: 'Status', get: (x) => STATUS_LABEL[x.status] }, { label: 'Convites', key: 'seats' },
    { label: 'Destinatário', key: 'recipient_name' }, { label: 'Empresa', key: 'company' }, { label: 'Responsável comercial', key: 'sales_rep' },
    { label: 'Gerado em', key: 'created_at' }, { label: 'Enviado em', key: 'sent_at' }, { label: 'Resgatado em', key: 'redeemed_at' },
    { label: 'Convidado', key: 'guest_name' }, { label: 'E-mail', key: 'guest_email' }, { label: 'Telefone', get: (x) => formatPhone(x.guest_phone) }, { label: 'Acompanhante', key: 'companion_name' },
    { label: 'Observações', key: 'notes' },
  ];
  res.set('Content-Type', 'text/csv; charset=utf-8').set('Content-Disposition', `attachment; filename="${tipo}-${now().slice(0, 10)}.csv"`).send(toCsv(rows, cols));
}));

// Usuários -------------------------------------------------------------------
r.get('/usuarios', requireRole('admin'), wrap(async (req, res) => {
  res.render('admin/users', { title: 'Usuários', rows: await q.all('SELECT id, name, email, role, active, created_at, last_login_at FROM admin_users ORDER BY id'), errors: {} });
}));
r.post('/usuarios', requireRole('admin'), wrap(async (req, res) => {
  try {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(req.body.email || '')) throw new Error('E-mail inválido.');
    if (await q.get('SELECT 1 AS x FROM admin_users WHERE email = ?', String(req.body.email).trim())) throw new Error('E-mail já cadastrado.');
    const id = await createUser({ name: cleanStr(req.body.name, 120) || 'Usuário', email: req.body.email, password: req.body.password, role: ['admin', 'operador', 'leitura'].includes(req.body.role) ? req.body.role : 'operador' });
    await auditAdmin(req, 'usuario.criado', 'user', id, { email: req.body.email, role: req.body.role });
    flash(req, res, 'ok', 'Usuário criado.');
  } catch (e) { flash(req, res, 'erro', e.message); }
  res.redirect('/admin/usuarios');
}));
r.post('/usuarios/:id', requireRole('admin'), wrap(async (req, res) => {
  const u = await q.get('SELECT * FROM admin_users WHERE id = ?', req.params.id);
  if (!u) return res.sendStatus(404);
  const action = req.body.action;
  const fail = (msg) => { flash(req, res, 'erro', msg); return res.redirect('/admin/usuarios'); };
  if (action === 'toggle') {
    if (u.id === req.user.id) return fail('Você não pode desativar a si mesmo.');
    await q.run('UPDATE admin_users SET active = ? WHERE id = ?', u.active ? 0 : 1, u.id);
    if (u.active) await q.run('DELETE FROM sessions WHERE user_id = ?', u.id);
    await auditAdmin(req, u.active ? 'usuario.desativado' : 'usuario.ativado', 'user', u.id, null);
  } else if (action === 'role' && ['admin', 'operador', 'leitura'].includes(req.body.role)) {
    if (u.id === req.user.id) return fail('Você não pode alterar o próprio perfil.');
    await q.run('UPDATE admin_users SET role = ? WHERE id = ?', req.body.role, u.id);
    await auditAdmin(req, 'usuario.perfil_alterado', 'user', u.id, { role: req.body.role });
  } else if (action === 'profile') {
    const name = cleanStr(req.body.name, 120);
    const email = cleanStr(req.body.email, 160).toLowerCase();
    if (name.length < 2) return fail('Informe o nome.');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return fail('E-mail inválido.');
    if (await q.get('SELECT 1 AS x FROM admin_users WHERE email = ? AND id != ?', email, u.id)) return fail('Já existe outro usuário com este e-mail.');
    await q.run('UPDATE admin_users SET name = ?, email = ? WHERE id = ?', name, email, u.id);
    await auditAdmin(req, 'usuario.dados_alterados', 'user', u.id, { de: { name: u.name, email: u.email }, para: { name, email } });
  } else if (action === 'password') {
    const err = validatePasswordStrength(req.body.password);
    if (err) return fail(err);
    await q.run('UPDATE admin_users SET password_hash = ? WHERE id = ?', hashPassword(req.body.password), u.id);
    await q.run('DELETE FROM sessions WHERE user_id = ? AND id != ?', u.id, req.cookies.hc_admin || '');
    await auditAdmin(req, 'usuario.senha_redefinida', 'user', u.id, null);
  }
  flash(req, res, 'ok', 'Usuário atualizado.');
  res.redirect('/admin/usuarios');
}));

// Marca (white-label) ----------------------------------------------------------
r.get('/marca', requireRole('admin'), wrap(async (req, res) => {
  res.render('admin/brand', { title: 'Marca', b: await getBrand(), errors: {} });
}));
r.post('/marca', requireRole('admin'), wrap(async (req, res) => {
  const errors = await saveBrand(req.body);
  if (Object.keys(errors).length) return res.status(422).render('admin/brand', { title: 'Marca', b: { ...(await getBrand()), ...req.body, logo: (await getBrand()).logo }, errors });
  await auditAdmin(req, 'marca.alterada', null, null, { campos: Object.keys(req.body).filter((k) => !['_csrf', 'logo'].includes(k)), logo: req.body.logo ? 'novo' : (req.body.remove_logo ? 'removido' : 'mantido') });
  flash(req, res, 'ok', 'Marca atualizada.');
  res.redirect('/admin/marca');
}));

// Auditoria e backup ---------------------------------------------------------
r.get('/auditoria', requireRole('admin'), wrap(async (req, res) => {
  const page = Math.max(1, Number(req.query.pagina || 1));
  const limit = 100;
  const action = cleanStr(req.query.acao, 60);
  const rows = action ? await q.all('SELECT * FROM audit_log WHERE action LIKE ? ORDER BY id DESC LIMIT ? OFFSET ?', `%${action}%`, limit, (page - 1) * limit)
                      : await q.all('SELECT * FROM audit_log ORDER BY id DESC LIMIT ? OFFSET ?', limit, (page - 1) * limit);
  res.render('admin/audit', { title: 'Auditoria', rows, page, action });
}));
r.get(['/backup.sqlite', '/backup'], requireRole('admin'), wrap(async (req, res) => {
  const dir = config.backupDir;
  fs.mkdirSync(dir, { recursive: true });
  const file = await backupTo(path.join(dir, `experiencia-${now().replace(/[: ]/g, '-')}.sqlite`));
  await auditAdmin(req, 'backup.gerado', null, null, { file: path.basename(file) });
  res.download(file, path.basename(file));
}));

export default r;
