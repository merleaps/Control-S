import type { User } from 'firebase/auth';

export const ADMIN_EMAIL = 'edilson.action2@gmail.com';
export const ADMIN_DISPLAY_NAME = 'Edilson';

export type LogoSizeOption = 'compact' | 'default' | 'large';
export type HeroImageSideOption = 'right' | 'left';

export interface SiteConfig {
  primaryColor: string;
  accentColor: string;
  canvasColor: string;
  surfaceColor: string;
  announcementEnabled: boolean;
  announcementText: string;
  navInicioLabel: string;
  navComoFuncionaLabel: string;
  navFeiraLabel: string;
  publishButtonLabel: string;
  logoSize: LogoSizeOption;
  showHero: boolean;
  heroImageSide: HeroImageSideOption;
  heroEyebrow: string;
  heroTitle: string;
  heroSubtitle: string;
  heroCtaLabel: string;
  catalogTitle: string;
  catalogSubtitle: string;
  howItWorksObjective: string;
  rule1: string;
  rule2: string;
  rule3: string;
  rule4: string;
  rule5: string;
  footerTagline: string;
}

export const DEFAULT_SITE_CONFIG: SiteConfig = {
  primaryColor: '#1A3147',
  accentColor: '#C25B3A',
  canvasColor: '#F7F8FA',
  surfaceColor: '#FFFFFF',
  announcementEnabled: false,
  announcementText: '',
  navInicioLabel: 'Início',
  navComoFuncionaLabel: 'Como Funciona',
  navFeiraLabel: 'Feira do Rolo',
  publishButtonLabel: 'Anunciar Troca',
  logoSize: 'default',
  showHero: true,
  heroImageSide: 'right',
  heroEyebrow: 'Feira do rolo on-line · 100% trocas diretas · Sem dinheiro envolvido',
  heroTitle: 'Troque o que está parado pelo item que você precisa.',
  heroSubtitle:
    'Anuncie objetos e equipamentos usados com valor de referência para facilitar trocas justas e equivalentes. Sem taxas, sem comissão e com negociação direta entre participantes.',
  heroCtaLabel: 'Anunciar objeto para troca',
  catalogTitle: 'Objetos e equipamentos para troca',
  catalogSubtitle:
    'Filtre por categoria, estado de conservação ou procure diretamente o que deseja trocar.',
  howItWorksObjective:
    'Nosso principal objetivo é ajudar a intermediar negociações de troca de itens diversos que satisfaçam a necessidade de ambas as partes.',
  rule1:
    'Todos os anúncios são para troca por outro objeto ou equipamento usado. Não listamos preços nem intermediamos pagamentos.',
  rule2:
    'Itens usados têm história. Descreva riscos, revisões feitas, peças faltantes ou acessórios inclusos para que ambas as partes fiquem satisfeitas.',
  rule3:
    'Prefira locais públicos movimentados durante o dia (estações, shoppings, praças) e teste ferramentas, eletrônicos ou instrumentos antes de concluir o rolo.',
  rule4: 'Prefira usuários com boa reputação para garantir o sucesso na negociação.',
  rule5:
    'Através do chat, peça descrição, mais fotos e um vídeo do item para ter certeza da veracidade das informações escritas no anúncio.',
  footerTagline: 'Apenas trocas diretas de objetos e equipamentos usados.',
};

export interface ThemePreset {
  id: string;
  name: string;
  primaryColor: string;
  accentColor: string;
  canvasColor: string;
  surfaceColor: string;
}

export const THEME_PRESETS: ThemePreset[] = [
  {
    id: 'souza-padrao',
    name: 'Souza Padrão',
    primaryColor: '#1A3147',
    accentColor: '#C25B3A',
    canvasColor: '#F7F8FA',
    surfaceColor: '#FFFFFF',
  },
  {
    id: 'esmeralda-ardosia',
    name: 'Esmeralda & Ardósia',
    primaryColor: '#1B4332',
    accentColor: '#D97706',
    canvasColor: '#F4F7F5',
    surfaceColor: '#FFFFFF',
  },
  {
    id: 'azul-real-cobre',
    name: 'Azul Real & Cobre',
    primaryColor: '#1E3A8A',
    accentColor: '#EA580C',
    canvasColor: '#F5F7FB',
    surfaceColor: '#FFFFFF',
  },
  {
    id: 'grafite-vinho',
    name: 'Grafite & Terracota',
    primaryColor: '#27272A',
    accentColor: '#B91C1C',
    canvasColor: '#F8F7F4',
    surfaceColor: '#FFFFFF',
  },
];

const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;

export function isValidHexColor(value: string): boolean {
  return HEX_COLOR_RE.test(value);
}

export function isAdminUser(user: User | null): boolean {
  if (!user || !user.email) return false;
  return user.email.toLowerCase() === ADMIN_EMAIL && user.emailVerified === true;
}

export function sanitizeHexColor(value: unknown, fallback: string): string {
  if (typeof value === 'string' && HEX_COLOR_RE.test(value.trim())) {
    return value.trim().toUpperCase();
  }
  return fallback;
}

function clampString(value: unknown, fallback: string, maxLen: number, minLen = 0): string {
  if (typeof value !== 'string') return fallback;
  const trimmed = value.trim().slice(0, maxLen);
  if (trimmed.length < minLen) return fallback;
  return trimmed;
}

