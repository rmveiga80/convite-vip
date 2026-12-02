// Central de Ajuda: artigos de fábrica (content/ajuda), importação para o banco,
// Markdown seguro, busca em memória com sinônimos, ajuda contextual e cobertura.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { Marked } from 'marked';
import { q, transaction } from '../db.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
export const CONTENT_DIR = path.join(ROOT, 'content', 'ajuda');
export const ROLE_RANK = { leitura: 0, operador: 1, admin: 2 };
export const ROLES = ['leitura', 'operador', 'admin'];
export const ROLE_LABEL = { leitura: 'todos os perfis', operador: 'operador e admin', admin: 'somente admin' };

/** Telas do painel que têm ajuda contextual: a chave liga a rota ao artigo (help_articles.screen_key). */
export const SCREENS = [
  { key: 'login', label: 'Login', test: (p) => p === '/login' },
  { key: 'setup', label: 'Configuração inicial', test: (p) => p === '/setup' },
  { key: 'empresa', label: 'Escolher empresa', test: (p) => p === '/empresa' },
  { key: 'painel', label: 'Painel', test: (p) => p === '/' },
  { key: 'campanhas.lista', label: 'Campanhas (lista)', test: (p) => p === '/campanhas' },
  { key: 'campanhas.form', label: 'Campanha (formulário)', test: (p) => /^\/campanhas\/(nova|\d+)$/.test(p) },
  { key: 'lotes.lista', label: 'Lotes (lista)', test: (p) => p === '/lotes' },
  { key: 'lotes.form', label: 'Gerar lote', test: (p) => p === '/lotes/novo' },
  { key: 'lotes.detalhe', label: 'Página do lote', test: (p) => /^\/lotes\/\d+$/.test(p) },
  { key: 'convites.lista', label: 'Convites (lista)', test: (p) => p === '/convites' },
  { key: 'convites.detalhe', label: 'Convite (detalhe)', test: (p) => /^\/convites\/\d+$/.test(p) },
  { key: 'convidados', label: 'Convidados', test: (p) => p === '/convidados' },
  { key: 'usuarios', label: 'Usuários', test: (p) => p === '/usuarios', role: 'admin' },
  { key: 'empresas', label: 'Empresas', test: (p) => p === '/empresas', role: 'admin' },
  { key: 'marca', label: 'Marca', test: (p) => p === '/marca', role: 'admin' },
  { key: 'auditoria', label: 'Auditoria', test: (p) => p === '/auditoria', role: 'admin' },
  { key: 'ajuda', label: 'Central de Ajuda', test: (p) => p.startsWith('/ajuda') },
];
export const SCREEN_LABEL = Object.fromEntries(SCREENS.map((s) => [s.key, s.label]));
export function helpKeyFor(adminPath) {
  const s = SCREENS.find((x) => x.test(adminPath));
  return s ? s.key : null;
}
/** Caminho do painel que abre uma tela (para "Ir para a tela"). */
export const SCREEN_PATH = {
  login: '/admin/login', setup: '/admin/setup', empresa: '/admin/empresa', painel: '/admin', 'campanhas.lista': '/admin/campanhas', 'campanhas.form': '/admin/campanhas/nova',
  'lotes.lista': '/admin/lotes', 'lotes.form': '/admin/lotes/novo', 'lotes.detalhe': '/admin/lotes', 'convites.lista': '/admin/convites', 'convites.detalhe': '/admin/convites',
  convidados: '/admin/convidados', usuarios: '/admin/usuarios', empresas: '/admin/empresas', marca: '/admin/marca', auditoria: '/admin/auditoria', ajuda: '/admin/ajuda',
};

