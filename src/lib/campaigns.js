// Campanhas: validação do formulário e pacote de quiz para uma IA preencher o cadastro.
import { cleanStr, slugify } from './util.js';

export const THEMES = ['carioca', 'carnaval', 'noite', 'jantar'];
export const CAMPAIGN_STATUSES = ['rascunho', 'ativa', 'encerrada', 'arquivada'];

/** Normaliza e valida os campos de uma campanha (formulário ou JSON da IA). */
export function campaignFromBody(b = {}, existing = {}) {
  const c = {
    name: cleanStr(b.name, 120), slug: slugify(b.slug || b.name), description: cleanStr(b.description, 2000), headline: cleanStr(b.headline, 160), message: cleanStr(b.message, 1000), gift_text: cleanStr(b.gift_text, 300),
    theme: THEMES.includes(b.theme) ? b.theme : 'carioca', cover_image: cleanStr(b.cover_image, 300),
    event_date: /^\d{4}-\d{2}-\d{2}$/.test(b.event_date || '') ? b.event_date : null, event_time: /^\d{2}:\d{2}$/.test(b.event_time || '') ? b.event_time : null, event_location: cleanStr(b.event_location, 300),
    reveal_details: b.reveal_details && b.reveal_details !== 'false' && b.reveal_details !== '0' ? 1 : 0, seats_per_code: Number(b.seats_per_code || 2), total_invites: b.total_invites ? Number(b.total_invites) : null,
    redeem_deadline: /^\d{4}-\d{2}-\d{2}/.test(b.redeem_deadline || '') ? String(b.redeem_deadline).slice(0, 16).replace('T', ' ') + ':00' : null,
    status: CAMPAIGN_STATUSES.includes(b.status) ? b.status : (existing.status || 'rascunho'),
  };
  const errors = {};
  if (c.name.length < 3) errors.name = 'Informe o nome da campanha.';
  if (!Number.isInteger(c.seats_per_code) || c.seats_per_code < 1 || c.seats_per_code > 20) errors.seats_per_code = 'Entre 1 e 20.';
  if (c.total_invites !== null && (!Number.isInteger(c.total_invites) || c.total_invites < 0)) errors.total_invites = 'Informe um número inteiro.';
  if (c.cover_image && !/^(\/img\/|https?:\/\/)/.test(c.cover_image)) errors.cover_image = 'Use um caminho em /img/... ou uma URL https.';
  if (b.theme && !THEMES.includes(b.theme)) errors.theme = `Use um de: ${THEMES.join(', ')}.`;
  if (b.status && !CAMPAIGN_STATUSES.includes(b.status)) errors.status = `Use um de: ${CAMPAIGN_STATUSES.join(', ')}.`;
  if (b.event_date && !c.event_date) errors.event_date = 'Use o formato AAAA-MM-DD.';
  if (b.event_time && !c.event_time) errors.event_time = 'Use o formato HH:MM.';
  if (b.redeem_deadline && !c.redeem_deadline) errors.redeem_deadline = 'Use o formato AAAA-MM-DDTHH:MM.';
  return { c, errors };
}

/** Chaves que a IA pode preencher (na ordem do formulário). */
export const CAMPAIGN_QUIZ_KEYS = ['name', 'slug', 'status', 'description', 'headline', 'message', 'gift_text', 'theme', 'cover_image', 'seats_per_code', 'total_invites', 'redeem_deadline', 'event_date', 'event_time', 'event_location', 'reveal_details'];

