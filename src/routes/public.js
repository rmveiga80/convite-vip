// Landing page pública: etapa A (código), etapa B (cadastro), confirmação.
import { Router } from 'express';
import { q } from '../db.js';
import { config } from '../config.js';
import { limiter, count } from '../lib/ratelimit.js';
import { audit } from '../lib/audit.js';
import { lookupPublic, redeem, InviteError } from '../lib/invites.js';
import { signRedeemToken, verifyRedeemToken } from '../lib/codes.js';
import { cleanStr, isEmail, normalizePhone, firstName, defaultCampaign, wrap } from '../lib/util.js';
import { faviconSvg, getBrand } from '../lib/brand.js';

const r = Router();

const REASONS = {
  inexistente: { heading: 'Código não reconhecido', text: 'Confira se digitou o código exatamente como aparece no seu convite. Ele tem o formato HC-XXXX-XXXX.' },
  utilizado: { heading: 'Este convite já foi resgatado', text: 'O código informado já foi utilizado. Se você não realizou o resgate, fale com quem lhe enviou o convite.' },
  cancelado: { heading: 'Convite não disponível', text: 'Este código não está mais disponível. Se recebeu um novo código, utilize-o.' },
  indisponivel: { heading: 'Resgates encerrados', text: 'Esta campanha não está mais aberta para confirmações.' },
  prazo: { heading: 'Prazo de resgate encerrado', text: 'O período para confirmar este convite terminou. Fale com quem lhe enviou o convite.' },
};

async function campaignFor(req) {
  if (req.params.slug) return (await q.get('SELECT * FROM campaigns WHERE slug = ? AND status != ?', req.params.slug, 'arquivada')) || null;
  return defaultCampaign();
}

/** Marca da empresa dona da campanha (ou a da empresa padrão). */
async function brandFor(res, campaign) {
  const cid = campaign?.company_id ?? null;
  return cid ? getBrand(cid) : res.locals.brand;
}

async function renderStepA(req, res, { campaign, error = null, code = '', status = 200 }) {
  res.status(status).render('public/index', { title: 'Resgate seu convite', campaign, error, code, brand: await brandFor(res, campaign) });
}

async function tooMany(req, res) {
  await audit({ actorType: 'publico', action: 'resgate.bloqueado_rate_limit', ip: req.ip });
  return res.status(429).render('public/message', { title: 'Muitas tentativas', kind: 'erro', heading: 'Muitas tentativas', text: 'Por segurança, aguarde alguns minutos antes de tentar novamente.', campaign: await defaultCampaign() });
}

const redeemLimiter = limiter({ bucket: 'redeem', ...config.rateLimit.redeemPerIp, onLimit: tooMany });
const globalBrake = wrap(async (req, res, next) => {
  if ((await count('redeem-global', 'all', 60 * 1000)) >= config.rateLimit.globalRedeemPerMinute) return tooMany(req, res);
  next();
});

// Etapa A --------------------------------------------------------------------
r.get(['/', '/c/:slug'], wrap(async (req, res) => {
  const campaign = await campaignFor(req);
  if (!campaign) return res.status(404).render('public/message', { title: 'Campanha não encontrada', kind: 'erro', heading: 'Campanha não encontrada', text: 'Verifique o link do seu convite.', campaign: null });
  renderStepA(req, res, { campaign, code: cleanStr(req.query.codigo, 20) });
}));

r.post(['/resgatar', '/c/:slug/resgatar'], globalBrake, redeemLimiter, wrap(async (req, res) => {
  const campaign = await campaignFor(req);
  if (!campaign) return res.redirect('/');
  if (req.body.website) return renderStepA(req, res, { campaign, error: REASONS.inexistente, status: 400 }); // honeypot
  const raw = cleanStr(req.body.codigo, 40);
  const result = await lookupPublic(raw, { campaignSlug: req.params.slug || null });
  if (!result.ok) {
    await audit({ actorType: 'publico', action: 'resgate.codigo_recusado', details: { reason: result.reason, codeId: result.row?.id ?? null }, ip: req.ip });
    return renderStepA(req, res, { campaign, error: REASONS[result.reason], code: raw, status: 200 });
  }
  const token = signRedeemToken(result.row.id);
  await audit({ actorType: 'publico', action: 'resgate.codigo_validado', entity: 'code', entityId: result.row.id, ip: req.ip });
  res.render('public/register', { title: 'Confirme seus dados', campaign: result.row, code: result.code, token, values: {}, errors: {}, firstName: firstName(result.row.recipient_name), brand: await brandFor(res, result.row) });
}));

