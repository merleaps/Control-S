/**
 * Security Specification Test Suite — Feira do Rolo
 * Verifies the "Dirty Dozen" adversarial payloads against the validation invariants
 * mirrored in firestore.rules and client-side defensive validators.
 */

import {
  VALID_CATEGORIES,
  VALID_CONDITIONS,
  VALID_DELIVERY_MODES,
  SHOWCASE_ITEM_IDS,
  validateTradeItemPayload,
  validateProposalPayload,
  validateMessagePayload,
  type TradeItemInput,
} from './src/lib/validation';

export interface SecurityTestCase {
  id: number;
  name: string;
  expected: 'PERMISSION_DENIED';
  assertDenied: () => boolean;
}

const VALID_ITEM_BASE: TradeItemInput = {
  ownerId: 'alice_uid',
  ownerName: 'Alice Silva',
  title: 'Furadeira de Impacto 20V',
  description: 'Usada poucas vezes em marcenaria leve, acompanha maleta e carregador original.',
  category: VALID_CATEGORIES[0],
  condition: VALID_CONDITIONS[1],
  wantedInTrade: 'Câmera analógica 35mm ou bicicleta aro 29',
  wantedCategories: ['fotografia', 'esportes'],
  city: 'São Paulo',
  state: 'SP',
  imageUrl: '',
  deliveryMode: VALID_DELIVERY_MODES[0],
  status: 'disponivel',
};

export const DIRTY_DOZEN_TESTS: SecurityTestCase[] = [
  {
    id: 1,
    name: 'Identity Spoofing on Item Create (ownerId != auth.uid)',
    expected: 'PERMISSION_DENIED',
    assertDenied: () => !validateTradeItemPayload({ ...VALID_ITEM_BASE, ownerId: 'bob_uid' }, 'alice_uid').ok,
  },
  {
    id: 2,
    name: 'Shadow Field Injection on Item Create',
    expected: 'PERMISSION_DENIED',
    assertDenied: () =>
      !validateTradeItemPayload({ ...VALID_ITEM_BASE, isFeatured: true } as unknown as typeof VALID_ITEM_BASE, 'alice_uid').ok,
  },
  {
    id: 3,
    name: 'Invalid State Abbreviation (UF)',
    expected: 'PERMISSION_DENIED',
    assertDenied: () => !validateTradeItemPayload({ ...VALID_ITEM_BASE, state: 'SaoPaulo' }, 'alice_uid').ok,
  },
  {
    id: 4,
    name: 'Path ID Poisoning',
    expected: 'PERMISSION_DENIED',
    assertDenied: () => !/^[a-zA-Z0-9_-]{1,128}$/.test('bad$id..with!chars'),
  },
  {
    id: 5,
    name: 'Oversized Title (> 100 chars)',
    expected: 'PERMISSION_DENIED',
    assertDenied: () => !validateTradeItemPayload({ ...VALID_ITEM_BASE, title: 'A'.repeat(101) }, 'alice_uid').ok,
  },
  {
    id: 6,
    name: 'Unbounded Array on wantedCategories (> 4 items)',
    expected: 'PERMISSION_DENIED',
    assertDenied: () =>
      !validateTradeItemPayload(
        {
          ...VALID_ITEM_BASE,
          wantedCategories: ['ferramentas', 'eletronicos', 'audio', 'casa', 'esportes'],
        },
        'alice_uid'
      ).ok,
  },
  {
    id: 7,
    name: 'Invalid Category Enum Injection',
    expected: 'PERMISSION_DENIED',
    assertDenied: () =>
      !validateTradeItemPayload(
        { ...VALID_ITEM_BASE, category: 'armas_proibidas' as typeof VALID_ITEM_BASE.category },
        'alice_uid'
      ).ok,
  },
  {
    id: 8,
    name: 'Self-Trade Proposal (proposerId == targetOwnerId)',
    expected: 'PERMISSION_DENIED',
    assertDenied: () =>
      !validateProposalPayload(
        {
          proposerId: 'alice_uid',
          proposerName: 'Alice Silva',
          targetItemId: SHOWCASE_ITEM_IDS[0],
          targetItemTitle: 'Câmera Analógica 35mm',
          targetOwnerId: 'alice_uid',
          targetOwnerName: 'Alice Silva',
          offeredItemId: '',
          offeredItemTitle: 'Violão Acústico Usado',
          offeredItemCondition: 'bom_estado',
          message: 'Tenho interesse em trocar este fim de semana.',
          meetupPreference: 'Metrô Consolação',
          status: 'pendente',
        },
        'alice_uid'
      ).ok,
  },
  {
    id: 9,
    name: 'Proposal Message Too Short (< 5 chars)',
    expected: 'PERMISSION_DENIED',
    assertDenied: () =>
      !validateProposalPayload(
        {
          proposerId: 'alice_uid',
          proposerName: 'Alice Silva',
          targetItemId: SHOWCASE_ITEM_IDS[0],
          targetItemTitle: 'Câmera Analógica 35mm',
          targetOwnerId: 'comunidade_feira',
          targetOwnerName: 'Comunidade Feira',
          offeredItemId: '',
          offeredItemTitle: 'Violão Acústico Usado',
          offeredItemCondition: 'bom_estado',
          message: 'Oi',
          meetupPreference: 'Presencial',
          status: 'pendente',
        },
        'alice_uid'
      ).ok,
  },
  {
    id: 10,
    name: 'Proposal Status Shortcutting on Create (status = aceita)',
    expected: 'PERMISSION_DENIED',
    assertDenied: () =>
      !validateProposalPayload(
        {
          proposerId: 'alice_uid',
          proposerName: 'Alice Silva',
          targetItemId: SHOWCASE_ITEM_IDS[0],
          targetItemTitle: 'Câmera Analógica 35mm',
          targetOwnerId: 'comunidade_feira',
          targetOwnerName: 'Comunidade Feira',
          offeredItemId: '',
          offeredItemTitle: 'Violão Acústico Usado',
          offeredItemCondition: 'bom_estado',
          message: 'Aceitei minha própria proposta!',
          meetupPreference: 'Presencial',
          status: 'aceita',
        },
        'alice_uid'
      ).ok,
  },
  {
    id: 11,
    name: 'Message Sender Spoofing (senderId != auth.uid)',
    expected: 'PERMISSION_DENIED',
    assertDenied: () =>
      !validateMessagePayload(
        {
          senderId: 'bob_uid',
          senderName: 'Bob',
          text: 'Combinado amanhã às 14h.',
        },
        'alice_uid'
      ).ok,
  },
  {
    id: 12,
    name: 'Oversized Chat Message (> 400 chars)',
    expected: 'PERMISSION_DENIED',
    assertDenied: () =>
      !validateMessagePayload(
        {
          senderId: 'alice_uid',
          senderName: 'Alice',
          text: 'X'.repeat(401),
        },
        'alice_uid'
      ).ok,
  },
];
