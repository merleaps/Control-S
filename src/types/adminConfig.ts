import { ColorMeta, DESPESA_CATEGORY_META, DESPESA_COLOR_ORDER, ExpenseTab } from './expenses';

export type ThemeMode = 'light' | 'dark';
export type LogoSize = 'compact' | 'default' | 'large';

export interface CustomDespesaCategory {
  code: string;
  colorName: string;
  label: string;
  description: string;
  hex: string;
}

export interface CustomInternetPreset {
  name: string;
  website: string;
}

export interface TabLabelsConfig {
  dashboard: string;
  ganhos: string;
  dia_a_dia: string;
  contas_mes: string;
  despesa: string;
  internet: string;
  imprevistos: string;
}

export interface AdminAppConfig {
  themeMode: ThemeMode;
  primaryColor: string;
  accentColor: string;
  lightCanvasColor: string;
  lightSurfaceColor: string;
  darkCanvasColor: string;
  darkSurfaceColor: string;
  subtitle: string;
  logoSize: LogoSize;
  tabLabels: TabLabelsConfig;
  dailyQuickOptions: string[];
  internetQuickStores: CustomInternetPreset[];
  despesaCategories: CustomDespesaCategory[];
  showQuickShortcuts: boolean;
}

export const DEFAULT_DESPESA_CATEGORIES: CustomDespesaCategory[] = DESPESA_COLOR_ORDER.map((code) => {
  const m = DESPESA_CATEGORY_META[code];
  return {
    code: m.code,
    colorName: m.colorName,
    label: m.label,
    description: m.description,
    hex: m.hex,
  };
});

export const DEFAULT_ADMIN_CONFIG: AdminAppConfig = {
  themeMode: 'light',
  primaryColor: '#1A3147',
  accentColor: '#D49B1A',
  lightCanvasColor: '#F7F8FA',
  lightSurfaceColor: '#FFFFFF',
  darkCanvasColor: '#0B111B',
  darkSurfaceColor: '#131C2B',
  subtitle: 'Controle de Gastos',
  logoSize: 'default',
  tabLabels: {
    dashboard: 'Dashboard',
    ganhos: 'Ganhos',
    dia_a_dia: 'Dia a Dia',
    contas_mes: 'Contas do Mês',
    despesa: 'Despesa',
    internet: 'Internet',
    imprevistos: 'Imprevistos',
  },
  dailyQuickOptions: [
    'Café',
    'Doce',
    'Passagem de ônibus',
    'Água mineral',
    'Pão de queijo',
    'Estacionamento',
  ],
  internetQuickStores: [
    { name: 'Shopee', website: 'shopee.com.br' },
    { name: 'Mercado Livre', website: 'mercadolivre.com.br' },
    { name: 'Amazon', website: 'amazon.com.br' },
    { name: 'Shein', website: 'shein.com' },
    { name: 'AliExpress', website: 'aliexpress.com' },
    { name: 'Magalu', website: 'magazineluiza.com.br' },
  ],
  despesaCategories: DEFAULT_DESPESA_CATEGORIES,
  showQuickShortcuts: true,
};

export function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return `rgba(26, 49, 71, ${alpha})`;
  const r = Number.parseInt(clean.slice(0, 2), 16);
  const g = Number.parseInt(clean.slice(2, 4), 16);
  const b = Number.parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export function darkenHex(hex: string, factor = 0.8): string {
  const clean = hex.replace('#', '');
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return '#122334';
  const r = Math.max(0, Math.min(255, Math.round(Number.parseInt(clean.slice(0, 2), 16) * factor)));
  const g = Math.max(0, Math.min(255, Math.round(Number.parseInt(clean.slice(2, 4), 16) * factor)));
  const b = Math.max(0, Math.min(255, Math.round(Number.parseInt(clean.slice(4, 6), 16) * factor)));
  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
}

export function toCategoryColorMeta(
  cat: CustomDespesaCategory,
  isDark: boolean
): ColorMeta<string> {
  return {
    code: cat.code,
    colorName: cat.colorName,
    label: cat.label,
    description: cat.description,
    hex: cat.hex,
    softBg: hexToRgba(cat.hex, isDark ? 0.18 : 0.1),
    border: hexToRgba(cat.hex, isDark ? 0.45 : 0.35),
    text: isDark ? '#F1F5F9' : darkenHex(cat.hex, 0.78),
  };
}

export function getTabLabel(config: AdminAppConfig, tab: ExpenseTab): string {
  if (tab === 'admin') return 'Admin';
  return config.tabLabels[tab] || DEFAULT_ADMIN_CONFIG.tabLabels[tab];
}
