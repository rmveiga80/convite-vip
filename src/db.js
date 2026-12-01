// Camada de dados assíncrona.
//   produção : PostgreSQL (Supabase) via `pg`, escolhido quando DATABASE_URL existe
//   dev/teste: SQLite local via node:sqlite (Node 22.13+), sem servidor
// As consultas são escritas uma vez, no dialeto SQLite, com placeholders "?".
// O driver Postgres traduz o pouco que difere. Transações usam AsyncLocalStorage
// para que q.* dentro de transaction() use a mesma conexão.
import fs from 'node:fs';
import path from 'node:path';
import { AsyncLocalStorage } from 'node:async_hooks';
import { config } from './config.js';

export const driver = config.db.driver;
const als = new AsyncLocalStorage();

export const now = () => new Date().toISOString().replace('T', ' ').slice(0, 19);

/** Funções SQL que diferem entre os bancos. */
export const dialect = {
  groupConcat: (col, sep) => (driver === 'postgres' ? `STRING_AGG(${col}, '${sep}')` : `GROUP_CONCAT(${col}, '${sep}')`),
  dateOnly: (col) => (driver === 'postgres' ? `substr(${col}::text,1,10)` : `substr(${col},1,10)`),
};

/** Tradução SQLite → PostgreSQL: placeholders, data/hora atual e LIKE sem distinção de maiúsculas. */
export function translate(sql) {
  if (driver !== 'postgres') return sql;
  let i = 0;
  return sql
    .replace(/datetime\('now'\)/g, "(now() at time zone 'utc')")
    .replace(/\bLIKE \?/g, 'ILIKE ?')
    .replace(/\?/g, () => `$${++i}`);
}

