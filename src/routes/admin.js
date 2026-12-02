// Painel administrativo: setup inicial, autenticação, escolha de empresa,
// dashboard, campanhas, lotes, convites, convidados, exportação, usuários,
// empresas, marca, auditoria e backup. Tudo escopado pela empresa ativa.
import { Router } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { q, transaction, now, backupTo, dialect } from '../db.js';
import { config } from '../config.js';
import { createSession, destroySession, setSessionCompany, findUserByEmail, verifyPassword, requireAuth, requireCompany, requireRole, requireCsrf, createUser, hashPassword, validatePasswordStrength, countUsers } from '../lib/auth.js';
import { limiter } from '../lib/ratelimit.js';
import { audit, auditAdmin } from '../lib/audit.js';
import * as inv from '../lib/invites.js';
import { renderInviteHtml, renderInvitePng, chromeAvailable } from '../lib/invite-art.js';
import { getBrand, saveBrand, validateBrand, brandQuizPackage } from '../lib/brand.js';
import { listCompanies, getCompany, createCompany, updateCompany, setDefaultCompany } from '../lib/companies.js';
import { campaignFromBody, campaignQuizPackage, CAMPAIGN_QUIZ_KEYS } from '../lib/campaigns.js';
import helpRoutes from './help.js';
import { helpKeyFor } from '../lib/help.js';
import { slugify, cleanStr, toCsv, formatPhone, STATUS_LABEL, CAMPAIGN_STATUS_LABEL, wrap, siteBaseUrl, sitePublicHost, defaultCampaign } from '../lib/util.js';

const r = Router();

function flash(req, res, type, text) {
  res.cookie('hc_flash', encodeURIComponent(JSON.stringify({ type, text })), { httpOnly: true, sameSite: 'lax', path: '/admin', maxAge: 60 * 1000 });
}
r.use(wrap(async (req, res, next) => {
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
  res.locals.company = req.companyId ? await getCompany(req.companyId) : null;
  res.locals.brand = await getBrand(req.companyId);
  res.locals.companies = req.user?.role === 'admin' ? await listCompanies() : [];
  const landingCampaign = req.companyId ? await defaultCampaign(req.companyId) : null;
  res.locals.helpKey = helpKeyFor(req.path);
  res.locals.landingUrl = landingCampaign ? `/c/${landingCampaign.slug}` : (req.companyId ? '/admin/marca/previa' : '/');
  next();
}));

const safeNext = (v) => { const n = String(v || ''); return n.startsWith('/admin') && !n.includes('//') ? n : '/admin'; };

// Setup inicial (primeira empresa e primeiro administrador) --------------------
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
    const companyName = cleanStr(req.body.company, 120);
    let companyId = (await q.get('SELECT id FROM companies ORDER BY id LIMIT 1'))?.id;
    if (companyName) {
      if (companyId) { await updateCompany(companyId, { name: companyName }); await saveBrand(companyId, { name: companyName, legal_name: companyName }); }
      else companyId = await createCompany({ name: companyName });
    }
    const id = await createUser({ name: cleanStr(req.body.name, 120) || 'Administrador', email: req.body.email, password: req.body.password, role: 'admin' });
    await audit({ actorType: 'sistema', action: 'setup.admin_criado', entity: 'user', entityId: id, details: { email: cleanStr(req.body.email, 160), companyId }, ip: req.ip, companyId });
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
  // Administrador: entra na única empresa existente ou escolhe; demais: a própria empresa.
  let companyId = user.role === 'admin' ? null : user.company_id;
  if (user.role === 'admin') {
    const companies = await listCompanies({ activeOnly: true });
    if (companies.length === 1) companyId = companies[0].id;
  }
  await createSession(res, user, req, companyId);
  await audit({ actorType: 'admin', actorId: user.id, actorLabel: user.email, action: 'login.ok', ip: req.ip, companyId });
  const next = safeNext(req.body.next);
  res.redirect(companyId ? next : `/admin/empresa?next=${encodeURIComponent(next)}`);
}));
r.post('/logout', wrap(async (req, res) => {
  if (req.user) await auditAdmin(req, 'logout', null, null, null);
  await destroySession(req, res);
  res.redirect('/admin/login');
}));

// A partir daqui, tudo exige autenticação e CSRF em mutações ------------------
r.use(requireAuth, wrap(requireCsrf));