// ---------------------------------------------------------------------------
// Artigos de fábrica
export function parseFrontMatter(text) {
  const m = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/.exec(text);
  if (!m) return { meta: {}, body: text };
  const meta = {};
  for (const line of m[1].split(/\r?\n/)) {
    const i = line.indexOf(':');
    if (i < 0) continue;
    meta[line.slice(0, i).trim()] = line.slice(i + 1).trim();
  }
  return { meta, body: m[2].trim() + '\n' };
}
export function loadFactory() {
  if (!fs.existsSync(CONTENT_DIR)) return { categories: [], articles: [] };
  let categories = [];
  const catFile = path.join(CONTENT_DIR, 'categorias.json');
  if (fs.existsSync(catFile)) categories = JSON.parse(fs.readFileSync(catFile, 'utf8'));
  const articles = [];
  for (const f of fs.readdirSync(CONTENT_DIR).filter((x) => x.endsWith('.md')).sort()) {
    const { meta, body } = parseFrontMatter(fs.readFileSync(path.join(CONTENT_DIR, f), 'utf8'));
    const slug = meta.slug || f.replace(/\.md$/, '');
    let tour = null;
    if (meta.tour) { try { tour = JSON.parse(meta.tour); } catch { tour = null; } }
    const a = {
      slug, title: meta.title || slug, summary: meta.summary || '', category: meta.category || null, min_role: ROLES.includes(meta.min_role) ? meta.min_role : 'leitura',
      screen_key: meta.screen_key || null, keywords: meta.keywords || '', sort_order: Number(meta.order || 100), body_md: body, tour_json: tour ? JSON.stringify(tour) : null,
    };
    a.factory_hash = crypto.createHash('sha256').update(JSON.stringify([a.title, a.summary, a.category, a.min_role, a.screen_key, a.keywords, a.sort_order, a.body_md, a.tour_json])).digest('hex');
    articles.push(a);
  }
  return { categories, articles };
}

let imported = false;
/** Importa categorias e artigos de fábrica ausentes; atualiza os não editados quando a fábrica mudou. Idempotente. */
export async function importFactory({ force = false } = {}) {
  if (imported && !force) return;
  const { categories, articles } = loadFactory();
  await transaction(async () => {
    for (const c of categories) {
      const row = await q.get('SELECT id FROM help_categories WHERE slug = ?', c.slug);
      if (!row) await q.run('INSERT INTO help_categories (slug, title, description, sort_order, min_role) VALUES (?,?,?,?,?)', c.slug, c.title, c.description || null, c.order || 100, c.min_role || 'leitura');
    }
    const cats = Object.fromEntries((await q.all('SELECT id, slug FROM help_categories')).map((c) => [c.slug, c.id]));
    for (const a of articles) {
      const catId = a.category ? cats[a.category] || null : null;
      const row = await q.get('SELECT id, edited, factory_hash FROM help_articles WHERE slug = ?', a.slug);
      if (!row) {
        await q.run(`INSERT INTO help_articles (slug, title, summary, category_id, body_md, body_html, min_role, status, screen_key, keywords, tour_json, sort_order, factory_hash, edited, version)
          VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,0,1)`, a.slug, a.title, a.summary, catId, a.body_md, renderMarkdown(a.body_md).html, a.min_role, 'publicado', a.screen_key, a.keywords, a.tour_json, a.sort_order, a.factory_hash);
      } else if (!row.edited && row.factory_hash !== a.factory_hash) {
        await q.run(`UPDATE help_articles SET title=?, summary=?, category_id=?, body_md=?, body_html=?, min_role=?, screen_key=?, keywords=?, tour_json=?, sort_order=?, factory_hash=?, updated_at=datetime('now') WHERE id=?`,
          a.title, a.summary, catId, a.body_md, renderMarkdown(a.body_md).html, a.min_role, a.screen_key, a.keywords, a.tour_json, a.sort_order, a.factory_hash, row.id);
      }
    }
  });
  imported = true;
  invalidateIndex();
}
export function factoryArticle(slug) {
  return loadFactory().articles.find((a) => a.slug === slug) || null;
}

