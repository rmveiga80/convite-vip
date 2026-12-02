// Testes funcionais e de segurança. Executar: npm test
// Usa um banco SQLite temporário isolado; nunca toca em data/experiencia.sqlite.
// Para rodar contra um Postgres de teste (nunca o de produção): DATABASE_URL=... npm test
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'hc-test-'));
process.env.NODE_TEST = '1';
process.env.NODE_ENV = 'test';
process.env.DB_PATH = path.join(tmp, 'test.sqlite');
process.env.SESSION_SECRET = 'a'.repeat(64);
process.env.CODE_SECRET = 'b'.repeat(64);
process.env.CODE_ENC_KEY = 'c'.repeat(64);
process.env.BASE_URL = 'http://test.local';
process.env.TRUST_PROXY = '1'; // permite simular IPs distintos via X-Forwarded-For
process.env.SETUP_TOKEN = 'token-de-setup-para-testes';

const { default: app } = await import('../src/server.js');
const { q, closeDb, driver } = await import('../src/db.js');
const { createCompany } = await import('../src/lib/companies.js');
const { generateCode, normalizeCode, hashCode, encryptCode, decryptCode, signRedeemToken, verifyRedeemToken } = await import('../src/lib/codes.js');
const { createUser, hashPassword, verifyPassword } = await import('../src/lib/auth.js');
const { config } = await import('../src/config.js');
const inv = await import('../src/lib/invites.js');

let server, base, campaignId, batch, adminId, companyId;
const form = (obj) => new URLSearchParams(obj).toString();
async function post(url, body, headers = {}) {
  return fetch(base + url, { method: 'POST', redirect: 'manual', headers: { 'content-type': 'application/x-www-form-urlencoded', ...headers }, body: form(body) });
}
let ipSeq = 0;
async function login(email = 'admin@test.local', password = 'SenhaForte123') {
  const r = await post('/admin/login', { email, password }, { 'x-forwarded-for': `10.0.${Math.floor(ipSeq / 250)}.${(ipSeq++ % 250) + 1}` });
  return r.headers.get('set-cookie')?.split(';')[0];
}
async function csrfFor(cookie) {
  const html = await (await fetch(base + '/admin/campanhas', { headers: { cookie } })).text();
  return html.match(/name="_csrf" value="([^"]+)"/)[1];
}

before(async () => {
  if (driver === 'postgres') for (const t of ['companions', 'guests', 'codes', 'batches', 'campaigns', 'audit_log', 'sessions', 'rate_events', 'admin_users', 'company_settings', 'companies']) await q.run(`DELETE FROM ${t}`);
  await new Promise((r) => { server = app.listen(0, '127.0.0.1', r); });
  base = `http://127.0.0.1:${server.address().port}`;
});
after(async () => { server.close(); await closeDb(); fs.rmSync(tmp, { recursive: true, force: true }); });

// --- Setup inicial -------------------------------------------------------------
test('setup inicial cria o primeiro admin uma única vez', async () => {
  const page = await fetch(base + '/admin/setup');
  assert.equal(page.status, 200);
  const redir = await fetch(base + '/admin/login', { redirect: 'manual' });
  assert.equal(redir.headers.get('location'), '/admin/setup');
  const bad = await post('/admin/setup', { token: 'errado', company: 'Empresa Teste', name: 'Admin', email: 'admin@test.local', password: 'SenhaForte123' });
  assert.equal(bad.status, 403);
  const ok = await post('/admin/setup', { token: 'token-de-setup-para-testes', company: 'Empresa Teste', name: 'Admin', email: 'admin@test.local', password: 'SenhaForte123' });
  assert.equal(ok.status, 200);
  adminId = (await q.get('SELECT id FROM admin_users WHERE email = ?', 'admin@test.local')).id;
  assert.ok(adminId);
  assert.equal((await fetch(base + '/admin/setup')).status, 404);
  companyId = (await q.get('SELECT id FROM companies ORDER BY id LIMIT 1')).id;
  assert.equal((await q.get('SELECT name FROM companies WHERE id = ?', companyId)).name, 'Empresa Teste');
  await createUser({ name: 'Leitura', email: 'leitura@test.local', password: 'SenhaForte123', role: 'leitura', companyId });
  campaignId = Number((await q.run("INSERT INTO campaigns (company_id, slug, name, status, is_default, seats_per_code) VALUES (?, 'teste', 'Campanha Teste', 'ativa', 1, 2)", companyId)).lastInsertRowid);
  batch = await inv.createBatch({ campaignId, name: 'Lote teste', quantity: 6, seats: 2, recipients: [{ recipient_name: 'Fulano de Tal', company: 'Empresa X', sales_rep: 'Rep Y' }], createdBy: adminId, ip: '127.0.0.1' });
});