// Escolha / troca de empresa (administradores) --------------------------------
r.get('/empresa', wrap(async (req, res) => {
  if (req.user.role !== 'admin') return res.redirect('/admin');
  res.render('admin/company-select', { title: 'Escolher empresa', list: await listCompanies({ activeOnly: true }), next: safeNext(req.query.next), error: null });
}));
r.post('/empresa', wrap(async (req, res) => {
  if (req.user.role !== 'admin') return res.redirect('/admin');
  const next = safeNext(req.body.next);
  try {
    let companyId = Number(req.body.company_id || 0);
    if (req.body.new_company) companyId = await createCompany({ name: req.body.new_company });
    const c = companyId ? await getCompany(companyId) : null;
    if (!c || !c.active) throw new Error('Escolha uma empresa.');
    await setSessionCompany(req, c.id);
    await audit({ actorType: 'admin', actorId: req.user.id, actorLabel: req.user.email, action: req.body.new_company ? 'empresa.criada' : 'empresa.selecionada', entity: 'company', entityId: c.id, ip: req.ip, companyId: c.id });
    res.redirect(next === '/admin/empresa' ? '/admin' : next);
  } catch (e) {
    res.status(422).render('admin/company-select', { title: 'Escolher empresa', list: await listCompanies({ activeOnly: true }), next, error: e.message });
  }
}));

// Daqui em diante é preciso ter uma empresa ativa -----------------------------
r.use(requireCompany);

const campaignsAll = (req) => q.all('SELECT * FROM campaigns WHERE company_id = ? ORDER BY is_default DESC, created_at DESC', req.companyId);
const ownCampaign = (req, id) => q.get('SELECT * FROM campaigns WHERE id = ? AND company_id = ?', id, req.companyId);
function filtersFrom(req) {
  const query = req.query;
  return {
    company_id: req.companyId,
    campaign_id: query.campanha || '', batch_id: query.lote || '', status: query.status || '', company: cleanStr(query.empresa, 100), sales_rep: cleanStr(query.responsavel, 100),
    from: /^\d{4}-\d{2}-\d{2}$/.test(query.de || '') ? query.de : '', to: /^\d{4}-\d{2}-\d{2}$/.test(query.ate || '') ? query.ate : '', q: cleanStr(query.q, 100),
  };
}
const batchesFor = (req, campaignId) => campaignId
  ? q.all('SELECT b.id, b.name FROM batches b JOIN campaigns cp ON cp.id = b.campaign_id WHERE b.campaign_id = ? AND cp.company_id = ? ORDER BY b.id DESC', campaignId, req.companyId)
  : q.all('SELECT b.id, b.name FROM batches b JOIN campaigns cp ON cp.id = b.campaign_id WHERE cp.company_id = ? ORDER BY b.id DESC LIMIT 100', req.companyId);
/** Convite da empresa ativa (ou null). */
async function ownCode(req, id) {
  const c = await inv.getCode(id);
  if (!c) return null;
  const cp = await ownCampaign(req, c.campaign_id);
  return cp ? c : null;
}
const notFound = (res, what) => res.status(404).render('admin/error', { title: 'Não encontrado', message: `${what} não encontrado.` });

// Dashboard ------------------------------------------------------------------
r.get('/', wrap(async (req, res) => {
  const filters = filtersFrom(req);
  const [stats, campaigns, batches, recent] = await Promise.all([
    inv.stats(filters), campaignsAll(req), batchesFor(req, filters.campaign_id), inv.listCodes({ ...filters, status: filters.status || 'resgatado' }, { limit: 8 }).then((x) => x.rows),
  ]);
  res.render('admin/dashboard', { title: 'Painel', stats, filters, campaigns, batches, recent });
}));

// Central de Ajuda (rotas em routes/help.js) ----------------------------------
r.use('/ajuda', helpRoutes({ flash, notFound }));

