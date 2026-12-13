import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from './firebase';
import {
  validateMessagePayload,
  validateProposalPayload,
  validateTradeItemPayload,
  type ItemStatus,
  type ProposalStatus,
  type TradeItemInput,
  type TradeProposalInput,
} from './validation';
import {
  DEFAULT_SITE_CONFIG,
  sanitizeSiteConfig,
  type SiteConfig,
} from './siteConfig';
import type {
  PrivateContact,
  ProposalMessage,
  TradeItem,
  TradeProposal,
  UserProfile,
} from '../types/feira';

function normalizeTimestampOrder(a?: { toMillis?: () => number } | Date | null, b?: { toMillis?: () => number } | Date | null) {
  const aMs = a ? ('toMillis' in a && typeof a.toMillis === 'function' ? a.toMillis() : a instanceof Date ? a.getTime() : 0) : 0;
  const bMs = b ? ('toMillis' in b && typeof b.toMillis === 'function' ? b.toMillis() : b instanceof Date ? b.getTime() : 0) : 0;
  return bMs - aMs;
}

export async function fetchPublicCatalogItems(): Promise<TradeItem[]> {
  const path = 'items';
  try {
    const q = query(
      collection(db, path),
      where('status', 'in', ['disponivel', 'em_negociacao']),
      limit(30)
    );
    const snap = await getDocs(q);
    const items = snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<TradeItem, 'id'>),
    }));
    items.sort((a, b) => normalizeTimestampOrder(a.createdAt, b.createdAt));
    return items;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export function subscribeToUserItems(
  uid: string,
  onUpdate: (items: TradeItem[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = 'items';
  const q = query(collection(db, path), where('ownerId', '==', uid), limit(30));
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<TradeItem, 'id'>),
      }));
      items.sort((a, b) => normalizeTimestampOrder(a.createdAt, b.createdAt));
      onUpdate(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        if (onError && wrapped instanceof Error) onError(wrapped);
      }
    }
  );
}

export const MAX_ACTIVE_ITEMS_PER_USER = 3;

