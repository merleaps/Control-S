export const VALID_CATEGORIES = [
  'ferramentas',
  'eletronicos',
  'informatica',
  'instrumentos',
  'esportes',
  'casa',
  'colecionaveis',
  'audio',
  'fotografia',
] as const;

export type ItemCategory = (typeof VALID_CATEGORIES)[number];

export const CATEGORY_LABELS: Record<ItemCategory, string> = {
  ferramentas: 'Ferramentas',
  eletronicos: 'Eletrônicos',
  informatica: 'Informática',
  instrumentos: 'Instrumentos',
  esportes: 'Esportes & Bikes',
  casa: 'Casa & Café',
  colecionaveis: 'Colecionáveis',
  audio: 'Áudio & Vinil',
  fotografia: 'Fotografia',
};

export const VALID_CONDITIONS = [
  'novo',
  'seminovo',
  'bom_estado',
  'marcas_de_uso',
  'para_restauro',
] as const;

export type ItemCondition = (typeof VALID_CONDITIONS)[number];

export const CONDITION_LABELS: Record<ItemCondition, string> = {
  novo: 'Novo',
  seminovo: 'Seminovo',
  bom_estado: 'Bom estado',
  marcas_de_uso: 'Marcas de uso',
  para_restauro: 'Para restauro',
};

export const NEGOTIATION_MODES = [
  'uber_entrega',
  'trem',
  'metro',
  'local',
  'ponto_referencia',
] as const;

export type NegotiationMode = (typeof NEGOTIATION_MODES)[number];

export const VALID_DELIVERY_MODES = [
  'uber_entrega',
  'trem',
  'metro',
  'local',
  'ponto_referencia',
  'presencial',
  'envio',
  'ambos',
] as const;

export type DeliveryMode = (typeof VALID_DELIVERY_MODES)[number];

export const DELIVERY_LABELS: Record<DeliveryMode, string> = {
  uber_entrega: 'Uber Entrega',
  trem: 'Trem',
  metro: 'Metrô',
  local: 'Local',
  ponto_referencia: 'Ponto de referência',
  presencial: 'Troca presencial',
  envio: 'Envio combinado',
  ambos: 'Presencial ou envio',
};

export const VALID_ITEM_STATUSES = ['disponivel', 'em_negociacao', 'trocado'] as const;
export type ItemStatus = (typeof VALID_ITEM_STATUSES)[number];

export const ITEM_STATUS_LABELS: Record<ItemStatus, string> = {
  disponivel: 'Disponível para troca',
  em_negociacao: 'Em negociação',
  trocado: 'Trocado',
};

export const VALID_PROPOSAL_STATUSES = ['pendente', 'aceita', 'recusada', 'cancelada'] as const;
export type ProposalStatus = (typeof VALID_PROPOSAL_STATUSES)[number];

export const PROPOSAL_STATUS_LABELS: Record<ProposalStatus, string> = {
  pendente: 'Aguardando resposta',
  aceita: 'Troca aceita',
  recusada: 'Recusada',
  cancelada: 'Cancelada',
};

export const BRAZIL_STATES = [
  'AC', 'AL', 'AP', 'AM', 'BA', 'CE', 'DF', 'ES', 'GO',
  'MA', 'MT', 'MS', 'MG', 'PA', 'PB', 'PR', 'PE', 'PI',
  'RJ', 'RN', 'RS', 'RO', 'RR', 'SC', 'SP', 'SE', 'TO',
] as const;

export const SHOWCASE_ITEM_IDS = [
  'showcase_camera_35mm',
  'showcase_drill_20v',
  'showcase_guitar_sunburst',
  'showcase_bike_gravel',
  'showcase_turntable_dd',
  'showcase_espresso_inox',
] as const;

export const FIELD_LIMITS = {
  ownerName: { min: 2, max: 80 },
  title: { min: 3, max: 100 },
  description: { min: 10, max: 1000 },
  wantedInTrade: { min: 2, max: 240 },
  wantedCategoriesMax: 4,
  city: { min: 2, max: 60 },
  imageUrlMax: 180000,
  bioMax: 300,
  whatsappMax: 24,
  neighborhoodMax: 80,
  proposalMessage: { min: 5, max: 500 },
  meetupPreference: { min: 2, max: 120 },
  chatMessage: { min: 1, max: 400 },
} as const;

