// Arte do convite digital (WhatsApp, 1080 × 1350 px, 4:5), com a marca configurada.
// O HTML é renderizado por template EJS e, onde há Chrome, convertido em PNG.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import ejs from 'ejs';
import QRCode from 'qrcode';
import { config, ROOT } from '../config.js';
import { getBrand } from './brand.js';

const execFileP = promisify(execFile);
const TEMPLATE = path.join(ROOT, 'invite', 'template.ejs');

const localBase = () => config.baseUrl || `http://localhost:${config.port}`;

export function redeemUrl(campaign, code, baseUrl = localBase()) {
  const base = String(baseUrl).replace(/\/$/, '');
  const p = campaign?.slug ? `/c/${campaign.slug}` : '/';
  return code ? `${base}${p}?codigo=${encodeURIComponent(code)}` : `${base}${p}`;
}

export function publicAddress(campaign, publicHost = config.publicHost || new URL(localBase()).host) {
  return `${publicHost}${campaign?.slug ? '/c/' + campaign.slug : ''}`;
}

/**
 * @param {object} o
 * @param {object} o.campaign      linha da tabela campaigns
 * @param {object} [o.brand]       marca (getBrand()); carregada se omitida
 * @param {string|null} o.code     código em claro (null → versão matriz)
 * @param {string|null} o.recipientName
 * @param {'web'|'file'} o.assetMode  como referenciar fontes (web = /fonts, file = file://)
 * @param {string} [o.baseUrl]     URL usada no QR Code
 * @param {string} [o.publicHost]  endereço impresso
 */
export async function renderInviteHtml({ campaign, brand = null, code = null, recipientName = null, seats = null, assetMode = 'web', baseUrl = localBase(), publicHost = undefined }) {
  brand = brand || await getBrand();
  const assetBase = assetMode === 'file' ? 'file://' + path.join(ROOT, 'public') : '';
  const qr = code ? await QRCode.toDataURL(redeemUrl(campaign, code, baseUrl), { errorCorrectionLevel: 'M', margin: 1, width: 420, color: { dark: brand.color_bg, light: brand.color_accent_light } }) : null;
  const tpl = fs.readFileSync(TEMPLATE, 'utf8');
  return ejs.render(tpl, {
    campaign, brand, code, recipientName, qr, assetBase,
    fontKit: brand.font_kit || config.inviteFontKit,
    seats: seats || campaign?.seats_per_code || 2,
    address: publicAddress(campaign, publicHost || config.publicHost || new URL(baseUrl).host),
    headline: campaign?.headline || brand.text(brand.default_headline),
    message: campaign?.message || brand.text(brand.default_message),
    giftText: campaign?.gift_text || brand.text(brand.default_gift_text),
  }, { filename: TEMPLATE });
}

export function findChrome() {
  const candidates = [config.chromePath, process.env.CHROME_PATH, '/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium', '/usr/bin/chromium-browser', '/snap/bin/chromium',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', 'C:/Program Files/Google/Chrome/Application/chrome.exe'].filter(Boolean);
  return candidates.find((p) => { try { return fs.existsSync(p); } catch { return false; } }) || null;
}

let chromeCache;
/** true quando há Chrome/Chromium para gerar PNG neste servidor (em hospedagens serverless não há). */
export function chromeAvailable() {
  if (chromeCache === undefined) chromeCache = Boolean(findChrome());
  return chromeCache;
}

export async function renderInvitePng(opts) {
  const chrome = findChrome();
  if (!chrome) throw new Error('Chrome/Chromium não encontrado. Defina CHROME_PATH para gerar PNG (o HTML continua disponível).');
  const html = await renderInviteHtml({ ...opts, assetMode: 'file' });
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'invite-'));
  const htmlPath = path.join(dir, 'convite.html');
  const pngPath = path.join(dir, 'convite.png');
  fs.writeFileSync(htmlPath, html);
  try {
    await execFileP(chrome, [
      '--headless=new', '--disable-gpu', '--no-sandbox', '--hide-scrollbars', '--no-first-run', '--no-default-browser-check',
      '--allow-file-access-from-files', '--force-device-scale-factor=1', '--window-size=1080,1350',
      '--virtual-time-budget=15000', // aguarda o carregamento de fontes remotas antes da captura
      `--screenshot=${pngPath}`, 'file://' + htmlPath,
    ], { timeout: 60000 });
    return fs.readFileSync(pngPath);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}