export async function createTradeItem(input: Omit<TradeItemInput, 'ownerId' | 'status'>): Promise<string> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Faça login com Google para anunciar uma troca.');

  const payload: TradeItemInput = {
    ownerId: uid,
    ownerName: input.ownerName.trim(),
    title: input.title.trim(),
    description: input.description.trim(),
    category: input.category,
    condition: input.condition,
    wantedInTrade: input.wantedInTrade.trim(),
    wantedCategories: input.wantedCategories.slice(0, 4),
    city: input.city.trim(),
    state: input.state.trim().toUpperCase(),
    imageUrl: input.imageUrl.trim(),
    deliveryMode: input.deliveryMode,
    estimatedValue: typeof input.estimatedValue === 'number' ? Math.round(input.estimatedValue) : 0,
    status: 'disponivel',
  };

  const check = validateTradeItemPayload(payload, uid);
  if (!check.ok) throw new Error(check.error || 'Dados inválidos.');

  const path = 'items';
  try {
    const existingSnap = await getDocs(
      query(collection(db, path), where('ownerId', '==', uid), limit(10))
    );
    const activeCount = existingSnap.docs.filter((d) => d.data().status !== 'trocado').length;
    if (activeCount >= MAX_ACTIVE_ITEMS_PER_USER) {
      throw new Error(
        `Limite de ${MAX_ACTIVE_ITEMS_PER_USER} itens anunciados por usuário atingido. Selecione um item existente para editar ou conclua um anúncio antes de publicar outro.`
      );
    }

    const ref = await addDoc(collection(db, path), {
      ...payload,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return ref.id;
  } catch (error) {
    if (error instanceof Error && error.message.includes('Limite de')) {
      throw error;
    }
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateTradeItemDetails(
  itemId: string,
  currentItem: TradeItem,
  updates: Omit<TradeItemInput, 'ownerId' | 'status'>
): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Faça login para editar seu anúncio.');

  const payload: TradeItemInput = {
    ownerId: currentItem.ownerId,
    ownerName: updates.ownerName.trim(),
    title: updates.title.trim(),
    description: updates.description.trim(),
    category: updates.category,
    condition: updates.condition,
    wantedInTrade: updates.wantedInTrade.trim(),
    wantedCategories: updates.wantedCategories.slice(0, 4),
    city: updates.city.trim(),
    state: updates.state.trim().toUpperCase(),
    imageUrl: updates.imageUrl.trim(),
    deliveryMode: updates.deliveryMode,
    estimatedValue: typeof updates.estimatedValue === 'number' ? Math.round(updates.estimatedValue) : 0,
    status: currentItem.status,
  };

  const check = validateTradeItemPayload(payload, uid);
  if (!check.ok) throw new Error(check.error || 'Dados inválidos.');

  const path = `items/${itemId}`;
  try {
    await updateDoc(doc(db, 'items', itemId), {
      ownerName: payload.ownerName,
      title: payload.title,
      description: payload.description,
      category: payload.category,
      condition: payload.condition,
      wantedInTrade: payload.wantedInTrade,
      wantedCategories: payload.wantedCategories,
      city: payload.city,
      state: payload.state,
      imageUrl: payload.imageUrl,
      deliveryMode: payload.deliveryMode,
      estimatedValue: payload.estimatedValue,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateTradeItemStatus(itemId: string, status: ItemStatus): Promise<void> {
  const path = `items/${itemId}`;
  try {
    await updateDoc(doc(db, 'items', itemId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteTradeItem(itemId: string): Promise<void> {
  const path = `items/${itemId}`;
  try {
    await deleteDoc(doc(db, 'items', itemId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function createTradeProposal(
  input: Omit<TradeProposalInput, 'proposerId' | 'status'>
): Promise<string> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Faça login com Google para enviar uma proposta de troca.');

  const payload: TradeProposalInput = {
    proposerId: uid,
    proposerName: input.proposerName.trim(),
    targetItemId: input.targetItemId,
    targetItemTitle: input.targetItemTitle.trim(),
    targetOwnerId: input.targetOwnerId,
    targetOwnerName: input.targetOwnerName.trim(),
    offeredItemId: input.offeredItemId.trim(),
    offeredItemTitle: input.offeredItemTitle.trim(),
    offeredItemCondition: input.offeredItemCondition,
    message: input.message.trim(),
    meetupPreference: input.meetupPreference.trim(),
    status: 'pendente',
  };

  const check = validateProposalPayload(payload, uid);
  if (!check.ok) throw new Error(check.error || 'Proposta inválida.');

  const path = 'proposals';
  try {
    const ref = await addDoc(collection(db, path), {
      ...payload,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export function subscribeToSentProposals(
  uid: string,
  onUpdate: (proposals: TradeProposal[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = 'proposals';
  const q = query(collection(db, path), where('proposerId', '==', uid), limit(30));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<TradeProposal, 'id'>),
      }));
      list.sort((a, b) => normalizeTimestampOrder(a.createdAt, b.createdAt));
      onUpdate(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        if (onError && wrapped instanceof Error) onError(wrapped);
      }
    }
  );
}

export function subscribeToReceivedProposals(
  uid: string,
  onUpdate: (proposals: TradeProposal[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = 'proposals';
  const q = query(collection(db, path), where('targetOwnerId', '==', uid), limit(30));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<TradeProposal, 'id'>),
      }));
      list.sort((a, b) => normalizeTimestampOrder(a.createdAt, b.createdAt));
      onUpdate(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        if (onError && wrapped instanceof Error) onError(wrapped);
      }
    }
  );
}

export async function updateProposalStatus(
  proposalId: string,
  status: Exclude<ProposalStatus, 'pendente'>
): Promise<void> {
  const path = `proposals/${proposalId}`;
  try {
    await updateDoc(doc(db, 'proposals', proposalId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export function subscribeToProposalMessages(
  proposalId: string,
  onUpdate: (messages: ProposalMessage[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = `proposals/${proposalId}/messages`;
  const q = query(collection(db, 'proposals', proposalId, 'messages'), orderBy('createdAt', 'asc'), limit(50));
  return onSnapshot(
    q,
    (snap) => {
      const msgs = snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<ProposalMessage, 'id'>),
      }));
      onUpdate(msgs);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        if (onError && wrapped instanceof Error) onError(wrapped);
      }
    }
  );
}

export async function sendProposalMessage(
  proposalId: string,
  senderName: string,
  text: string
): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Faça login para enviar mensagens.');

  const payload = {
    senderId: uid,
    senderName: senderName.trim(),
    text: text.trim(),
  };

  const check = validateMessagePayload(payload, uid);
  if (!check.ok) throw new Error(check.error || 'Mensagem inválida.');

  const path = `proposals/${proposalId}/messages`;
  try {
    await addDoc(collection(db, 'proposals', proposalId, 'messages'), {
      ...payload,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function loadUserProfile(uid: string): Promise<UserProfile | null> {
  const path = `users/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    if (!snap.exists()) return null;
    return snap.data() as UserProfile;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveUserProfile(
  uid: string,
  profile: {
    displayName: string;
    city: string;
    state: string;
    bio: string;
    interest?: string;
    tradePreference?: 'trocas' | 'trocas_dinheiro';
  },
  exists: boolean
): Promise<void> {
  const path = `users/${uid}`;
  const clean = {
    displayName: profile.displayName.trim().slice(0, 80),
    city: profile.city.trim().slice(0, 60),
    state: profile.state.trim().toUpperCase().slice(0, 2),
    bio: profile.bio.trim().slice(0, 300),
    interest: (profile.interest ?? '').trim().slice(0, 240),
    tradePreference: profile.tradePreference ?? 'trocas',
  };

  try {
    if (exists) {
      await updateDoc(doc(db, 'users', uid), {
        ...clean,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(doc(db, 'users', uid), {
        ...clean,
        tradesCompleted: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, exists ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function loadPrivateContact(uid: string): Promise<PrivateContact | null> {
  const path = `users/${uid}/private/contact`;
  try {
    const snap = await getDoc(doc(db, 'users', uid, 'private', 'contact'));
    if (!snap.exists()) return null;
    return snap.data() as PrivateContact;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function savePrivateContact(
  uid: string,
  contact: {
    email: string;
    whatsapp: string;
    cep?: string;
    preferredNeighborhood: string;
  },
  exists: boolean
): Promise<void> {
  const path = `users/${uid}/private/contact`;
  const clean = {
    email: contact.email.trim().slice(0, 120),
    whatsapp: contact.whatsapp.trim().slice(0, 24),
    cep: (contact.cep ?? '').trim().slice(0, 12),
    preferredNeighborhood: contact.preferredNeighborhood.trim().slice(0, 80),
  };

  try {
    if (exists) {
      await updateDoc(doc(db, 'users', uid, 'private', 'contact'), {
        ...clean,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(doc(db, 'users', uid, 'private', 'contact'), {
        ...clean,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, exists ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export function subscribeToSiteConfig(
  onUpdate: (config: SiteConfig) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = 'siteConfig/main';
  return onSnapshot(
    doc(db, 'siteConfig', 'main'),
    (snap) => {
      if (!snap.exists()) {
        onUpdate(DEFAULT_SITE_CONFIG);
        return;
      }
      onUpdate(sanitizeSiteConfig(snap.data() as Partial<SiteConfig>));
    },
    (error) => {
      onUpdate(DEFAULT_SITE_CONFIG);
      try {
        handleFirestoreError(error, OperationType.GET, path);
      } catch (wrapped) {
        if (onError && wrapped instanceof Error) onError(wrapped);
      }
    }
  );
}

export async function saveSiteConfig(config: SiteConfig): Promise<void> {
  const currentUser = auth.currentUser;
  if (!currentUser || !currentUser.email) {
    throw new Error('Faça login com a conta de administrador para salvar a interface.');
  }

  const clean = sanitizeSiteConfig(config);
  const path = 'siteConfig/main';

  try {
    const docRef = doc(db, 'siteConfig', 'main');
    const payload = {
      ...clean,
      updatedBy: currentUser.email.slice(0, 120),
      updatedAt: serverTimestamp(),
    };
    await setDoc(docRef, payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export function subscribeToAllProposalsAdmin(
  onUpdate: (proposals: TradeProposal[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = 'proposals';
  const q = query(collection(db, path), limit(100));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<TradeProposal, 'id'>),
      }));
      list.sort((a, b) => normalizeTimestampOrder(a.updatedAt ?? a.createdAt, b.updatedAt ?? b.createdAt));
      onUpdate(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        if (onError && wrapped instanceof Error) onError(wrapped);
      }
    }
  );
}
