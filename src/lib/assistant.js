// Assistente da Central de Ajuda: responde somente com base nos artigos da Wiki.
//   modo "wiki": recuperação por busca, sem serviço externo (padrão).
//   modo "ia"  : opcional, quando ANTHROPIC_API_KEY está definida; o modelo recebe os artigos
//                mais relevantes e é instruído a responder apenas com base neles, citando-os.
import { config } from '../config.js';
import * as help from './help.js';

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function mdInline(s) {
  return esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/`([^`]+)`/g, '<code>$1</code>').replace(/\[([^\]]+)\]\(([^)]+)\)/g, (m, t, u) => (/^(\/|https?:)/.test(u) ? `<a href="${u}">${t}</a>` : t));
}
function describe(a) {
  return { slug: a.slug, title: a.title, url: `/admin/ajuda/artigo/${a.slug}`, screenPath: a.screen_key ? help.SCREEN_PATH[a.screen_key] : null, screenLabel: a.screen_key ? help.SCREEN_LABEL[a.screen_key] : null, hasTour: !!a.tour_json };
}

export async function askAssistant({ question, history = [], role, brand }) {
  const results = await help.search(question, role, { limit: 5 });
  const articles = results.map((r) => describe(r.article));
  if (!results.length) {
    return { mode: 'wiki', found: false, html: '<p>Não encontrei esse assunto na documentação. Tente outras palavras (por exemplo, o nome da tela ou do botão) ou abra a <a href="/admin/ajuda">Central de Ajuda</a>. Esta pergunta fica registrada para que a equipe considere um artigo novo.</p>', articles: [] };
  }
  if (config.anthropicApiKey) {
    try { return await askModel({ question, history, results, articles, brand }); } catch (e) { console.error('assistente IA falhou, usando modo wiki:', e.message); }
  }
  const top = results[0].article;
  const para = help.bestParagraph(top, question) || top.summary || '';
  const paraHtml = mdInline(help.applyVars(para, brand).replace(/\{marca\}/g, brand?.name || ''));
  let html = `<p>${paraHtml}</p><p class="assist__src">Fonte: <a href="/admin/ajuda/artigo/${top.slug}">${esc(top.title)}</a>${top.category_title ? ` · ${esc(top.category_title)}` : ''}</p>`;
  if (results.length > 1) html += `<p class="assist__more">Veja também: ${results.slice(1, 4).map((r) => `<a href="/admin/ajuda/artigo/${r.article.slug}">${esc(r.article.title)}</a>`).join(' · ')}</p>`;
  return { mode: 'wiki', found: true, html, articles };
}

async function askModel({ question, history, results, articles, brand }) {
  const context = results.map((r, i) => `### Artigo ${i + 1}: ${r.article.title} (slug: ${r.article.slug}${r.article.screen_key ? `, tela: ${help.SCREEN_LABEL[r.article.screen_key]} em ${help.SCREEN_PATH[r.article.screen_key]}` : ''})\n${help.applyVars(r.article.body_md, brand).slice(0, 6000)}`).join('\n\n');
  const system = `Você é o assistente da Central de Ajuda do sistema "${brand?.product_name || 'Convite VIP'}" da empresa "${brand?.name || ''}". Responda em português do Brasil, em até 120 palavras, SOMENTE com base nos artigos fornecidos. Se os artigos não cobrirem a pergunta, diga que a documentação não trata do assunto e sugira o artigo mais próximo. Nunca invente telas, botões ou procedimentos. Quando possível, diga onde clicar (menu → tela → botão). Termine citando o artigo usado no formato [[slug]]. Não use Markdown além de **negrito** e listas com "- ".`;
  const messages = [...history.filter((m) => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string').map((m) => ({ role: m.role, content: m.content.slice(0, 2000) })), { role: 'user', content: `Artigos disponíveis:\n\n${context}\n\nPergunta: ${question}` }];
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 20000);
  try {
    const resp = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST', signal: ctl.signal,
      headers: { 'content-type': 'application/json', 'x-api-key': config.anthropicApiKey, 'anthropic-version': '2023-06-01' },
      body: JSON.stringify({ model: config.anthropicModel, max_tokens: 500, system, messages }),
    });
    if (!resp.ok) throw new Error(`API ${resp.status}`);
    const data = await resp.json();
    const text = (data.content || []).filter((c) => c.type === 'text').map((c) => c.text).join('\n').trim();
    const cited = [...text.matchAll(/\[\[([a-z0-9-]+)\]\]/g)].map((m) => m[1]);
    const clean = text.replace(/\s*\[\[[a-z0-9-]+\]\]/g, '').trim();
    const html = clean.split(/\n{2,}/).map((p) => (p.trim().startsWith('- ') ? `<ul>${p.split('\n').map((l) => `<li>${mdInline(l.replace(/^- /, ''))}</li>`).join('')}</ul>` : `<p>${mdInline(p).replace(/\n/g, '<br>')}</p>`)).join('');
    const ordered = [...articles.filter((a) => cited.includes(a.slug)), ...articles.filter((a) => !cited.includes(a.slug))];
    const src = ordered.slice(0, 3).map((a) => `<a href="${a.url}">${esc(a.title)}</a>`).join(' · ');
    return { mode: 'ia', found: true, html: `${html}<p class="assist__src">Fontes: ${src}</p>`, articles: ordered };
  } finally { clearTimeout(timer); }
}
