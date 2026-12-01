import { q } from '../db.js';
import { config } from '../config.js';

export function slugify(s) {
  return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'campanha';
}

export function cleanStr(v, max = 200) {
  if (v == null) return '';
  return String(v).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').trim().slice(0, max);
}

export function isEmail(s) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(s) && s.length <= 160;
}

/** Normaliza telefone brasileiro: mantém só dígitos; aceita 10–13 dígitos (com ou sem DDI). */
export function normalizePhone(s) {
  const d = String(s || '').replace(/\D/g, '');
  if (d.length < 10 || d.length > 13) return null;
  return d;
}

export function formatPhone(d) {
  if (!d) return '';
  const s = d.replace(/^55(?=\d{10,11}$)/, '');
  if (s.length === 11) return `(${s.slice(0, 2)}) ${s.slice(2, 7)}-${s.slice(7)}`;
  if (s.length === 10) return `(${s.slice(0, 2)}) ${s.slice(2, 6)}-${s.slice(6)}`;
  return d;
}

export function firstName(full) {
  return String(full || '').trim().split(/\s+/)[0] || '';
}

export function fmtDate(iso) {
  if (!iso) return '';
  const [d, t] = String(iso).split(/[ T]/);
  const [y, m, dd] = d.split('-');
  return t ? `${dd}/${m}/${y} ${t.slice(0, 5)}` : `${dd}/${m}/${y}`;
}

export function fmtDateOnly(iso) {
  if (!iso) return '';
  const [y, m, dd] = String(iso).slice(0, 10).split('-');
  return `${dd}/${m}/${y}`;
}

export const STATUS_LABEL = {
  disponivel: 'Disponível', enviado: 'Enviado', resgatado: 'Resgatado', cancelado: 'Cancelado', reemitido: 'Reemitido',
};

export const CAMPAIGN_STATUS_LABEL = {
  rascunho: 'Rascunho', ativa: 'Ativa', encerrada: 'Encerrada', arquivada: 'Arquivada',
};

/** Campanha padrão da empresa (ou, sem empresa, da empresa padrão). */
export async function defaultCampaign(companyId = null) {
  let cid = companyId;
  if (!cid) {
    const dc = await q.get('SELECT id FROM companies WHERE is_default = 1 AND active = 1 ORDER BY id LIMIT 1');
    cid = dc?.id || null;
  }
  const w = cid ? 'company_id = ? AND ' : '';
  const p = cid ? [cid] : [];
  return (await q.get(`SELECT * FROM campaigns WHERE ${w}is_default = 1 AND status = 'ativa' LIMIT 1`, ...p))
      || (await q.get(`SELECT * FROM campaigns WHERE ${w}status = 'ativa' ORDER BY created_at DESC LIMIT 1`, ...p))
      || (await q.get(`SELECT * FROM campaigns WHERE ${w}1 = 1 ORDER BY created_at DESC LIMIT 1`, ...p))
      || null;
}

/** CSV com BOM (abre corretamente no Excel em português) e separador ponto-e-vírgula. */
export function toCsv(rows, columns) {
  const esc = (v) => {
    const s = v == null ? '' : String(v);
    return /[";\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const lines = [columns.map((c) => esc(c.label)).join(';')];
  for (const r of rows) lines.push(columns.map((c) => esc(typeof c.get === 'function' ? c.get(r) : r[c.key])).join(';'));
  return '﻿' + lines.join('\r\n');
}

/** Envolve um handler assíncrono do Express para que erros cheguem ao middleware de erro. */
export const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

/** URL pública do site: BASE_URL quando definida; senão, o esquema e host da requisição atual (atrás de proxy, exige TRUST_PROXY=1). */
export function siteBaseUrl(req) {
  if (config.baseUrl) return config.baseUrl;
  if (req) return `${req.protocol}://${req.get('host')}`;
  return `http://localhost:${config.port}`;
}
/** Endereço curto impresso no convite. */
export function sitePublicHost(req) {
  if (config.publicHost) return config.publicHost;
  if (req) return req.get('host');
  return new URL(siteBaseUrl()).host;
}
