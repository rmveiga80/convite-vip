// Gera a arte do convite (PNG 1080×1350) a partir de um código existente, de um lote inteiro, ou a matriz da campanha.
// Uso:
//   npm run invite -- --code HC-XXXX-XXXX --out convite.png
//   npm run invite -- --batch 3 --out ./convites/           (um PNG por código do lote)
//   npm run invite -- --campaign feijoada-carioca --matriz --out matriz.png
//   acrescente --html para gravar o HTML em vez do PNG (não exige Chrome)
// Em produção (Supabase) rode no seu computador com DATABASE_URL e os mesmos CODE_SECRET/CODE_ENC_KEY no .env.
import fs from 'node:fs';
import path from 'node:path';
import { initDb, q, closeDb } from '../src/db.js';
import { normalizeCode, hashCode } from '../src/lib/codes.js';
import { revealCode } from '../src/lib/invites.js';
import { renderInviteHtml, renderInvitePng } from '../src/lib/invite-art.js';

const args = { _flags: new Set() };
for (let i = 2; i < process.argv.length; i++) {
  const a = process.argv[i];
  if (!a.startsWith('--')) continue;
  const next = process.argv[i + 1];
  if (next === undefined || next.startsWith('--')) args._flags.add(a.slice(2)); else args[a.slice(2)] = next;
}
const html = args._flags.has('html');
const matriz = args._flags.has('matriz');

async function emit(campaign, code, recipientName, seats, out) {
  if (html) fs.writeFileSync(out, await renderInviteHtml({ campaign, code, recipientName, seats, assetMode: 'file' }));
  else fs.writeFileSync(out, await renderInvitePng({ campaign, code, recipientName, seats }));
  console.log('Gerado:', out);
}

await initDb();
try {
  if (args.campaign && matriz) {
    const campaign = await q.get('SELECT * FROM campaigns WHERE slug = ? OR id = ?', args.campaign, Number(args.campaign) || 0);
    if (!campaign) throw new Error('Campanha não encontrada.');
    await emit(campaign, null, null, null, args.out || `matriz-${campaign.slug}.${html ? 'html' : 'png'}`);
  } else if (args.code) {
    const norm = normalizeCode(args.code);
    const row = norm && await q.get('SELECT * FROM codes WHERE code_hash = ?', hashCode(norm));
    if (!row) throw new Error('Código não encontrado.');
    const campaign = await q.get('SELECT * FROM campaigns WHERE id = ?', row.campaign_id);
    await emit(campaign, norm, row.recipient_name, row.seats, args.out || `convite-${norm}.${html ? 'html' : 'png'}`);
  } else if (args.batch) {
    const rows = await q.all('SELECT * FROM codes WHERE batch_id = ? ORDER BY id', Number(args.batch));
    if (!rows.length) throw new Error('Lote vazio ou inexistente.');
    const dir = args.out || `./convites-lote-${args.batch}`;
    fs.mkdirSync(dir, { recursive: true });
    for (const row of rows) {
      const campaign = await q.get('SELECT * FROM campaigns WHERE id = ?', row.campaign_id);
      const code = revealCode(row);
      const safe = (row.recipient_name || 'sem-nome').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^A-Za-z0-9]+/g, '-');
      await emit(campaign, code, row.recipient_name, row.seats, path.join(dir, `${code}-${safe}.${html ? 'html' : 'png'}`));
    }
  } else {
    console.error('Informe --code, --batch ou --campaign ... --matriz'); process.exitCode = 1;
  }
} catch (e) { console.error('Erro:', e.message); process.exitCode = 1; } finally { await closeDb(); }