// ---------------------------------------------------------------------------
// Esquema: um único modelo, materializado nos dois dialetos. Horários sempre em UTC.
const TABLES = {
  companies: {
    cols: `slug VARCHAR(80) NOT NULL UNIQUE,
  name VARCHAR(120) NOT NULL,
  is_default INTEGER NOT NULL DEFAULT 0,
  active INTEGER NOT NULL DEFAULT 1,
  created_at {TS} NOT NULL DEFAULT {NOW}`,
  },
  company_settings: {
    pk: 'company_id INTEGER NOT NULL REFERENCES companies(id) ON DELETE CASCADE',
    cols: `key VARCHAR(60) NOT NULL,
  value TEXT NULL,
  updated_at {TS} NOT NULL DEFAULT {NOW},
  PRIMARY KEY (company_id, key)`,
  },
  admin_users: {
    cols: `name VARCHAR(120) NOT NULL,
  email VARCHAR(160) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  role VARCHAR(20) NOT NULL DEFAULT 'operador' CHECK (role IN ('admin','operador','leitura')),
  company_id INTEGER NULL,
  active INTEGER NOT NULL DEFAULT 1,
  created_at {TS} NOT NULL DEFAULT {NOW},
  last_login_at {TS} NULL`,
    after: { postgres: 'CREATE UNIQUE INDEX IF NOT EXISTS uq_admin_users_email ON admin_users (lower(email))', sqlite: 'CREATE UNIQUE INDEX IF NOT EXISTS uq_admin_users_email ON admin_users (email COLLATE NOCASE)' },
  },
  sessions: {
    pk: 'id VARCHAR(64) PRIMARY KEY',
    cols: `user_id INTEGER NOT NULL REFERENCES admin_users(id) ON DELETE CASCADE,
  company_id INTEGER NULL,
  csrf VARCHAR(64) NOT NULL,
  ip VARCHAR(64) NULL,
  user_agent VARCHAR(300) NULL,
  created_at {TS} NOT NULL DEFAULT {NOW},
  expires_at {TS} NOT NULL`,
  },
  campaigns: {
    cols: `company_id INTEGER NULL,
  slug VARCHAR(80) NOT NULL UNIQUE,
  name VARCHAR(120) NOT NULL,
  description TEXT NULL,
  headline VARCHAR(160) NULL,
  message TEXT NULL,
  gift_text VARCHAR(300) NULL,
  theme VARCHAR(30) NOT NULL DEFAULT 'carioca',
  cover_image VARCHAR(300) NULL,
  event_date VARCHAR(10) NULL,
  event_time VARCHAR(5) NULL,
  event_location VARCHAR(300) NULL,
  reveal_details INTEGER NOT NULL DEFAULT 0,
  seats_per_code INTEGER NOT NULL DEFAULT 2,
  total_invites INTEGER NULL,
  redeem_deadline {TS} NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'rascunho' CHECK (status IN ('rascunho','ativa','encerrada','arquivada')),
  is_default INTEGER NOT NULL DEFAULT 0,
  created_at {TS} NOT NULL DEFAULT {NOW},
  updated_at {TS} NOT NULL DEFAULT {NOW}`,
  },
  batches: {
    cols: `campaign_id INTEGER NOT NULL REFERENCES campaigns(id),
  name VARCHAR(120) NOT NULL,
  description VARCHAR(500) NULL,
  quantity INTEGER NOT NULL,
  created_by INTEGER NULL REFERENCES admin_users(id),
  created_at {TS} NOT NULL DEFAULT {NOW}`,
  },
  codes: {
    cols: `campaign_id INTEGER NOT NULL REFERENCES campaigns(id),
  batch_id INTEGER NULL REFERENCES batches(id),
  code_hash CHAR(64) NOT NULL UNIQUE,
  code_enc VARCHAR(255) NOT NULL,
  code_hint VARCHAR(20) NOT NULL,
  seats INTEGER NOT NULL DEFAULT 2,
  recipient_name VARCHAR(200) NULL,
  company VARCHAR(200) NULL,
  sales_rep VARCHAR(200) NULL,
  sent_at {TS} NULL,
  notes TEXT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'disponivel' CHECK (status IN ('disponivel','enviado','resgatado','cancelado','reemitido')),
  redeemed_at {TS} NULL,
  cancelled_at {TS} NULL,
  cancel_reason VARCHAR(500) NULL,
  replaces_id INTEGER NULL REFERENCES codes(id),
  replaced_by_id INTEGER NULL REFERENCES codes(id),
  created_by INTEGER NULL REFERENCES admin_users(id),
  created_at {TS} NOT NULL DEFAULT {NOW},
  updated_at {TS} NOT NULL DEFAULT {NOW}`,
    indexes: ['idx_codes_campaign ON codes(campaign_id, status)', 'idx_codes_batch ON codes(batch_id)', 'idx_codes_company ON codes(company)', 'idx_codes_rep ON codes(sales_rep)'],
  },
  guests: {
    cols: `code_id INTEGER NOT NULL UNIQUE REFERENCES codes(id),
  campaign_id INTEGER NOT NULL REFERENCES campaigns(id),
  full_name VARCHAR(120) NOT NULL,
  email VARCHAR(160) NOT NULL,
  phone VARCHAR(30) NOT NULL,
  consent_at {TS} NOT NULL,
  consent_version VARCHAR(40) NOT NULL,
  consent_ip VARCHAR(64) NULL,
  user_agent VARCHAR(300) NULL,
  created_at {TS} NOT NULL DEFAULT {NOW}`,
    indexes: ['idx_guests_campaign ON guests(campaign_id)'],
  },
  companions: {
    cols: `guest_id INTEGER NOT NULL REFERENCES guests(id) ON DELETE CASCADE,
  full_name VARCHAR(120) NOT NULL,
  created_at {TS} NOT NULL DEFAULT {NOW}`,
  },
  audit_log: {
    cols: `company_id INTEGER NULL,
  actor_type VARCHAR(20) NOT NULL CHECK (actor_type IN ('admin','publico','sistema')),
  actor_id INTEGER NULL,
  actor_label VARCHAR(160) NULL,
  action VARCHAR(80) NOT NULL,
  entity VARCHAR(40) NULL,
  entity_id INTEGER NULL,
  details TEXT NULL,
  ip VARCHAR(64) NULL,
  created_at {TS} NOT NULL DEFAULT {NOW}`,
    indexes: ['idx_audit_entity ON audit_log(entity, entity_id)', 'idx_audit_created ON audit_log(created_at)'],
  },
  // Central de Ajuda (Wiki global, não por empresa) ----------------------------
  help_categories: {
    cols: `slug VARCHAR(80) NOT NULL UNIQUE,
  title VARCHAR(120) NOT NULL,
  description VARCHAR(300) NULL,
  parent_id INTEGER NULL,
  sort_order INTEGER NOT NULL DEFAULT 100,
  min_role VARCHAR(20) NOT NULL DEFAULT 'leitura',
  created_at {TS} NOT NULL DEFAULT {NOW}`,
  },
  help_articles: {
    cols: `slug VARCHAR(100) NOT NULL UNIQUE,
  title VARCHAR(160) NOT NULL,
  summary VARCHAR(400) NULL,
  category_id INTEGER NULL,
  body_md TEXT NOT NULL,
  body_html TEXT NULL,
  min_role VARCHAR(20) NOT NULL DEFAULT 'leitura',
  status VARCHAR(20) NOT NULL DEFAULT 'publicado' CHECK (status IN ('rascunho','publicado')),
  screen_key VARCHAR(80) NULL,
  keywords VARCHAR(500) NULL,
  tour_json TEXT NULL,
  sort_order INTEGER NOT NULL DEFAULT 100,
  factory_hash VARCHAR(64) NULL,
  edited INTEGER NOT NULL DEFAULT 0,
  version INTEGER NOT NULL DEFAULT 1,
  views INTEGER NOT NULL DEFAULT 0,
  updated_by INTEGER NULL,
  created_at {TS} NOT NULL DEFAULT {NOW},
  updated_at {TS} NOT NULL DEFAULT {NOW}`,
    indexes: ['idx_help_articles_cat ON help_articles(category_id, sort_order)', 'idx_help_articles_screen ON help_articles(screen_key)'],
  },
  help_article_versions: {
    cols: `article_id INTEGER NOT NULL REFERENCES help_articles(id) ON DELETE CASCADE,
  version INTEGER NOT NULL,
  title VARCHAR(160) NOT NULL,
  body_md TEXT NOT NULL,
  tour_json TEXT NULL,
  updated_by INTEGER NULL,
  updated_by_label VARCHAR(160) NULL,
  created_at {TS} NOT NULL DEFAULT {NOW}`,
    indexes: ['idx_help_versions ON help_article_versions(article_id, version)'],
  },
  help_feedback: {
    cols: `article_id INTEGER NOT NULL REFERENCES help_articles(id) ON DELETE CASCADE,
  helpful INTEGER NOT NULL,
  comment VARCHAR(500) NULL,
  user_id INTEGER NULL,
  created_at {TS} NOT NULL DEFAULT {NOW}`,
  },
  help_assets: {
    cols: `name VARCHAR(160) NOT NULL,
  mime VARCHAR(60) NOT NULL,
  data TEXT NOT NULL,
  size INTEGER NOT NULL,
  uploaded_by INTEGER NULL,
  created_at {TS} NOT NULL DEFAULT {NOW}`,
  },
  help_questions: {
    cols: `question VARCHAR(500) NOT NULL,
  answered INTEGER NOT NULL DEFAULT 0,
  article_slug VARCHAR(100) NULL,
  mode VARCHAR(10) NOT NULL DEFAULT 'wiki',
  created_at {TS} NOT NULL DEFAULT {NOW}`,
  },
  rate_events: {
    cols: `bucket VARCHAR(40) NOT NULL,
  key VARCHAR(80) NOT NULL,
  created_at BIGINT NOT NULL`,
    indexes: ['idx_rate ON rate_events(bucket, key, created_at)'],
  },
};