// ---------------------------------------------------------------------------
// Markdown seguro: HTML bruto é escapado; links externos abrem em nova aba; vídeos por !video(url).
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const safeUrl = (u) => (/^(https?:\/\/|\/|#|mailto:)/i.test(String(u || '')) ? String(u) : '#');
export function slugifyHeading(t) {
  return String(t).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'secao';
}
function videoEmbed(url) {
  let m = /youtu(?:\.be\/|be\.com\/(?:watch\?v=|embed\/|shorts\/))([A-Za-z0-9_-]{6,})/.exec(url);
  if (m) return `<div class="help-video"><iframe src="https://www.youtube-nocookie.com/embed/${m[1]}" title="Vídeo" allowfullscreen loading="lazy" referrerpolicy="no-referrer"></iframe></div>`;
  m = /vimeo\.com\/(?:video\/)?(\d+)/.exec(url);
  if (m) return `<div class="help-video"><iframe src="https://player.vimeo.com/video/${m[1]}" title="Vídeo" allowfullscreen loading="lazy" referrerpolicy="no-referrer"></iframe></div>`;
  if (/^https:\/\/.+\.(mp4|webm)(\?.*)?$/i.test(url)) return `<div class="help-video"><video controls preload="metadata" src="${esc(url)}"></video></div>`;
  return `<p><a href="${esc(safeUrl(url))}" target="_blank" rel="noopener">${esc(url)}</a></p>`;
}
export function renderMarkdown(md) {
  const toc = [];
  const used = new Set();
  const marked = new Marked({ gfm: true, breaks: false });
  marked.use({
    renderer: {
      html({ text }) { return esc(text); },
      heading({ tokens, depth }) {
        const text = this.parser.parseInline(tokens);
        let id = slugifyHeading(text.replace(/<[^>]+>/g, ''));
        while (used.has(id)) id += '-2';
        used.add(id);
        if (depth <= 3) toc.push({ id, depth, text: text.replace(/<[^>]+>/g, '') });
        return `<h${depth} id="${id}">${text}</h${depth}>\n`;
      },
      link({ href, title, tokens }) {
        const text = this.parser.parseInline(tokens);
        const url = safeUrl(href);
        const ext = /^https?:\/\//i.test(url) && !url.startsWith('/');
        return `<a href="${esc(url)}"${title ? ` title="${esc(title)}"` : ''}${ext ? ' target="_blank" rel="noopener"' : ''}>${text}</a>`;
      },
      image({ href, title, text }) {
        const url = safeUrl(href);
        return `<img src="${esc(url)}" alt="${esc(text || '')}"${title ? ` title="${esc(title)}"` : ''} loading="lazy">`;
      },
    },
  });
  const pre = String(md || '').replace(/^!video\((\S+)\)\s*$/gm, (m0, url) => `\n\n<!--video:${encodeURIComponent(url)}-->\n\n`);
  let html = marked.parse(pre);
  html = html.replace(/(?:<p>)?&lt;!--video:([^&]+)--&gt;(?:<\/p>)?/g, (m0, u) => videoEmbed(decodeURIComponent(u)));
  return { html, toc };
}
/** Substitui {marca} e {produto} no HTML já renderizado. */
export function applyVars(html, brand) {
  return String(html || '').replace(/\{marca\}/g, esc(brand?.name || 'a empresa')).replace(/\{produto\}/g, esc(brand?.product_name || 'Convite VIP'));
}

// ---------------------------------------------------------------------------
// Leitura
export function canSee(role, minRole) { return (ROLE_RANK[role] ?? -1) >= (ROLE_RANK[minRole] ?? 0); }
export async function categories(role) {
  const rows = await q.all('SELECT * FROM help_categories ORDER BY sort_order, title');
  return rows.filter((c) => canSee(role, c.min_role));
}
export async function categoriesWithArticles(role) {
  const cats = await categories(role);
  const arts = await q.all("SELECT id, slug, title, summary, category_id, min_role, screen_key, tour_json, sort_order, views FROM help_articles WHERE status = 'publicado' ORDER BY sort_order, title");
  for (const c of cats) c.articles = arts.filter((a) => a.category_id === c.id && canSee(role, a.min_role));
  return cats;
}
export async function getArticle(slug, role, { any = false } = {}) {
  const a = await q.get('SELECT a.*, c.slug AS category_slug, c.title AS category_title FROM help_articles a LEFT JOIN help_categories c ON c.id = a.category_id WHERE a.slug = ?', slug);
  if (!a) return null;
  if (!any && (a.status !== 'publicado' || !canSee(role, a.min_role))) return null;
  if (!a.body_html) { a.body_html = renderMarkdown(a.body_md).html; }
  a.toc = renderMarkdown(a.body_md).toc;
  a.tour = a.tour_json ? safeJson(a.tour_json) : null;
  return a;
}
export async function articleForScreen(key, role) {
  if (!key) return null;
  const a = await q.get("SELECT slug FROM help_articles WHERE screen_key = ? AND status = 'publicado' ORDER BY sort_order LIMIT 1", key);
  return a ? getArticle(a.slug, role) : null;
}
export async function related(article, role, limit = 4) {
  if (!article?.category_id) return [];
  const rows = await q.all("SELECT slug, title, summary, min_role FROM help_articles WHERE category_id = ? AND id != ? AND status = 'publicado' ORDER BY sort_order LIMIT 12", article.category_id, article.id);
  return rows.filter((r) => canSee(role, r.min_role)).slice(0, limit);
}
export async function countView(id) { await q.run('UPDATE help_articles SET views = views + 1 WHERE id = ?', id); }
export function safeJson(s) { try { return JSON.parse(s); } catch { return null; } }

// ---------------------------------------------------------------------------
// Busca em memória (corpus pequeno): normalização, pesos por campo, prefixos e sinônimos do domínio.
export const SYNONYMS = {
  cupom: 'codigo', voucher: 'codigo', senha: 'codigo senha', ticket: 'convite', ingresso: 'convite', cliente: 'convidado destinatario', comprador: 'convidado', vendedor: 'responsavel', comercial: 'responsavel',
  logo: 'logotipo', logomarca: 'logotipo', imagem: 'logotipo capa arte', foto: 'capa imagem', cor: 'cores', paleta: 'cores', fonte: 'fontes kit', relatorio: 'painel exportar csv', dashboard: 'painel', indicador: 'painel',
  planilha: 'csv excel', excel: 'csv', exportacao: 'exportar', download: 'baixar exportar', link: 'endereco landing', url: 'endereco identificador', site: 'landing', pagina: 'landing tela', qr: 'qrcode arte', qrcode: 'qr arte',
  apagar: 'eliminar cancelar excluir', excluir: 'eliminar cancelar', remover: 'eliminar cancelar', deletar: 'eliminar cancelar', perdeu: 'reemitir perdido', perdido: 'reemitir', extraviado: 'reemitir',
  whatsapp: 'enviar whatsapp', zap: 'whatsapp', mandar: 'enviar', disparar: 'enviar', acompanhante: 'acompanhante convites', lugares: 'convites por codigo', vagas: 'convites por codigo', pessoas: 'convites por codigo',
  permissao: 'perfil', acesso: 'perfil login', usuario: 'usuarios', equipe: 'usuarios', funcionario: 'usuarios', administrador: 'admin', gerente: 'admin', empresa: 'empresas', marca: 'marca',
  evento: 'campanha', festa: 'campanha', jantar: 'campanha', feijoada: 'campanha', data: 'data divulgar', local: 'local divulgar', horario: 'horario divulgar', prazo: 'prazo resgate', vencimento: 'prazo',
  erro: 'mensagens erro', problema: 'mensagens erro problemas', bug: 'erro', travou: 'erro', bloqueado: 'bloqueio tentativas', lgpd: 'lgpd eliminar privacidade', privacidade: 'lgpd', ia: 'ia json quiz', chatgpt: 'ia', json: 'json ia',
  cadastrar: 'criar nova novo', cadastro: 'criar formulario', criar: 'criar nova novo', novo: 'criar', nova: 'criar', editar: 'editar alterar formulario', alterar: 'editar mudar', mudar: 'editar alterar', trocar: 'alterar trocar empresa', configurar: 'marca configurar', ver: 'consultar lista', consultar: 'lista painel', listar: 'lista', relatorios: 'painel exportar csv', numeros: 'painel indicadores', conversao: 'conversao painel', confirmados: 'convidados resgatados', confirmou: 'convidados resgatado', resgatou: 'resgatado convidado',
  ajuda: 'central ajuda', tutorial: 'tutorial passo', treinamento: 'tour tutorial', tour: 'tour', onboarding: 'tour primeiros passos', comeco: 'primeiros passos', inicio: 'primeiros passos', primeira: 'primeiros',
};
const STOP = new Set(['a', 'o', 'as', 'os', 'de', 'do', 'da', 'dos', 'das', 'e', 'em', 'um', 'uma', 'para', 'por', 'com', 'que', 'se', 'na', 'no', 'nas', 'nos', 'ao', 'aos', 'como', 'faco', 'fazer', 'posso', 'onde', 'qual', 'quais', 'eu', 'meu', 'minha', 'este', 'esta', 'isso', 'ele', 'ela', 'ser', 'esta', 'sao', 'nao', 'ja', 'mais', 'muito', 'ou', 'tem', 'ter', 'quero', 'preciso', 'consigo', 'encontro', 'vejo', 'the']);
export function normalize(s) { return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase(); }
export function tokenize(s, { expand = false } = {}) {
  const base = normalize(s).replace(/[^a-z0-9]+/g, ' ').split(' ').filter((t) => t.length > 1 && !STOP.has(t));
  if (!expand) return base;
  const out = new Set(base);
  for (const t of base) {
    const root = t.replace(/(ções|coes|ção|cao|ões|oes|mente|ando|endo|indo|ados|adas|ado|ada|ar|er|ir|s)$/, '');
    if (root.length > 3) out.add(root);
    if (SYNONYMS[t]) SYNONYMS[t].split(' ').forEach((x) => out.add(x));
  }
  return [...out];
}
let index = null;
export function invalidateIndex() { index = null; }
async function buildIndex() {
  const rows = await q.all("SELECT a.id, a.slug, a.title, a.summary, a.keywords, a.body_md, a.min_role, a.screen_key, a.tour_json, c.title AS category_title, c.slug AS category_slug FROM help_articles a LEFT JOIN help_categories c ON c.id = a.category_id WHERE a.status = 'publicado'");
  index = rows.map((r) => {
    const plain = String(r.body_md).replace(/^---[\s\S]*?---/, '').replace(/[#*_`>\[\]()!|-]/g, ' ');
    return { ...r, plain, f: { title: tokenize(r.title, { expand: true }), summary: tokenize(r.summary, { expand: true }), keywords: tokenize(r.keywords, { expand: true }), body: tokenize(plain) }, bodyNorm: normalize(plain), titleNorm: normalize(r.title) };
  });
  return index;
}
export async function search(query, role, { limit = 10 } = {}) {
  const idx = index || await buildIndex();
  const terms = tokenize(query);
  const expanded = tokenize(query, { expand: true });
  if (!terms.length) return [];
  const phrase = normalize(query).trim();
  const results = [];
  for (const a of idx) {
    if (!canSee(role, a.min_role)) continue;
    let score = 0;
    for (const t of expanded) {
      const w = terms.includes(t) ? 1 : 0.6;
      const hit = (arr, mult) => { let n = 0; for (const x of arr) { if (x === t) n += 1; else if (x.startsWith(t) && t.length >= 4) n += 0.5; } return n ? mult * w * Math.min(n, 3) : 0; };
      score += hit(a.f.title, 4) + hit(a.f.keywords, 3) + hit(a.f.summary, 2) + hit(a.f.body, 1) * 0.5;
    }
    if (phrase.length > 6 && (a.titleNorm.includes(phrase) || a.bodyNorm.includes(phrase))) score += 6;
    if (score > 0) results.push({ article: a, score, snippet: snippet(a.plain, terms) });
  }
  results.sort((x, y) => y.score - x.score);
  return results.slice(0, limit);
}
function snippet(text, terms, len = 180) {
  const norm = normalize(text);
  let pos = -1;
  for (const t of terms) { const p = norm.indexOf(t); if (p >= 0 && (pos < 0 || p < pos)) pos = p; }
  const start = Math.max(0, (pos < 0 ? 0 : pos) - 60);
  let out = text.slice(start, start + len).replace(/\s+/g, ' ').trim();
  if (start > 0) out = '…' + out;
  if (start + len < text.length) out += '…';
  return highlight(out, terms);
}
export function highlight(text, terms) {
  let html = esc(text);
  for (const t of terms) if (t.length >= 3) html = html.replace(new RegExp(`(${t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}[a-z]*)`, 'gi'), '<mark>$1</mark>');
  return html;
}
/** Parágrafo do artigo que melhor responde à pergunta (para o assistente). */
export function bestParagraph(article, query) {
  const terms = tokenize(query, { expand: true });
  const qn = normalize(query);
  const wantsReason = /\b(por que|porque|nao consigo|nao posso|nao aparece|nao funciona|erro|bloquea|restri|permit)/.test(qn);
  const wantsHow = /\b(como|onde|passo|tutorial|fazer|cadastrar|criar|gerar)\b/.test(qn);
  const blocks = String(article.body_md).split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
  const paras = [];
  for (let i = 0; i < blocks.length; i++) {
    if (/^#+\s/.test(blocks[i]) && blocks[i + 1] && !/^#+\s/.test(blocks[i + 1])) { paras.push(blocks[i].replace(/^#+\s*/, '') + '\n' + blocks[i + 1]); i++; } // título + parágrafo seguinte
    else paras.push(blocks[i].replace(/^#+\s*/, ''));
  }
  const usable = paras.filter((p) => p.length > 30 && !/^veja tamb/i.test(p));
  let best = null, bestScore = 0;
  for (const p of usable) {
    const toks = tokenize(p);
    let hits = 0;
    for (const t of terms) { const n = toks.filter((x) => x === t || (t.length >= 5 && x.startsWith(t))).length; if (n) hits += Math.min(n, 3); }
    if (!hits) continue;
    let s = hits / Math.log(4 + toks.length); // densidade: parágrafos curtos e relevantes vencem os longos
    const pn = normalize(p);
    if (wantsReason && /(restri|nao e possivel|nao pode|nao aceita|bloque|so pode|somente|apenas)/.test(pn)) s *= 1.8;
    if (wantsHow && /^\d+\.\s/m.test(p)) s *= 2.2;
    if (s > bestScore) { bestScore = s; best = p; }
  }
  return best;
}

// ---------------------------------------------------------------------------
// Cobertura
export async function coverage() {
  const arts = await q.all('SELECT slug, title, status, screen_key, updated_at, edited FROM help_articles ORDER BY sort_order');
  const byKey = {};
  for (const a of arts) if (a.screen_key) (byKey[a.screen_key] ||= []).push(a);
  const screens = SCREENS.map((s) => ({ ...s, articles: byKey[s.key] || [], ok: (byKey[s.key] || []).some((a) => a.status === 'publicado') }));
  const feedback = await q.all('SELECT article_id, SUM(CASE WHEN helpful = 1 THEN 1 ELSE 0 END) AS sim, SUM(CASE WHEN helpful = 0 THEN 1 ELSE 0 END) AS nao FROM help_feedback GROUP BY article_id');
  const unanswered = await q.all("SELECT question, COUNT(*) AS n FROM help_questions WHERE answered = 0 GROUP BY question ORDER BY n DESC LIMIT 30");
  const orphan = arts.filter((a) => a.screen_key && !SCREENS.some((s) => s.key === a.screen_key));
  const drafts = arts.filter((a) => a.status !== 'publicado');
  return { screens, missing: screens.filter((s) => !s.ok), feedback, unanswered, orphan, drafts, total: arts.length };
}