const STATE_REGEX = /^[A-Z]{2}$/;
const ID_REGEX = /^[a-zA-Z0-9_-]{1,128}$/;

export interface TradeItemInput {
  ownerId: string;
  ownerName: string;
  title: string;
  description: string;
  category: ItemCategory;
  condition: ItemCondition;
  wantedInTrade: string;
  wantedCategories: ItemCategory[];
  city: string;
  state: string;
  imageUrl: string;
  deliveryMode: DeliveryMode;
  estimatedValue?: number;
  status: ItemStatus;
}

export function formatBRLValue(value?: number): string {
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) {
    return 'A combinar';
  }
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    maximumFractionDigits: 0,
  }).format(value);
}

export interface TradeProposalInput {
  proposerId: string;
  proposerName: string;
  targetItemId: string;
  targetItemTitle: string;
  targetOwnerId: string;
  targetOwnerName: string;
  offeredItemId: string;
  offeredItemTitle: string;
  offeredItemCondition: ItemCondition;
  message: string;
  meetupPreference: string;
  status: ProposalStatus;
}

export interface ProposalMessageInput {
  senderId: string;
  senderName: string;
  text: string;
}

export interface ValidationResult {
  ok: boolean;
  error?: string;
}

const ALLOWED_ITEM_KEYS = new Set([
  'ownerId',
  'ownerName',
  'title',
  'description',
  'category',
  'condition',
  'wantedInTrade',
  'wantedCategories',
  'city',
  'state',
  'imageUrl',
  'deliveryMode',
  'estimatedValue',
  'status',
]);

export function validateTradeItemPayload(
  payload: TradeItemInput,
  currentUid: string
): ValidationResult {
  const keys = Object.keys(payload);
  for (const key of keys) {
    if (!ALLOWED_ITEM_KEYS.has(key)) {
      return { ok: false, error: `Campo não permitido: ${key}` };
    }
  }
  if (!ID_REGEX.test(payload.ownerId) || payload.ownerId !== currentUid) {
    return { ok: false, error: 'Identidade do anunciante inválida.' };
  }
  const ownerName = payload.ownerName.trim();
  if (ownerName.length < FIELD_LIMITS.ownerName.min || ownerName.length > FIELD_LIMITS.ownerName.max) {
    return { ok: false, error: 'Nome do anunciante deve ter entre 2 e 80 caracteres.' };
  }
  const title = payload.title.trim();
  if (title.length < FIELD_LIMITS.title.min || title.length > FIELD_LIMITS.title.max) {
    return { ok: false, error: 'Título deve ter entre 3 e 100 caracteres.' };
  }
  const description = payload.description.trim();
  if (description.length < FIELD_LIMITS.description.min || description.length > FIELD_LIMITS.description.max) {
    return { ok: false, error: 'Descrição deve ter entre 10 e 1000 caracteres.' };
  }
  if (!VALID_CATEGORIES.includes(payload.category)) {
    return { ok: false, error: 'Categoria inválida.' };
  }
  if (!VALID_CONDITIONS.includes(payload.condition)) {
    return { ok: false, error: 'Estado de conservação inválido.' };
  }
  const wantedInTrade = payload.wantedInTrade.trim();
  if (
    wantedInTrade.length < FIELD_LIMITS.wantedInTrade.min ||
    wantedInTrade.length > FIELD_LIMITS.wantedInTrade.max
  ) {
    return { ok: false, error: 'Informe o que aceita na troca (3 a 240 caracteres).' };
  }
  if (
    !Array.isArray(payload.wantedCategories) ||
    payload.wantedCategories.length < 1 ||
    payload.wantedCategories.length > FIELD_LIMITS.wantedCategoriesMax ||
    payload.wantedCategories.some((c) => !VALID_CATEGORIES.includes(c))
  ) {
    return { ok: false, error: 'Selecione de 1 a 4 categorias de interesse para troca.' };
  }
  const city = payload.city.trim();
  if (city.length < FIELD_LIMITS.city.min || city.length > FIELD_LIMITS.city.max) {
    return { ok: false, error: 'Informe a cidade (2 a 60 caracteres).' };
  }
  const uf = payload.state.trim().toUpperCase();
  if (!STATE_REGEX.test(uf)) {
    return { ok: false, error: 'Selecione uma UF válida (2 letras).' };
  }
  const trimmedImage = payload.imageUrl.trim();
  if (trimmedImage.length > FIELD_LIMITS.imageUrlMax) {
    return { ok: false, error: 'A foto selecionada excede o tamanho máximo permitido.' };
  }
  if (
    trimmedImage.length > 0 &&
    !trimmedImage.startsWith('data:image/') &&
    !trimmedImage.startsWith('/') &&
    !trimmedImage.startsWith('https://') &&
    !trimmedImage.startsWith('http://')
  ) {
    return { ok: false, error: 'Formato de imagem inválido.' };
  }
  if (!VALID_DELIVERY_MODES.includes(payload.deliveryMode)) {
    return { ok: false, error: 'Modalidade de entrega inválida.' };
  }
  if (
    payload.estimatedValue !== undefined &&
    (typeof payload.estimatedValue !== 'number' ||
      !Number.isFinite(payload.estimatedValue) ||
      payload.estimatedValue < 0 ||
      payload.estimatedValue > 1000000)
  ) {
    return { ok: false, error: 'Informe um valor de referência válido (0 a 1.000.000).' };
  }
  if (!VALID_ITEM_STATUSES.includes(payload.status)) {
    return { ok: false, error: 'Status do anúncio inválido.' };
  }
  return { ok: true };
}