function schemaFor(d) {
  const TS = d === 'postgres' ? 'TIMESTAMP' : 'TEXT';
  const NOW = d === 'postgres' ? "(now() at time zone 'utc')" : "(datetime('now'))";
  const PK = d === 'postgres' ? 'id SERIAL PRIMARY KEY' : 'id INTEGER PRIMARY KEY AUTOINCREMENT';
  const out = [];
  for (const [name, t] of Object.entries(TABLES)) {
    out.push(`CREATE TABLE IF NOT EXISTS ${name} (\n  ${t.pk || PK},\n  ${t.cols.replace(/\{TS\}/g, TS).replace(/\{NOW\}/g, NOW)}\n)`);
    for (const ix of t.indexes || []) out.push(`CREATE INDEX IF NOT EXISTS ${ix}`);
    if (t.after?.[d]) out.push(t.after[d]);
  }
  return out;
}

// Colunas adicionadas depois da primeira versão: criadas se faltarem (bancos já existentes).
const MIGRATIONS = [
  { table: 'campaigns', column: 'gift_text', ddl: 'VARCHAR(300) NULL' },
  { table: 'campaigns', column: 'company_id', ddl: 'INTEGER NULL' },
  { table: 'admin_users', column: 'company_id', ddl: 'INTEGER NULL' },
  { table: 'sessions', column: 'company_id', ddl: 'INTEGER NULL' },
  { table: 'audit_log', column: 'company_id', ddl: 'INTEGER NULL' },
];

