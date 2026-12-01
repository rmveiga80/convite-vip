// Dados FICTÍCIOS para demonstração e testes. Nunca executar em produção.
// Uso: npm run seed            (recusa se já houver campanhas, salvo --force)
import { initDb, q, closeDb } from '../src/db.js';
import { createUser } from '../src/lib/auth.js';
import { saveBrand } from '../src/lib/brand.js';
import { createCompany } from '../src/lib/companies.js';
import { createBatch, redeem, markSent, cancelCode, reissueCode } from '../src/lib/invites.js';
import { config } from '../src/config.js';

const force = process.argv.includes('--force');
if (config.isProd && !force) { console.error('Seed bloqueado em produção (use --force se souber o que está fazendo).'); process.exit(1); }
await initDb();
if ((await q.get('SELECT 1 AS x FROM campaigns LIMIT 1')) && !force) { console.error('Banco já possui campanhas. Use --force para apagar e recriar os dados de demonstração.'); await closeDb(); process.exit(1); }

if (force) for (const t of ['companions', 'guests', 'codes', 'batches', 'campaigns', 'audit_log', 'sessions', 'rate_events', 'admin_users', 'company_settings', 'companies']) await q.run(`DELETE FROM ${t}`);

// Empresas e marca de demonstração ----------------------------------------------
const companyId = await createCompany({ name: 'Empresa Exemplo' });
await saveBrand(companyId, { legal_name: 'Empresa Exemplo Ltda.', product_name: 'Convite VIP', dpo_contact: 'privacidade@exemplo.com.br' });
const company2 = await createCompany({ name: 'Segunda Empresa' });
await saveBrand(company2, { color_primary: '#2B1B3D', color_primary_light: '#3E2A57', color_accent: '#D9A441', color_accent_light: '#F0D28A', default_headline: 'Um brinde a você.' });

// Usuários administrativos ----------------------------------------------------
const DEMO = {
  admin: { name: 'Administrador Demo', email: 'admin@exemplo.test', password: 'Demo2026!segura' },
  operador: { name: 'Operador Demo', email: 'operador@exemplo.test', password: 'Demo2026!segura' },
  leitura: { name: 'Leitura Demo', email: 'leitura@exemplo.test', password: 'Demo2026!segura' },
};
const adminId = await createUser({ ...DEMO.admin, role: 'admin' });
await createUser({ ...DEMO.operador, role: 'operador', companyId });
await createUser({ ...DEMO.leitura, role: 'leitura', companyId });

// Campanhas -------------------------------------------------------------------
const feij = await q.run(`INSERT INTO campaigns (company_id, slug, name, description, headline, message, gift_text, theme, seats_per_code, total_invites, status, is_default)
  VALUES (${companyId}, 'feijoada', 'Feijoada de Confraternização', 'Primeira edição. Local e data a confirmar.', 'Uma experiência especial para você.',
  'A Empresa Exemplo tem o prazer de presentear você com um par de convites para uma experiência especial, celebrando a gastronomia, a música e a boa companhia.',
  'Você e um acompanhante serão nossos convidados para uma feijoada especial.', 'carioca', 2, 100, 'ativa', 1)`);
const feijId = Number(feij.lastInsertRowid);
const jant = await q.run(`INSERT INTO campaigns (company_id, slug, name, description, headline, theme, seats_per_code, status) VALUES (${companyId}, 'jantar', 'Jantar de Fim de Ano', 'Edição futura (rascunho).', 'Um jantar para celebrar com você.', 'jantar', 2, 'rascunho')`);
const jantId = Number(jant.lastInsertRowid);

