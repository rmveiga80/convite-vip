// Autenticação administrativa: senhas com scrypt, sessões persistidas no banco,
// cookie HttpOnly/SameSite, CSRF por token de sessão e controle de permissões.
import crypto from 'node:crypto';
import { q } from '../db.js';
import { config } from '../config.js';
import { audit } from './audit.js';

const SCRYPT = { N: 16384, r: 8, p: 1, keylen: 64 };

export function hashPassword(password) {
  const salt = crypto.randomBytes(16);
  const hash = crypto.scryptSync(password, salt, SCRYPT.keylen, SCRYPT);
  return `scrypt$${SCRYPT.N}$${salt.toString('base64')}$${hash.toString('base64')}`;
}

export function verifyPassword(password, stored) {
  try {
    const [, N, saltB64, hashB64] = stored.split('$');
    const hash = crypto.scryptSync(password, Buffer.from(saltB64, 'base64'), SCRYPT.keylen, { ...SCRYPT, N: Number(N) });
    const expected = Buffer.from(hashB64, 'base64');
    return hash.length === expected.length && crypto.timingSafeEqual(hash, expected);
  } catch {
    return false;
  }
}

export function validatePasswordStrength(pw) {
  if (typeof pw !== 'string' || pw.length < 10) return 'A senha deve ter pelo menos 10 caracteres.';
  if (!/[A-Za-z]/.test(pw) || !/[0-9]/.test(pw)) return 'A senha deve combinar letras e números.';
  return null;
}

const COOKIE = 'hc_admin';

function cookieOptions() {
  return { httpOnly: true, sameSite: 'lax', secure: config.isProd, path: '/admin', maxAge: config.sessionTtlMs };
}

export async function createSession(res, user, req) {
  const id = crypto.randomBytes(32).toString('base64url');
  const csrf = crypto.randomBytes(24).toString('base64url');
  const expires = new Date(Date.now() + config.sessionTtlMs).toISOString().replace('T', ' ').slice(0, 19);
  await q.run('INSERT INTO sessions (id, user_id, csrf, ip, user_agent, expires_at) VALUES (?,?,?,?,?,?)',
    id, user.id, csrf, req.ip, String(req.headers['user-agent'] || '').slice(0, 300), expires);
  await q.run("UPDATE admin_users SET last_login_at = datetime('now') WHERE id = ?", user.id);
  res.cookie(COOKIE, id, cookieOptions());
}

export async function destroySession(req, res) {
  const id = req.cookies?.[COOKIE];
  if (id) await q.run('DELETE FROM sessions WHERE id = ?', id);
  res.clearCookie(COOKIE, { path: '/admin' });
}

export function purgeExpiredSessions() {
  return q.run("DELETE FROM sessions WHERE expires_at < datetime('now')");
}

/** Middleware: carrega req.user a partir do cookie (ou null). */
export async function loadUser(req, res, next) {
  try {
    req.user = null;
    const id = req.cookies?.[COOKIE];
    if (id) {
      const row = await q.get(`SELECT s.id AS sid, s.csrf, u.* FROM sessions s JOIN admin_users u ON u.id = s.user_id
                               WHERE s.id = ? AND s.expires_at > datetime('now') AND u.active = 1`, id);
      if (row) {
        req.user = { id: row.id, name: row.name, email: row.email, role: row.role };
        req.csrf = row.csrf;
      }
    }
    res.locals.user = req.user;
    res.locals.csrf = req.csrf || '';
    next();
  } catch (e) { next(e); }
}

export function requireAuth(req, res, next) {
  if (!req.user) return res.redirect(`/admin/login?next=${encodeURIComponent(req.originalUrl)}`);
  next();
}

const ROLE_RANK = { leitura: 1, operador: 2, admin: 3 };
export function requireRole(min) {
  return (req, res, next) => {
    if (!req.user || ROLE_RANK[req.user.role] < ROLE_RANK[min]) {
      return res.status(403).render('admin/error', { title: 'Acesso negado', message: 'Seu perfil não tem permissão para esta operação.' });
    }
    next();
  };
}

/** CSRF: toda mutação administrativa precisa do token da sessão. */
export async function requireCsrf(req, res, next) {
  if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) {
    const sent = req.body?._csrf || req.headers['x-csrf-token'];
    if (!req.csrf || !sent || sent !== req.csrf) {
      await audit({ actorType: 'sistema', action: 'csrf.rejeitado', ip: req.ip, details: { path: req.path } });
      return res.status(403).render('admin/error', { title: 'Sessão inválida', message: 'Token de segurança inválido. Recarregue a página e tente novamente.' });
    }
  }
  next();
}

export function findUserByEmail(email) {
  return q.get('SELECT * FROM admin_users WHERE email = ?', String(email || '').trim().toLowerCase());
}

export async function createUser({ name, email, password, role = 'operador' }) {
  const err = validatePasswordStrength(password);
  if (err) throw new Error(err);
  const r = await q.run('INSERT INTO admin_users (name, email, password_hash, role) VALUES (?,?,?,?)',
    name.trim(), email.trim().toLowerCase(), hashPassword(password), role);
  return Number(r.lastInsertRowid);
}

export async function countUsers() {
  return Number((await q.get('SELECT COUNT(*) AS n FROM admin_users')).n);
}