// Campanhas ------------------------------------------------------------------
r.get('/campanhas', wrap(async (req, res) => {
  const rows = await q.all(`SELECT cp.*, (SELECT COUNT(*) FROM codes c WHERE c.campaign_id = cp.id) AS n_codes,
    (SELECT COUNT(*) FROM codes c WHERE c.campaign_id = cp.id AND c.status = 'resgatado') AS n_redeemed FROM campaigns cp WHERE cp.company_id = ? ORDER BY is_default DESC, created_at DESC`, req.companyId);
  res.render('admin/campaigns', { title: 'Campanhas', rows });
}));
r.get('/campanhas/nova', requireRole('operador'), (req, res) => {
  res.render('admin/campaign-form', { title: 'Nova campanha', c: { seats_per_code: 2, status: 'rascunho', theme: 'carioca' }, errors: {} });
});
r.post('/campanhas', requireRole('operador'), wrap(async (req, res) => {
  const { c, errors } = campaignFromBody(req.body);
  if (await q.get('SELECT 1 AS x FROM campaigns WHERE slug = ?', c.slug)) errors.slug = 'Já existe uma campanha com este identificador.';
  if (Object.keys(errors).length) return res.status(422).render('admin/campaign-form', { title: 'Nova campanha', c, errors });
  const rr = await q.run(`INSERT INTO campaigns (company_id, slug, name, description, headline, message, gift_text, theme, cover_image, event_date, event_time, event_location, reveal_details, seats_per_code, total_invites, redeem_deadline, status)
                          VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`, req.companyId, c.slug, c.name, c.description, c.headline, c.message, c.gift_text || null, c.theme, c.cover_image || null, c.event_date, c.event_time, c.event_location || null, c.reveal_details, c.seats_per_code, c.total_invites, c.redeem_deadline, c.status);
  const id = Number(rr.lastInsertRowid);
  if (!(await q.get('SELECT 1 AS x FROM campaigns WHERE is_default = 1 AND company_id = ?', req.companyId))) await q.run('UPDATE campaigns SET is_default = 1 WHERE id = ?', id);
  await auditAdmin(req, 'campanha.criada', 'campaign', id, { name: c.name, slug: c.slug });
  flash(req, res, 'ok', 'Campanha criada.');
  res.redirect(`/admin/campanhas/${id}`);
}));
/** Pacote JSON para uma IA conduzir o quiz da campanha (nova ou existente). */
r.get(['/campanhas/quiz.json', '/campanhas/:id/quiz.json'], requireRole('operador'), wrap(async (req, res) => {
  const current = req.params.id ? await ownCampaign(req, req.params.id) : {};
  if (!current) return notFound(res, 'Campanha');
  const pkg = campaignQuizPackage(current, res.locals.brand);
  res.set('Content-Type', 'application/json; charset=utf-8').set('Content-Disposition', `attachment; filename="quiz-campanha-${current.slug || 'nova'}.json"`).send(JSON.stringify(pkg, null, 2));
}));
/** Valida um JSON de respostas da campanha sem gravar (o formulário é preenchido no navegador). */
r.post('/campanhas/validar', requireRole('operador'), wrap(async (req, res) => {
  let data;
  try { data = parseAnswers(req.body.json); } catch { return res.status(400).json({ ok: false, error: 'JSON inválido.' }); }
  if (data && typeof data === 'object' && data.respostas && typeof data.respostas === 'object') data = data.respostas;
  if (!data || typeof data !== 'object' || Array.isArray(data)) return res.status(400).json({ ok: false, error: 'JSON inválido.' });
  const { c, errors } = campaignFromBody(data);
  const values = {};
  for (const k of CAMPAIGN_QUIZ_KEYS) {
    if (!(k in data) && !(k === 'slug' && 'name' in data)) continue; // slug é derivado do nome
    let v = c[k];
    if (k === 'reveal_details') v = !!v;
    else if (k === 'redeem_deadline') v = v ? v.replace(' ', 'T').slice(0, 16) : '';
    else v = v ?? '';
    values[k] = v;
  }
  if (data.slug && !c.slug) errors.slug = 'Identificador inválido.';
  else if (c.slug && await q.get('SELECT 1 AS x FROM campaigns WHERE slug = ?', c.slug)) errors.slug = 'Já existe uma campanha com este identificador (ajuste antes de salvar).';
  res.json({ ok: !Object.keys(errors).length, errors, values });
}));
r.get('/campanhas/:id', wrap(async (req, res) => {
  const c = await ownCampaign(req, req.params.id);
  if (!c) return notFound(res, 'Campanha');
  const batches = await q.all(`SELECT b.*, u.name AS created_by_name, (SELECT COUNT(*) FROM codes WHERE batch_id = b.id AND status='resgatado') AS n_redeemed FROM batches b LEFT JOIN admin_users u ON u.id = b.created_by WHERE b.campaign_id = ? ORDER BY b.id DESC`, c.id);
  res.render('admin/campaign-form', { title: c.name, c, errors: {}, batches, stats: await inv.stats({ campaign_id: c.id }) });
}));
r.post('/campanhas/:id', requireRole('operador'), wrap(async (req, res) => {
  const existing = await ownCampaign(req, req.params.id);
  if (!existing) return notFound(res, 'Campanha');
  const { c, errors } = campaignFromBody(req.body, existing);
  if (await q.get('SELECT 1 AS x FROM campaigns WHERE slug = ? AND id != ?', c.slug, existing.id)) errors.slug = 'Já existe uma campanha com este identificador.';
  if (Object.keys(errors).length) return res.status(422).render('admin/campaign-form', { title: existing.name, c: { ...existing, ...c }, errors, batches: [], stats: await inv.stats({ campaign_id: existing.id }) });
  await q.run(`UPDATE campaigns SET slug=?, name=?, description=?, headline=?, message=?, gift_text=?, theme=?, cover_image=?, event_date=?, event_time=?, event_location=?, reveal_details=?, seats_per_code=?, total_invites=?, redeem_deadline=?, status=?, updated_at=datetime('now') WHERE id=?`,
    c.slug, c.name, c.description, c.headline, c.message, c.gift_text || null, c.theme, c.cover_image || null, c.event_date, c.event_time, c.event_location || null, c.reveal_details, c.seats_per_code, c.total_invites, c.redeem_deadline, c.status, existing.id);
  if (req.body.is_default) await q.run('UPDATE campaigns SET is_default = CASE WHEN id = ? THEN 1 ELSE 0 END WHERE company_id = ?', existing.id, req.companyId);
  await auditAdmin(req, 'campanha.editada', 'campaign', existing.id, { status: c.status, slug: c.slug });
  flash(req, res, 'ok', 'Campanha atualizada.');
  res.redirect(`/admin/campanhas/${existing.id}`);
}));

