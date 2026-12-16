import { useCallback, useEffect, useState } from 'react';
import {
  User,
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
} from 'firebase/auth';
import {
  Timestamp,
  collection,
  deleteDoc,
  doc,
  getDocs,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  OperationType,
  auth,
  db,
  googleProvider,
  handleFirestoreError,
} from './firebase';
import {
  ColorCode,
  DailyExpense,
  DespesaCatalogItem,
  DespesaColorCode,
  DespesaEntry,
  ExpenseDataset,
  IncomeLineItem,
  InputMethod,
  InternetCompany,
  InternetPurchase,
  MonthlyBill,
  MonthlyIncome,
  UnplannedExpense,
} from '../types/expenses';
import { addDaysISO, getCurrentMonthKey, getTodayISO, shiftMonthKey } from './format';

const LOCAL_STORAGE_KEY = 'controle_gastos_local_v1';

const EMPTY_DATASET: ExpenseDataset = {
  dailyExpenses: [],
  monthlyBills: [],
  despesaCatalog: [],
  despesaEntries: [],
  internetCompanies: [],
  internetPurchases: [],
  unplannedExpenses: [],
  monthlyIncomes: [],
};

function makeLocalId(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

function mapFirebaseAuthError(err: unknown): string {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code ?? '')
      : '';
  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'E-mail ou senha incorretos. Confira os dados e tente novamente.';
    case 'auth/email-already-in-use':
      return 'Este e-mail já possui uma conta cadastrada. Faça login ou recupere a senha.';
    case 'auth/weak-password':
      return 'A senha precisa ter pelo menos 6 caracteres.';
    case 'auth/invalid-email':
      return 'Digite um endereço de e-mail válido.';
    case 'auth/too-many-requests':
      return 'Muitas tentativas em sequência. Aguarde alguns instantes e tente novamente.';
    case 'auth/operation-not-allowed':
      return 'O login com E-mail e Senha ainda precisa ser ativado no Console do Firebase (Authentication → Sign-in method → E-mail/senha).';
    case 'auth/popup-closed-by-user':
      return 'Login com Google cancelado.';
    case 'auth/unauthorized-domain':
      return 'Este domínio ainda não foi autorizado no Firebase Authentication.';
    case 'auth/network-request-failed':
      return 'Sem conexão com a internet. Verifique sua rede e tente novamente.';
    default:
      return err instanceof Error ? err.message : 'Não foi possível concluir a autenticação.';
  }
}

function toMs(val: unknown): number {
  if (val instanceof Timestamp) return val.toMillis();
  if (typeof val === 'number') return val;
  return Date.now();
}

function loadLocalDataset(): ExpenseDataset {
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (!raw) return EMPTY_DATASET;
    const parsed = JSON.parse(raw) as Partial<ExpenseDataset>;
    return {
      dailyExpenses: Array.isArray(parsed.dailyExpenses) ? parsed.dailyExpenses : [],
      monthlyBills: Array.isArray(parsed.monthlyBills) ? parsed.monthlyBills : [],
      despesaCatalog: Array.isArray(parsed.despesaCatalog) ? parsed.despesaCatalog : [],
      despesaEntries: Array.isArray(parsed.despesaEntries) ? parsed.despesaEntries : [],
      internetCompanies: Array.isArray(parsed.internetCompanies) ? parsed.internetCompanies : [],
      internetPurchases: Array.isArray(parsed.internetPurchases) ? parsed.internetPurchases : [],
      unplannedExpenses: Array.isArray(parsed.unplannedExpenses) ? parsed.unplannedExpenses : [],
      monthlyIncomes: Array.isArray(parsed.monthlyIncomes) ? parsed.monthlyIncomes : [],
    };
  } catch {
    return EMPTY_DATASET;
  }
}

function saveLocalDataset(dataset: ExpenseDataset): void {
  try {
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(dataset));
  } catch {
    // ignore storage quota failures
  }
}

