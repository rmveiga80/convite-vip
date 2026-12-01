// Backup consistente do banco: arquivo .sqlite (dev) ou JSON com todas as tabelas (Postgres).
// Uso: npm run backup [-- --dir /caminho/destino] [--keep 30]
import fs from 'node:fs';
import path from 'node:path';
import { initDb, backupTo, closeDb, driver } from '../src/db.js';
import { ROOT } from '../src/config.js';

const args = {};
for (let i = 2; i < process.argv.length; i++) if (process.argv[i].startsWith('--')) args[process.argv[i].slice(2)] = process.argv[i + 1] ?? '';
const dir = path.resolve(args.dir || path.join(ROOT, 'backups'));
const keep = Number(args.keep || 30);
fs.mkdirSync(dir, { recursive: true });
const stamp = new Date().toISOString().replace(/[:T]/g, '-').slice(0, 19);
await initDb();
const file = await backupTo(path.join(dir, `experiencia-${stamp}.sqlite`));
await closeDb();
console.log(`Backup (${driver}) gravado em`, file, `(${(fs.statSync(file).size / 1024).toFixed(0)} KB)`);

// Retenção
const olds = fs.readdirSync(dir).filter((f) => /^experiencia-.*\.(sqlite|json)$/.test(f)).sort();
while (olds.length > keep) { const f = olds.shift(); fs.unlinkSync(path.join(dir, f)); console.log('Removido backup antigo', f); }
console.log('Lembre-se: o backup completo inclui também os segredos (variáveis da Vercel) e as imagens em public/img/capas/.');
