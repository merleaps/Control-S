export type ExpenseTab =
  | 'dashboard'
  | 'ganhos'
  | 'dia_a_dia'
  | 'contas_mes'
  | 'despesa'
  | 'internet'
  | 'imprevistos'
  | 'admin';

export type ColorCode = 'vermelho' | 'amarelo' | 'azul' | 'verde';

export type DefaultDespesaColorCode =
  | 'vermelho'
  | 'amarelo'
  | 'azul'
  | 'azul_claro'
  | 'marrom'
  | 'verde';

export type DespesaColorCode = DefaultDespesaColorCode | (string & {});

export type InputMethod = 'texto' | 'voz';

export interface ColorMeta<T extends string = ColorCode> {
  code: T;
  colorName: string;
  label: string;
  description: string;
  hex: string;
  softBg: string;
  border: string;
  text: string;
}

export const COLOR_ORDER: ColorCode[] = ['vermelho', 'amarelo', 'azul', 'verde'];

export const DESPESA_COLOR_ORDER: DefaultDespesaColorCode[] = [
  'vermelho',
  'amarelo',
  'azul',
  'azul_claro',
  'marrom',
  'verde',
];

export const BILL_PRIORITY_META: Record<ColorCode, ColorMeta> = {
  vermelho: {
    code: 'vermelho',
    colorName: 'Vermelho',
    label: 'Prioridade',
    description: 'Contas essenciais e inadiáveis (aluguel, energia, água)',
    hex: '#DC2626',
    softBg: '#FEF2F2',
    border: '#FECACA',
    text: '#B91C1C',
  },
  amarelo: {
    code: 'amarelo',
    colorName: 'Amarelo',
    label: 'Importante',
    description: 'Compromissos relevantes do mês (internet, plano, escola)',
    hex: '#D97706',
    softBg: '#FFFBEB',
    border: '#FDE68A',
    text: '#B45309',
  },
  azul: {
    code: 'azul',
    colorName: 'Azul',
    label: 'Atenção',
    description: 'Contas que merecem acompanhamento (cartões, parcelas)',
    hex: '#2563EB',
    softBg: '#EFF6FF',
    border: '#BFDBFE',
    text: '#1D4ED8',
  },
  verde: {
    code: 'verde',
    colorName: 'Verde',
    label: 'Opcional',
    description: 'Serviços flexíveis ou assinaturas opcionais',
    hex: '#16A34A',
    softBg: '#F0FDF4',
    border: '#BBF7D0',
    text: '#15803D',
  },
};

export const DESPESA_CATEGORY_META: Record<
  DefaultDespesaColorCode,
  ColorMeta<DefaultDespesaColorCode>
> = {
  vermelho: {
    code: 'vermelho',
    colorName: 'Vermelho',
    label: 'Refeição',
    description: 'Almoço, jantar, mercado principal e pratos completos',
    hex: '#DC2626',
    softBg: '#FEF2F2',
    border: '#FECACA',
    text: '#B91C1C',
  },
  amarelo: {
    code: 'amarelo',
    colorName: 'Amarelo',
    label: 'Lanche',
    description: 'Salgados, padaria, doces, sucos e lanches rápidos',
    hex: '#D97706',
    softBg: '#FFFBEB',
    border: '#FDE68A',
    text: '#B45309',
  },
  azul: {
    code: 'azul',
    colorName: 'Azul',
    label: 'Limpeza',
    description: 'Detergente, sabão, desinfetante e produtos para a casa',
    hex: '#2563EB',
    softBg: '#EFF6FF',
    border: '#BFDBFE',
    text: '#1D4ED8',
  },
  azul_claro: {
    code: 'azul_claro',
    colorName: 'Azul Claro',
    label: 'Higiene Pessoal',
    description: 'Sabonete, shampoo, creme dental, desodorante e cuidados pessoais',
    hex: '#38BDF8',
    softBg: '#F0F9FF',
    border: '#BAE6FD',
    text: '#0369A1',
  },
  marrom: {
    code: 'marrom',
    colorName: 'Marrom',
    label: 'Condimentos',
    description: 'Sal, açúcar, óleo, azeite, vinagre, molhos e temperos',
    hex: '#8B5A2B',
    softBg: '#FDF8F3',
    border: '#E6CCB2',
    text: '#713F12',
  },
  verde: {
    code: 'verde',
    colorName: 'Verde',
    label: 'Opcional',
    description: 'Itens extras, conveniências e gastos opcionais',
    hex: '#16A34A',
    softBg: '#F0FDF4',
    border: '#BBF7D0',
    text: '#15803D',
  },
};

export interface DailyExpense {
  id: string;
  ownerId: string;
  description: string;
  amount: number;
  date: string; // YYYY-MM-DD
  inputMethod: InputMethod;
  transcript?: string;
  notes?: string;
  createdAtMs: number;
}

export interface MonthlyBill {
  id: string;
  ownerId: string;
  name: string;
  amount: number;
  priority: ColorCode;
  dueDay: number;
  paid: boolean;
  monthKey: string; // YYYY-MM
  notes?: string;
  createdAtMs: number;
}

export interface DespesaCatalogItem {
  id: string;
  ownerId: string;
  name: string;
  colorCategory: DespesaColorCode;
  defaultAmount?: number;
  createdAtMs: number;
}

export interface DespesaEntry {
  id: string;
  ownerId: string;
  catalogItemId: string;
  name: string;
  colorCategory: DespesaColorCode;
  amount: number;
  date: string; // YYYY-MM-DD
  inputMethod: InputMethod;
  transcript?: string;
  createdAtMs: number;
}

export interface InternetCompany {
  id: string;
  ownerId: string;
  name: string;
  website?: string;
  createdAtMs: number;
}

export interface InternetPurchase {
  id: string;
  ownerId: string;
  companyId: string;
  companyName: string;
  itemName: string;
  amount: number;
  date: string; // YYYY-MM-DD
  installments: number;
  notes?: string;
  createdAtMs: number;
}

export interface UnplannedExpense {
  id: string;
  ownerId: string;
  description: string;
  amount: number;
  date: string; // YYYY-MM-DD
  reason?: string;
  createdAtMs: number;
}

export interface IncomeLineItem {
  id: string;
  name: string;
  amount: number;
}

export interface MonthlyIncome {
  id: string;
  ownerId: string;
  monthKey: string; // YYYY-MM
  grossSalary: number;
  deductions: IncomeLineItem[];
  extraIncomes: IncomeLineItem[];
  notes?: string;
  createdAtMs: number;
}

export interface VoiceParsedResult {
  transcript: string;
  description: string;
  amount: number;
  despesaCategory: DespesaColorCode;
  matchedCatalogItemId: string;
  date: string;
  notes: string;
}

export interface ExpenseDataset {
  dailyExpenses: DailyExpense[];
  monthlyBills: MonthlyBill[];
  despesaCatalog: DespesaCatalogItem[];
  despesaEntries: DespesaEntry[];
  internetCompanies: InternetCompany[];
  internetPurchases: InternetPurchase[];
  unplannedExpenses: UnplannedExpense[];
  monthlyIncomes: MonthlyIncome[];
}