export function buildSampleDataset(ownerId: string): ExpenseDataset {
  const today = getTodayISO();
  const currentMonth = getCurrentMonthKey();
  const prevMonth = shiftMonthKey(currentMonth, -1);
  const twoMonthsAgo = shiftMonthKey(currentMonth, -2);
  const now = Date.now();

  const catAlmocoId = makeLocalId('cat');
  const catLancheId = makeLocalId('cat');
  const catDetergenteId = makeLocalId('cat');
  const catExtraId = makeLocalId('cat');

  const compShopeeId = makeLocalId('comp');
  const compMlId = makeLocalId('comp');
  const compAmazonId = makeLocalId('comp');

  return {
    dailyExpenses: [
      { id: makeLocalId('day'), ownerId, description: 'Café expresso na padaria', amount: 8.5, date: today, inputMethod: 'voz', transcript: 'Gastei oito e cinquenta num café expresso na padaria', createdAtMs: now - 1000 },
      { id: makeLocalId('day'), ownerId, description: 'Passagem de ônibus', amount: 4.8, date: today, inputMethod: 'texto', createdAtMs: now - 2000 },
      { id: makeLocalId('day'), ownerId, description: 'Doce de leite e água', amount: 11.2, date: addDaysISO(today, -2), inputMethod: 'voz', transcript: 'Comprei doce de leite e água por onze e vinte', createdAtMs: now - 3000 },
      { id: makeLocalId('day'), ownerId, description: 'Passagem de ônibus ida e volta', amount: 9.6, date: addDaysISO(today, -6), inputMethod: 'texto', createdAtMs: now - 4000 },
      { id: makeLocalId('day'), ownerId, description: 'Pão de queijo e café', amount: 14.0, date: addDaysISO(today, -9), inputMethod: 'voz', createdAtMs: now - 5000 },
      { id: makeLocalId('day'), ownerId, description: 'Café e estacionamento rápido', amount: 22.0, date: `${prevMonth}-14`, inputMethod: 'texto', createdAtMs: now - 6000 },
      { id: makeLocalId('day'), ownerId, description: 'Transporte e lanches da semana', amount: 64.5, date: `${twoMonthsAgo}-18`, inputMethod: 'texto', createdAtMs: now - 7000 },
    ],
    monthlyBills: [
      { id: makeLocalId('bill'), ownerId, name: 'Aluguel', amount: 1450.0, priority: 'vermelho', dueDay: 5, paid: true, monthKey: currentMonth, createdAtMs: now - 1000 },
      { id: makeLocalId('bill'), ownerId, name: 'Energia Elétrica', amount: 218.4, priority: 'vermelho', dueDay: 10, paid: true, monthKey: currentMonth, createdAtMs: now - 2000 },
      { id: makeLocalId('bill'), ownerId, name: 'Internet Fibra', amount: 119.9, priority: 'amarelo', dueDay: 15, paid: false, monthKey: currentMonth, createdAtMs: now - 3000 },
      { id: makeLocalId('bill'), ownerId, name: 'Plano Celular', amount: 59.9, priority: 'azul', dueDay: 20, paid: false, monthKey: currentMonth, createdAtMs: now - 4000 },
      { id: makeLocalId('bill'), ownerId, name: 'Streaming', amount: 39.9, priority: 'verde', dueDay: 25, paid: false, monthKey: currentMonth, createdAtMs: now - 5000 },
      { id: makeLocalId('bill'), ownerId, name: 'Aluguel', amount: 1450.0, priority: 'vermelho', dueDay: 5, paid: true, monthKey: prevMonth, createdAtMs: now - 6000 },
      { id: makeLocalId('bill'), ownerId, name: 'Energia Elétrica', amount: 196.2, priority: 'vermelho', dueDay: 10, paid: true, monthKey: prevMonth, createdAtMs: now - 7000 },
      { id: makeLocalId('bill'), ownerId, name: 'Internet Fibra', amount: 119.9, priority: 'amarelo', dueDay: 15, paid: true, monthKey: prevMonth, createdAtMs: now - 8000 },
      { id: makeLocalId('bill'), ownerId, name: 'Aluguel', amount: 1450.0, priority: 'vermelho', dueDay: 5, paid: true, monthKey: twoMonthsAgo, createdAtMs: now - 9000 },
    ],
    despesaCatalog: [
      { id: catAlmocoId, ownerId, name: 'Almoço / Marmita', colorCategory: 'vermelho', defaultAmount: 28.0, createdAtMs: now - 1000 },
      { id: catLancheId, ownerId, name: 'Lanche da tarde', colorCategory: 'amarelo', defaultAmount: 15.0, createdAtMs: now - 2000 },
      { id: catDetergenteId, ownerId, name: 'Detergente e sabão', colorCategory: 'azul', defaultAmount: 24.5, createdAtMs: now - 3000 },
      { id: catExtraId, ownerId, name: 'Sobremesa especial', colorCategory: 'verde', defaultAmount: 18.0, createdAtMs: now - 4000 },
    ],
    despesaEntries: [
      { id: makeLocalId('desp'), ownerId, catalogItemId: catAlmocoId, name: 'Almoço / Marmita', colorCategory: 'vermelho', amount: 32.0, date: today, inputMethod: 'voz', transcript: 'Almoço trinta e dois reais', createdAtMs: now - 1000 },
      { id: makeLocalId('desp'), ownerId, catalogItemId: catAlmocoId, name: 'Supermercado refeição', colorCategory: 'vermelho', amount: 248.5, date: addDaysISO(today, -3), inputMethod: 'texto', createdAtMs: now - 2000 },
      { id: makeLocalId('desp'), ownerId, catalogItemId: catLancheId, name: 'Lanche da tarde', colorCategory: 'amarelo', amount: 19.5, date: addDaysISO(today, -1), inputMethod: 'voz', createdAtMs: now - 3000 },
      { id: makeLocalId('desp'), ownerId, catalogItemId: catDetergenteId, name: 'Detergente e sabão', colorCategory: 'azul', amount: 64.9, date: addDaysISO(today, -5), inputMethod: 'texto', createdAtMs: now - 4000 },
      { id: makeLocalId('desp'), ownerId, catalogItemId: catExtraId, name: 'Sobremesa especial', colorCategory: 'verde', amount: 26.0, date: addDaysISO(today, -8), inputMethod: 'texto', createdAtMs: now - 5000 },
      { id: makeLocalId('desp'), ownerId, catalogItemId: catAlmocoId, name: 'Compras do mês', colorCategory: 'vermelho', amount: 410.0, date: `${prevMonth}-12`, inputMethod: 'texto', createdAtMs: now - 6000 },
      { id: makeLocalId('desp'), ownerId, catalogItemId: catDetergenteId, name: 'Produtos de limpeza', colorCategory: 'azul', amount: 88.0, date: `${prevMonth}-19`, inputMethod: 'texto', createdAtMs: now - 7000 },
    ],
    internetCompanies: [
      { id: compShopeeId, ownerId, name: 'Shopee', website: 'shopee.com.br', createdAtMs: now - 1000 },
      { id: compMlId, ownerId, name: 'Mercado Livre', website: 'mercadolivre.com.br', createdAtMs: now - 2000 },
      { id: compAmazonId, ownerId, name: 'Amazon', website: 'amazon.com.br', createdAtMs: now - 3000 },
    ],
    internetPurchases: [
      { id: makeLocalId('net'), ownerId, companyId: compShopeeId, companyName: 'Shopee', itemName: 'Cabo USB-C reforçado 2m', amount: 34.9, date: addDaysISO(today, -2), installments: 1, createdAtMs: now - 1000 },
      { id: makeLocalId('net'), ownerId, companyId: compMlId, companyName: 'Mercado Livre', itemName: 'Organizador de mesa', amount: 89.9, date: addDaysISO(today, -7), installments: 2, createdAtMs: now - 2000 },
      { id: makeLocalId('net'), ownerId, companyId: compAmazonId, companyName: 'Amazon', itemName: 'Livro de finanças pessoais', amount: 54.0, date: `${prevMonth}-16`, installments: 1, createdAtMs: now - 3000 },
    ],
    unplannedExpenses: [
      { id: makeLocalId('imp'), ownerId, description: 'Farmácia — remédio gripe', amount: 78.4, date: addDaysISO(today, -4), reason: 'Resfriado repentino', createdAtMs: now - 1000 },
      { id: makeLocalId('imp'), ownerId, description: 'Chaveiro emergencial', amount: 120.0, date: `${prevMonth}-22`, reason: 'Chave quebrou na fechadura', createdAtMs: now - 2000 },
    ],
    monthlyIncomes: [
      {
        id: `${ownerId}_${currentMonth}`,
        ownerId,
        monthKey: currentMonth,
        grossSalary: 4800.0,
        deductions: [
          { id: 'ded_inss', name: 'INSS', amount: 486.2 },
          { id: 'ded_irrf', name: 'IRRF', amount: 215.4 },
          { id: 'ded_vt', name: 'Vale Transporte', amount: 180.0 },
        ],
        extraIncomes: [],
        createdAtMs: now - 1000,
      },
    ],
  };
}