export function sanitizeSiteConfig(raw: Partial<SiteConfig> | null | undefined): SiteConfig {
  const src = raw ?? {};
  const logoSize: LogoSizeOption =
    src.logoSize === 'compact' || src.logoSize === 'default' || src.logoSize === 'large'
      ? src.logoSize
      : DEFAULT_SITE_CONFIG.logoSize;
  const heroImageSide: HeroImageSideOption =
    src.heroImageSide === 'left' || src.heroImageSide === 'right'
      ? src.heroImageSide
      : DEFAULT_SITE_CONFIG.heroImageSide;

  return {
    primaryColor: sanitizeHexColor(src.primaryColor, DEFAULT_SITE_CONFIG.primaryColor),
    accentColor: sanitizeHexColor(src.accentColor, DEFAULT_SITE_CONFIG.accentColor),
    canvasColor: sanitizeHexColor(src.canvasColor, DEFAULT_SITE_CONFIG.canvasColor),
    surfaceColor: sanitizeHexColor(src.surfaceColor, DEFAULT_SITE_CONFIG.surfaceColor),
    announcementEnabled:
      typeof src.announcementEnabled === 'boolean'
        ? src.announcementEnabled
        : DEFAULT_SITE_CONFIG.announcementEnabled,
    announcementText: clampString(src.announcementText, DEFAULT_SITE_CONFIG.announcementText, 180),
    navInicioLabel: clampString(src.navInicioLabel, DEFAULT_SITE_CONFIG.navInicioLabel, 30, 1),
    navComoFuncionaLabel: clampString(
      src.navComoFuncionaLabel,
      DEFAULT_SITE_CONFIG.navComoFuncionaLabel,
      30,
      1
    ),
    navFeiraLabel: clampString(src.navFeiraLabel, DEFAULT_SITE_CONFIG.navFeiraLabel, 30, 1),
    publishButtonLabel: clampString(
      src.publishButtonLabel,
      DEFAULT_SITE_CONFIG.publishButtonLabel,
      32,
      1
    ),
    logoSize,
    showHero: typeof src.showHero === 'boolean' ? src.showHero : DEFAULT_SITE_CONFIG.showHero,
    heroImageSide,
    heroEyebrow: clampString(src.heroEyebrow, DEFAULT_SITE_CONFIG.heroEyebrow, 120),
    heroTitle: clampString(src.heroTitle, DEFAULT_SITE_CONFIG.heroTitle, 140, 3),
    heroSubtitle: clampString(src.heroSubtitle, DEFAULT_SITE_CONFIG.heroSubtitle, 360),
    heroCtaLabel: clampString(src.heroCtaLabel, DEFAULT_SITE_CONFIG.heroCtaLabel, 48, 2),
    catalogTitle: clampString(src.catalogTitle, DEFAULT_SITE_CONFIG.catalogTitle, 100, 2),
    catalogSubtitle: clampString(src.catalogSubtitle, DEFAULT_SITE_CONFIG.catalogSubtitle, 220),
    howItWorksObjective: clampString(
      src.howItWorksObjective,
      DEFAULT_SITE_CONFIG.howItWorksObjective,
      320
    ),
    rule1: clampString(src.rule1, DEFAULT_SITE_CONFIG.rule1, 260),
    rule2: clampString(src.rule2, DEFAULT_SITE_CONFIG.rule2, 260),
    rule3: clampString(src.rule3, DEFAULT_SITE_CONFIG.rule3, 260),
    rule4: clampString(src.rule4, DEFAULT_SITE_CONFIG.rule4, 260),
    rule5: clampString(src.rule5, DEFAULT_SITE_CONFIG.rule5, 260),
    footerTagline: clampString(src.footerTagline, DEFAULT_SITE_CONFIG.footerTagline, 160),
  };
}

function darkenHex(hex: string, amount = 0.16): string {
  if (!HEX_COLOR_RE.test(hex)) return hex;
  const r = Math.max(0, Math.round(parseInt(hex.slice(1, 3), 16) * (1 - amount)));
  const g = Math.max(0, Math.round(parseInt(hex.slice(3, 5), 16) * (1 - amount)));
  const b = Math.max(0, Math.round(parseInt(hex.slice(5, 7), 16) * (1 - amount)));
  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
}

export function applySiteConfigThemeToDocument(config: SiteConfig): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  const safe = sanitizeSiteConfig(config);

  root.style.setProperty('--site-primary', safe.primaryColor);
  root.style.setProperty('--site-primary-dark', darkenHex(safe.primaryColor, 0.22));
  root.style.setProperty('--site-accent', safe.accentColor);
  root.style.setProperty('--site-accent-dark', darkenHex(safe.accentColor, 0.16));
  root.style.setProperty('--site-canvas', safe.canvasColor);
  root.style.setProperty('--site-surface', safe.surfaceColor);

  const isCustomized =
    safe.primaryColor !== DEFAULT_SITE_CONFIG.primaryColor ||
    safe.accentColor !== DEFAULT_SITE_CONFIG.accentColor ||
    safe.canvasColor !== DEFAULT_SITE_CONFIG.canvasColor ||
    safe.surfaceColor !== DEFAULT_SITE_CONFIG.surfaceColor;

  if (isCustomized) {
    root.setAttribute('data-custom-theme', 'true');
  } else {
    root.removeAttribute('data-custom-theme');
  }
}