// Etapa B --------------------------------------------------------------------
r.post('/confirmar', globalBrake, wrap(async (req, res) => {
  const codeId = verifyRedeemToken(req.body.token);
  if (!codeId) return res.status(400).render('public/message', { title: 'Sessão expirada', kind: 'erro', heading: 'Sessão expirada', text: 'O tempo para concluir o cadastro terminou. Informe o código novamente.', campaign: await defaultCampaign() });
  const row = await q.get(`SELECT c.*, cp.name AS campaign_name, cp.headline, cp.message, cp.theme, cp.cover_image, cp.slug AS campaign_slug, cp.company_id FROM codes c JOIN campaigns cp ON cp.id = c.campaign_id WHERE c.id = ?`, codeId);
  if (!row) return res.redirect('/');
  const brand = await brandFor(res, row);

  const values = {
    full_name: cleanStr(req.body.full_name, 120),
    email: cleanStr(req.body.email, 160).toLowerCase(),
    phone: cleanStr(req.body.phone, 30),
    companion_name: cleanStr(req.body.companion_name, 120),
    consent: req.body.consent === 'on' || req.body.consent === '1',
  };
  const errors = {};
  if (values.full_name.split(/\s+/).filter(Boolean).length < 2) errors.full_name = 'Informe nome e sobrenome.';
  if (!isEmail(values.email)) errors.email = 'Informe um e-mail válido.';
  const phone = normalizePhone(values.phone);
  if (!phone) errors.phone = 'Informe um telefone com DDD.';
  if (row.seats > 1 && values.companion_name && values.companion_name.split(/\s+/).filter(Boolean).length < 2) errors.companion_name = 'Informe nome e sobrenome do acompanhante.';
  if (!values.consent) errors.consent = 'É necessário aceitar a política de privacidade.';
  if (req.body.website) errors.consent = 'Requisição inválida.';

  if (Object.keys(errors).length) {
    return res.status(422).render('public/register', { title: 'Confirme seus dados', campaign: row, code: null, token: req.body.token, values, errors, firstName: firstName(row.recipient_name), brand });
  }
  try {
    await redeem({ codeId, fullName: values.full_name, email: values.email, phone, companionName: row.seats > 1 ? values.companion_name : '', ip: req.ip, userAgent: req.headers['user-agent'], consentVersion: config.privacyPolicyVersion });
  } catch (e) {
    if (e instanceof InviteError) {
      const reason = REASONS[e.code] || REASONS.cancelado;
      return res.status(409).render('public/message', { title: reason.heading, kind: 'erro', heading: reason.heading, text: reason.text, campaign: row, brand });
    }
    throw e;
  }
  const done = signRedeemToken(codeId, 24 * 60 * 60 * 1000);
  res.redirect(303, `/confirmado?t=${encodeURIComponent(done)}`);
}));

r.get('/confirmado', wrap(async (req, res) => {
  const codeId = verifyRedeemToken(req.query.t);
  const row = codeId && await q.get(`SELECT c.*, cp.name AS campaign_name, cp.theme, cp.cover_image, cp.slug AS campaign_slug, cp.company_id, cp.reveal_details, cp.event_date, cp.event_time, cp.event_location, g.full_name AS guest_name,
      (SELECT full_name FROM companions WHERE guest_id = g.id ORDER BY id LIMIT 1) AS companion_name
      FROM codes c JOIN campaigns cp ON cp.id = c.campaign_id LEFT JOIN guests g ON g.code_id = c.id WHERE c.id = ? AND c.status = 'resgatado'`, codeId);
  if (!row) return res.redirect('/');
  res.render('public/confirmed', { title: 'Convite confirmado', campaign: row, guestName: row.guest_name, companionName: row.companion_name, brand: await brandFor(res, row) });
}));

r.get('/privacidade', wrap(async (req, res) => {
  res.render('public/privacy', { title: 'Política de privacidade', campaign: await defaultCampaign(), version: config.privacyPolicyVersion });
}));

r.get('/brand/favicon.svg', (req, res) => {
  res.set('Content-Type', 'image/svg+xml').set('Cache-Control', 'public, max-age=3600').send(faviconSvg(res.locals.brand));
});

r.get('/saude', wrap(async (req, res) => {
  await q.get('SELECT 1 AS ok');
  res.json({ ok: true, db: config.db.driver, version: (process.env.VERCEL_GIT_COMMIT_SHA || '').slice(0, 7) || undefined, time: new Date().toISOString() });
}));

export default r;