export function useExpenseStore() {
  const [user, setUser] = useState<User | null>(null);
  const [isEmailVerified, setIsEmailVerified] = useState(false);
  const [authReady, setAuthReady] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [data, setData] = useState<ExpenseDataset>(() => loadLocalDataset());

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setIsEmailVerified(Boolean(firebaseUser?.emailVerified));
      setAuthReady(true);
      if (!firebaseUser) {
        setData(loadLocalDataset());
      }
    });
    return () => unsub();
  }, []);

  // Persist local mode whenever signed out
  useEffect(() => {
    if (authReady && !user) {
      saveLocalDataset(data);
    }
  }, [authReady, user, data]);

  // Real-time Firestore subscriptions when authenticated and verified
  useEffect(() => {
    if (!user || !isEmailVerified) return;
    setSyncing(true);
    const uid = user.uid;

    const unsubDaily = onSnapshot(
      query(collection(db, 'dailyExpenses'), where('ownerId', '==', uid)),
      (snap) => {
        const items: DailyExpense[] = snap.docs
          .map((d) => {
            const raw = d.data();
            return {
              id: d.id,
              ownerId: String(raw.ownerId ?? uid),
              description: String(raw.description ?? ''),
              amount: Number(raw.amount ?? 0),
              date: String(raw.date ?? getTodayISO()),
              inputMethod: (raw.inputMethod === 'voz' ? 'voz' : 'texto') as InputMethod,
              transcript: typeof raw.transcript === 'string' ? raw.transcript : undefined,
              notes: typeof raw.notes === 'string' ? raw.notes : undefined,
              createdAtMs: toMs(raw.createdAt),
            };
          })
          .sort((a, b) => b.date.localeCompare(a.date) || b.createdAtMs - a.createdAtMs);
        setData((prev) => ({ ...prev, dailyExpenses: items }));
        setSyncing(false);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'dailyExpenses')
    );

    const unsubBills = onSnapshot(
      query(collection(db, 'monthlyBills'), where('ownerId', '==', uid)),
      (snap) => {
        const items: MonthlyBill[] = snap.docs
          .map((d) => {
            const raw = d.data();
            return {
              id: d.id,
              ownerId: String(raw.ownerId ?? uid),
              name: String(raw.name ?? ''),
              amount: Number(raw.amount ?? 0),
              priority: (raw.priority as ColorCode) || 'azul',
              dueDay: Number(raw.dueDay ?? 1),
              paid: Boolean(raw.paid),
              monthKey: String(raw.monthKey ?? getCurrentMonthKey()),
              notes: typeof raw.notes === 'string' ? raw.notes : undefined,
              createdAtMs: toMs(raw.createdAt),
            };
          })
          .sort((a, b) => a.dueDay - b.dueDay || b.createdAtMs - a.createdAtMs);
        setData((prev) => ({ ...prev, monthlyBills: items }));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'monthlyBills')
    );

    const unsubCatalog = onSnapshot(
      query(collection(db, 'despesaCatalog'), where('ownerId', '==', uid)),
      (snap) => {
        const items: DespesaCatalogItem[] = snap.docs
          .map((d) => {
            const raw = d.data();
            return {
              id: d.id,
              ownerId: String(raw.ownerId ?? uid),
              name: String(raw.name ?? ''),
              colorCategory: (raw.colorCategory as DespesaColorCode) || 'verde',
              defaultAmount: typeof raw.defaultAmount === 'number' ? raw.defaultAmount : undefined,
              createdAtMs: toMs(raw.createdAt),
            };
          })
          .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
        setData((prev) => ({ ...prev, despesaCatalog: items }));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'despesaCatalog')
    );

    const unsubEntries = onSnapshot(
      query(collection(db, 'despesaEntries'), where('ownerId', '==', uid)),
      (snap) => {
        const items: DespesaEntry[] = snap.docs
          .map((d) => {
            const raw = d.data();
            return {
              id: d.id,
              ownerId: String(raw.ownerId ?? uid),
              catalogItemId: String(raw.catalogItemId ?? ''),
              name: String(raw.name ?? ''),
              colorCategory: (raw.colorCategory as DespesaColorCode) || 'verde',
              amount: Number(raw.amount ?? 0),
              date: String(raw.date ?? getTodayISO()),
              inputMethod: (raw.inputMethod === 'voz' ? 'voz' : 'texto') as InputMethod,
              transcript: typeof raw.transcript === 'string' ? raw.transcript : undefined,
              createdAtMs: toMs(raw.createdAt),
            };
          })
          .sort((a, b) => b.date.localeCompare(a.date) || b.createdAtMs - a.createdAtMs);
        setData((prev) => ({ ...prev, despesaEntries: items }));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'despesaEntries')
    );

    const unsubCompanies = onSnapshot(
      query(collection(db, 'internetCompanies'), where('ownerId', '==', uid)),
      (snap) => {
        const items: InternetCompany[] = snap.docs
          .map((d) => {
            const raw = d.data();
            return {
              id: d.id,
              ownerId: String(raw.ownerId ?? uid),
              name: String(raw.name ?? ''),
              website: typeof raw.website === 'string' ? raw.website : undefined,
              createdAtMs: toMs(raw.createdAt),
            };
          })
          .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
        setData((prev) => ({ ...prev, internetCompanies: items }));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'internetCompanies')
    );

    const unsubPurchases = onSnapshot(
      query(collection(db, 'internetPurchases'), where('ownerId', '==', uid)),
      (snap) => {
        const items: InternetPurchase[] = snap.docs
          .map((d) => {
            const raw = d.data();
            return {
              id: d.id,
              ownerId: String(raw.ownerId ?? uid),
              companyId: String(raw.companyId ?? ''),
              companyName: String(raw.companyName ?? ''),
              itemName: String(raw.itemName ?? ''),
              amount: Number(raw.amount ?? 0),
              date: String(raw.date ?? getTodayISO()),
              installments: Number(raw.installments ?? 1),
              notes: typeof raw.notes === 'string' ? raw.notes : undefined,
              createdAtMs: toMs(raw.createdAt),
            };
          })
          .sort((a, b) => b.date.localeCompare(a.date) || b.createdAtMs - a.createdAtMs);
        setData((prev) => ({ ...prev, internetPurchases: items }));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'internetPurchases')
    );

    const unsubUnplanned = onSnapshot(
      query(collection(db, 'unplannedExpenses'), where('ownerId', '==', uid)),
      (snap) => {
        const items: UnplannedExpense[] = snap.docs
          .map((d) => {
            const raw = d.data();
            return {
              id: d.id,
              ownerId: String(raw.ownerId ?? uid),
              description: String(raw.description ?? ''),
              amount: Number(raw.amount ?? 0),
              date: String(raw.date ?? getTodayISO()),
              reason: typeof raw.reason === 'string' ? raw.reason : undefined,
              createdAtMs: toMs(raw.createdAt),
            };
          })
          .sort((a, b) => b.date.localeCompare(a.date) || b.createdAtMs - a.createdAtMs);
        setData((prev) => ({ ...prev, unplannedExpenses: items }));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'unplannedExpenses')
    );

    const parseLineItems = (rawList: unknown, max: number): IncomeLineItem[] => {
      if (!Array.isArray(rawList)) return [];
      return rawList
        .slice(0, max)
        .filter((x) => x && typeof x === 'object')
        .map((x, idx) => {
          const rec = x as Record<string, unknown>;
          return {
            id: typeof rec.id === 'string' && rec.id ? rec.id : `item_${idx}`,
            name: String(rec.name ?? '').slice(0, 80),
            amount: Math.max(0, Math.round(Number(rec.amount ?? 0) * 100) / 100),
          };
        })
        .filter((x) => x.name.trim().length > 0 && x.amount > 0);
    };

    const unsubIncomes = onSnapshot(
      query(collection(db, 'monthlyIncomes'), where('ownerId', '==', uid)),
      (snap) => {
        const items: MonthlyIncome[] = snap.docs
          .map((d) => {
            const raw = d.data();
            return {
              id: d.id,
              ownerId: String(raw.ownerId ?? uid),
              monthKey: String(raw.monthKey ?? getCurrentMonthKey()),
              grossSalary: Math.max(0, Math.round(Number(raw.grossSalary ?? 0) * 100) / 100),
              deductions: parseLineItems(raw.deductions, 30),
              extraIncomes: parseLineItems(raw.extraIncomes, 20),
              notes: typeof raw.notes === 'string' ? raw.notes : undefined,
              createdAtMs: toMs(raw.createdAt),
            };
          })
          .sort((a, b) => b.monthKey.localeCompare(a.monthKey));
        setData((prev) => ({ ...prev, monthlyIncomes: items }));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'monthlyIncomes')
    );

    return () => {
      unsubDaily();
      unsubBills();
      unsubCatalog();
      unsubEntries();
      unsubCompanies();
      unsubPurchases();
      unsubUnplanned();
      unsubIncomes();
    };
  }, [user, isEmailVerified]);

  const loginWithGoogle = useCallback(async (): Promise<boolean> => {
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
      return true;
    } catch (err) {
      setAuthError(mapFirebaseAuthError(err));
      return false;
    }
  }, []);

  const loginWithEmail = useCallback(async (email: string, password: string): Promise<boolean> => {
    setAuthError(null);
    const cleanEmail = email.trim();
    if (!cleanEmail || !password) {
      setAuthError('Preencha seu e-mail e sua senha.');
      return false;
    }
    try {
      await signInWithEmailAndPassword(auth, cleanEmail, password);
      return true;
    } catch (err) {
      setAuthError(mapFirebaseAuthError(err));
      return false;
    }
  }, []);

  const registerWithEmail = useCallback(
    async (name: string, email: string, password: string): Promise<boolean> => {
      setAuthError(null);
      const cleanEmail = email.trim();
      const cleanName = name.trim().slice(0, 60);
      if (!cleanEmail || password.length < 6) {
        setAuthError('Informe um e-mail válido e uma senha com pelo menos 6 caracteres.');
        return false;
      }
      try {
        const cred = await createUserWithEmailAndPassword(auth, cleanEmail, password);
        if (cleanName) {
          await updateProfile(cred.user, { displayName: cleanName });
        }
        try {
          await sendEmailVerification(cred.user);
        } catch {
          // Verification resend button remains available on verification screen
        }
        setUser(cred.user);
        setIsEmailVerified(Boolean(cred.user.emailVerified));
        return true;
      } catch (err) {
        setAuthError(mapFirebaseAuthError(err));
        return false;
      }
    },
    []
  );

  const sendPasswordReset = useCallback(async (email: string): Promise<boolean> => {
    setAuthError(null);
    const cleanEmail = email.trim();
    if (!cleanEmail) {
      setAuthError('Digite seu e-mail para receber o link de redefinição de senha.');
      return false;
    }
    try {
      await sendPasswordResetEmail(auth, cleanEmail);
      return true;
    } catch (err) {
      setAuthError(mapFirebaseAuthError(err));
      return false;
    }
  }, []);

  const resendVerificationEmail = useCallback(async (): Promise<boolean> => {
    setAuthError(null);
    const current = auth.currentUser;
    if (!current) return false;
    try {
      await sendEmailVerification(current);
      return true;
    } catch (err) {
      setAuthError(mapFirebaseAuthError(err));
      return false;
    }
  }, []);

  const refreshEmailVerification = useCallback(async (): Promise<boolean> => {
    setAuthError(null);
    const current = auth.currentUser;
    if (!current) return false;
    try {
      await current.reload();
      if (current.emailVerified) {
        await current.getIdToken(true);
        setUser(current);
        setIsEmailVerified(true);
        return true;
      }
      setAuthError('E-mail ainda não confirmado. Clique no link enviado para sua caixa de entrada.');
      return false;
    } catch (err) {
      setAuthError(mapFirebaseAuthError(err));
      return false;
    }
  }, []);

  const logout = useCallback(async () => {
    setAuthError(null);
    setIsEmailVerified(false);
    setData(EMPTY_DATASET);
    await signOut(auth);
  }, []);

  // ---- DIA A DIA ----
  const addDailyExpense = useCallback(
    async (input: {
      description: string;
      amount: number;
      date: string;
      inputMethod: InputMethod;
      transcript?: string;
      notes?: string;
    }) => {
      const cleanDesc = input.description.trim().slice(0, 140);
      const amount = Math.round(input.amount * 100) / 100;
      if (!cleanDesc || amount < 0.01) return;

      if (!user) {
        const item: DailyExpense = {
          id: makeLocalId('day'),
          ownerId: 'local',
          description: cleanDesc,
          amount,
          date: input.date,
          inputMethod: input.inputMethod,
          transcript: input.transcript?.trim() || undefined,
          notes: input.notes?.trim() || undefined,
          createdAtMs: Date.now(),
        };
        setData((prev) => ({
          ...prev,
          dailyExpenses: [item, ...prev.dailyExpenses].sort(
            (a, b) => b.date.localeCompare(a.date) || b.createdAtMs - a.createdAtMs
          ),
        }));
        return;
      }

      const ref = doc(collection(db, 'dailyExpenses'));
      const payload: Record<string, unknown> = {
        ownerId: user.uid,
        description: cleanDesc,
        amount,
        date: input.date,
        inputMethod: input.inputMethod,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (input.transcript?.trim()) payload.transcript = input.transcript.trim().slice(0, 400);
      if (input.notes?.trim()) payload.notes = input.notes.trim().slice(0, 240);
      try {
        await setDoc(ref, payload);
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `dailyExpenses/${ref.id}`);
      }
    },
    [user]
  );

  const deleteDailyExpense = useCallback(
    async (id: string) => {
      if (!user) {
        setData((prev) => ({
          ...prev,
          dailyExpenses: prev.dailyExpenses.filter((item) => item.id !== id),
        }));
        return;
      }
      try {
        await deleteDoc(doc(db, 'dailyExpenses', id));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `dailyExpenses/${id}`);
      }
    },
    [user]
  );

  // ---- CONTAS DO MÊS ----
  const addMonthlyBill = useCallback(
    async (input: {
      name: string;
      amount: number;
      priority: ColorCode;
      dueDay: number;
      paid?: boolean;
      monthKey: string;
      notes?: string;
    }) => {
      const cleanName = input.name.trim().slice(0, 120);
      const amount = Math.round(input.amount * 100) / 100;
      const dueDay = Math.max(1, Math.min(31, Math.round(input.dueDay || 1)));
      if (!cleanName || amount < 0.01) return;

      if (!user) {
        const item: MonthlyBill = {
          id: makeLocalId('bill'),
          ownerId: 'local',
          name: cleanName,
          amount,
          priority: input.priority,
          dueDay,
          paid: Boolean(input.paid),
          monthKey: input.monthKey,
          notes: input.notes?.trim() || undefined,
          createdAtMs: Date.now(),
        };
        setData((prev) => ({
          ...prev,
          monthlyBills: [...prev.monthlyBills, item].sort((a, b) => a.dueDay - b.dueDay),
        }));
        return;
      }

      const ref = doc(collection(db, 'monthlyBills'));
      const payload: Record<string, unknown> = {
        ownerId: user.uid,
        name: cleanName,
        amount,
        priority: input.priority,
        dueDay,
        paid: Boolean(input.paid),
        monthKey: input.monthKey,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (input.notes?.trim()) payload.notes = input.notes.trim().slice(0, 240);
      try {
        await setDoc(ref, payload);
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `monthlyBills/${ref.id}`);
      }
    },
    [user]
  );

  const toggleMonthlyBillPaid = useCallback(
    async (bill: MonthlyBill) => {
      const nextPaid = !bill.paid;
      if (!user) {
        setData((prev) => ({
          ...prev,
          monthlyBills: prev.monthlyBills.map((b) =>
            b.id === bill.id ? { ...b, paid: nextPaid } : b
          ),
        }));
        return;
      }
      try {
        await updateDoc(doc(db, 'monthlyBills', bill.id), {
          paid: nextPaid,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `monthlyBills/${bill.id}`);
      }
    },
    [user]
  );

  const deleteMonthlyBill = useCallback(
    async (id: string) => {
      if (!user) {
        setData((prev) => ({
          ...prev,
          monthlyBills: prev.monthlyBills.filter((b) => b.id !== id),
        }));
        return;
      }
      try {
        await deleteDoc(doc(db, 'monthlyBills', id));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `monthlyBills/${id}`);
      }
    },
    [user]
  );

  // ---- DESPESA (CATÁLOGO PRÉVIO + REGISTROS) ----
  const addDespesaCatalogItem = useCallback(
    async (input: { name: string; colorCategory: DespesaColorCode; defaultAmount?: number }) => {
      const cleanName = input.name.trim().slice(0, 120);
      if (!cleanName) return;
      const defaultAmount =
        typeof input.defaultAmount === 'number' && input.defaultAmount > 0
          ? Math.round(input.defaultAmount * 100) / 100
          : undefined;

      if (!user) {
        const item: DespesaCatalogItem = {
          id: makeLocalId('cat'),
          ownerId: 'local',
          name: cleanName,
          colorCategory: input.colorCategory,
          defaultAmount,
          createdAtMs: Date.now(),
        };
        setData((prev) => ({
          ...prev,
          despesaCatalog: [...prev.despesaCatalog, item].sort((a, b) =>
            a.name.localeCompare(b.name, 'pt-BR')
          ),
        }));
        return;
      }

      const ref = doc(collection(db, 'despesaCatalog'));
      const payload: Record<string, unknown> = {
        ownerId: user.uid,
        name: cleanName,
        colorCategory: input.colorCategory,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (defaultAmount !== undefined) payload.defaultAmount = defaultAmount;
      try {
        await setDoc(ref, payload);
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `despesaCatalog/${ref.id}`);
      }
    },
    [user]
  );

  const deleteDespesaCatalogItem = useCallback(
    async (id: string) => {
      if (!user) {
        setData((prev) => ({
          ...prev,
          despesaCatalog: prev.despesaCatalog.filter((c) => c.id !== id),
        }));
        return;
      }
      try {
        await deleteDoc(doc(db, 'despesaCatalog', id));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `despesaCatalog/${id}`);
      }
    },
    [user]
  );

  const addDespesaEntry = useCallback(
    async (input: {
      catalogItemId?: string;
      name: string;
      colorCategory: DespesaColorCode;
      amount: number;
      date: string;
      inputMethod: InputMethod;
      transcript?: string;
    }) => {
      const cleanName = input.name.trim().slice(0, 120);
      const amount = Math.round(input.amount * 100) / 100;
      if (!cleanName || amount < 0.01) return;

      const catalogItemId = input.catalogItemId?.trim() || '';

      if (!user) {
        const item: DespesaEntry = {
          id: makeLocalId('desp'),
          ownerId: 'local',
          catalogItemId,
          name: cleanName,
          colorCategory: input.colorCategory,
          amount,
          date: input.date,
          inputMethod: input.inputMethod,
          transcript: input.transcript?.trim() || undefined,
          createdAtMs: Date.now(),
        };
        setData((prev) => ({
          ...prev,
          despesaEntries: [item, ...prev.despesaEntries].sort(
            (a, b) => b.date.localeCompare(a.date) || b.createdAtMs - a.createdAtMs
          ),
        }));
        return;
      }

      const ref = doc(collection(db, 'despesaEntries'));
      const payload: Record<string, unknown> = {
        ownerId: user.uid,
        catalogItemId,
        name: cleanName,
        colorCategory: input.colorCategory,
        amount,
        date: input.date,
        inputMethod: input.inputMethod,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (input.transcript?.trim()) payload.transcript = input.transcript.trim().slice(0, 400);
      try {
        await setDoc(ref, payload);
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `despesaEntries/${ref.id}`);
      }
    },
    [user]
  );

  const deleteDespesaEntry = useCallback(
    async (id: string) => {
      if (!user) {
        setData((prev) => ({
          ...prev,
          despesaEntries: prev.despesaEntries.filter((e) => e.id !== id),
        }));
        return;
      }
      try {
        await deleteDoc(doc(db, 'despesaEntries', id));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `despesaEntries/${id}`);
      }
    },
    [user]
  );

  // ---- INTERNET (EMPRESAS + COMPRAS) ----
  const addInternetCompany = useCallback(
    async (input: { name: string; website?: string }): Promise<string | null> => {
      const cleanName = input.name.trim().slice(0, 80);
      if (!cleanName) return null;

      if (!user) {
        const id = makeLocalId('comp');
        const item: InternetCompany = {
          id,
          ownerId: 'local',
          name: cleanName,
          website: input.website?.trim() || undefined,
          createdAtMs: Date.now(),
        };
        setData((prev) => ({
          ...prev,
          internetCompanies: [...prev.internetCompanies, item].sort((a, b) =>
            a.name.localeCompare(b.name, 'pt-BR')
          ),
        }));
        return id;
      }

      const ref = doc(collection(db, 'internetCompanies'));
      const payload: Record<string, unknown> = {
        ownerId: user.uid,
        name: cleanName,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (input.website?.trim()) payload.website = input.website.trim().slice(0, 160);
      try {
        await setDoc(ref, payload);
        return ref.id;
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `internetCompanies/${ref.id}`);
        return null;
      }
    },
    [user]
  );

  const deleteInternetCompany = useCallback(
    async (id: string) => {
      if (!user) {
        setData((prev) => ({
          ...prev,
          internetCompanies: prev.internetCompanies.filter((c) => c.id !== id),
        }));
        return;
      }
      try {
        await deleteDoc(doc(db, 'internetCompanies', id));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `internetCompanies/${id}`);
      }
    },
    [user]
  );

  const addInternetPurchase = useCallback(
    async (input: {
      companyId: string;
      companyName: string;
      itemName: string;
      amount: number;
      date: string;
      installments?: number;
      notes?: string;
    }) => {
      const cleanItem = input.itemName.trim().slice(0, 140);
      const amount = Math.round(input.amount * 100) / 100;
      const installments = Math.max(1, Math.min(48, Math.round(input.installments || 1)));
      if (!input.companyId || !cleanItem || amount < 0.01) return;

      if (!user) {
        const item: InternetPurchase = {
          id: makeLocalId('net'),
          ownerId: 'local',
          companyId: input.companyId,
          companyName: input.companyName.trim().slice(0, 80),
          itemName: cleanItem,
          amount,
          date: input.date,
          installments,
          notes: input.notes?.trim() || undefined,
          createdAtMs: Date.now(),
        };
        setData((prev) => ({
          ...prev,
          internetPurchases: [item, ...prev.internetPurchases].sort(
            (a, b) => b.date.localeCompare(a.date) || b.createdAtMs - a.createdAtMs
          ),
        }));
        return;
      }

      const ref = doc(collection(db, 'internetPurchases'));
      const payload: Record<string, unknown> = {
        ownerId: user.uid,
        companyId: input.companyId,
        companyName: input.companyName.trim().slice(0, 80),
        itemName: cleanItem,
        amount,
        date: input.date,
        installments,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (input.notes?.trim()) payload.notes = input.notes.trim().slice(0, 240);
      try {
        await setDoc(ref, payload);
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `internetPurchases/${ref.id}`);
      }
    },
    [user]
  );

  const deleteInternetPurchase = useCallback(
    async (id: string) => {
      if (!user) {
        setData((prev) => ({
          ...prev,
          internetPurchases: prev.internetPurchases.filter((p) => p.id !== id),
        }));
        return;
      }
      try {
        await deleteDoc(doc(db, 'internetPurchases', id));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `internetPurchases/${id}`);
      }
    },
    [user]
  );

  // ---- IMPREVISTOS ----
  const addUnplannedExpense = useCallback(
    async (input: { description: string; amount: number; date: string; reason?: string }) => {
      const cleanDesc = input.description.trim().slice(0, 140);
      const amount = Math.round(input.amount * 100) / 100;
      if (!cleanDesc || amount < 0.01) return;

      if (!user) {
        const item: UnplannedExpense = {
          id: makeLocalId('imp'),
          ownerId: 'local',
          description: cleanDesc,
          amount,
          date: input.date,
          reason: input.reason?.trim() || undefined,
          createdAtMs: Date.now(),
        };
        setData((prev) => ({
          ...prev,
          unplannedExpenses: [item, ...prev.unplannedExpenses].sort(
            (a, b) => b.date.localeCompare(a.date) || b.createdAtMs - a.createdAtMs
          ),
        }));
        return;
      }

      const ref = doc(collection(db, 'unplannedExpenses'));
      const payload: Record<string, unknown> = {
        ownerId: user.uid,
        description: cleanDesc,
        amount,
        date: input.date,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (input.reason?.trim()) payload.reason = input.reason.trim().slice(0, 240);
      try {
        await setDoc(ref, payload);
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `unplannedExpenses/${ref.id}`);
      }
    },
    [user]
  );

  const deleteUnplannedExpense = useCallback(
    async (id: string) => {
      if (!user) {
        setData((prev) => ({
          ...prev,
          unplannedExpenses: prev.unplannedExpenses.filter((e) => e.id !== id),
        }));
        return;
      }
      try {
        await deleteDoc(doc(db, 'unplannedExpenses', id));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `unplannedExpenses/${id}`);
      }
    },
    [user]
  );

  // ---- GANHOS (SALÁRIO BRUTO, DESCONTOS E EXTRAS POR MÊS) ----
  const saveMonthlyIncome = useCallback(
    async (input: {
      monthKey: string;
      grossSalary: number;
      deductions: IncomeLineItem[];
      extraIncomes: IncomeLineItem[];
      notes?: string;
    }) => {
      const grossSalary = Math.max(0, Math.min(10000000, Math.round(input.grossSalary * 100) / 100));
      const cleanDeductions = input.deductions
        .slice(0, 30)
        .map((d) => ({
          id: d.id || makeLocalId('ded'),
          name: d.name.trim().slice(0, 80),
          amount: Math.max(0, Math.min(10000000, Math.round(d.amount * 100) / 100)),
        }))
        .filter((d) => d.name.length > 0 && d.amount > 0);
      const cleanExtras = input.extraIncomes
        .slice(0, 20)
        .map((e) => ({
          id: e.id || makeLocalId('ext'),
          name: e.name.trim().slice(0, 80),
          amount: Math.max(0, Math.min(10000000, Math.round(e.amount * 100) / 100)),
        }))
        .filter((e) => e.name.length > 0 && e.amount > 0);
      const cleanNotes = input.notes?.trim().slice(0, 240) ?? '';

      if (!user) {
        const localId = `local_${input.monthKey}`;
        setData((prev) => {
          const existing = prev.monthlyIncomes.find((m) => m.monthKey === input.monthKey);
          const nextRecord: MonthlyIncome = {
            id: existing?.id ?? localId,
            ownerId: 'local',
            monthKey: input.monthKey,
            grossSalary,
            deductions: cleanDeductions,
            extraIncomes: cleanExtras,
            notes: cleanNotes || undefined,
            createdAtMs: existing?.createdAtMs ?? Date.now(),
          };
          const others = prev.monthlyIncomes.filter((m) => m.monthKey !== input.monthKey);
          return {
            ...prev,
            monthlyIncomes: [nextRecord, ...others].sort((a, b) =>
              b.monthKey.localeCompare(a.monthKey)
            ),
          };
        });
        return;
      }

      const existing = data.monthlyIncomes.find((m) => m.monthKey === input.monthKey);
      const docId = existing?.id ?? `${user.uid}_${input.monthKey}`;
      const ref = doc(db, 'monthlyIncomes', docId);

      if (existing) {
        try {
          await updateDoc(ref, {
            grossSalary,
            deductions: cleanDeductions,
            extraIncomes: cleanExtras,
            notes: cleanNotes,
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `monthlyIncomes/${docId}`);
        }
      } else {
        const payload: Record<string, unknown> = {
          ownerId: user.uid,
          monthKey: input.monthKey,
          grossSalary,
          deductions: cleanDeductions,
          extraIncomes: cleanExtras,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };
        if (cleanNotes) payload.notes = cleanNotes;
        try {
          await setDoc(ref, payload);
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, `monthlyIncomes/${docId}`);
        }
      }
    },
    [user, data.monthlyIncomes]
  );

  const loadSampleData = useCallback(() => {
    if (user) return;
    setData(buildSampleDataset('local'));
  }, [user]);

  const clearLocalData = useCallback(() => {
    if (user) return;
    setData(EMPTY_DATASET);
    saveLocalDataset(EMPTY_DATASET);
  }, [user]);

  const resetAllRecords = useCallback(async () => {
    if (!user) {
      setData(EMPTY_DATASET);
      saveLocalDataset(EMPTY_DATASET);
      return;
    }

    const uid = user.uid;
    const collectionsToClear = [
      'dailyExpenses',
      'monthlyBills',
      'despesaEntries',
      'despesaCatalog',
      'internetPurchases',
      'internetCompanies',
      'unplannedExpenses',
      'monthlyIncomes',
    ] as const;

    for (const colName of collectionsToClear) {
      try {
        const snap = await getDocs(query(collection(db, colName), where('ownerId', '==', uid)));
        if (snap.empty) continue;

        for (let i = 0; i < snap.docs.length; i += 450) {
          const chunk = snap.docs.slice(i, i + 450);
          const batch = writeBatch(db);
          for (const d of chunk) {
            batch.delete(d.ref);
          }
          await batch.commit();
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, colName);
      }
    }

    saveLocalDataset(EMPTY_DATASET);
    setData(EMPTY_DATASET);
  }, [user]);

  const totalRecordCount =
    data.dailyExpenses.length +
    data.monthlyBills.length +
    data.despesaCatalog.length +
    data.despesaEntries.length +
    data.internetCompanies.length +
    data.internetPurchases.length +
    data.unplannedExpenses.length +
    data.monthlyIncomes.length;

  return {
    user,
    isEmailVerified,
    authReady,
    authError,
    clearAuthError: () => setAuthError(null),
    syncing,
    data,
    totalRecordCount,
    loginWithGoogle,
    loginWithEmail,
    registerWithEmail,
    sendPasswordReset,
    resendVerificationEmail,
    refreshEmailVerification,
    logout,
    addDailyExpense,
    deleteDailyExpense,
    addMonthlyBill,
    toggleMonthlyBillPaid,
    deleteMonthlyBill,
    addDespesaCatalogItem,
    deleteDespesaCatalogItem,
    addDespesaEntry,
    deleteDespesaEntry,
    addInternetCompany,
    deleteInternetCompany,
    addInternetPurchase,
    deleteInternetPurchase,
    addUnplannedExpense,
    deleteUnplannedExpense,
    saveMonthlyIncome,
    loadSampleData,
    clearLocalData,
    resetAllRecords,
  };
}