// --- Códigos -----------------------------------------------------------------
test('códigos têm formato HC-XXXX-XXXX, alfabeto sem ambiguidade e são únicos', () => {
  const set = new Set();
  for (let i = 0; i < 2000; i++) {
    const c = generateCode();
    assert.match(c, /^HC-[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{4}-[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{4}$/);
    set.add(c);
  }
  assert.equal(set.size, 2000);
});
test('normalização aceita variações de digitação e rejeita inválidos', () => {
  assert.equal(normalizeCode('hc a7k2 9mpx'), 'HC-A7K2-9MPX');
  assert.equal(normalizeCode('A7K29MPX'), 'HC-A7K2-9MPX');
  assert.equal(normalizeCode('HC-A7K2-9MP0'), null);
  assert.equal(normalizeCode('HC-A7K2-9MPXX'), null);
  assert.equal(normalizeCode(''), null);
  assert.equal(normalizeCode(null), null);
});
test('hash é determinístico e cifragem é reversível', () => {
  const c = generateCode();
  assert.equal(hashCode(c), hashCode(c));
  assert.notEqual(hashCode(c), hashCode(generateCode()));
  assert.equal(decryptCode(encryptCode(c)), c);
  assert.notEqual(encryptCode(c), encryptCode(c));
});
test('banco não guarda o código em claro', async () => {
  const row = await q.get('SELECT * FROM codes WHERE id = ?', batch.codes[0].id);
  assert.ok(!JSON.stringify(row).includes(batch.codes[0].code));
  assert.ok(row.code_hint.endsWith('••••'));
});
test('token de resgate assinado expira e rejeita adulteração', () => {
  const t = signRedeemToken(42, 1000);
  assert.equal(verifyRedeemToken(t), 42);
  assert.equal(verifyRedeemToken(t.replace(/^42/, '43')), null);
  assert.equal(verifyRedeemToken(signRedeemToken(42, -1)), null);
});
test('senhas com scrypt', () => {
  const h = hashPassword('SenhaForte123');
  assert.ok(verifyPassword('SenhaForte123', h));
  assert.ok(!verifyPassword('outra', h));
});

// --- Regras de negócio --------------------------------------------------------
test('resgate é de uso único mesmo com chamadas concorrentes', async () => {
  const id = batch.codes[1].id;
  const args = { codeId: id, fullName: 'Ana Teste', email: 'ana@test.local', phone: '21999990000', companionName: 'Beto Teste', ip: '127.0.0.1', userAgent: 't', consentVersion: 'v1' };
  const results = await Promise.allSettled([inv.redeem(args), inv.redeem(args), inv.redeem(args)]);
  assert.equal(results.filter((r) => r.status === 'fulfilled').length, 1);
  assert.ok(results.filter((r) => r.status === 'rejected').every((r) => r.reason.code === 'utilizado'));
  assert.equal((await q.get('SELECT status FROM codes WHERE id = ?', id)).status, 'resgatado');
  assert.equal(Number((await q.get('SELECT COUNT(*) AS n FROM guests WHERE code_id = ?', id)).n), 1);
});
test('lookup público classifica cada situação', async () => {
  assert.equal((await inv.lookupPublic('HC-ZZZZ-ZZZZ')).reason, 'inexistente');
  assert.equal((await inv.lookupPublic(batch.codes[1].code)).reason, 'utilizado');
  assert.equal((await inv.lookupPublic(batch.codes[2].code)).ok, true);
  await inv.cancelCode(batch.codes[2].id, 'teste', { id: adminId, email: 'admin@test.local', ip: '127.0.0.1' });
  assert.equal((await inv.lookupPublic(batch.codes[2].code)).reason, 'cancelado');
});
test('reemissão preserva histórico e invalida o antigo', async () => {
  const old = batch.codes[3];
  const created = await inv.reissueCode(old.id, 'perdeu', { id: adminId, email: 'admin@test.local', ip: '127.0.0.1' });
  assert.equal((await q.get('SELECT status FROM codes WHERE id = ?', old.id)).status, 'reemitido');
  assert.equal((await q.get('SELECT replaces_id FROM codes WHERE id = ?', created.id)).replaces_id, old.id);
  assert.equal((await inv.lookupPublic(old.code)).reason, 'cancelado');
  assert.equal((await inv.lookupPublic(created.code)).ok, true);
  assert.ok((await inv.codeHistory(old.id)).some((h) => h.action === 'convite.reemitido'));
});
test('código de uma campanha não é aceito na landing de outra', async () => {
  await q.run("INSERT INTO campaigns (company_id, slug, name, status) VALUES (?, 'outra', 'Outra', 'ativa')", companyId);
  assert.equal((await inv.lookupPublic(batch.codes[4].code, { campaignSlug: 'outra' })).reason, 'inexistente');
  assert.equal((await inv.lookupPublic(batch.codes[4].code, { campaignSlug: 'teste' })).ok, true);
});
test('campanha não ativa ou prazo vencido bloqueiam resgate', async () => {
  await q.run("UPDATE campaigns SET redeem_deadline = '2000-01-01 00:00:00' WHERE id = ?", campaignId);
  assert.equal((await inv.lookupPublic(batch.codes[4].code)).reason, 'prazo');
  await q.run('UPDATE campaigns SET redeem_deadline = NULL, status = ? WHERE id = ?', 'encerrada', campaignId);
  assert.equal((await inv.lookupPublic(batch.codes[4].code)).reason, 'indisponivel');
  await q.run('UPDATE campaigns SET status = ? WHERE id = ?', 'ativa', campaignId);
});
test('estatísticas e conversão', async () => {
  const s = await inv.stats({ campaign_id: campaignId });
  assert.equal(s.gerados, 7);
  assert.equal(s.resgatados, 1);
  assert.equal(s.convidados_confirmados, 2);
});

// --- HTTP: fluxo público ------------------------------------------------------
test('landing responde com cabeçalhos de segurança e sem dados de evento', async () => {
  const r = await fetch(base + '/');
  assert.equal(r.status, 200);
  assert.ok(r.headers.get('content-security-policy').includes("default-src 'self'"));
  assert.equal(r.headers.get('x-frame-options'), 'DENY');
  assert.ok((await r.text()).includes('Resgatar meu convite'));
  assert.equal((await (await fetch(base + '/saude')).json()).ok, true);
});
test('fluxo completo pela web: código → cadastro → confirmação', async () => {
  const code = batch.codes[5].code;
  const r1 = await post('/resgatar', { codigo: code.toLowerCase() });
  assert.equal(r1.status, 200);
  const html = await r1.text();
  assert.ok(html.includes('Confirmar meu convite'));
  const token = html.match(/name="token" value="([^"]+)"/)[1];
  const bad = await post('/confirmar', { token, full_name: 'X', email: 'nope', phone: '12', consent: '1' });
  assert.equal(bad.status, 422);
  const noConsent = await post('/confirmar', { token, full_name: 'Carla Souza', email: 'carla@test.local', phone: '(21) 98888-7777' });
  assert.equal(noConsent.status, 422);
  const ok = await post('/confirmar', { token, full_name: 'Carla Souza', email: 'carla@test.local', phone: '(21) 98888-7777', companion_name: 'Dani Souza', consent: '1' });
  assert.equal(ok.status, 303);
  const confHtml = await (await fetch(base + ok.headers.get('location'))).text();
  assert.ok(confHtml.includes('Seu convite está confirmado'));
  assert.ok(confHtml.includes('Carla Souza'));
  const again = await post('/resgatar', { codigo: code });
  assert.ok((await again.text()).includes('já foi resgatado'));
  const reuse = await post('/confirmar', { token, full_name: 'Carla Souza', email: 'carla@test.local', phone: '21988887777', consent: '1' });
  assert.equal(reuse.status, 409);
  const g = await q.get('SELECT * FROM guests WHERE email = ?', 'carla@test.local');
  assert.equal(g.phone, '21988887777');
  assert.equal(g.consent_version, config.privacyPolicyVersion);
});
test('honeypot rejeita bots', async () => {
  const r = await post('/resgatar', { codigo: 'HC-AAAA-AAAA', website: 'spam' });
  assert.equal(r.status, 400);
});
test('rate limit bloqueia tentativas repetidas de adivinhação', async () => {
  let last;
  for (let i = 0; i < config.rateLimit.redeemPerIp.max + 2; i++) last = await post('/resgatar', { codigo: 'HC-QQQQ-QQQQ' }, { 'x-forwarded-for': '203.0.113.9' });
  assert.equal(last.status, 429);
});

// --- HTTP: painel -------------------------------------------------------------
test('painel exige login e cookie é HttpOnly', async () => {
  const r = await fetch(base + '/admin/convites', { redirect: 'manual' });
  assert.equal(r.status, 302);
  const bad = await post('/admin/login', { email: 'admin@test.local', password: 'errada' }, { 'x-forwarded-for': '10.9.9.1' });
  assert.equal(bad.status, 401);
  const ok = await post('/admin/login', { email: 'admin@test.local', password: 'SenhaForte123' }, { 'x-forwarded-for': '10.9.9.2' });
  assert.equal(ok.status, 302);
  const sc = ok.headers.get('set-cookie');
  assert.ok(/HttpOnly/i.test(sc) && /SameSite=Lax/i.test(sc));
});
test('mutações sem CSRF são rejeitadas', async () => {
  const cookie = await login();
  const r = await post(`/admin/convites/${batch.codes[0].id}/cancelar`, { reason: 'x' }, { cookie });
  assert.equal(r.status, 403);
  assert.notEqual((await q.get('SELECT status FROM codes WHERE id = ?', batch.codes[0].id)).status, 'cancelado');
});
test('todas as páginas do painel renderizam para admin', async () => {
  const cookie = await login();
  const pages = ['/admin', '/admin/campanhas', `/admin/campanhas/${campaignId}`, '/admin/campanhas/nova', '/admin/lotes', '/admin/lotes/novo', `/admin/lotes/${batch.batchId}`,
    '/admin/convites', '/admin/convites?q=Fulano', `/admin/convites/${batch.codes[0].id}`, '/admin/convidados', '/admin/usuarios', '/admin/auditoria', '/admin/empresa', '/admin/empresas', '/admin/marca', '/admin/marca/quiz.json', '/admin/marca/previa', '/admin/ajuda', '/admin/campanhas/quiz.json', `/admin/campanhas/${campaignId}/quiz.json`,
    `/admin/convites/${batch.codes[0].id}/arte`, `/admin/campanhas/${campaignId}/matriz`, '/admin/exportar.csv', '/admin/exportar.csv?tipo=convidados', `/admin/lotes/${batch.batchId}/codigos.csv`, '/admin/backup'];
  for (const p of pages) {
    const r = await fetch(base + p, { headers: { cookie } });
    assert.equal(r.status, 200, `falhou: ${p}`);
  }
});
test('perfil leitura não vê códigos em claro nem executa mutações', async () => {
  const cookie = await login('leitura@test.local');
  const html = await (await fetch(base + `/admin/convites/${batch.codes[0].id}`, { headers: { cookie } })).text();
  assert.ok(!html.includes(batch.codes[0].code));
  const csrf = html.match(/name="_csrf" value="([^"]+)"/)[1];
  const r = await post(`/admin/convites/${batch.codes[0].id}/cancelar`, { reason: 'x', _csrf: csrf }, { cookie });
  assert.equal(r.status, 403);
  assert.equal((await fetch(base + '/admin/usuarios', { headers: { cookie } })).status, 403);
});
test('operações administrativas via web: lote, marcar enviado, editar, cancelar, exportar', async () => {
  const cookie = await login();
  const csrf = await csrfFor(cookie);
  const r = await post('/admin/lotes', { _csrf: csrf, campaign_id: campaignId, name: 'Lote web', quantity: 2, recipients: 'Maria Web; Empresa W; Rep Z\nJosé Web; Empresa V; Rep Z' }, { cookie });
  assert.equal(r.status, 302);
  const batchId = Number(r.headers.get('location').match(/lotes\/(\d+)/)[1]);
  const rows = await q.all('SELECT * FROM codes WHERE batch_id = ? ORDER BY id', batchId);
  assert.equal(rows.length, 2);
  assert.equal(rows[0].recipient_name, 'Maria Web');
  const sent = await post(`/admin/convites/${rows[0].id}/enviado`, { _csrf: csrf }, { cookie });
  assert.equal(sent.status, 302);
  assert.equal((await q.get('SELECT status FROM codes WHERE id = ?', rows[0].id)).status, 'enviado');
  await post(`/admin/convites/${rows[0].id}`, { _csrf: csrf, recipient_name: 'Maria Web Editada', company: 'Empresa W', sales_rep: 'Rep Z', notes: 'obs', sent_at: '2026-11-30T10:00', seats: 2 }, { cookie });
  assert.equal((await q.get('SELECT recipient_name FROM codes WHERE id = ?', rows[0].id)).recipient_name, 'Maria Web Editada');
  await post(`/admin/convites/${rows[1].id}/cancelar`, { _csrf: csrf, reason: 'teste' }, { cookie });
  assert.equal((await q.get('SELECT status FROM codes WHERE id = ?', rows[1].id)).status, 'cancelado');
  const buf = Buffer.from(await (await fetch(base + `/admin/exportar.csv?lote=${batchId}`, { headers: { cookie } })).arrayBuffer());
  assert.deepEqual([...buf.subarray(0, 3)], [0xEF, 0xBB, 0xBF]);
  assert.ok(buf.toString('utf8').includes('Maria Web Editada'));
  assert.ok((await q.all("SELECT id FROM audit_log WHERE action IN ('lote.criado','convite.enviado','convite.editado','convite.cancelado','exportacao.csv')")).length >= 5);
});
test('anonimização LGPD apaga dados pessoais e mantém o resgate', async () => {
  const cookie = await login();
  const csrf = await csrfFor(cookie);
  const g = await q.get('SELECT * FROM guests WHERE email = ?', 'carla@test.local');
  const r = await post(`/admin/convidados/${g.id}/anonimizar`, { _csrf: csrf, reason: 'solicitação do titular' }, { cookie });
  assert.equal(r.status, 302);
  const after = await q.get('SELECT * FROM guests WHERE id = ?', g.id);
  assert.equal(after.full_name, '[dados eliminados]');
  assert.equal((await q.get('SELECT status FROM codes WHERE id = ?', g.code_id)).status, 'resgatado');
});
test('admin edita nome e e-mail de usuário', async () => {
  const cookie = await login();
  const csrf = await csrfFor(cookie);
  const u = await q.get('SELECT * FROM admin_users WHERE email = ?', 'leitura@test.local');
  const r = await post(`/admin/usuarios/${u.id}`, { _csrf: csrf, action: 'profile', name: 'Leitura Renomeada', email: 'leitura2@test.local' }, { cookie });
  assert.equal(r.status, 302);
  const after = await q.get('SELECT * FROM admin_users WHERE id = ?', u.id);
  assert.equal(after.name, 'Leitura Renomeada');
  assert.equal(after.email, 'leitura2@test.local');
  await post(`/admin/usuarios/${u.id}`, { _csrf: csrf, action: 'profile', name: 'X', email: 'admin@test.local' }, { cookie });
  assert.equal((await q.get('SELECT email FROM admin_users WHERE id = ?', u.id)).email, 'leitura2@test.local');
  assert.ok(await q.get("SELECT 1 AS x FROM audit_log WHERE action = 'usuario.dados_alterados'"));
});
test('marca configurável: nome, cores e logotipo aplicados na landing, no painel e no convite', async () => {
  const cookie = await login();
  const csrf = await csrfFor(cookie);
  const logo = 'data:image/svg+xml;base64,' + Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><rect width="10" height="10"/></svg>').toString('base64');
  const bad = await post('/admin/marca', { _csrf: csrf, name: 'Marca Nova', color_accent: 'dourado' }, { cookie });
  assert.equal(bad.status, 422);
  const ok = await post('/admin/marca', { _csrf: csrf, name: 'Marca Nova', legal_name: 'Marca Nova S.A.', product_name: 'Painel VIP', dpo_contact: 'dpo@marca.test', color_accent: '#ABCDEF', default_headline: 'Olá de {marca}.', logo }, { cookie });
  assert.equal(ok.status, 302);
  const landing = await (await fetch(base + '/')).text();
  assert.ok(landing.includes('--ouro:#ABCDEF'), 'cor aplicada');
  assert.ok(landing.includes('Olá de Marca Nova.'), 'título padrão com {marca}');
  assert.ok(landing.includes(logo), 'logotipo na landing');
  const privacy = await (await fetch(base + '/privacidade')).text();
  assert.ok(privacy.includes('Marca Nova S.A.') && privacy.includes('dpo@marca.test'));
  const panel = await (await fetch(base + '/admin', { headers: { cookie } })).text();
  assert.ok(panel.includes('Painel VIP'));
  const art = await (await fetch(base + `/admin/convites/${batch.codes[0].id}/arte`, { headers: { cookie } })).text();
  assert.ok(art.includes(logo) && art.includes('--ouro:#ABCDEF'));
  const favicon = await fetch(base + '/brand/favicon.svg');
  assert.equal(favicon.headers.get('content-type').split(';')[0], 'image/svg+xml');
  assert.ok(!landing.includes('Sua Empresa') && !art.includes('Sua Empresa'), 'nome padrão substituído');
});
test('multiempresa: admin troca de empresa, dados ficam isolados, operador fica preso à sua empresa', async () => {
  const cookie = await login();
  const csrf = await csrfFor(cookie);
  // cria a segunda empresa pela tela de escolha e passa a trabalhar nela
  const sel = await post('/admin/empresa', { _csrf: csrf, new_company: 'Outra Empresa', next: '/admin' }, { cookie });
  assert.equal(sel.status, 302);
  const other = await q.get('SELECT * FROM companies WHERE name = ?', 'Outra Empresa');
  assert.ok(other);
  // na outra empresa não aparecem campanhas nem convites da primeira
  const camps = await (await fetch(base + '/admin/campanhas', { headers: { cookie } })).text();
  assert.ok(!camps.includes('Campanha Teste'));
  assert.equal((await fetch(base + `/admin/convites/${batch.codes[0].id}`, { headers: { cookie } })).status, 404);
  // marca da outra empresa é independente
  await post('/admin/marca', { _csrf: csrf, name: 'Outra Marca', color_accent: '#112233' }, { cookie });
  const panel = await (await fetch(base + '/admin', { headers: { cookie } })).text();
  assert.ok(panel.includes('--ouro:#112233'));
  // usuário operador criado para uma empresa nova fica preso a ela
  const nu = await post('/admin/usuarios', { _csrf: csrf, name: 'Op', email: 'op@test.local', password: 'SenhaForte123', role: 'operador', company_mode: 'new', new_company: 'Terceira Empresa' }, { cookie });
  assert.equal(nu.status, 302);
  const third = await q.get('SELECT * FROM companies WHERE name = ?', 'Terceira Empresa');
  const op = await q.get('SELECT * FROM admin_users WHERE email = ?', 'op@test.local');
  assert.equal(op.company_id, third.id);
  const opCookie = await login('op@test.local');
  const opHome = await fetch(base + '/admin', { headers: { cookie: opCookie }, redirect: 'manual' });
  assert.equal(opHome.status, 200); // já entra na própria empresa, sem tela de escolha
  const opSwitch = await fetch(base + '/admin/empresa', { headers: { cookie: opCookie }, redirect: 'manual' });
  assert.equal(opSwitch.status, 302); // não escolhe empresa
  // volta à primeira empresa: campanhas reaparecem; landing da campanha usa a marca da própria empresa
  await post('/admin/empresa', { _csrf: csrf, company_id: companyId, next: '/admin' }, { cookie });
  const camps2 = await (await fetch(base + '/admin/campanhas', { headers: { cookie } })).text();
  assert.ok(camps2.includes('Campanha Teste'));
  const landing = await (await fetch(base + '/c/teste')).text();
  assert.ok(!landing.includes('--ouro:#112233'));
  // quiz JSON e validação de respostas
  const quiz = await (await fetch(base + '/admin/marca/quiz.json', { headers: { cookie } })).json();
  assert.equal(quiz.formato, 'convite-vip/brand-quiz/v1');
  assert.ok(quiz.schema.color_bg && quiz.instrucoes_para_a_ia.length);
  const val = await (await post('/admin/marca/validar', { _csrf: csrf, json: JSON.stringify({ name: 'Marca IA', color_bg: '#101010', color_text: 'preto' }) }, { cookie })).json();
  assert.equal(val.values.name, 'Marca IA');
  assert.equal(val.values.color_bg, '#101010');
  assert.ok(val.errors.color_text);
});
test('campanha: quiz JSON para a IA e validação das respostas preenchem o formulário', async () => {
  const cookie = await login();
  const sel = await (await fetch(base + '/admin/empresa', { headers: { cookie } })).text(); // há duas empresas: escolhe a primeira
  await post('/admin/empresa', { _csrf: sel.match(/name="_csrf" value="([^"]+)"/)[1], company_id: companyId, next: '/admin' }, { cookie });
  const html = await (await fetch(base + '/admin/campanhas/nova', { headers: { cookie } })).text();
  assert.ok(html.includes('/admin/campanhas/quiz.json') && html.includes('import-box') && html.includes('data-import="/admin/campanhas/validar"'));
  const csrf = html.match(/name="_csrf" value="([^"]+)"/)[1];
  const quiz = await (await fetch(base + '/admin/campanhas/quiz.json', { headers: { cookie } })).json();
  assert.equal(quiz.formato, 'convite-vip/campaign-quiz/v1');
  assert.ok(quiz.schema.seats_per_code && quiz.instrucoes_para_a_ia.length && quiz.exemplo.name);
  const quizExisting = await (await fetch(base + `/admin/campanhas/${campaignId}/quiz.json`, { headers: { cookie } })).json();
  assert.equal(quizExisting.valores_atuais.name, 'Campanha Teste');
  assert.equal(quizExisting.valores_atuais.reveal_details, false);
  const ok = await (await post('/admin/campanhas/validar', { _csrf: csrf, json: '```json\n' + JSON.stringify({ respostas: { name: 'Jantar IA', status: 'rascunho', theme: 'jantar', seats_per_code: 2, total_invites: 50, redeem_deadline: '2027-03-01T18:00', event_date: '', reveal_details: false, headline: 'Um jantar para você.' } }) + '\n```' }, { cookie })).json();
  assert.equal(ok.ok, true, JSON.stringify(ok.errors));
  assert.equal(ok.values.name, 'Jantar IA');
  assert.equal(ok.values.slug, 'jantar-ia');
  assert.equal(ok.values.theme, 'jantar');
  assert.equal(ok.values.redeem_deadline, '2027-03-01T18:00');
  assert.equal(ok.values.reveal_details, false);
  const bad = await (await post('/admin/campanhas/validar', { _csrf: csrf, json: JSON.stringify({ name: 'X', slug: 'teste', theme: 'neon', seats_per_code: 99, event_date: '01/03/2027' }) }, { cookie })).json();
  assert.equal(bad.ok, false);
  assert.ok(bad.errors.name && bad.errors.slug && bad.errors.theme && bad.errors.seats_per_code && bad.errors.event_date);
  const invalid = await post('/admin/campanhas/validar', { _csrf: csrf, json: 'isso não é json' }, { cookie });
  assert.equal(invalid.status, 400);
  // a página Marca aponta para a landing da empresa ativa
  const marca = await (await fetch(base + '/admin/marca', { headers: { cookie } })).text();
  assert.ok(marca.includes('href="/c/teste"'));
  assert.ok(marca.includes('href="/admin/ajuda"'));
});
test('central de ajuda: wiki, busca, contextual, feedback, assistente, permissões e gerenciamento', async () => {
  const cookie = await login();
  const sel = await (await fetch(base + '/admin/empresa', { headers: { cookie } })).text();
  await post('/admin/empresa', { _csrf: sel.match(/name="_csrf" value="([^"]+)"/)[1], company_id: companyId, next: '/admin' }, { cookie });
  const home = await (await fetch(base + '/admin/ajuda', { headers: { cookie } })).text();
  assert.ok(home.includes('Central de Ajuda') && home.includes('/admin/ajuda/categoria/primeiros-passos') && home.includes('data-tour-start='));
  const csrf = home.match(/data-csrf="([^"]+)"/)[1];
  // menu permanente e ícone contextual (chave da tela no body)
  const painel = await (await fetch(base + '/admin', { headers: { cookie } })).text();
  assert.ok(painel.includes('>Central de Ajuda</a>') && painel.includes('data-help-key="painel"') && painel.includes('id="help-panel"') && painel.includes('id="assist-fab"'));
  const form = await (await fetch(base + '/admin/campanhas/nova', { headers: { cookie } })).text();
  assert.ok(form.includes('data-help-key="campanhas.form"'));
  // artigo, categoria e busca por sinônimo
  const art = await (await fetch(base + '/admin/ajuda/artigo/campanha-formulario', { headers: { cookie } })).text();
  assert.ok(art.includes('Identificador (URL)') && art.includes('Abrir esta tela') && art.includes('Iniciar tour') && art.includes('{marca}') === false);
  assert.equal((await fetch(base + '/admin/ajuda/categoria/tutoriais', { headers: { cookie } })).status, 200);
  const busca = await (await fetch(base + '/admin/ajuda/busca?q=cupom+perdido', { headers: { cookie } })).text();
  assert.ok(busca.includes('tutorial-reemitir-codigo'), 'sinônimo cupom/perdido deve achar reemissão');
  const api = await (await fetch(base + '/admin/ajuda/api/busca?q=logo', { headers: { cookie } })).json();
  assert.ok(api.some((a) => a.slug === 'marca'));
  // ajuda contextual por tela
  const tela = await (await fetch(base + '/admin/ajuda/api/tela/convites.detalhe', { headers: { cookie } })).json();
  assert.equal(tela.found, true); assert.equal(tela.slug, 'convite-detalhe'); assert.ok(tela.html.includes('Reemitir'));
  const tour = await (await fetch(base + '/admin/ajuda/api/tour/tour-do-painel', { headers: { cookie } })).json();
  assert.ok(tour.tour.steps.length >= 3);
  // cobertura: toda tela registrada tem artigo de fábrica publicado
  const { coverage, SCREENS } = await import('../src/lib/help.js');
  const cov = await coverage();
  assert.deepEqual(cov.missing.map((s) => s.key), [], 'telas sem artigo: ' + cov.missing.map((s) => s.key).join(','));
  assert.equal(SCREENS.length, cov.screens.length);
  // feedback
  const fb = await post('/admin/ajuda/artigo/painel/feedback', { _csrf: csrf, helpful: '0', comment: 'faltou exemplo' }, { cookie });
  assert.equal(fb.status, 302);
  assert.equal((await q.get('SELECT COUNT(*) AS n FROM help_feedback')).n, 1);
  // assistente (modo wiki) responde com artigo e tela
  const ans = await (await post('/admin/ajuda/assistente', { _csrf: csrf, q: 'Como faço para cadastrar uma nova campanha?', history: '[]' }, { cookie })).json();
  assert.equal(ans.found, true); assert.equal(ans.mode, 'wiki');
  assert.ok(ans.articles[0].url.startsWith('/admin/ajuda/artigo/') && ans.html.includes('Fonte:'));
  const none = await (await post('/admin/ajuda/assistente', { _csrf: csrf, q: 'xyzzyqwv plorp', history: '[]' }, { cookie })).json();
  assert.equal(none.found, false);
  assert.equal((await q.get("SELECT COUNT(*) AS n FROM help_questions WHERE answered = 0")).n, 1);
  // permissões: leitura não vê artigo admin, nem gerencia; mas acessa a central
  const leitura = await login('leitura2@test.local'); // renomeado em teste anterior
  assert.ok(leitura, 'login leitura');
  assert.equal((await fetch(base + '/admin/ajuda', { headers: { cookie: leitura } })).status, 200);
  assert.equal((await fetch(base + '/admin/ajuda/artigo/usuarios', { headers: { cookie: leitura } })).status, 404);
  assert.equal((await fetch(base + '/admin/ajuda/gerenciar', { headers: { cookie: leitura } })).status, 403);
  const buscaL = await (await fetch(base + '/admin/ajuda/api/busca?q=usuarios', { headers: { cookie: leitura } })).json();
  assert.ok(!buscaL.some((a) => a.slug === 'usuarios'));
  // gerenciamento: criar, editar (versão), restaurar versão, restaurar fábrica, imagem, categorias, cobertura
  for (const p of ['/admin/ajuda/gerenciar', '/admin/ajuda/gerenciar/novo', '/admin/ajuda/gerenciar/categorias', '/admin/ajuda/gerenciar/cobertura', '/admin/ajuda/assistente']) assert.equal((await fetch(base + p, { headers: { cookie } })).status, 200, p);
  const novo = await post('/admin/ajuda/gerenciar/novo', { _csrf: csrf, title: 'Artigo da equipe', summary: 'Teste', body_md: '# Olá\n\nTexto com <b>html</b> e {marca}.', status: 'publicado', min_role: 'leitura', keywords: 'equipe, interno' }, { cookie });
  assert.equal(novo.status, 302);
  const created = await q.get("SELECT * FROM help_articles WHERE slug = 'artigo-da-equipe'");
  assert.ok(created && created.edited === 1 && created.body_html.includes('&lt;b&gt;'));
  const page = await (await fetch(base + '/admin/ajuda/artigo/artigo-da-equipe', { headers: { cookie } })).text();
  assert.ok(page.includes('Empresa Teste') || page.includes('Texto com'));
  const edit = await post(`/admin/ajuda/gerenciar/${created.id}`, { _csrf: csrf, title: 'Artigo da equipe v2', slug: 'artigo-da-equipe', body_md: 'Novo texto', status: 'publicado', min_role: 'operador', tour_json: '{"page":"/admin","steps":[{"selector":".kpis","title":"x","text":"y"}]}' }, { cookie });
  assert.equal(edit.status, 302);
  const v2 = await q.get("SELECT * FROM help_articles WHERE id = ?", created.id);
  assert.equal(v2.version, 2); assert.ok(v2.tour_json.includes('.kpis'));
  assert.equal((await q.get('SELECT COUNT(*) AS n FROM help_article_versions WHERE article_id = ?', created.id)).n, 1);
  const bad = await post(`/admin/ajuda/gerenciar/${created.id}`, { _csrf: csrf, title: 'x', body_md: '', tour_json: '{bad' }, { cookie });
  assert.equal(bad.status, 422);
  await post(`/admin/ajuda/gerenciar/${created.id}/versoes/1/restaurar`, { _csrf: csrf }, { cookie });
  assert.equal((await q.get('SELECT title FROM help_articles WHERE id = ?', created.id)).title, 'Artigo da equipe');
  // artigo de fábrica editado não é sobrescrito pela reimportação; "restaurar fábrica" volta
  const fab = await q.get("SELECT id FROM help_articles WHERE slug = 'glossario'");
  await post(`/admin/ajuda/gerenciar/${fab.id}`, { _csrf: csrf, title: 'Glossário editado', slug: 'glossario', body_md: 'editado', status: 'publicado', min_role: 'leitura' }, { cookie });
  await post('/admin/ajuda/gerenciar/reimportar', { _csrf: csrf }, { cookie });
  assert.equal((await q.get('SELECT title FROM help_articles WHERE id = ?', fab.id)).title, 'Glossário editado');
  await post(`/admin/ajuda/gerenciar/${fab.id}/fabrica`, { _csrf: csrf }, { cookie });
  assert.equal((await q.get('SELECT title, edited FROM help_articles WHERE id = ?', fab.id)).title, 'Glossário');
  // imagem (data URL) e arquivo servido
  const png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
  const img = await (await post('/admin/ajuda/gerenciar/imagem', { _csrf: csrf, data: png, name: 'pixel' }, { cookie })).json();
  assert.ok(img.ok && img.markdown.startsWith('![pixel](/admin/ajuda/arquivo/'));
  const file = await fetch(base + img.url, { headers: { cookie } });
  assert.equal(file.status, 200); assert.equal(file.headers.get('content-type'), 'image/png');
  assert.equal((await fetch(base + img.url, { redirect: 'manual' })).status, 302); // exige sessão
  const big = await post('/admin/ajuda/gerenciar/imagem', { _csrf: csrf, data: 'data:image/png;base64,' + 'A'.repeat(600 * 1024), name: 'grande' }, { cookie });
  assert.equal(big.status, 400);
  // categorias
  const cat = await post('/admin/ajuda/gerenciar/categorias', { _csrf: csrf, title: 'Dicas da equipe', sort_order: '55' }, { cookie });
  assert.equal(cat.status, 302);
  assert.ok(await q.get("SELECT 1 AS x FROM help_categories WHERE slug = 'dicas-da-equipe'"));
  // exclusão
  await post(`/admin/ajuda/gerenciar/${created.id}/excluir`, { _csrf: csrf }, { cookie });
  assert.equal((await fetch(base + '/admin/ajuda/artigo/artigo-da-equipe', { headers: { cookie } })).status, 404);
});
test('rate limit de login', async () => {
  let last;
  for (let i = 0; i < config.rateLimit.loginPerIp.max + 1; i++) last = await post('/admin/login', { email: 'x@test.local', password: 'nope' }, { 'x-forwarded-for': '198.51.100.7' });
  assert.equal(last.status, 429);
});
