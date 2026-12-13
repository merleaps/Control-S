import { COMMUNITY_REPUTATION } from '../data/showcaseItems';
import { CATEGORY_LABELS } from './validation';
import type { TradeItem, TradeProposal } from '../types/feira';

export interface DirectoryTrader {
  id: string;
  ownerId: string;
  name: string;
  city: string;
  state: string;
  specialty: string;
  rating: number;
  completedTrades: number;
  positiveFeedbackRate: string;
  memberSince: string;
  items: TradeItem[];
  activeThreadId: string | null;
  activeThreadsCount: number;
}

function parseRatingFromFeedback(rate: string): number {
  const match = rate.match(/(\d+)/);
  if (!match) return 5.0;
  const pct = Number(match[1]);
  if (pct >= 100) return 5.0;
  if (pct >= 98) return 4.9;
  if (pct >= 95) return 4.8;
  if (pct >= 90) return 4.7;
  return 4.5;
}

export function buildTraderDirectory(
  catalogItems: TradeItem[],
  receivedProposals: TradeProposal[],
  sentProposals: TradeProposal[],
  currentUserId: string | null
): DirectoryTrader[] {
  const byKey: Record<string, DirectoryTrader> = {};
  const allProposals = [...receivedProposals, ...sentProposals];

  const findThreadsForTrader = (ownerId: string, name: string, itemIds: Set<string>) => {
    const matches = allProposals.filter((p) => {
      if (p.status !== 'pendente' && p.status !== 'aceita') return false;
      if (ownerId !== 'comunidade_feira' && (p.targetOwnerId === ownerId || p.proposerId === ownerId)) {
        return true;
      }
      if (itemIds.has(p.targetItemId)) return true;
      return p.targetOwnerName === name || p.proposerName === name;
    });
    return {
      activeThreadId: matches[0]?.id ?? null,
      activeThreadsCount: matches.length,
    };
  };

  // 1. Seed community traders with verified reputation
  for (const member of COMMUNITY_REPUTATION) {
    const memberItems = catalogItems.filter(
      (item) => item.id === member.showcaseItemId || item.ownerName === member.name
    );
    const itemIdSet = new Set(memberItems.map((i) => i.id));
    const { activeThreadId, activeThreadsCount } = findThreadsForTrader(
      'comunidade_feira',
      member.name,
      itemIdSet
    );

    const key = `community:${member.name.toLowerCase()}`;
    byKey[key] = {
      id: key,
      ownerId: memberItems[0]?.ownerId ?? 'comunidade_feira',
      name: member.name,
      city: member.city,
      state: member.state,
      specialty: member.specialty,
      rating: parseRatingFromFeedback(member.positiveFeedbackRate),
      completedTrades: member.completedTrades,
      positiveFeedbackRate: member.positiveFeedbackRate,
      memberSince: member.memberSince,
      items: memberItems,
      activeThreadId,
      activeThreadsCount,
    };
  }

  // 2. Include live advertisers from Firestore catalog (excluding current user)
  for (const item of catalogItems) {
    if (item.ownerId === 'comunidade_feira') continue;
    if (currentUserId && item.ownerId === currentUserId) continue;

    const key = `user:${item.ownerId}`;
    const existing = byKey[key];
    if (existing) {
      if (!existing.items.some((i) => i.id === item.id)) {
        existing.items.push(item);
      }
    } else {
      const ownerItems = catalogItems.filter((i) => i.ownerId === item.ownerId);
      const itemIdSet = new Set(ownerItems.map((i) => i.id));
      const { activeThreadId, activeThreadsCount } = findThreadsForTrader(
        item.ownerId,
        item.ownerName,
        itemIdSet
      );

      byKey[key] = {
        id: key,
        ownerId: item.ownerId,
        name: item.ownerName,
        city: item.city || 'São Paulo',
        state: item.state || 'SP',
        specialty: `${CATEGORY_LABELS[item.category]} e trocas diretas`,
        rating: 5.0,
        completedTrades: Math.max(1, ownerItems.length),
        positiveFeedbackRate: '100% positivas',
        memberSince: '2026',
        items: ownerItems,
        activeThreadId,
        activeThreadsCount,
      };
    }
  }

  // 3. Include any negotiation counterparty not yet in the directory
  for (const proposal of allProposals) {
    const isTargetMe = currentUserId && proposal.targetOwnerId === currentUserId;
    const otherId = isTargetMe ? proposal.proposerId : proposal.targetOwnerId;
    const otherName = isTargetMe ? proposal.proposerName : proposal.targetOwnerName;
    if (!otherId || otherId === 'comunidade_feira' || otherId === currentUserId) continue;

    const key = `user:${otherId}`;
    if (!byKey[key]) {
      byKey[key] = {
        id: key,
        ownerId: otherId,
        name: otherName,
        city: 'São Paulo',
        state: 'SP',
        specialty: 'Participante ativo nas negociações',
        rating: 5.0,
        completedTrades: 1,
        positiveFeedbackRate: '100% positivas',
        memberSince: '2026',
        items: [],
        activeThreadId: proposal.id,
        activeThreadsCount: 1,
      };
    }
  }

  // Sort: users with active chats first, then highest star rating, then most completed trades
  return Object.values(byKey).sort((a, b) => {
    if (b.activeThreadsCount !== a.activeThreadsCount) {
      return b.activeThreadsCount - a.activeThreadsCount;
    }
    if (b.rating !== a.rating) {
      return b.rating - a.rating;
    }
    return b.completedTrades - a.completedTrades;
  });
}

export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'FR';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}
