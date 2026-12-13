import type { Timestamp } from 'firebase/firestore';
import type {
  DeliveryMode,
  ItemCategory,
  ItemCondition,
  ItemStatus,
  ProposalStatus,
} from '../lib/validation';

export interface TradeItem {
  id: string;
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
  createdAt?: Timestamp | Date | null;
  updatedAt?: Timestamp | Date | null;
  isShowcase?: boolean;
}

export interface TradeProposal {
  id: string;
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
  createdAt?: Timestamp | Date | null;
  updatedAt?: Timestamp | Date | null;
}

export interface ProposalMessage {
  id: string;
  senderId: string;
  senderName: string;
  text: string;
  createdAt?: Timestamp | Date | null;
}

export type TradePreference = 'trocas' | 'trocas_dinheiro';

export interface UserProfile {
  displayName: string;
  city: string;
  state: string;
  bio: string;
  interest?: string;
  tradePreference?: TradePreference;
  tradesCompleted: number;
  createdAt?: Timestamp | Date | null;
  updatedAt?: Timestamp | Date | null;
}

export interface PrivateContact {
  email: string;
  whatsapp: string;
  cep?: string;
  preferredNeighborhood: string;
  updatedAt?: Timestamp | Date | null;
}