/** Garante uma empresa padrão e migra dados anteriores ao modelo multiempresa. */
async function ensureDefaultCompany() {
  const first = await q.get('SELECT * FROM companies ORDER BY id LIMIT 1');
  if (first) {
    if (!(await q.get('SELECT 1 AS x FROM companies WHERE is_default = 1'))) await q.run('UPDATE companies SET is_default = 1 WHERE id = ?', first.id);
    return;
  }
  // Nome vindo da tabela `settings` de versões anteriores, se existir.
  let name = config.brand.name;
  let legacy = [];
  try { legacy = await q.all('SELECT key, value FROM settings'); } catch { legacy = []; }
  const n = legacy.find((r) => r.key === 'name');
  if (n?.value) name = n.value;
  const r = await q.run('INSERT INTO companies (slug, name, is_default) VALUES (?,?,1)', 'principal', name);
  const id = Number(r.lastInsertRowid);
  for (const row of legacy) await q.run('INSERT INTO company_settings (company_id, key, value) VALUES (?,?,?)', id, row.key, row.value);
  await q.run('UPDATE campaigns SET company_id = ? WHERE company_id IS NULL', id);
  await q.run("UPDATE admin_users SET company_id = ? WHERE company_id IS NULL AND role != 'admin'", id);
}

async function applyMigrations(hasColumn, exec) {
  for (const m of MIGRATIONS) if (!(await hasColumn(m.table, m.column))) await exec(`ALTER TABLE ${m.table} ADD COLUMN ${m.column} ${m.ddl}`);
}

/** Postgres: acrescenta RETURNING id às inserções em tabelas com id serial (para lastInsertRowid). */
export function withReturning(sql) {
  const m = /^\s*INSERT\s+INTO\s+([a-z_]+)/i.exec(sql);
  if (!m || /RETURNING/i.test(sql)) return sql;
  const t = TABLES[m[1].toLowerCase()];
  if (!t || t.pk) return sql; // tabela desconhecida ou com chave primária própria (sem coluna id)
  return `${sql} RETURNING id`;
}

// ---------------------------------------------------------------------------
let impl;

async function initSqlite() {
  const [maj, min] = process.versions.node.split('.').map(Number);
  if (maj < 22 || (maj === 22 && min < 13)) throw new Error(`SQLite local exige Node 22.13+ (atual: ${process.versions.node}).`);
  const { DatabaseSync } = await import('node:sqlite');
  fs.mkdirSync(path.dirname(config.db.sqlitePath), { recursive: true });
  const db = new DatabaseSync(config.db.sqlitePath);
  db.exec('PRAGMA journal_mode = WAL');
  db.exec('PRAGMA foreign_keys = ON');
  db.exec('PRAGMA busy_timeout = 5000');
  for (const ddl of schemaFor('sqlite')) db.exec(ddl);
  await applyMigrations(async (t, c) => db.prepare(`PRAGMA table_info(${t})`).all().some((r) => r.name === c), async (ddl) => db.exec(ddl));
  const norm = (r) => ({ lastInsertRowid: Number(r.lastInsertRowid), changes: Number(r.changes) });
  // Uma única conexão: transações assíncronas são serializadas por uma fila e consultas
  // fora de transação esperam a fila esvaziar.
  let chain = Promise.resolve();
  const outside = async () => { if (!als.getStore()) await chain; };
  return {
    get: async (sql, p) => { await outside(); return db.prepare(sql).get(...p); },
    all: async (sql, p) => { await outside(); return db.prepare(sql).all(...p); },
    run: async (sql, p) => { await outside(); return norm(db.prepare(sql).run(...p)); },
    transaction: (fn) => {
      if (als.getStore()) return fn();
      const p = chain.then(() => als.run({ tx: true }, async () => {
        db.exec('BEGIN IMMEDIATE');
        try { const r = await fn(); db.exec('COMMIT'); return r; } catch (e) { db.exec('ROLLBACK'); throw e; }
      }));
      chain = p.catch(() => {});
      return p;
    },
    backup: async (file) => { db.exec(`VACUUM INTO '${file.replace(/'/g, "''")}'`); return file; },
    close: async () => db.close(),
  };
}

