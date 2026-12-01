import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import http from 'node:http';
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'hc-host-'));
process.env.NODE_TEST = '1'; process.env.NODE_ENV = 'test'; process.env.DB_PATH = path.join(tmp, 't.sqlite');
process.env.SESSION_SECRET = 'a'.repeat(64); process.env.CODE_SECRET = 'b'.repeat(64); process.env.CODE_ENC_KEY = 'c'.repeat(64);
delete process.env.BASE_URL; delete process.env.PUBLIC_HOST; process.env.TRUST_PROXY = '1';
const { default: app } = await import('../src/server.js');
const { q, closeDb } = await import('../src/db.js');
const { createUser } = await import('../src/lib/auth.js');
const inv = await import('../src/lib/invites.js');
let server; const base = await new Promise((r) => { server = app.listen(0, '127.0.0.1', () => r(`http://127.0.0.1:${server.address().port}`)); });
after(async () => { server.close(); await closeDb(); fs.rmSync(tmp, { recursive: true, force: true }); });
test('sem BASE_URL/PUBLIC_HOST, arte e CSV usam o host da requisição', async () => {
  const adminId = await createUser({ name: 'A', email: 'a@t.local', password: 'SenhaForte123', role: 'admin' });
  const co = (await q.get('SELECT id FROM companies ORDER BY id LIMIT 1')).id;
  const cid = Number((await q.run("INSERT INTO campaigns (company_id, slug, name, status, is_default) VALUES (?, 'ed', 'Ed', 'ativa', 1)", co)).lastInsertRowid);
  const b = await inv.createBatch({ campaignId: cid, name: 'L', quantity: 1, seats: 2, recipients: [], createdBy: adminId, ip: '1' });
  const login = await fetch(base + '/admin/login', { method: 'POST', redirect: 'manual', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: 'email=a%40t.local&password=SenhaForte123' });
  const cookie = login.headers.get('set-cookie').split(';')[0];
  // fetch() do Node não permite sobrescrever o cabeçalho Host; usamos http.request, como um proxy faria.
  const get = (p) => new Promise((resolve, reject) => {
    const u = new URL(base + p);
    http.get({ host: u.hostname, port: u.port, path: u.pathname, headers: { cookie, host: 'app.exemplo.com.br', 'x-forwarded-proto': 'https' } }, (res) => {
      let body = ''; res.on('data', (c) => body += c); res.on('end', () => resolve(body));
    }).on('error', reject);
  });
  const html = await get(`/admin/convites/${b.codes[0].id}/arte`);
  assert.ok(html.includes('app.exemplo.com.br/c/ed'), 'endereço impresso na arte');
  assert.ok(!html.includes('127.0.0.1'));
  const csv = await get(`/admin/lotes/${b.batchId}/codigos.csv`);
  assert.ok(csv.includes('https://app.exemplo.com.br/?codigo=HC-'), 'link no CSV');
});
