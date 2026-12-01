// Marca configurável por empresa (white-label): nome, logotipo, cores e textos
// legais ficam em `company_settings` e são editados no painel (Marca).
// Sem configuração valem os padrões abaixo (sobrescritos por BRAND_* no ambiente).
import { q, transaction } from '../db.js';
import { config } from '../config.js';

export const DEFAULT_BRAND = {
  name: config.brand.name,                 // nome curto exibido nas telas e no convite
  legal_name: config.brand.legalName,      // razão social (política de privacidade)
  product_name: config.brand.productName,  // nome do produto/painel
  dpo_contact: '',                         // canal do encarregado de dados (LGPD)
  footer_text: '',                         // texto extra no rodapé da landing
  logo: '',                                // data URL (PNG/SVG/JPEG/WebP) do logotipo para fundo escuro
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

export const COLOR_KEYS = ['color_bg', 'color_primary', 'color_primary_light', 'color_accent', 'color_accent_light', 'color_text'];
export const TEXT_LIMITS = { name: 60, legal_name: 160, product_name: 60, dpo_contact: 200, footer_text: 300, default_headline: 160, default_message: 600, default_gift_text: 300, font_kit: 20 };
const LOGO_MAX_BYTES = 400 * 1024;

const cache = new Map(); // company_id → { brand, at }

export function invalidateBrandCache(companyId) {
  if (companyId == null) cache.clear(); else cache.delete(Number(companyId));
}

/** Marca de uma empresa (ou a marca padrão quando companyId é nulo). */
export async function getBrand(companyId) {
  const id = companyId == null ? 0 : Number(companyId);
  const hit = cache.get(id);
  if (hit && Date.now() - hit.at < 30_000) return hit.brand;
  const b = { ...DEFAULT_BRAND, company_id: id || null };
  if (id) {
    const rows = await q.all('SELECT key, value FROM company_settings WHERE company_id = ?', id);
    for (const r of rows) if (r.key in DEFAULT_BRAND && r.value != null) b[r.key] = r.value;
  }
  b.logo = b.logo || placeholderLogo(b.name, b.color_accent_light);
  b.css = brandCss(b);
  b.text = (s) => String(s || '').replace(/\{marca\}/g, b.name).replace(/\{produto\}/g, b.product_name);
  cache.set(id, { brand: b, at: Date.now() });
  return b;
}

/** Valida os campos informados; devolve { errors, values }. */
export function validateBrand(input) {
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
    if (v === '' || input.remove_logo) out.logo = input.remove_logo ? '' : undefined;
    else if (!/^data:image\/(png|jpeg|svg\+xml|webp);base64,[A-Za-z0-9+/=]+$/.test(v)) errors.logo = 'Envie um PNG, JPEG, WebP ou SVG.';
    else if (Buffer.from(v.split(',')[1], 'base64').length > LOGO_MAX_BYTES) errors.logo = 'Logotipo acima de 400 KB; reduza a imagem.';
    else out.logo = v;
    if (out.logo === undefined) delete out.logo;
  }
  return { errors, values: out };
}

/** Grava os campos informados na marca da empresa. Devolve a lista de erros (vazia = ok). */
export async function saveBrand(companyId, input) {
  const { errors, values } = validateBrand(input);
  if (Object.keys(errors).length) return errors;
  const id = Number(companyId);
  await transaction(async () => {
    for (const [k, v] of Object.entries(values)) {
      const r = await q.run("UPDATE company_settings SET value = ?, updated_at = datetime('now') WHERE company_id = ? AND key = ?", v, id, k);
      if (!r.changes) await q.run('INSERT INTO company_settings (company_id, key, value) VALUES (?,?,?)', id, k, v);
    }
    if (values.name) await q.run('UPDATE companies SET name = ? WHERE id = ?', values.name, id);
  });
  invalidateBrandCache(id);
  return errors;
}

/** Logotipo provisório: o nome da marca em texto, como SVG embutido. */
export function placeholderLogo(name, color = '#E8D4A2') {
  const safe = String(name || 'Sua marca').replace(/[<>&"']/g, '');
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

/**
 * Pacote para uma IA conduzir um quiz com o responsável da empresa e devolver
 * as respostas num JSON que o painel importa direto no formulário da marca.
 */
export function brandQuizPackage(current) {
  const schema = {
    name: 'string (até 60) — nome curto da marca, como aparece para o convidado',
    legal_name: 'string (até 160) — razão social, para a política de privacidade',
    product_name: 'string (até 60) — nome do painel interno, ex.: "Convite VIP"',
    dpo_contact: 'string (até 200) — e-mail ou canal do encarregado de dados (LGPD)',
    footer_text: 'string (até 300, opcional) — frase curta para o rodapé',
    color_bg: '#RRGGBB — fundo escuro principal',
    color_primary: '#RRGGBB — cor principal (blocos, cabeçalho)',
    color_primary_light: '#RRGGBB — variação mais clara da cor principal',
    color_accent: '#RRGGBB — destaque (botões, filetes, QR Code)',
    color_accent_light: '#RRGGBB — variação clara do destaque',
    color_text: '#RRGGBB — cor do texto sobre o fundo escuro (contraste ≥ 4,5:1)',
    default_headline: 'string (até 160) — título do convite, ex.: "Um convite especial para você."',
    default_message: 'string (até 600) — mensagem principal; use {marca} para o nome da marca',
    default_gift_text: 'string (até 300) — frase ao lado do selo de convites',
    font_kit: 'string (opcional) — id de kit do Adobe Fonts; vazio se não houver',
  };
  return {
    formato: 'convite-vip/brand-quiz/v1',
    instrucoes_para_a_ia: [
      'Você vai ajudar o responsável de uma empresa a definir a identidade de uma plataforma de convites VIP.',
      'Conduza um quiz curto, uma pergunta por vez, em português, cobrindo: nome da marca e razão social; canal do encarregado de dados; personalidade da marca (3 adjetivos); cores da marca (se já houver guia de marca, peça os códigos hex; senão sugira uma paleta a partir dos adjetivos, com fundo escuro); tom de voz dos convites; tipo de experiência que costuma oferecer aos convidados.',
      'Ao final, gere APENAS um JSON válido, sem comentários, seguindo exatamente as chaves de "schema". Cores em #RRGGBB maiúsculo. Garanta contraste mínimo de 4,5:1 entre color_text e color_bg e entre color_text e color_primary.',
      'Não invente dados legais: se o responsável não souber a razão social ou o canal do encarregado, deixe a chave com string vazia.',
      'O JSON será colado no painel, que preenche o formulário para revisão humana antes de salvar.',
    ],
    schema,
    exemplo: {
      name: 'Empresa Exemplo', legal_name: 'Empresa Exemplo Ltda.', product_name: 'Convite VIP', dpo_contact: 'privacidade@exemplo.com.br', footer_text: '',
      color_bg: '#0C0F0E', color_primary: '#0F2E27', color_primary_light: '#17463A', color_accent: '#C9A45C', color_accent_light: '#E8D4A2', color_text: '#EDE3D1',
      default_headline: 'Um convite especial para você.', default_message: '{marca} tem o prazer de presentear você com um par de convites para uma experiência especial.', default_gift_text: 'Você e um acompanhante serão nossos convidados para uma experiência especial.', font_kit: '',
    },
    valores_atuais: Object.fromEntries(Object.keys(schema).map((k) => [k, current?.[k] ?? ''])),
  };
}
