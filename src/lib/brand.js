// Marca configurável (white-label): nome, logotipo, cores e textos legais ficam na
// tabela `settings` e são editados no painel (Marca). Sem configuração, valem os
// padrões abaixo, que podem ser sobrescritos por variáveis de ambiente BRAND_*.
import { q, transaction } from '../db.js';
import { config } from '../config.js';

export const DEFAULT_BRAND = {
  name: config.brand.name,                 // nome curto exibido nas telas e no convite
  legal_name: config.brand.legalName,      // razão social (política de privacidade)
  product_name: config.brand.productName,  // nome do produto/painel
  dpo_contact: '',                         // canal do encarregado de dados (LGPD)
  footer_text: '',                         // texto extra no rodapé da landing
  logo: '',                                // data URL (PNG/SVG/JPEG) do logotipo para fundo escuro
  color_bg: '#0C0F0E',
  color_primary: '#0F2E27',
  color_primary_light: '#17463A',
  color_accent: '#C9A45C',
  color_accent_light: '#E8D4A2',
  color_text: '#EDE3D1',
  default_headline: 'Um convite especial para você.',
  default_message: '{marca} tem o prazer de presentear você com um par de convites para uma experiência especial.',
  default_gift_text: 'Você e um acompanhante serão nossos convidados para uma experiência especial.',
  font_kit: config.inviteFontKit,          // kit Adobe Fonts (opcional)
};

const COLOR_KEYS = ['color_bg', 'color_primary', 'color_primary_light', 'color_accent', 'color_accent_light', 'color_text'];
const TEXT_LIMITS = { name: 60, legal_name: 160, product_name: 60, dpo_contact: 200, footer_text: 300, default_headline: 160, default_message: 600, default_gift_text: 300, font_kit: 20 };
const LOGO_MAX_BYTES = 400 * 1024;

let cache = null;
let cacheAt = 0;

export function invalidateBrandCache() { cache = null; }

export async function getBrand() {
  if (cache && Date.now() - cacheAt < 30_000) return cache;
  const rows = await q.all('SELECT key, value FROM settings');
  const b = { ...DEFAULT_BRAND };
  for (const r of rows) if (r.key in DEFAULT_BRAND && r.value != null) b[r.key] = r.value;
  b.logo = b.logo || placeholderLogo(b.name, b.color_accent_light);
  b.css = brandCss(b);
  b.text = (s) => String(s || '').replace(/\{marca\}/g, b.name).replace(/\{produto\}/g, b.product_name);
  cache = b; cacheAt = Date.now();
  return b;
}

/** Valida e grava os campos informados. Devolve a lista de erros (vazia = ok). */
export async function saveBrand(input) {
  const errors = {};
  const out = {};
  for (const [k, max] of Object.entries(TEXT_LIMITS)) {
    if (input[k] === undefined) continue;
    const v = String(input[k]).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').trim().slice(0, max);
    if (k === 'name' && v.length < 2) errors[k] = 'Informe o nome da marca.';
    if (k === 'font_kit' && v && !/^[a-z0-9]{3,20}$/i.test(v)) errors[k] = 'Identificador de kit inválido.';
    out[k] = v;
  }
  for (const k of COLOR_KEYS) {
    if (input[k] === undefined) continue;
    const v = String(input[k]).trim().toUpperCase();
    if (!/^#[0-9A-F]{6}$/.test(v)) errors[k] = 'Cor em formato #RRGGBB.';
    out[k] = v;
  }
  if (input.logo !== undefined) {
    const v = String(input.logo).trim();
    if (v === '' || input.remove_logo) out.logo = '';
    else if (!/^data:image\/(png|jpeg|svg\+xml|webp);base64,[A-Za-z0-9+/=]+$/.test(v)) errors.logo = 'Envie um PNG, JPEG, WebP ou SVG.';
    else if (Buffer.from(v.split(',')[1], 'base64').length > LOGO_MAX_BYTES) errors.logo = 'Logotipo acima de 400 KB; reduza a imagem.';
    else out.logo = v;
  }
  if (Object.keys(errors).length) return errors;
  await transaction(async () => {
    for (const [k, v] of Object.entries(out)) {
      const r = await q.run("UPDATE settings SET value = ?, updated_at = datetime('now') WHERE key = ?", v, k);
      if (!r.changes) await q.run('INSERT INTO settings (key, value) VALUES (?, ?)', k, v);
    }
  });
  invalidateBrandCache();
  return errors;
}

/** Logotipo provisório: o nome da marca em texto, como SVG embutido. */
export function placeholderLogo(name, color = '#E8D4A2') {
  const safe = String(name || 'Sua marca').replace(/[<>&"']/g, '');
  // Largura generosa (fontes serifadas em negrito chegam a ~0,7 em por caractere) para o texto nunca ser cortado.
  const w = Math.max(240, Math.ceil(safe.length * 40) + 24);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} 80"><text x="0" y="56" font-family="Georgia, 'Times New Roman', serif" font-size="56" font-weight="600" letter-spacing="1" fill="${color}" textLength="${w - 24}" lengthAdjust="spacingAndGlyphs">${safe}</text></svg>`;
  return 'data:image/svg+xml;base64,' + Buffer.from(svg).toString('base64');
}

/** Variáveis CSS da marca, injetadas depois das folhas de estilo. */
export function brandCss(b) {
  return `:root{--noite:${b.color_bg};--mata:${b.color_primary};--mata-2:${b.color_primary_light};--ouro:${b.color_accent};--ouro-claro:${b.color_accent_light};--areia:${b.color_text}}`;
}

/** Favicon derivado da marca (inicial do nome). */
export function faviconSvg(b) {
  const letter = String(b.name || 'V').trim().charAt(0).toUpperCase().replace(/[<>&"']/g, '') || 'V';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><circle cx="32" cy="32" r="30" fill="${b.color_primary}" stroke="${b.color_accent}" stroke-width="2"/><text x="32" y="41" text-anchor="middle" font-family="Georgia, serif" font-size="26" fill="${b.color_accent_light}">${letter}</text></svg>`;
}
