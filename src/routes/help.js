// Central de Ajuda: leitura, busca, ajuda contextual, feedback, imagens, assistente e gerenciamento (admin).
// Montado em /admin/ajuda, depois de requireAuth/requireCsrf/requireCompany do painel.
import { Router } from 'express';
import { q, transaction } from '../db.js';
import { config } from '../config.js';
import { requireRole } from '../lib/auth.js';
import { auditAdmin } from '../lib/audit.js';
import { cleanStr, slugify, wrap } from '../lib/util.js';
import * as help from '../lib/help.js';
import { askAssistant } from '../lib/assistant.js';

export default function helpRoutes({ flash, notFound }) {
  const r = Router();
  r.use(wrap(async (req, res, next) => { await help.importFactory(); res.locals.helpSection = true; next(); }));

  // Leitura ------------------------------------------------------------------
  r.get('/', wrap(async (req, res) => {
    const cats = await help.categoriesWithArticles(req.user.role);
    const popular = (await q.all("SELECT slug, title, summary, min_role, views FROM help_articles WHERE status = 'publicado' AND views > 0 ORDER BY views DESC LIMIT 6")).filter((a) => help.canSee(req.user.role, a.min_role));
    const tours = cats.flatMap((c) => c.articles).filter((a) => a.tour_json);
    res.render('help/home', { title: 'Central de Ajuda', cats, popular, tours, aiEnabled: !!config.anthropicApiKey });
  }));
  r.get('/busca', wrap(async (req, res) => {
    const qs = cleanStr(req.query.q, 200);
    const results = qs ? await help.search(qs, req.user.role, { limit: 20 }) : [];
    res.render('help/search', { title: 'Busca na ajuda', qs, results });
  }));
  r.get('/categoria/:slug', wrap(async (req, res) => {
    const cats = await help.categoriesWithArticles(req.user.role);
    const cat = cats.find((c) => c.slug === req.params.slug);
    if (!cat) return notFound(res, 'Categoria');
    res.render('help/category', { title: cat.title, cat, cats });
  }));
  r.get('/artigo/:slug', wrap(async (req, res) => {
    const a = await help.getArticle(req.params.slug, req.user.role, { any: req.user.role === 'admin' });
    if (!a) return notFound(res, 'Artigo');
    await help.countView(a.id);
    const rel = await help.related(a, req.user.role);
    res.render('help/article', { title: a.title, a, rel, html: help.applyVars(a.body_html, res.locals.brand), screenPath: a.screen_key ? help.SCREEN_PATH[a.screen_key] : null });
  }));
  r.post('/artigo/:slug/feedback', wrap(async (req, res) => {
    const a = await q.get('SELECT id FROM help_articles WHERE slug = ?', req.params.slug);
    if (!a) return notFound(res, 'Artigo');
    await q.run('INSERT INTO help_feedback (article_id, helpful, comment, user_id) VALUES (?,?,?,?)', a.id, req.body.helpful === '1' ? 1 : 0, cleanStr(req.body.comment, 500) || null, req.user.id);
    flash(req, res, 'ok', 'Obrigado pelo retorno.');
    res.redirect(`/admin/ajuda/artigo/${req.params.slug}`);
  }));

  // APIs usadas pela interface (painel contextual, tours, assistente) ---------------
  r.get('/api/tela/:key', wrap(async (req, res) => {
    const a = await help.articleForScreen(req.params.key, req.user.role);
    if (!a) return res.json({ found: false, key: req.params.key, searchUrl: `/admin/ajuda/busca?q=${encodeURIComponent(help.SCREEN_LABEL[req.params.key] || req.params.key)}` });
    res.json({ found: true, slug: a.slug, title: a.title, summary: a.summary, html: help.applyVars(a.body_html, res.locals.brand), url: `/admin/ajuda/artigo/${a.slug}`, tour: a.tour, screenPath: help.SCREEN_PATH[a.screen_key] || null });
  }));
  r.get('/api/tour/:slug', wrap(async (req, res) => {
    const a = await help.getArticle(req.params.slug, req.user.role);
    if (!a || !a.tour) return res.status(404).json({ error: 'Tour não encontrado.' });
    res.json({ slug: a.slug, title: a.title, tour: a.tour });
  }));
  r.get('/api/busca', wrap(async (req, res) => {
    const results = await help.search(cleanStr(req.query.q, 200), req.user.role, { limit: 6 });
    res.json(results.map((x) => ({ slug: x.article.slug, title: x.article.title, category: x.article.category_title, url: `/admin/ajuda/artigo/${x.article.slug}` })));
  }));
  r.get('/assistente', (req, res) => res.render('help/assistant', { title: 'Assistente', aiEnabled: !!config.anthropicApiKey }));
  r.post('/assistente', wrap(async (req, res) => {
    const question = cleanStr(req.body.q, 500);
    if (!question) return res.status(400).json({ error: 'Escreva uma pergunta.' });
    let history = [];
    try { history = JSON.parse(req.body.history || '[]').slice(-6); } catch { history = []; }
    const answer = await askAssistant({ question, history, role: req.user.role, brand: res.locals.brand });
    await q.run('INSERT INTO help_questions (question, answered, article_slug, mode) VALUES (?,?,?,?)', question, answer.found ? 1 : 0, answer.articles[0]?.slug || null, answer.mode);
    res.json(answer);
  }));
  r.get('/arquivo/:id', wrap(async (req, res) => {
    const f = await q.get('SELECT mime, data FROM help_assets WHERE id = ?', Number(req.params.id) || 0);
    if (!f) return res.status(404).end();
    const b64 = String(f.data).replace(/^data:[^;]+;base64,/, '');
    res.set('Content-Type', f.mime).set('Cache-Control', 'private, max-age=86400').send(Buffer.from(b64, 'base64'));
  }));

  // Gerenciamento (admin) ----------------------------------------------------
  const admin = requireRole('admin');
  const ARTICLE_FIELDS = (b, existing = {}) => {
    const v = {
      title: cleanStr(b.title, 160), slug: slugify(b.slug || b.title).slice(0, 100), summary: cleanStr(b.summary, 400), category_id: b.category_id ? Number(b.category_id) : null,
      min_role: help.ROLES.includes(b.min_role) ? b.min_role : 'leitura', status: b.status === 'rascunho' ? 'rascunho' : 'publicado', screen_key: help.SCREENS.some((s) => s.key === b.screen_key) ? b.screen_key : null,
      keywords: cleanStr(b.keywords, 500), sort_order: Number.isInteger(Number(b.sort_order)) ? Number(b.sort_order) : 100, body_md: String(b.body_md || '').replace(/\r\n/g, '\n').slice(0, 200000), tour_json: null,
    };
    const errors = {};
    if (v.title.length < 3) errors.title = 'Informe o título.';
    if (!v.body_md.trim()) errors.body_md = 'Escreva o conteúdo.';
    if (b.tour_json && String(b.tour_json).trim()) {
      const t = help.safeJson(b.tour_json);
      if (!t || !Array.isArray(t.steps) || !t.steps.every((s) => s && s.selector && s.text)) errors.tour_json = 'JSON do tour inválido: use {"page": "/admin/...", "steps": [{"selector": "...", "title": "...", "text": "..."}]}.';
      else v.tour_json = JSON.stringify({ page: cleanStr(t.page, 200), steps: t.steps.map((s) => ({ selector: cleanStr(s.selector, 200), title: cleanStr(s.title, 120), text: cleanStr(s.text, 600) })) });
    }
    return { v, errors };
  };
  r.get('/gerenciar', admin, wrap(async (req, res) => {
    const cats = await q.all('SELECT * FROM help_categories ORDER BY sort_order, title');
    const arts = await q.all('SELECT a.*, (SELECT COUNT(*) FROM help_feedback f WHERE f.article_id = a.id AND f.helpful = 0) AS nao FROM help_articles a ORDER BY a.sort_order, a.title');
    const cov = await help.coverage();
    res.render('help/manage', { title: 'Gerenciar a Central de Ajuda', cats, arts, cov });
  }));
  r.get('/gerenciar/cobertura', admin, wrap(async (req, res) => res.render('help/coverage', { title: 'Cobertura da documentação', cov: await help.coverage(), SCREEN_PATH: help.SCREEN_PATH })));
  r.post('/gerenciar/reimportar', admin, wrap(async (req, res) => {
    await help.importFactory({ force: true });
    await auditAdmin(req, 'ajuda.reimportada', 'help', null, {});
    flash(req, res, 'ok', 'Artigos de fábrica ausentes importados e não editados atualizados.');
    res.redirect('/admin/ajuda/gerenciar');
  }));
  r.get('/gerenciar/novo', admin, wrap(async (req, res) => {
    res.render('help/manage-form', { title: 'Novo artigo', a: { min_role: 'leitura', status: 'rascunho', sort_order: 100, body_md: '' }, errors: {}, cats: await q.all('SELECT * FROM help_categories ORDER BY sort_order, title'), SCREENS: help.SCREENS, versions: [] });
  }));
  r.post('/gerenciar/novo', admin, wrap(async (req, res) => {
    const { v, errors } = ARTICLE_FIELDS(req.body);
    if (!errors.slug && await q.get('SELECT 1 AS x FROM help_articles WHERE slug = ?', v.slug)) errors.slug = 'Já existe um artigo com este identificador.';
    if (Object.keys(errors).length) return res.status(422).render('help/manage-form', { title: 'Novo artigo', a: { ...req.body }, errors, cats: await q.all('SELECT * FROM help_categories ORDER BY sort_order, title'), SCREENS: help.SCREENS, versions: [] });
    const rr = await q.run(`INSERT INTO help_articles (slug, title, summary, category_id, body_md, body_html, min_role, status, screen_key, keywords, tour_json, sort_order, edited, version, updated_by) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,1,1,?)`,
      v.slug, v.title, v.summary, v.category_id, v.body_md, help.renderMarkdown(v.body_md).html, v.min_role, v.status, v.screen_key, v.keywords, v.tour_json, v.sort_order, req.user.id);
    help.invalidateIndex();
    await auditAdmin(req, 'ajuda.artigo_criado', 'help_article', Number(rr.lastInsertRowid), { slug: v.slug });
    flash(req, res, 'ok', 'Artigo criado.');
    res.redirect(`/admin/ajuda/gerenciar/${Number(rr.lastInsertRowid)}`);
  }));
  r.get('/gerenciar/:id(\\d+)', admin, wrap(async (req, res) => {
    const a = await q.get('SELECT * FROM help_articles WHERE id = ?', Number(req.params.id) || 0);
    if (!a) return notFound(res, 'Artigo');
    const versions = await q.all('SELECT id, version, title, updated_by_label, created_at FROM help_article_versions WHERE article_id = ? ORDER BY version DESC LIMIT 30', a.id);
    res.render('help/manage-form', { title: `Editar: ${a.title}`, a, errors: {}, cats: await q.all('SELECT * FROM help_categories ORDER BY sort_order, title'), SCREENS: help.SCREENS, versions, hasFactory: !!help.factoryArticle(a.slug) });
  }));
  r.post('/gerenciar/:id(\\d+)', admin, wrap(async (req, res) => {
    const a = await q.get('SELECT * FROM help_articles WHERE id = ?', Number(req.params.id) || 0);
    if (!a) return notFound(res, 'Artigo');
    const { v, errors } = ARTICLE_FIELDS(req.body, a);
    if (await q.get('SELECT 1 AS x FROM help_articles WHERE slug = ? AND id != ?', v.slug, a.id)) errors.slug = 'Já existe um artigo com este identificador.';
    if (Object.keys(errors).length) return res.status(422).render('help/manage-form', { title: `Editar: ${a.title}`, a: { ...a, ...req.body }, errors, cats: await q.all('SELECT * FROM help_categories ORDER BY sort_order, title'), SCREENS: help.SCREENS, versions: [], hasFactory: !!help.factoryArticle(a.slug) });
    await transaction(async () => {
      await q.run('INSERT INTO help_article_versions (article_id, version, title, body_md, tour_json, updated_by, updated_by_label) VALUES (?,?,?,?,?,?,?)', a.id, a.version, a.title, a.body_md, a.tour_json, req.user.id, req.user.email);
      await q.run(`UPDATE help_articles SET slug=?, title=?, summary=?, category_id=?, body_md=?, body_html=?, min_role=?, status=?, screen_key=?, keywords=?, tour_json=?, sort_order=?, edited=1, version=version+1, updated_by=?, updated_at=datetime('now') WHERE id=?`,
        v.slug, v.title, v.summary, v.category_id, v.body_md, help.renderMarkdown(v.body_md).html, v.min_role, v.status, v.screen_key, v.keywords, v.tour_json, v.sort_order, req.user.id, a.id);
    });
    help.invalidateIndex();
    await auditAdmin(req, 'ajuda.artigo_editado', 'help_article', a.id, { slug: v.slug, status: v.status });
    flash(req, res, 'ok', 'Artigo salvo.');
    res.redirect(`/admin/ajuda/gerenciar/${a.id}`);
  }));
  r.post('/gerenciar/:id(\\d+)/excluir', admin, wrap(async (req, res) => {
    const a = await q.get('SELECT id, slug FROM help_articles WHERE id = ?', Number(req.params.id) || 0);
    if (!a) return notFound(res, 'Artigo');
    await q.run('DELETE FROM help_articles WHERE id = ?', a.id);
    help.invalidateIndex();
    await auditAdmin(req, 'ajuda.artigo_excluido', 'help_article', a.id, { slug: a.slug });
    flash(req, res, 'ok', 'Artigo excluído. Se era de fábrica, "Reimportar" o traz de volta.');
    res.redirect('/admin/ajuda/gerenciar');
  }));
  r.post('/gerenciar/:id(\\d+)/fabrica', admin, wrap(async (req, res) => {
    const a = await q.get('SELECT * FROM help_articles WHERE id = ?', Number(req.params.id) || 0);
    const f = a && help.factoryArticle(a.slug);
    if (!a || !f) return notFound(res, 'Versão de fábrica');
    await transaction(async () => {
      await q.run('INSERT INTO help_article_versions (article_id, version, title, body_md, tour_json, updated_by, updated_by_label) VALUES (?,?,?,?,?,?,?)', a.id, a.version, a.title, a.body_md, a.tour_json, req.user.id, req.user.email);
      await q.run(`UPDATE help_articles SET title=?, summary=?, body_md=?, body_html=?, min_role=?, screen_key=?, keywords=?, tour_json=?, sort_order=?, factory_hash=?, edited=0, version=version+1, updated_by=?, updated_at=datetime('now') WHERE id=?`,
        f.title, f.summary, f.body_md, help.renderMarkdown(f.body_md).html, f.min_role, f.screen_key, f.keywords, f.tour_json, f.sort_order, f.factory_hash, req.user.id, a.id);
    });
    help.invalidateIndex();
    await auditAdmin(req, 'ajuda.artigo_restaurado_fabrica', 'help_article', a.id, { slug: a.slug });
    flash(req, res, 'ok', 'Versão de fábrica restaurada.');
    res.redirect(`/admin/ajuda/gerenciar/${a.id}`);
  }));
  r.get('/gerenciar/:id(\\d+)/versoes/:v', admin, wrap(async (req, res) => {
    const ver = await q.get('SELECT v.*, a.slug FROM help_article_versions v JOIN help_articles a ON a.id = v.article_id WHERE v.article_id = ? AND v.version = ?', Number(req.params.id) || 0, Number(req.params.v) || 0);
    if (!ver) return notFound(res, 'Versão');
    res.render('help/version', { title: `Versão ${ver.version}: ${ver.title}`, ver, html: help.applyVars(help.renderMarkdown(ver.body_md).html, res.locals.brand) });
  }));
  r.post('/gerenciar/:id(\\d+)/versoes/:v/restaurar', admin, wrap(async (req, res) => {
    const a = await q.get('SELECT * FROM help_articles WHERE id = ?', Number(req.params.id) || 0);
    const ver = a && await q.get('SELECT * FROM help_article_versions WHERE article_id = ? AND version = ?', a.id, Number(req.params.v) || 0);
    if (!ver) return notFound(res, 'Versão');
    await transaction(async () => {
      await q.run('INSERT INTO help_article_versions (article_id, version, title, body_md, tour_json, updated_by, updated_by_label) VALUES (?,?,?,?,?,?,?)', a.id, a.version, a.title, a.body_md, a.tour_json, req.user.id, req.user.email);
      await q.run(`UPDATE help_articles SET title=?, body_md=?, body_html=?, tour_json=?, edited=1, version=version+1, updated_by=?, updated_at=datetime('now') WHERE id=?`, ver.title, ver.body_md, help.renderMarkdown(ver.body_md).html, ver.tour_json, req.user.id, a.id);
    });
    help.invalidateIndex();
    await auditAdmin(req, 'ajuda.versao_restaurada', 'help_article', a.id, { version: ver.version });
    flash(req, res, 'ok', `Versão ${ver.version} restaurada.`);
    res.redirect(`/admin/ajuda/gerenciar/${a.id}`);
  }));
  r.post('/gerenciar/imagem', admin, wrap(async (req, res) => {
    const data = String(req.body.data || '');
    const m = /^data:(image\/(png|jpeg|webp|gif|svg\+xml));base64,([A-Za-z0-9+/=]+)$/.exec(data);
    if (!m) return res.status(400).json({ error: 'Envie PNG, JPEG, WebP, GIF ou SVG.' });
    const size = Buffer.from(m[3], 'base64').length;
    if (size > 400 * 1024) return res.status(400).json({ error: 'Imagem acima de 400 KB. Reduza antes de enviar.' });
    const rr = await q.run('INSERT INTO help_assets (name, mime, data, size, uploaded_by) VALUES (?,?,?,?,?)', cleanStr(req.body.name, 160) || 'imagem', m[1], data, size, req.user.id);
    res.json({ ok: true, url: `/admin/ajuda/arquivo/${Number(rr.lastInsertRowid)}`, markdown: `![${cleanStr(req.body.name, 80) || 'imagem'}](/admin/ajuda/arquivo/${Number(rr.lastInsertRowid)})` });
  }));
  r.get('/gerenciar/categorias', admin, wrap(async (req, res) => {
    const cats = await q.all('SELECT c.*, (SELECT COUNT(*) FROM help_articles a WHERE a.category_id = c.id) AS n FROM help_categories c ORDER BY c.sort_order, c.title');
    res.render('help/categories', { title: 'Categorias da ajuda', cats, error: null });
  }));
  r.post('/gerenciar/categorias', admin, wrap(async (req, res) => {
    const title = cleanStr(req.body.title, 120);
    if (title.length < 2) { flash(req, res, 'erro', 'Informe o nome da categoria.'); return res.redirect('/admin/ajuda/gerenciar/categorias'); }
    let slug = slugify(req.body.slug || title).slice(0, 80);
    if (await q.get('SELECT 1 AS x FROM help_categories WHERE slug = ?', slug)) slug = `${slug}-${Date.now().toString(36)}`;
    await q.run('INSERT INTO help_categories (slug, title, description, parent_id, sort_order, min_role) VALUES (?,?,?,?,?,?)', slug, title, cleanStr(req.body.description, 300) || null, req.body.parent_id ? Number(req.body.parent_id) : null, Number(req.body.sort_order) || 100, help.ROLES.includes(req.body.min_role) ? req.body.min_role : 'leitura');
    await auditAdmin(req, 'ajuda.categoria_criada', 'help_category', null, { slug });
    flash(req, res, 'ok', 'Categoria criada.');
    res.redirect('/admin/ajuda/gerenciar/categorias');
  }));
  r.post('/gerenciar/categorias/:id(\\d+)', admin, wrap(async (req, res) => {
    const c = await q.get('SELECT * FROM help_categories WHERE id = ?', Number(req.params.id) || 0);
    if (!c) return notFound(res, 'Categoria');
    if (req.body.action === 'delete') {
      await q.run('UPDATE help_articles SET category_id = NULL WHERE category_id = ?', c.id);
      await q.run('UPDATE help_categories SET parent_id = NULL WHERE parent_id = ?', c.id);
      await q.run('DELETE FROM help_categories WHERE id = ?', c.id);
      flash(req, res, 'ok', 'Categoria removida; os artigos ficaram sem categoria.');
    } else {
      const title = cleanStr(req.body.title, 120) || c.title;
      await q.run('UPDATE help_categories SET title=?, description=?, parent_id=?, sort_order=?, min_role=? WHERE id=?', title, cleanStr(req.body.description, 300) || null, req.body.parent_id && Number(req.body.parent_id) !== c.id ? Number(req.body.parent_id) : null, Number(req.body.sort_order) || 100, help.ROLES.includes(req.body.min_role) ? req.body.min_role : c.min_role, c.id);
      flash(req, res, 'ok', 'Categoria atualizada.');
    }
    help.invalidateIndex();
    await auditAdmin(req, 'ajuda.categoria_editada', 'help_category', c.id, { action: req.body.action || 'update' });
    res.redirect('/admin/ajuda/gerenciar/categorias');
  }));
  return r;
}