/** Pacote JSON para uma IA conduzir o quiz da campanha e devolver as respostas. */
export function campaignQuizPackage(current = {}, brand = {}) {
  const schema = {
    name: 'string (3 a 120) — nome interno da campanha, ex.: "Feijoada de Confraternização 2027"',
    slug: 'string (opcional) — identificador da URL /c/<slug>, só letras minúsculas, números e hífens; vazio = gerado a partir do nome',
    status: `um de: ${CAMPAIGN_STATUSES.join(' | ')} — só "ativa" aceita resgates; comece em "rascunho" se ainda houver revisão`,
    description: 'string (até 2000, opcional) — descrição interna, não exibida ao convidado',
    headline: 'string (até 160) — título na landing e no convite; vazio usa o padrão da marca',
    message: 'string (até 1000) — mensagem principal ao convidado; vazio usa o padrão da marca',
    gift_text: 'string (até 300) — frase do presente, ao lado do selo de convites, ex.: "Você e um acompanhante serão nossos convidados para uma feijoada especial."',
    theme: `um de: ${THEMES.join(' | ')} — ícone decorativo do convite`,
    cover_image: 'string (opcional) — caminho em /img/capas/... ou URL https de uma foto de capa; vazio se não houver',
    seats_per_code: 'inteiro 1–20 — convites por código (2 = convidado + acompanhante)',
    total_invites: 'inteiro (opcional) — meta de convites da campanha; vazio se não houver',
    redeem_deadline: 'string (opcional) — prazo de resgate no formato AAAA-MM-DDTHH:MM; vazio se não houver',
    event_date: 'string (opcional) — data do evento AAAA-MM-DD; vazio se ainda não confirmada',
    event_time: 'string (opcional) — horário HH:MM; vazio se ainda não confirmado',
    event_location: 'string (até 300, opcional) — local do evento; vazio se ainda não confirmado',
    reveal_details: 'boolean — true só se data, horário e local já puderem ser mostrados ao convidado na confirmação',
  };
  return {
    formato: 'convite-vip/campaign-quiz/v1',
    instrucoes_para_a_ia: [
      `Você vai ajudar a equipe da marca "${brand.name || 'a empresa'}" a cadastrar uma campanha de convites VIP (convites enviados por WhatsApp com código individual de resgate).`,
      'Conduza um quiz curto, uma pergunta por vez, em português, cobrindo: nome e objetivo da campanha; tipo de experiência oferecida (jantar, feijoada, festa, show...); público convidado; quantos convites cada código dá (normalmente 2: convidado + acompanhante); meta de convites; se data, horário e local já estão confirmados e se podem ser divulgados; prazo para resgate; tom dos textos (o convite nunca antecipa data e local não confirmados).',
      'Escreva headline, message e gift_text no tom de voz da marca: frases curtas, calorosas, tratando o convidado como pessoa especial. Não cite data, local ou horário nos textos.',
      'Ao final, gere APENAS um JSON válido, sem comentários, seguindo exatamente as chaves de "schema". Datas em AAAA-MM-DD, horários em HH:MM, prazo em AAAA-MM-DDTHH:MM. Não invente dados: o que não foi informado fica como string vazia (ou false em reveal_details).',
      'O JSON será colado no painel, que preenche o formulário da campanha para revisão humana antes de salvar.',
    ],
    schema,
    exemplo: {
      name: 'Feijoada de Confraternização', slug: 'feijoada', status: 'rascunho', description: 'Primeira edição. Local e data a confirmar.',
      headline: 'Uma experiência especial para você.', message: `A ${brand.name || 'Empresa Exemplo'} tem o prazer de presentear você com um par de convites para uma experiência especial, celebrando a gastronomia, a música e a boa companhia.`,
      gift_text: 'Você e um acompanhante serão nossos convidados para uma feijoada especial.', theme: 'carioca', cover_image: '',
      seats_per_code: 2, total_invites: 100, redeem_deadline: '', event_date: '', event_time: '', event_location: '', reveal_details: false,
    },
    marca: { nome: brand.name || '', titulo_padrao: brand.default_headline || '', mensagem_padrao: brand.default_message || '', frase_presente_padrao: brand.default_gift_text || '' },
    valores_atuais: Object.fromEntries(CAMPAIGN_QUIZ_KEYS.map((k) => {
      let v = current?.[k];
      if (k === 'reveal_details') v = !!v;
      else if (k === 'redeem_deadline' && v) v = String(v).replace(' ', 'T').slice(0, 16);
      else v = v ?? '';
      return [k, v];
    })),
  };
}
