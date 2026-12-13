import { useCallback, useEffect, useState } from 'react';
import { User } from 'firebase/auth';
import { doc, onSnapshot, serverTimestamp, setDoc } from 'firebase/firestore';
import { OperationType, db, handleFirestoreError } from './firebase';
import {
  AdminAppConfig,
  CustomDespesaCategory,
  CustomInternetPreset,
  DEFAULT_ADMIN_CONFIG,
  darkenHex,
} from '../types/adminConfig';

const ADMIN_STORAGE_KEY = 'controls_admin_config_v1';

function sanitizeHex(val: unknown, fallback: string): string {
  if (typeof val === 'string' && /^#[0-9a-fA-F]{6}$/.test(val.trim())) {
    return val.trim().toUpperCase();
  }
  return fallback;
}

function mergeConfig(raw: Partial<AdminAppConfig> | null | undefined): AdminAppConfig {
  if (!raw || typeof raw !== 'object') return DEFAULT_ADMIN_CONFIG;

  const categories: CustomDespesaCategory[] =
    Array.isArray(raw.despesaCategories) && raw.despesaCategories.length > 0
      ? raw.despesaCategories
          .slice(0, 12)
          .filter((c) => c && typeof c.code === 'string' && typeof c.label === 'string')
          .map((c) => ({
            code: c.code.trim().toLowerCase().replace(/[^a-z0-9_]/g, '_').slice(0, 32),
            colorName: String(c.colorName || 'Cor').slice(0, 32),
            label: String(c.label || 'Categoria').slice(0, 40),
            description: String(c.description || '').slice(0, 140),
            hex: sanitizeHex(c.hex, '#16A34A'),
          }))
      : DEFAULT_ADMIN_CONFIG.despesaCategories;

  const dailyQuickOptions: string[] = Array.isArray(raw.dailyQuickOptions)
    ? raw.dailyQuickOptions
        .slice(0, 16)
        .map((s) => String(s || '').trim().slice(0, 40))
        .filter(Boolean)
    : DEFAULT_ADMIN_CONFIG.dailyQuickOptions;

  const internetQuickStores: CustomInternetPreset[] = Array.isArray(raw.internetQuickStores)
    ? raw.internetQuickStores
        .slice(0, 16)
        .filter((s) => s && typeof s.name === 'string' && s.name.trim())
        .map((s) => ({
          name: s.name.trim().slice(0, 40),
          website: String(s.website || '').trim().slice(0, 80),
        }))
    : DEFAULT_ADMIN_CONFIG.internetQuickStores;

  const tabLabels = {
    dashboard: String(raw.tabLabels?.dashboard || DEFAULT_ADMIN_CONFIG.tabLabels.dashboard).slice(0, 28),
    ganhos: String(raw.tabLabels?.ganhos || DEFAULT_ADMIN_CONFIG.tabLabels.ganhos).slice(0, 28),
    dia_a_dia: String(raw.tabLabels?.dia_a_dia || DEFAULT_ADMIN_CONFIG.tabLabels.dia_a_dia).slice(0, 28),
    contas_mes: String(raw.tabLabels?.contas_mes || DEFAULT_ADMIN_CONFIG.tabLabels.contas_mes).slice(0, 28),
    despesa: String(raw.tabLabels?.despesa || DEFAULT_ADMIN_CONFIG.tabLabels.despesa).slice(0, 28),
    internet: String(raw.tabLabels?.internet || DEFAULT_ADMIN_CONFIG.tabLabels.internet).slice(0, 28),
    imprevistos: String(raw.tabLabels?.imprevistos || DEFAULT_ADMIN_CONFIG.tabLabels.imprevistos).slice(0, 28),
  };

  return {
    themeMode: raw.themeMode === 'dark' ? 'dark' : 'light',
    primaryColor: sanitizeHex(raw.primaryColor, DEFAULT_ADMIN_CONFIG.primaryColor),
    accentColor: sanitizeHex(raw.accentColor, DEFAULT_ADMIN_CONFIG.accentColor),
    lightCanvasColor: sanitizeHex(raw.lightCanvasColor, DEFAULT_ADMIN_CONFIG.lightCanvasColor),
    lightSurfaceColor: sanitizeHex(raw.lightSurfaceColor, DEFAULT_ADMIN_CONFIG.lightSurfaceColor),
    darkCanvasColor: sanitizeHex(raw.darkCanvasColor, DEFAULT_ADMIN_CONFIG.darkCanvasColor),
    darkSurfaceColor: sanitizeHex(raw.darkSurfaceColor, DEFAULT_ADMIN_CONFIG.darkSurfaceColor),
    subtitle: String(raw.subtitle ?? DEFAULT_ADMIN_CONFIG.subtitle).slice(0, 48),
    logoSize:
      raw.logoSize === 'compact' || raw.logoSize === 'large' ? raw.logoSize : 'default',
    tabLabels,
    dailyQuickOptions,
    internetQuickStores,
    despesaCategories: categories,
    showQuickShortcuts:
      typeof raw.showQuickShortcuts === 'boolean' ? raw.showQuickShortcuts : true,
  };
}