export function validateProposalPayload(
  payload: TradeProposalInput,
  currentUid: string
): ValidationResult {
  if (!ID_REGEX.test(payload.proposerId) || payload.proposerId !== currentUid) {
    return { ok: false, error: 'Usuário proponente inválido.' };
  }
  if (!ID_REGEX.test(payload.targetOwnerId) || payload.targetOwnerId === currentUid) {
    return { ok: false, error: 'Não é possível propor troca no seu próprio anúncio.' };
  }
  if (!ID_REGEX.test(payload.targetItemId)) {
    return { ok: false, error: 'Item de destino inválido.' };
  }
  if (payload.status !== 'pendente') {
    return { ok: false, error: 'Novas propostas devem iniciar como pendentes.' };
  }
  const offeredTitle = payload.offeredItemTitle.trim();
  if (offeredTitle.length < FIELD_LIMITS.title.min || offeredTitle.length > FIELD_LIMITS.title.max) {
    return { ok: false, error: 'Nome do item oferecido deve ter entre 3 e 100 caracteres.' };
  }
  if (!VALID_CONDITIONS.includes(payload.offeredItemCondition)) {
    return { ok: false, error: 'Estado do item oferecido inválido.' };
  }
  const message = payload.message.trim();
  if (
    message.length < FIELD_LIMITS.proposalMessage.min ||
    message.length > FIELD_LIMITS.proposalMessage.max
  ) {
    return { ok: false, error: 'A mensagem da proposta deve ter entre 5 e 500 caracteres.' };
  }
  const meetup = payload.meetupPreference.trim();
  if (
    meetup.length < FIELD_LIMITS.meetupPreference.min ||
    meetup.length > FIELD_LIMITS.meetupPreference.max
  ) {
    return { ok: false, error: 'Informe como prefere realizar a troca (2 a 120 caracteres).' };
  }
  return { ok: true };
}

export function validateMessagePayload(
  payload: ProposalMessageInput,
  currentUid: string
): ValidationResult {
  if (!ID_REGEX.test(payload.senderId) || payload.senderId !== currentUid) {
    return { ok: false, error: 'Remetente inválido.' };
  }
  const text = payload.text.trim();
  if (text.length < FIELD_LIMITS.chatMessage.min || text.length > FIELD_LIMITS.chatMessage.max) {
    return { ok: false, error: 'A mensagem deve ter entre 1 e 400 caracteres.' };
  }
  return { ok: true };
}