async function initPostgres() {
  const pg = (await import('pg')).default;
  // Datas voltam como texto 'YYYY-MM-DD HH:MM:SS' (mesmo formato do SQLite); contagens e somas como número.
  pg.types.setTypeParser(1114, (v) => v);
  pg.types.setTypeParser(20, (v) => Number(v));
  pg.types.setTypeParser(1700, (v) => Number(v));
  const url = config.db.url;
  const needsSsl = !/localhost|127\.0\.0\.1/.test(url) && !/sslmode=disable/.test(url);
  const pool = new pg.Pool({ connectionString: url, max: config.isServerless ? 2 : 5, ssl: needsSsl ? { rejectUnauthorized: false } : undefined, idleTimeoutMillis: 10000 });
  pool.on('connect', (c) => c.query("SET TIME ZONE 'UTC'"));
  for (const ddl of schemaFor('postgres')) await pool.query(ddl);
  await applyMigrations(async (t, c) => (await pool.query('SELECT 1 FROM information_schema.columns WHERE table_name = $1 AND column_name = $2', [t, c])).rowCount > 0, async (ddl) => { await pool.query(ddl); });
  const conn = () => als.getStore() || pool;
  return {
    get: async (sql, p) => (await conn().query(sql, p)).rows[0],
    all: async (sql, p) => (await conn().query(sql, p)).rows,
    run: async (sql, p) => {
      const r = await conn().query(withReturning(sql), p);
      return { lastInsertRowid: Number(r.rows?.[0]?.id ?? 0), changes: Number(r.rowCount || 0) };
    },
    transaction: async (fn) => {
      if (als.getStore()) return fn();
      const c = await pool.connect();
      try {
        await c.query('BEGIN');
        const r = await als.run(c, fn);
        await c.query('COMMIT');
        return r;
      } catch (e) { try { await c.query('ROLLBACK'); } catch {} throw e; } finally { c.release(); }
    },
    backup: null,
    close: async () => pool.end(),
  };
}

/** Inicializa o driver e cria o esquema. Chamado uma vez na subida do app. */
export async function initDb() {
  if (!impl) {
    impl = driver === 'postgres' ? await initPostgres() : await initSqlite();
    await ensureDefaultCompany();
  }
  return impl;
}

export const q = {
  get: (sql, ...params) => impl.get(translate(sql), params),
  all: (sql, ...params) => impl.all(translate(sql), params),
  run: (sql, ...params) => impl.run(translate(sql), params),
};

/** Executa fn (sync ou async) dentro de uma transação. */
export const transaction = (fn) => impl.transaction(fn);

/** Cópia do banco: arquivo .sqlite (dev) ou JSON com todas as tabelas (Postgres). Devolve o caminho gravado. */
export async function backupTo(file) {
  if (impl.backup) return impl.backup(file);
  const dump = { driver, created_at: now(), tables: {} };
  for (const t of Object.keys(TABLES)) if (t !== 'rate_events' && t !== 'sessions') dump.tables[t] = await q.all(t === 'company_settings' ? 'SELECT * FROM company_settings ORDER BY company_id, key' : `SELECT * FROM ${t} ORDER BY id`);
  const out = file.replace(/\.sqlite$/, '.json');
  fs.writeFileSync(out, JSON.stringify(dump));
  return out;
}

export async function closeDb() { if (impl) { await impl.close(); impl = null; } }