function loadLocalAdminConfig(): AdminAppConfig {
  try {
    const raw = localStorage.getItem(ADMIN_STORAGE_KEY);
    if (!raw) return DEFAULT_ADMIN_CONFIG;
    return mergeConfig(JSON.parse(raw) as Partial<AdminAppConfig>);
  } catch {
    return DEFAULT_ADMIN_CONFIG;
  }
}

export function applyAdminThemeToDOM(config: AdminAppConfig): void {
  const root = document.documentElement;
  const isDark = config.themeMode === 'dark';

  root.setAttribute('data-theme', isDark ? 'dark' : 'light');
  root.setAttribute('data-custom-theme', 'true');

  const canvas = isDark ? config.darkCanvasColor : config.lightCanvasColor;
  const surface = isDark ? config.darkSurfaceColor : config.lightSurfaceColor;

  root.style.setProperty('--app-primary', config.primaryColor);
  root.style.setProperty('--app-primary-dark', darkenHex(config.primaryColor, 0.78));
  root.style.setProperty('--app-accent', config.accentColor);
  root.style.setProperty('--app-canvas', canvas);
  root.style.setProperty('--app-surface', surface);

  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) {
    metaTheme.setAttribute('content', isDark ? canvas : config.primaryColor);
  }
}

export function useAdminConfig(user: User | null) {
  const [config, setConfig] = useState<AdminAppConfig>(() => loadLocalAdminConfig());
  const [saving, setSaving] = useState(false);

  // Apply CSS vars & dark mode immediately whenever config updates
  useEffect(() => {
    applyAdminThemeToDOM(config);
    try {
      localStorage.setItem(ADMIN_STORAGE_KEY, JSON.stringify(config));
    } catch {
      // ignore storage quota
    }
  }, [config]);

  // Real-time cloud sync when signed in
  useEffect(() => {
    if (!user) return;
    const ref = doc(db, 'appSettings', user.uid);
    const unsub = onSnapshot(
      ref,
      (snap) => {
        if (snap.exists()) {
          setConfig(mergeConfig(snap.data() as Partial<AdminAppConfig>));
        }
      },
      (err) => handleFirestoreError(err, OperationType.GET, `appSettings/${user.uid}`)
    );
    return () => unsub();
  }, [user]);

  const saveConfig = useCallback(
    async (next: AdminAppConfig) => {
      const clean = mergeConfig(next);
      setConfig(clean);
      if (!user) return;
      setSaving(true);
      try {
        await setDoc(doc(db, 'appSettings', user.uid), {
          ownerId: user.uid,
          themeMode: clean.themeMode,
          primaryColor: clean.primaryColor,
          accentColor: clean.accentColor,
          lightCanvasColor: clean.lightCanvasColor,
          lightSurfaceColor: clean.lightSurfaceColor,
          darkCanvasColor: clean.darkCanvasColor,
          darkSurfaceColor: clean.darkSurfaceColor,
          subtitle: clean.subtitle,
          logoSize: clean.logoSize,
          tabLabels: clean.tabLabels,
          dailyQuickOptions: clean.dailyQuickOptions,
          internetQuickStores: clean.internetQuickStores,
          despesaCategories: clean.despesaCategories,
          showQuickShortcuts: clean.showQuickShortcuts,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `appSettings/${user.uid}`);
      } finally {
        setSaving(false);
      }
    },
    [user]
  );

  const updateConfig = useCallback(
    (updater: (prev: AdminAppConfig) => AdminAppConfig) => {
      setConfig((prev) => {
        const next = mergeConfig(updater(prev));
        if (user) {
          void setDoc(doc(db, 'appSettings', user.uid), {
            ownerId: user.uid,
            themeMode: next.themeMode,
            primaryColor: next.primaryColor,
            accentColor: next.accentColor,
            lightCanvasColor: next.lightCanvasColor,
            lightSurfaceColor: next.lightSurfaceColor,
            darkCanvasColor: next.darkCanvasColor,
            darkSurfaceColor: next.darkSurfaceColor,
            subtitle: next.subtitle,
            logoSize: next.logoSize,
            tabLabels: next.tabLabels,
            dailyQuickOptions: next.dailyQuickOptions,
            internetQuickStores: next.internetQuickStores,
            despesaCategories: next.despesaCategories,
            showQuickShortcuts: next.showQuickShortcuts,
            updatedAt: serverTimestamp(),
          }).catch((err) =>
            handleFirestoreError(err, OperationType.WRITE, `appSettings/${user.uid}`)
          );
        }
        return next;
      });
    },
    [user]
  );

  const resetConfig = useCallback(() => {
    void saveConfig(DEFAULT_ADMIN_CONFIG);
  }, [saveConfig]);

  return {
    config,
    saving,
    saveConfig,
    updateConfig,
    resetConfig,
  };
}