// Lotes ----------------------------------------------------------------------
r.get('/lotes', wrap(async (req, res) => {
  const rows = await q.all(`SELECT b.*, cp.name AS campaign_name, u.name AS created_by_name,
    (SELECT COUNT(*) FROM codes WHERE batch_id = b.id AND status='resgatado') AS n_redeemed,
    (SELECT COUNT(*) FROM codes WHERE batch_id = b.id AND status IN ('enviado','resgatado')) AS n_sent
    FROM batches b JOIN campaigns cp ON cp.id = b.campaign_id LEFT JOIN admin_users u ON u.id = b.created_by WHERE cp.company_id = ? ORDER BY b.id DESC`, req.companyId);
  res.render('admin/batches', { title: 'Lotes', rows });
}));
r.get('/lotes/novo', requireRole('operador'), wrap(async (req, res) => {
  const campaigns = (await campaignsAll(req)).filter((c) => c.status !== 'arquivada');
  res.render('admin/batch-form', { title: 'Gerar lote de convites', campaigns, selected: Number(req.query.campanha || 0), errors: {}, values: { quantity: 10 } });
}));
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
    if (!(await ownCampaign(req, Number(req.body.campaign_id)))) throw new inv.InviteError('campanha', 'Campanha não encontrada.');
    const result = await inv.createBatch({ campaignId: Number(req.body.campaign_id), name: req.body.name, description: req.body.description, quantity, seats: req.body.seats, recipients, createdBy: req.user.id, ip: req.ip });
    flash(req, res, 'ok', `${result.codes.length} código(s) gerado(s).`);
    res.redirect(`/admin/lotes/${result.batchId}?novo=1`);
  } catch (e) {
    if (!(e instanceof inv.InviteError)) throw e;
    const campaigns = (await campaignsAll(req)).filter((c) => c.status !== 'arquivada');
    res.status(422).render('admin/batch-form', { title: 'Gerar lote de convites', campaigns, selected: Number(req.body.campaign_id || 0), errors: { geral: e.message }, values: req.body });
  }
}));
const ownBatch = (req, id) => q.get('SELECT b.*, cp.name AS campaign_name, cp.slug AS campaign_slug FROM batches b JOIN campaigns cp ON cp.id = b.campaign_id WHERE b.id = ? AND cp.company_id = ?', id, req.companyId);
r.get('/lotes/:id', wrap(async (req, res) => {
  const b = await ownBatch(req, req.params.id);
  if (!b) return notFound(res, 'Lote');
  const { rows } = await inv.listCodes({ batch_id: b.id }, { limit: 5000 });
  const reveal = req.user.role !== 'leitura';
  if (reveal) await auditAdmin(req, 'lote.codigos_visualizados', 'batch', b.id, { n: rows.length });
  res.render('admin/batch', { title: b.name, b, rows: rows.map((x) => ({ ...x, code: reveal ? inv.revealCode(x) : null })), novo: req.query.novo === '1' });
}));
r.get('/lotes/:id/codigos.csv', requireRole('operador'), wrap(async (req, res) => {
  const b = await ownBatch(req, req.params.id);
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
  const filters = filtersFrom(req);
  const page = Math.max(1, Number(req.query.pagina || 1));
  const limit = 50;
  const [{ rows, total }, campaigns, batches] = await Promise.all([inv.listCodes(filters, { limit, offset: (page - 1) * limit }), campaignsAll(req), batchesFor(req, filters.campaign_id)]);
  res.render('admin/codes', { title: 'Convites', rows, total, page, pages: Math.max(1, Math.ceil(total / limit)), filters, campaigns, batches });
}));
r.get('/convites/:id', wrap(async (req, res) => {
  const c = await ownCode(req, req.params.id);
  if (!c) return notFound(res, 'Convite');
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
async function mutateCode(req, res, fn, okMsg) {
  if (!(await ownCode(req, Number(req.params.id)))) return null;
  try { const out = await fn(); flash(req, res, 'ok', typeof okMsg === 'function' ? okMsg(out) : okMsg); return out || true; }
  catch (e) { if (!(e instanceof inv.InviteError)) throw e; flash(req, res, 'erro', e.message); return null; }
}
r.post('/convites/:id', requireRole('operador'), wrap(async (req, res) => {
  await mutateCode(req, res, () => inv.updateCodeMeta(Number(req.params.id), req.body, actor(req)), 'Convite atualizado.');
  res.redirect(`/admin/convites/${req.params.id}`);
}));
r.post('/convites/:id/enviado', requireRole('operador'), wrap(async (req, res) => {
  await mutateCode(req, res, () => inv.markSent(Number(req.params.id), actor(req)), 'Convite marcado como enviado.');
  const back = safeNext(req.body.back);
  res.redirect(back === '/admin' ? `/admin/convites/${req.params.id}` : back);
}));
r.post('/convites/:id/cancelar', requireRole('operador'), wrap(async (req, res) => {
  await mutateCode(req, res, () => inv.cancelCode(Number(req.params.id), req.body.reason, actor(req)), 'Convite cancelado.');
  res.redirect(`/admin/convites/${req.params.id}`);
}));
r.post('/convites/:id/reemitir', requireRole('operador'), wrap(async (req, res) => {
  const created = await mutateCode(req, res, () => inv.reissueCode(Number(req.params.id), req.body.reason, actor(req)), (c) => `Novo código emitido: ${c.code}`);
  res.redirect(created && created.id ? `/admin/convites/${created.id}` : `/admin/convites/${req.params.id}`);
}));
const ART_CSP = "default-src 'self' data:; style-src 'unsafe-inline' https://use.typekit.net; img-src 'self' data:; font-src 'self' https://use.typekit.net";
async function sendArt(req, res, opts, format, filename) {
  if (format === 'png') {
    try {
      const png = await renderInvitePng(opts);
      return res.set('Content-Type', 'image/png').set('Content-Disposition', `${req.query.baixar || req.query.png ? 'attachment' : 'inline'}; filename="${filename}.png"`).send(png);
    } catch (e) { return res.status(500).render('admin/error', { title: 'Geração de PNG indisponível', message: e.message }); }
  }
  res.set('Content-Security-Policy', ART_CSP).send(await renderInviteHtml(opts));
}
async function inviteArt(req, res, format) {
  const c = await ownCode(req, req.params.id);
  if (!c) return res.sendStatus(404);
  const campaign = await ownCampaign(req, c.campaign_id);
  const blank = req.query.matriz === '1';
  const opts = { campaign, brand: res.locals.brand, code: blank ? null : inv.revealCode(c), recipientName: blank ? null : c.recipient_name, seats: c.seats, baseUrl: siteBaseUrl(req), publicHost: sitePublicHost(req) };
  await auditAdmin(req, 'convite.arte_gerada', 'code', c.id, { format, blank });
  return sendArt(req, res, opts, format, `convite-${c.code_hint.replace(/[^A-Z0-9]/gi, '')}`);
}
r.get('/convites/:id/arte', requireRole('operador'), wrap((req, res) => inviteArt(req, res, 'html')));
r.get('/convites/:id/arte.png', requireRole('operador'), wrap((req, res) => inviteArt(req, res, 'png')));
r.get('/campanhas/:id/matriz', requireRole('operador'), wrap(async (req, res) => {
  const campaign = await ownCampaign(req, req.params.id);
  if (!campaign) return res.sendStatus(404);
  const opts = { campaign, brand: res.locals.brand, code: null, recipientName: null, baseUrl: siteBaseUrl(req), publicHost: sitePublicHost(req) };
  return sendArt(req, res, opts, req.query.png === '1' ? 'png' : 'html', `matriz-${campaign.slug}`);
}));

// Convidados -----------------------------------------------------------------
r.get('/convidados', wrap(async (req, res) => {
  const filters = filtersFrom(req);
  const where = ['c.status = ?', 'cp.company_id = ?']; const params = ['resgatado', req.companyId];
  if (filters.campaign_id) { where.push('c.campaign_id = ?'); params.push(Number(filters.campaign_id)); }
  if (filters.company) { where.push('c.company LIKE ?'); params.push(`%${filters.company}%`); }
  if (filters.sales_rep) { where.push('c.sales_rep LIKE ?'); params.push(`%${filters.sales_rep}%`); }
  if (filters.from) { where.push('g.created_at >= ?'); params.push(filters.from + ' 00:00:00'); }
  if (filters.to) { where.push('g.created_at <= ?'); params.push(filters.to + ' 23:59:59'); }
  if (filters.q) { const t = `%${filters.q}%`; where.push('(g.full_name LIKE ? OR g.email LIKE ? OR g.phone LIKE ? OR c.recipient_name LIKE ? OR c.company LIKE ?)'); params.push(t, t, t, t, t); }
  const rows = await q.all(`SELECT g.*, c.code_hint, c.company, c.sales_rep, c.recipient_name, c.seats, cp.name AS campaign_name,
      (SELECT ${dialect.groupConcat('full_name', ', ')} FROM companions WHERE guest_id = g.id) AS companions
      FROM guests g JOIN codes c ON c.id = g.code_id JOIN campaigns cp ON cp.id = c.campaign_id WHERE ${where.join(' AND ')} ORDER BY g.id DESC LIMIT 1000`, ...params);
  res.render('admin/guests', { title: 'Convidados', rows, filters, campaigns: await campaignsAll(req) });
}));
r.post('/convidados/:id/anonimizar', requireRole('admin'), wrap(async (req, res) => {
  const g = await q.get('SELECT g.* FROM guests g JOIN campaigns cp ON cp.id = g.campaign_id WHERE g.id = ? AND cp.company_id = ?', req.params.id, req.companyId);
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
  const filters = filtersFrom(req);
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
// Administradores veem todos os administradores (globais) e os usuários da empresa ativa.
r.get('/usuarios', requireRole('admin'), wrap(async (req, res) => {
  const rows = await q.all(`SELECT u.id, u.name, u.email, u.role, u.active, u.company_id, u.created_at, u.last_login_at, co.name AS company_name
    FROM admin_users u LEFT JOIN companies co ON co.id = u.company_id WHERE u.role = 'admin' OR u.company_id = ? ORDER BY u.id`, req.companyId);
  res.render('admin/users', { title: 'Usuários', rows, errors: {} });
}));
r.post('/usuarios', requireRole('admin'), wrap(async (req, res) => {
  try {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(req.body.email || '')) throw new Error('E-mail inválido.');
    if (await q.get('SELECT 1 AS x FROM admin_users WHERE email = ?', String(req.body.email).trim().toLowerCase())) throw new Error('E-mail já cadastrado.');
    const role = ['admin', 'operador', 'leitura'].includes(req.body.role) ? req.body.role : 'operador';
    let companyId = null;
    if (role !== 'admin') {
      if (req.body.company_mode === 'new') companyId = await createCompany({ name: req.body.new_company });
      else companyId = Number(req.body.company_id || req.companyId);
      if (!(await getCompany(companyId))) throw new Error('Empresa inválida.');
    }
    const id = await createUser({ name: cleanStr(req.body.name, 120) || 'Usuário', email: req.body.email, password: req.body.password, role, companyId });
    await auditAdmin(req, 'usuario.criado', 'user', id, { email: req.body.email, role, companyId, novaEmpresa: req.body.company_mode === 'new' ? cleanStr(req.body.new_company, 120) : undefined });
    flash(req, res, 'ok', req.body.company_mode === 'new' && role !== 'admin' ? 'Empresa e usuário criados.' : 'Usuário criado.');
  } catch (e) { flash(req, res, 'erro', e.message); }
  res.redirect('/admin/usuarios');
}));
r.post('/usuarios/:id', requireRole('admin'), wrap(async (req, res) => {
  const u = await q.get('SELECT * FROM admin_users WHERE id = ?', req.params.id);
  if (!u || (u.role !== 'admin' && u.company_id !== req.companyId)) return res.sendStatus(404);
  const action = req.body.action;
  const fail = (msg) => { flash(req, res, 'erro', msg); return res.redirect('/admin/usuarios'); };
  if (action === 'toggle') {
    if (u.id === req.user.id) return fail('Você não pode desativar a si mesmo.');
    await q.run('UPDATE admin_users SET active = ? WHERE id = ?', u.active ? 0 : 1, u.id);
    if (u.active) await q.run('DELETE FROM sessions WHERE user_id = ?', u.id);
    await auditAdmin(req, u.active ? 'usuario.desativado' : 'usuario.ativado', 'user', u.id, null);
  } else if (action === 'role' && ['admin', 'operador', 'leitura'].includes(req.body.role)) {
    if (u.id === req.user.id) return fail('Você não pode alterar o próprio perfil.');
    const companyId = req.body.role === 'admin' ? null : (u.company_id || req.companyId);
    await q.run('UPDATE admin_users SET role = ?, company_id = ? WHERE id = ?', req.body.role, companyId, u.id);
    await auditAdmin(req, 'usuario.perfil_alterado', 'user', u.id, { role: req.body.role, companyId });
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

// Empresas -------------------------------------------------------------------
r.get('/empresas', requireRole('admin'), wrap(async (req, res) => {
  const rows = await q.all(`SELECT co.*, (SELECT COUNT(*) FROM campaigns WHERE company_id = co.id) AS n_campaigns,
    (SELECT COUNT(*) FROM admin_users WHERE company_id = co.id) AS n_users FROM companies co ORDER BY is_default DESC, name`);
  res.render('admin/companies', { title: 'Empresas', rows });
}));
r.post('/empresas', requireRole('admin'), wrap(async (req, res) => {
  try {
    const id = await createCompany({ name: req.body.name });
    await auditAdmin(req, 'empresa.criada', 'company', id, { name: cleanStr(req.body.name, 120) });
    flash(req, res, 'ok', 'Empresa criada. Selecione-a para configurar a marca.');
  } catch (e) { flash(req, res, 'erro', e.message); }
  res.redirect('/admin/empresas');
}));
r.post('/empresas/:id', requireRole('admin'), wrap(async (req, res) => {
  const c = await getCompany(req.params.id);
  if (!c) return res.sendStatus(404);
  try {
    if (req.body.action === 'default') { await setDefaultCompany(c.id); await auditAdmin(req, 'empresa.padrao', 'company', c.id, null); }
    else if (req.body.action === 'toggle') {
      if (c.is_default && c.active) throw new Error('Defina outra empresa como padrão antes de desativar esta.');
      await updateCompany(c.id, { active: !c.active }); await auditAdmin(req, c.active ? 'empresa.desativada' : 'empresa.ativada', 'company', c.id, null);
    } else if (req.body.action === 'rename') { await updateCompany(c.id, { name: req.body.name }); await saveBrand(c.id, { name: cleanStr(req.body.name, 60) }); await auditAdmin(req, 'empresa.renomeada', 'company', c.id, { name: cleanStr(req.body.name, 120) }); }
    flash(req, res, 'ok', 'Empresa atualizada.');
  } catch (e) { flash(req, res, 'erro', e.message); }
  res.redirect('/admin/empresas');
}));

/** Lê o JSON devolvido pela IA, aceitando-o dentro de um bloco de código ou com texto em volta. */
function parseAnswers(raw) {
  let text = String(raw || '').trim();
  const m = text.match(/\{[\s\S]*\}/);
  if (m) text = m[0];
  return JSON.parse(text);
}

// Marca (white-label, por empresa) --------------------------------------------
r.get('/marca', requireRole('admin'), wrap(async (req, res) => {
  res.render('admin/brand', { title: 'Marca', b: await getBrand(req.companyId), errors: {} });
}));
/** Prévia da landing com a marca da empresa ativa, para empresas ainda sem campanha. */
r.get('/marca/previa', requireRole('admin'), wrap(async (req, res) => {
  const brand = await getBrand(req.companyId);
  const campaign = { slug: '', name: 'Prévia da marca', headline: '', message: '', theme: 'carioca', seats_per_code: 2, status: 'rascunho' };
  res.render('public/index', { title: 'Prévia da landing', campaign, error: null, code: '', brand });
}));
r.post('/marca', requireRole('admin'), wrap(async (req, res) => {
  const errors = await saveBrand(req.companyId, req.body);
  if (Object.keys(errors).length) { const cur = await getBrand(req.companyId); return res.status(422).render('admin/brand', { title: 'Marca', b: { ...cur, ...req.body, logo: cur.logo }, errors }); }
  await auditAdmin(req, 'marca.alterada', 'company', req.companyId, { campos: Object.keys(req.body).filter((k) => !['_csrf', 'logo'].includes(k)), logo: req.body.logo ? 'novo' : (req.body.remove_logo ? 'removido' : 'mantido') });
  flash(req, res, 'ok', 'Marca atualizada.');
  res.redirect('/admin/marca');
}));
/** Pacote JSON para uma IA conduzir o quiz de identidade e devolver as respostas. */
r.get('/marca/quiz.json', requireRole('admin'), wrap(async (req, res) => {
  const pkg = brandQuizPackage(await getBrand(req.companyId));
  res.set('Content-Type', 'application/json; charset=utf-8').set('Content-Disposition', `attachment; filename="quiz-marca-${res.locals.company?.slug || 'empresa'}.json"`).send(JSON.stringify(pkg, null, 2));
}));
/** Valida um JSON de respostas sem gravar (o formulário é preenchido no navegador para revisão). */
r.post('/marca/validar', requireRole('admin'), wrap(async (req, res) => {
  let data;
  try { data = parseAnswers(req.body.json); } catch { return res.status(400).json({ ok: false, error: 'JSON inválido.' }); }
  if (data && typeof data === 'object' && data.respostas && typeof data.respostas === 'object') data = data.respostas;
  const { errors, values } = validateBrand(data || {});
  res.json({ ok: !Object.keys(errors).length, errors, values });
}));

// Auditoria e backup ---------------------------------------------------------
r.get('/auditoria', requireRole('admin'), wrap(async (req, res) => {
  const page = Math.max(1, Number(req.query.pagina || 1));
  const limit = 100;
  const action = cleanStr(req.query.acao, 60);
  const base = 'FROM audit_log WHERE (company_id = ? OR company_id IS NULL)';
  const rows = action ? await q.all(`SELECT * ${base} AND action LIKE ? ORDER BY id DESC LIMIT ? OFFSET ?`, req.companyId, `%${action}%`, limit, (page - 1) * limit)
                      : await q.all(`SELECT * ${base} ORDER BY id DESC LIMIT ? OFFSET ?`, req.companyId, limit, (page - 1) * limit);
  res.render('admin/audit', { title: 'Auditoria', rows, page, action });
}));
r.get(['/backup.sqlite', '/backup'], requireRole('admin'), wrap(async (req, res) => {
  const dir = config.backupDir;
  fs.mkdirSync(dir, { recursive: true });
  const file = await backupTo(path.join(dir, `backup-${now().replace(/[: ]/g, '-')}.sqlite`));
  await auditAdmin(req, 'backup.gerado', null, null, { file: path.basename(file) });
  res.download(file, path.basename(file));
}));

export default r;
