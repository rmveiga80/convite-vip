// Gera docs/05-manual-do-painel.md a partir dos artigos de fábrica da Central de Ajuda (content/ajuda).
// Uso: npm run manual
import fs from 'node:fs';
import path from 'node:path';
import { loadFactory } from '../src/lib/help.js';

const { categories, articles } = loadFactory();
const out = ['# Manual do painel', '', '> Gerado automaticamente a partir dos artigos da Central de Ajuda (`content/ajuda/`). Edite os artigos, não este arquivo. Dentro do painel, o mesmo conteúdo está em **Central de Ajuda**, com busca, ajuda contextual, tours guiados e assistente.', ''];
out.push('## Sumário', '');
for (const c of categories.sort((a, b) => (a.order || 100) - (b.order || 100))) {
  const list = articles.filter((a) => a.category === c.slug).sort((a, b) => a.sort_order - b.sort_order);
  if (!list.length) continue;
  out.push(`- **${c.title}**${c.min_role === 'admin' ? ' (admin)' : ''}: ${list.map((a) => `[${a.title}](#${a.slug})`).join(' · ')}`);
}
out.push('');
for (const c of categories) {
  const list = articles.filter((a) => a.category === c.slug).sort((a, b) => a.sort_order - b.sort_order);
  if (!list.length) continue;
  out.push(`## ${c.title}`, '', c.description || '', '');
  for (const a of list) {
    out.push(`<a id="${a.slug}"></a>`, '', `### ${a.title}${a.min_role === 'admin' ? ' (admin)' : ''}`, '');
    if (a.summary) out.push(`*${a.summary}*`, '');
    const body = a.body_md.replace(/^(#{1,3}) /gm, (m, h) => '#'.repeat(h.length + 3) + ' ').replace(/\]\(\/admin\/ajuda\/artigo\/([a-z0-9-]+)\)/g, '](#$1)').replace(/\{marca\}/g, 'a empresa').replace(/\{produto\}/g, 'Convite VIP');
    out.push(body.trim(), '');
  }
}
const file = path.resolve('docs/05-manual-do-painel.md');
fs.writeFileSync(file, out.join('\n'));
console.log(`Manual gerado: ${file} (${articles.length} artigos em ${categories.length} categorias)`);