// Lotes e códigos (destinatários fictícios) ------------------------------------
const recipients = [
  ['Ana Beatriz Moraes', 'Hotel Exemplo', 'Carlos Lima'],
  ['Bruno Teixeira', 'Agência Modelo', 'Carlos Lima'],
  ['Camila Nogueira', 'Rede Fictícia', 'Fernanda Rocha'],
  ['Diego Fernandes', 'Produtora Demo', 'Fernanda Rocha'],
  ['Eduarda Lins', 'Centro de Eventos Teste', 'Carlos Lima'],
  ['Felipe Araújo', 'Hotel Exemplo', 'Paulo Mendes'],
  ['Gabriela Santos', 'Resort Ilustrativo', 'Paulo Mendes'],
  ['Henrique Castro', 'Agência Modelo', 'Fernanda Rocha'],
  ['Isabela Prado', 'Rede Fictícia', 'Paulo Mendes'],
  ['João Victor Ramos', 'Produtora Demo', 'Carlos Lima'],
  ['Larissa Campos', 'Centro de Eventos Teste', 'Fernanda Rocha'],
  ['Marcelo Duarte', 'Resort Ilustrativo', 'Paulo Mendes'],
].map(([recipient_name, company, sales_rep]) => ({ recipient_name, company, sales_rep }));

const lote1 = await createBatch({ campaignId: feijId, name: 'Clientes – 1ª onda', description: 'Lote de demonstração', quantity: recipients.length, seats: 2, recipients, createdBy: adminId, ip: '127.0.0.1' });
const lote2 = await createBatch({ campaignId: feijId, name: 'Reserva técnica', description: 'Códigos sem destinatário definido', quantity: 6, seats: 2, recipients: [], createdBy: adminId, ip: '127.0.0.1' });
const lote3 = await createBatch({ campaignId: jantId, name: 'Jantar – teste', quantity: 3, seats: 2, recipients: [], createdBy: adminId, ip: '127.0.0.1' });

const actor = { id: adminId, email: DEMO.admin.email, ip: '127.0.0.1' };
const c = lote1.codes;
for (const x of c.slice(0, 9)) await markSent(x.id, actor, `2026-11-${String(20 + (x.id % 5)).padStart(2, '0')} 10:00:00`);
const guests = [
  ['Ana Beatriz Moraes', 'ana.moraes@exemplo.test', '21999990001', 'Ricardo Moraes'],
  ['Bruno Teixeira', 'bruno.teixeira@exemplo.test', '21999990002', ''],
  ['Camila Nogueira', 'camila.nogueira@exemplo.test', '11999990003', 'Pedro Nogueira'],
  ['Diego Fernandes', 'diego.fernandes@exemplo.test', '21999990004', 'Luana Fernandes'],
];
for (const [i, [fullName, email, phone, companionName]] of guests.entries()) {
  await redeem({ codeId: c[i].id, fullName, email, phone, companionName, ip: '127.0.0.1', userAgent: 'seed', consentVersion: config.privacyPolicyVersion });
}
await cancelCode(c[9].id, 'Cliente não faz mais parte da carteira', actor);
const re = await reissueCode(c[10].id, 'Convidado informou que perdeu o código', actor);

await q.run(`INSERT INTO campaigns (company_id, slug, name, headline, theme, seats_per_code, status, is_default) VALUES (?, 'brinde', 'Brinde de Fim de Ano', 'Um brinde a você.', 'jantar', 2, 'ativa', 1)`, company2);

console.log('Dados de demonstração criados (2 empresas).');
console.log('');
console.log('Usuários (senha para todos: ' + DEMO.admin.password + ')');
for (const u of Object.values(DEMO)) console.log('  ' + u.email);
console.log('');
console.log('Códigos de teste (campanha Feijoada, ativa):');
console.log('  disponível / enviado :', c[4].code, '(' + c[4].recipient_name + ')');
console.log('  disponível           :', lote2.codes[0].code, '(sem destinatário)');
console.log('  já resgatado         :', c[0].code);
console.log('  cancelado            :', c[9].code);
console.log('  reemitido (inválido) :', c[10].code, '→ novo:', re.code);
console.log('  outra campanha (rasc):', lote3.codes[0].code);
console.log('');
console.log(`Landing: http://localhost:${config.port}   Painel: http://localhost:${config.port}/admin`);
await closeDb();
