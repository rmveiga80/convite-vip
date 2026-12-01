// Proteção contra tentativas automatizadas de adivinhação de códigos e de senha.
// Janela deslizante persistida no banco (sobrevive a reinícios e vale para
// múltiplos processos apontando para o mesmo banco).
import { q } from '../db.js';

export function hit(bucket, key) {
  return q.run('INSERT INTO rate_events (bucket, key, created_at) VALUES (?,?,?)', bucket, key, Date.now());
}

export async function count(bucket, key, windowMs) {
  const row = await q.get('SELECT COUNT(*) AS n FROM rate_events WHERE bucket = ? AND key = ? AND created_at > ?', bucket, key, Date.now() - windowMs);
  return Number(row.n);
}

export function purge() {
  return q.run('DELETE FROM rate_events WHERE created_at < ?', Date.now() - 24 * 60 * 60 * 1000);
}

/**
 * Middleware genérico: `bucket` identifica o recurso; `keyFn` extrai a chave (normalmente o IP).
 * Conta a tentativa ANTES de processar, para que falhas e sucessos pesem igual.
 */
export function limiter({ bucket, max, windowMs, keyFn = (req) => req.ip, onLimit }) {
  return async (req, res, next) => {
    try {
      const key = keyFn(req);
      const n = await count(bucket, key, windowMs);
      if (n >= max) {
        res.set('Retry-After', String(Math.ceil(windowMs / 1000)));
        return await onLimit(req, res, { n, max, windowMs });
      }
      await hit(bucket, key);
      next();
    } catch (e) { next(e); }
  };
}
