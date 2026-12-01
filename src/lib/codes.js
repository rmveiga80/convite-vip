// Geração, normalização, hash e cifragem dos códigos de resgate.
//
// Formato visível: HC-XXXX-XXXX (8 símbolos de um alfabeto sem caracteres
// ambíguos: sem 0/O, 1/I/L). Espaço de 31^8 ≈ 8,5 × 10^11 combinações,
// gerado com crypto.randomBytes (não previsível).
//
// Armazenamento: o banco guarda apenas
//   - code_hash  = HMAC-SHA256(CODE_SECRET, código normalizado) → usado na busca
//   - code_enc   = AES-256-GCM(CODE_ENC_KEY, código) → permite reexibir/regerar a arte
//   - code_hint  = HC-XXXX-•••• (apenas para identificação visual nas listagens)
// Um vazamento do banco sem os segredos do .env não revela códigos válidos.
import crypto from 'node:crypto';
import { config } from '../config.js';

const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // 31 símbolos
const PREFIX = 'HC';

export function generateCode() {
  // Amostragem por rejeição: evita viés de módulo (256 não é múltiplo de 31).
  const limit = 256 - (256 % ALPHABET.length);
  let s = '';
  while (s.length < 8) {
    const b = crypto.randomBytes(1)[0];
    if (b < limit) s += ALPHABET[b % ALPHABET.length];
  }
  return `${PREFIX}-${s.slice(0, 4)}-${s.slice(4)}`;
}

/** Aceita "hc a7k2 9mpx", "HC-A7K2-9MPX", "a7k29mpx"... e devolve HC-A7K2-9MPX ou null. */
export function normalizeCode(input) {
  if (typeof input !== 'string' || input.length > 40) return null;
  let s = input.toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (s.startsWith(PREFIX)) s = s.slice(PREFIX.length);
  if (s.length !== 8) return null;
  for (const ch of s) if (!ALPHABET.includes(ch)) return null;
  return `${PREFIX}-${s.slice(0, 4)}-${s.slice(4)}`;
}

export function hashCode(code) {
  return crypto.createHmac('sha256', config.codeSecret).update(code).digest('hex');
}

export function hintOf(code) {
  return `${code.slice(0, 7)}-••••`;
}

const encKey = crypto.createHash('sha256').update(config.codeEncKey).digest();

export function encryptCode(code) {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', encKey, iv);
  const ct = Buffer.concat([cipher.update(code, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return Buffer.concat([iv, tag, ct]).toString('base64');
}

export function decryptCode(enc) {
  const buf = Buffer.from(enc, 'base64');
  const iv = buf.subarray(0, 12);
  const tag = buf.subarray(12, 28);
  const ct = buf.subarray(28);
  const decipher = crypto.createDecipheriv('aes-256-gcm', encKey, iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(ct), decipher.final()]).toString('utf8');
}

/** Token assinado e com validade curta que liga a etapa A (código válido) à etapa B (cadastro). */
export function signRedeemToken(codeId, ttlMs = config.redeemTokenTtlMs) {
  const payload = `${codeId}.${Date.now() + ttlMs}`;
  const sig = crypto.createHmac('sha256', config.sessionSecret).update('redeem:' + payload).digest('base64url');
  return `${payload}.${sig}`;
}

export function verifyRedeemToken(token) {
  if (typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [id, exp, sig] = parts;
  const expected = crypto.createHmac('sha256', config.sessionSecret).update(`redeem:${id}.${exp}`).digest('base64url');
  if (sig.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null;
  if (Number(exp) < Date.now()) return null;
  return Number(id);
}
