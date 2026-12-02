import express from 'express';
import path from 'node:path';
import { config, ROOT } from './config.js';
import { initDb, closeDb } from './db.js';
import { loadUser, purgeExpiredSessions } from './lib/auth.js';
import { getBrand, DEFAULT_BRAND, brandCss, placeholderLogo } from './lib/brand.js';
import { defaultCompany } from './lib/companies.js';
import { purge as purgeRate } from './lib/ratelimit.js';
import * as util from './lib/util.js';
import publicRoutes from './routes/public.js';
import adminRoutes from './routes/admin.js';

const app = express();

// Banco inicializado sob demanda (serverless): se a conexão falhar, as rotas respondem 503
// com a causa, em vez de a função morrer na carga do módulo.
let dbError = null;
async function ensureDb() {
  if (config.errors.length) { dbError = new Error(config.errors.join(' ')); return; }
  try { await initDb(); dbError = null; } catch (e) { dbError = e; throw e; }
}
const dbReady = ensureDb().catch(() => {});
app.disable('x-powered-by');
if (config.trustProxy) app.set('trust proxy', 1);
app.set('view engine', 'ejs');
app.set('views', path.join(ROOT, 'src', 'views'));
app.locals.config = config;
app.locals.util = util;

// Cabeçalhos de segurança -----------------------------------------------------
app.use((req, res, next) => {
  res.set('X-Content-Type-Options', 'nosniff');
  res.set('X-Frame-Options', 'DENY');
  res.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  res.set('Content-Security-Policy', "default-src 'self'; img-src 'self' data: https:; media-src 'self' https:; frame-src https://www.youtube-nocookie.com https://player.vimeo.com; style-src 'self' 'unsafe-inline'; script-src 'self'; font-src 'self'; form-action 'self'; frame-ancestors 'none'; base-uri 'self'");
  if (config.isProd) res.set('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  next();
});

// Cookies (parser mínimo, sem dependências) -----------------------------------
app.use((req, res, next) => {
  req.cookies = {};
  const h = req.headers.cookie;
  if (h) for (const part of h.split(';')) {
    const i = part.indexOf('=');
    if (i > 0) req.cookies[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
  }
  next();
});

app.use(express.urlencoded({ extended: false, limit: '1mb' }));
app.use(express.json({ limit: '64kb' }));
app.use(express.static(path.join(ROOT, 'public'), { maxAge: config.isProd ? '7d' : 0, etag: true }));

app.use(util.wrap(async (req, res, next) => {
  await dbReady;
  if (dbError) { try { await ensureDb(); } catch {} }
  if (dbError) {
    const detail = String(dbError.message || dbError).replace(/postgres(ql)?:\/\/[^\s]+/g, '[DATABASE_URL]');
    if (req.path === '/saude') return res.status(503).json({ ok: false, db: config.db.driver, error: detail });
    return res.status(503).type('text/plain').send(`Serviço temporariamente indisponível: configuração ou banco de dados.\n${config.isProd ? 'Verifique as variáveis de ambiente e consulte /saude.' : detail}`);
  }
  next();
}));
app.use(loadUser);
app.use(util.wrap(async (req, res, next) => {
  // Marca da empresa ativa (painel) ou da empresa padrão (público); rotas públicas de campanha sobrescrevem.
  const dc = req.companyId ? null : await defaultCompany();
  res.locals.brand = await getBrand(req.companyId || dc?.id || null);
  next();
}));
// Manutenção oportunista (compatível com serverless): a cada ~200 requisições,
// remove sessões expiradas e eventos de rate limit antigos.
let tick = 0;
app.use((req, res, next) => {
  if (++tick % 200 === 0) Promise.all([purgeExpiredSessions(), purgeRate()]).catch((e) => console.error(e));
  next();
});
app.use('/', publicRoutes);
app.use('/admin', adminRoutes);

// 404 / 500 --------------------------------------------------------------------
app.use(util.wrap(async (req, res) => {
  if (req.path.startsWith('/admin')) return res.status(404).render('admin/error', { title: 'Página não encontrada', message: 'O endereço solicitado não existe.' });
  res.status(404).render('public/message', { title: 'Página não encontrada', kind: 'erro', heading: 'Página não encontrada', text: 'O endereço que você acessou não existe. Verifique o link do seu convite.', campaign: await util.defaultCampaign() });
}));
app.use((err, req, res, _next) => {
  console.error(err);
  if (res.headersSent) return;
  if (!res.locals.brand) res.locals.brand = { ...DEFAULT_BRAND, logo: placeholderLogo(DEFAULT_BRAND.name), css: brandCss(DEFAULT_BRAND), text: (x) => x };
  if (req.path.startsWith('/admin')) return res.status(500).render('admin/error', { title: 'Erro interno', message: config.isProd ? 'Ocorreu um erro inesperado.' : String(err.message) });
  res.status(500).render('public/message', { title: 'Erro', kind: 'erro', heading: 'Algo não saiu como esperado', text: 'Tente novamente em instantes. Se o problema persistir, fale com quem lhe enviou o convite.', campaign: null });
});


if (process.env.NODE_TEST !== '1' && !process.env.VERCEL) {
  app.listen(config.port, config.host, () => {
    console.log(`${config.brand.productName} — ${config.env} — http://${config.host}:${config.port}  (banco: ${config.db.driver === 'postgres' ? 'PostgreSQL' : config.db.sqlitePath})`);
  });
}

const shutdown = () => { closeDb().finally(() => process.exit(0)); };
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

export default app;
