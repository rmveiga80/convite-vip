// Configuração central. Em produção (Vercel) tudo vem das variáveis de ambiente.
// Em desenvolvimento, um arquivo .env é lido e, se não existir, criado com segredos aleatórios.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const ROOT = path.resolve(__dirname, '..');
const ENV_FILE = path.join(ROOT, '.env');
// Em serverless (Vercel) o ambiente é sempre tratado como produção, mesmo que NODE_ENV não chegue ao runtime.
const isServerless = Boolean(process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME);
const isProd = (process.env.NODE_ENV || 'development') === 'production' || isServerless;

function parseEnv(text) {
  const out = {};
  for (const raw of text.split('\n')) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const i = line.indexOf('=');
    if (i < 0) continue;
    let v = line.slice(i + 1).trim();
    if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) v = v.slice(1, -1);
    out[line.slice(0, i).trim()] = v;
  }
  return out;
}

function ensureDevEnvFile() {
  if (isProd || fs.existsSync(ENV_FILE)) return;
  const rnd = () => crypto.randomBytes(32).toString('hex');
  try { fs.writeFileSync(ENV_FILE, `# Gerado automaticamente em ${new Date().toISOString()} para DESENVOLVIMENTO.
# Em produção (Vercel) estas variáveis são cadastradas no painel; nunca envie este arquivo.
# BRAND_NAME=Sua Empresa  (opcional: a marca é configurada no painel, em Marca)
NODE_ENV=development
PORT=3800
# Sem DATABASE_URL o app usa SQLite local (apenas desenvolvimento/testes).
#DATABASE_URL=postgresql://postgres.<ref>:<SENHA>@aws-0-sa-east-1.pooler.supabase.com:6543/postgres
SESSION_SECRET=${rnd()}
CODE_SECRET=${rnd()}
CODE_ENC_KEY=${rnd()}
TRUST_PROXY=0
INVITE_FONT_KIT=
CHROME_PATH=
`, { mode: 0o600 }); } catch { /* sistema de arquivos somente leitura: segue com as variáveis de ambiente */ }
}

ensureDevEnvFile();
const fileEnv = !isProd && fs.existsSync(ENV_FILE) ? parseEnv(fs.readFileSync(ENV_FILE, 'utf8')) : {};
const env = { ...fileEnv, ...process.env };

// Problemas de configuração não derrubam o processo: ficam em config.errors e o
// servidor responde 503 explicando o que falta (útil em hospedagens serverless).
const configErrors = [];
function must(name) {
  const v = env[name];
  if (!v || v.length < 32) { configErrors.push(`Variável ${name} ausente ou curta demais (mínimo 32 caracteres; gere com: openssl rand -hex 32).`); return 'x'.repeat(64); }
  return v;
}

const databaseUrl = env.DATABASE_URL || env.POSTGRES_URL || '';
if (isProd && !databaseUrl && !env.ALLOW_SQLITE_IN_PRODUCTION) {
  configErrors.push('DATABASE_URL ausente. Em produção o banco é PostgreSQL (Supabase); SQLite é apenas para desenvolvimento.');
}

export const config = {
  errors: configErrors,
  env: env.NODE_ENV || 'development',
  isProd,
  isServerless,
  port: Number(env.PORT || 3800),
  host: env.HOST || (isProd ? '0.0.0.0' : '127.0.0.1'),
  /** URL pública fixa (QR Codes, CSV). Vazia = usa o endereço de cada requisição. */
  baseUrl: (env.BASE_URL || '').replace(/\/$/, ''),
  /** Endereço curto impresso no convite. Vazio = host de BASE_URL ou da requisição. */
  publicHost: env.PUBLIC_HOST || (env.BASE_URL ? new URL(env.BASE_URL).host : ''),
  db: {
    driver: databaseUrl ? 'postgres' : 'sqlite',
    url: databaseUrl,
    sqlitePath: path.resolve(ROOT, env.DB_PATH || './data/experiencia.sqlite'),
  },
  sessionSecret: must('SESSION_SECRET'),
  codeSecret: must('CODE_SECRET'),
  codeEncKey: must('CODE_ENC_KEY'),
  trustProxy: env.TRUST_PROXY === '1' || env.TRUST_PROXY === 'true' || Boolean(env.VERCEL),
  chromePath: env.CHROME_PATH || '',
  inviteFontKit: (env.INVITE_FONT_KIT || '').trim(),
  setupToken: env.SETUP_TOKEN || '',
  backupDir: env.BACKUP_DIR || (env.VERCEL ? path.join(os.tmpdir(), 'hc-backups') : path.join(ROOT, 'backups')),
  // Políticas
  sessionTtlMs: 8 * 60 * 60 * 1000,
  redeemTokenTtlMs: 30 * 60 * 1000,
  rateLimit: {
    redeemPerIp: { max: 8, windowMs: 15 * 60 * 1000 },
    loginPerIp: { max: 6, windowMs: 15 * 60 * 1000 },
    globalRedeemPerMinute: 120,
  },
  privacyPolicyVersion: '2026-11-v1',
  /** Assistente da Central de Ajuda com IA (opcional). Sem chave, o assistente responde só com a busca na Wiki. */
  anthropicApiKey: env.ANTHROPIC_API_KEY || '',
  anthropicModel: env.ANTHROPIC_MODEL || 'claude-haiku-5-5',
  /** Padrões da marca antes de configurá-la no painel (Marca). */
  brand: {
    name: env.BRAND_NAME || 'Sua Empresa',
    legalName: env.BRAND_LEGAL_NAME || env.BRAND_NAME || 'Sua Empresa',
    productName: env.BRAND_PRODUCT_NAME || 'Convite VIP',
  },
};
