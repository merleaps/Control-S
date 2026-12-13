import React, { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { BookmarkPlus, Mic, Plus, ShoppingBag, Trash2 } from 'lucide-react';
import {
  ColorMeta,
  DespesaCatalogItem,
  DespesaColorCode,
  DespesaEntry,
  InputMethod,
  VoiceParsedResult,
} from '../types/expenses';
import {
  CustomDespesaCategory,
  DEFAULT_DESPESA_CATEGORIES,
  toCategoryColorMeta,
} from '../types/adminConfig';
import { formatBRL, formatDateBR, getTodayISO, parseMoneyInput } from '../lib/format';
import { VoiceExpenseRecorder } from './VoiceExpenseRecorder';

interface DespesaTabProps {
  selectedMonth: string;
  catalog: DespesaCatalogItem[];
  entries: DespesaEntry[];
  categories?: CustomDespesaCategory[];
  isDark?: boolean;
  onAddCatalogItem: (input: {
    name: string;
    colorCategory: DespesaColorCode;
    defaultAmount?: number;
  }) => Promise<void>;
  onDeleteCatalogItem: (id: string) => Promise<void>;
  onAddEntry: (input: {
    catalogItemId?: string;
    name: string;
    colorCategory: DespesaColorCode;
    amount: number;
    date: string;
    inputMethod: InputMethod;
    transcript?: string;
  }) => Promise<void>;
  onDeleteEntry: (id: string) => Promise<void>;
}

export const DespesaTab: React.FC<DespesaTabProps> = ({
  selectedMonth,
  catalog,
  entries,
  categories = DEFAULT_DESPESA_CATEGORIES,
  isDark = false,
  onAddCatalogItem,
  onDeleteCatalogItem,
  onAddEntry,
  onDeleteEntry,
}) => {
  const activeCategories =
    categories.length > 0 ? categories : DEFAULT_DESPESA_CATEGORIES;

  const categoryMetaMap = useMemo(() => {
    const map = new Map<string, ColorMeta<string>>();
    for (const cat of activeCategories) {
      map.set(cat.code, toCategoryColorMeta(cat, isDark));
    }
    return map;
  }, [activeCategories, isDark]);

  const getCategoryMeta = (code: string): ColorMeta<string> => {
    const found = categoryMetaMap.get(code);
    if (found) return found;
    return toCategoryColorMeta(
      {
        code,
        colorName: 'Personalizada',
        label: code.replace(/_/g, ' '),
        description: '',
        hex: '#64748B',
      },
      isDark
    );
  };

  const defaultColorCode = activeCategories[0]?.code ?? 'vermelho';
  // Catalog pre-registration form
  const [catName, setCatName] = useState('');
  const [catColor, setCatColor] = useState<DespesaColorCode>('vermelho');
  const [catDefaultAmount, setCatDefaultAmount] = useState('');
  const [catSaving, setCatSaving] = useState(false);
  const [catError, setCatError] = useState<string | null>(null);

  // Entry registration form
  const [selectedCatalogId, setSelectedCatalogId] = useState('');
  const [entryName, setEntryName] = useState('');
  const [entryColor, setEntryColor] = useState<DespesaColorCode>('vermelho');
  const [entryAmount, setEntryAmount] = useState('');
  const [entryDate, setEntryDate] = useState(getTodayISO());
  const [entryMethod, setEntryMethod] = useState<InputMethod>('texto');
  const [entryTranscript, setEntryTranscript] = useState('');
  const [entrySaving, setEntrySaving] = useState(false);
  const [entryError, setEntryError] = useState<string | null>(null);

  // Chart view mode
  const [chartType, setChartType] = useState<'bar' | 'pie'>('bar');

  const monthEntries = useMemo(
    () => entries.filter((e) => e.date.startsWith(selectedMonth)),
    [entries, selectedMonth]
  );

  const totalRegistered = useMemo(
    () => monthEntries.reduce((acc, item) => acc + item.amount, 0),
    [monthEntries]
  );

  const categoryChartData = useMemo(() => {
    const base = activeCategories.map((cat) => {
      const meta = toCategoryColorMeta(cat, isDark);
      const matching = monthEntries.filter((e) => e.colorCategory === cat.code);
      const total = Math.round(matching.reduce((sum, e) => sum + e.amount, 0) * 100) / 100;
      return {
        code: cat.code,
        name: meta.label,
        fullLabel: `${meta.colorName} — ${meta.label}`,
        colorName: meta.colorName,
        total,
        count: matching.length,
        fill: meta.hex,
        softBg: meta.softBg,
        border: meta.border,
        text: meta.text,
      };
    });

    // Include any historical entries whose category was later removed in Admin
    const knownCodes = new Set(activeCategories.map((c) => c.code));
    const orphanEntries = monthEntries.filter((e) => !knownCodes.has(e.colorCategory));
    if (orphanEntries.length > 0) {
      const total = Math.round(orphanEntries.reduce((s, e) => s + e.amount, 0) * 100) / 100;
      base.push({
        code: '_outros',
        name: 'Outras',
        fullLabel: 'Personalizadas — Outras',
        colorName: 'Personalizada',
        total,
        count: orphanEntries.length,
        fill: '#64748B',
        softBg: isDark ? 'rgba(100,116,139,0.2)' : '#F1F5F9',
        border: '#94A3B8',
        text: isDark ? '#F1F5F9' : '#334155',
      });
    }

    return base;
  }, [activeCategories, isDark, monthEntries]);

  const nonZeroPieData = useMemo(
    () => categoryChartData.filter((d) => d.total > 0),
    [categoryChartData]
  );

  const handleCatalogSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setCatError(null);
    if (!catName.trim()) {
      setCatError('Digite o nome do item para o cadastro prévio.');
      return;
    }
    const parsedDefault = parseMoneyInput(catDefaultAmount);
    const effectiveCatColor = categoryMetaMap.has(catColor) ? catColor : defaultColorCode;
    setCatSaving(true);
    try {
      await onAddCatalogItem({
        name: catName.trim(),
        colorCategory: effectiveCatColor,
        defaultAmount: parsedDefault > 0 ? parsedDefault : undefined,
      });
      setCatName('');
      setCatDefaultAmount('');
    } finally {
      setCatSaving(false);
    }
  };

  const handleSelectCatalogItem = (id: string) => {
    setSelectedCatalogId(id);
    const found = catalog.find((c) => c.id === id);
    if (found) {
      setEntryName(found.name);
      setEntryColor(found.colorCategory);
      if (found.defaultAmount && found.defaultAmount > 0) {
        setEntryAmount(found.defaultAmount.toFixed(2).replace('.', ','));
      }
      setEntryMethod('texto');
      setEntryTranscript('');
    }
  };

  const handleVoiceParsed = (result: VoiceParsedResult) => {
    setEntryTranscript(result.transcript);
    setEntryMethod('voz');
    setEntryDate(result.date);
    if (result.amount > 0) {
      setEntryAmount(result.amount.toFixed(2).replace('.', ','));
    }

    const matched = catalog.find((c) => c.id === result.matchedCatalogItemId);
    if (matched) {
      setSelectedCatalogId(matched.id);
      setEntryName(matched.name);
      setEntryColor(matched.colorCategory);
    } else {
      setSelectedCatalogId('');
      setEntryName(result.description);
      setEntryColor(result.despesaCategory);
    }
    setEntryError(null);
  };

  const handleEntrySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setEntryError(null);
    const amount = parseMoneyInput(entryAmount);
    if (!entryName.trim()) {
      setEntryError('Selecione um item pré-cadastrado ou digite o nome da despesa.');
      return;
    }
    if (amount < 0.01) {
      setEntryError('Informe um valor válido maior que R$ 0,00.');
      return;
    }

    const effectiveEntryColor = categoryMetaMap.has(entryColor) ? entryColor : defaultColorCode;
    setEntrySaving(true);
    try {
      await onAddEntry({
        catalogItemId: selectedCatalogId || '',
        name: entryName.trim(),
        colorCategory: effectiveEntryColor,
        amount,
        date: entryDate,
        inputMethod: entryMethod,
        transcript: entryMethod === 'voz' ? entryTranscript : undefined,
      });
      setEntryAmount('');
      setEntryTranscript('');
      setEntryMethod('texto');
      if (!selectedCatalogId) {
        setEntryName('');
      }
    } finally {
      setEntrySaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Total Summary Panel (Valor Total dos Itens Após Registrado) */}
      <div className="bg-[#1A3147] text-white rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs font-medium text-white/75 uppercase tracking-wider">
              Painel Total de Despesas Registradas
            </p>
            <p className="text-3xl sm:text-4xl font-bold font-mono tabular-nums mt-1">
              {formatBRL(totalRegistered)}
            </p>
          </div>
          <div className="text-right">
            <p className="text-xs text-white/75">Itens lançados no mês</p>
            <p className="text-xl font-bold tabular-nums">{monthEntries.length}</p>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-2.5 pt-1">
          {categoryChartData.map((cat) => (
            <div
              key={cat.code}
              className="rounded-lg bg-white/10 border border-white/15 px-3 py-2.5"
            >
              <div className="flex items-center gap-2">
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: cat.fill }}
                />
                <span className="text-xs font-semibold text-white truncate">
                  {cat.name}
                </span>
              </div>
              <p className="text-base font-bold font-mono tabular-nums mt-1 text-white">
                {formatBRL(cat.total)}
              </p>
              <p className="text-[11px] text-white/70 tabular-nums truncate">
                {cat.colorName} · {cat.count} {cat.count === 1 ? 'item' : 'itens'}
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* Distinct Color-Coded Chart by Category */}
      <div className="bg-white border border-[#DFE4EA] rounded-xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-[#142333]">
              Gráfico por Cor e Valor Total por Categoria
            </h2>
            <p className="text-xs text-[#526273]">
              {activeCategories.map((c) => `${c.colorName} (${c.label})`).join(' · ')}
            </p>
          </div>
          <div className="inline-flex rounded-lg border border-[#DFE4EA] bg-[#F8FAFC] p-0.5">
            <button
              type="button"
              onClick={() => setChartType('bar')}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                chartType === 'bar'
                  ? 'bg-[#1A3147] text-white'
                  : 'text-[#526273] hover:text-[#142333]'
              }`}
            >
              Barras por Cor
            </button>
            <button
              type="button"
              onClick={() => setChartType('pie')}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                chartType === 'pie'
                  ? 'bg-[#1A3147] text-white'
                  : 'text-[#526273] hover:text-[#142333]'
              }`}
            >
              Proporção
            </button>
          </div>
        </div>

        <div className="h-64 w-full">
          {chartType === 'bar' ? (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={categoryChartData}
                margin={{ top: 10, right: 16, left: 4, bottom: 4 }}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke={isDark ? '#253348' : '#E5E9F0'}
                  vertical={false}
                />
                <XAxis
                  dataKey="name"
                  tick={{ fill: isDark ? '#E2E8F0' : '#142333', fontSize: 12, fontWeight: 600 }}
                  axisLine={{ stroke: isDark ? '#253348' : '#DFE4EA' }}
                  tickLine={false}
                />
                <YAxis
                  tickFormatter={(v) => `R$ ${v}`}
                  tick={{ fill: isDark ? '#94A3B8' : '#526273', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  width={68}
                />
                <Tooltip
                  formatter={(value: unknown) => [formatBRL(Number(value ?? 0)), 'Total']}
                  labelFormatter={(label) => `Categoria: ${label}`}
                  contentStyle={{
                    borderRadius: '10px',
                    border: '1px solid #DFE4EA',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="total" radius={[8, 8, 0, 0]} maxBarSize={68}>
                  {categoryChartData.map((entry) => (
                    <Cell key={entry.code} fill={entry.fill} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          ) : nonZeroPieData.length === 0 ? (
            <div className="h-full flex items-center justify-center text-sm text-[#526273]">
              Registre ao menos uma despesa neste mês para visualizar a proporção por cor.
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={nonZeroPieData}
                  dataKey="total"
                  nameKey="fullLabel"
                  cx="50%"
                  cy="50%"
                  innerRadius={56}
                  outerRadius={92}
                  paddingAngle={3}
                >
                  {nonZeroPieData.map((entry) => (
                    <Cell key={entry.code} fill={entry.fill} />
                  ))}
                </Pie>
                <Tooltip
                  formatter={(value: unknown) => [formatBRL(Number(value ?? 0)), 'Total']}
                  contentStyle={{
                    borderRadius: '10px',
                    border: '1px solid #DFE4EA',
                    fontSize: '12px',
                  }}
                />
              </PieChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>

      {/* Two-column Workspace: 1) Pre-registration Catalog, 2) Register Expense (Text + Voice) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Column 1: Cadastro Prévio de Itens */}
        <div className="lg:col-span-5 bg-white border border-[#DFE4EA] rounded-xl p-4 sm:p-5 space-y-4">
          <div className="flex items-center gap-2">
            <BookmarkPlus className="w-4 h-4 text-[#1A3147]" />
            <div>
              <h3 className="text-sm font-bold text-[#142333]">
                1. Cadastro Prévio de Itens
              </h3>
              <p className="text-xs text-[#526273]">
                Cadastre cada item da sua lista de despesas com a cor da categoria.
              </p>
            </div>
          </div>

          <form onSubmit={handleCatalogSubmit} className="space-y-3">
            <div>
              <label className="block text-xs font-semibold text-[#142333] mb-1">
                Nome do item
              </label>
              <input
                type="text"
                value={catName}
                onChange={(e) => setCatName(e.target.value)}
                placeholder="Ex.: Marmita, Pão na chapa, Detergente..."
                maxLength={120}
                className="w-full min-h-[44px] px-3 py-2 rounded-lg border border-[#DFE4EA] text-sm text-[#142333]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#142333] mb-1.5">
                Classificação por cor
              </label>
              <div className="grid grid-cols-2 gap-2">
                {activeCategories.map((cat) => {
                  const meta = getCategoryMeta(cat.code);
                  const selected = catColor === cat.code;
                  return (
                    <button
                      key={cat.code}
                      type="button"
                      onClick={() => setCatColor(cat.code)}
                      style={{
                        borderColor: selected ? meta.hex : isDark ? '#253348' : '#DFE4EA',
                        backgroundColor: selected ? meta.softBg : undefined,
                      }}
                      className="min-h-[42px] px-2.5 py-1.5 rounded-lg border-2 bg-white flex items-center gap-2 text-left cursor-pointer"
                    >
                      <span
                        className="w-3 h-3 rounded-full shrink-0"
                        style={{ backgroundColor: meta.hex }}
                      />
                      <span className="text-xs font-semibold text-[#142333] truncate">
                        {meta.colorName} · {meta.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-12 gap-2">
              <div className="col-span-7">
                <label className="block text-xs font-semibold text-[#142333] mb-1">
                  Valor base (opcional)
                </label>
                <input
                  type="text"
                  inputMode="decimal"
                  value={catDefaultAmount}
                  onChange={(e) => setCatDefaultAmount(e.target.value)}
                  placeholder="R$ 0,00"
                  className="w-full min-h-[44px] px-3 py-2 rounded-lg border border-[#DFE4EA] text-sm font-mono tabular-nums"
                />
              </div>
              <div className="col-span-5 flex items-end">
                <button
                  type="submit"
                  disabled={catSaving}
                  className="w-full min-h-[44px] px-3 py-2 rounded-lg bg-[#1A3147] hover:bg-[#122334] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  Salvar item
                </button>
              </div>
            </div>

            {catError && <p className="text-xs text-red-600 font-medium">{catError}</p>}
          </form>

          <div className="pt-2 border-t border-[#EEF1F4] space-y-2">
            <p className="text-xs font-semibold text-[#526273]">
              Itens pré-cadastrados ({catalog.length})
            </p>
            {catalog.length === 0 ? (
              <p className="text-xs text-[#64748B] py-3">
                Nenhum item pré-cadastrado ainda. Cadastre itens recorrentes acima para agilizar seus lançamentos.
              </p>
            ) : (
              <ul className="space-y-1.5 max-h-64 overflow-y-auto pr-1">
                {catalog.map((item) => {
                  const meta = getCategoryMeta(item.colorCategory);
                  return (
                    <li
                      key={item.id}
                      className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg border border-[#EEF1F4] bg-[#F8FAFC]"
                    >
                      <button
                        type="button"
                        onClick={() => handleSelectCatalogItem(item.id)}
                        className="flex items-center gap-2 min-w-0 text-left flex-1 cursor-pointer"
                      >
                        <span
                          className="w-3 h-3 rounded-full shrink-0"
                          style={{ backgroundColor: meta.hex }}
                        />
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-[#142333] truncate">
                            {item.name}
                          </p>
                          <p className="text-[11px] text-[#526273]">
                            {meta.label}
                            {item.defaultAmount ? ` · ${formatBRL(item.defaultAmount)}` : ''}
                          </p>
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteCatalogItem(item.id)}
                        aria-label={`Remover ${item.name} do catálogo`}
                        className="p-1.5 rounded text-[#64748B] hover:text-red-600 hover:bg-red-50 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>

        {/* Column 2: Registrar Despesa (Voz + Selecionar do Catálogo / Digitar) */}
        <div className="lg:col-span-7 bg-white border border-[#DFE4EA] rounded-xl p-4 sm:p-5 space-y-4">
          <div>
            <h3 className="text-sm font-bold text-[#142333]">
              2. Lançar Despesa (por Voz ou Digitado)
            </h3>
            <p className="text-xs text-[#526273]">
              Escolha um item pré-cadastrado ou fale por voz para somar automaticamente no gráfico e no painel total.
            </p>
          </div>

          <VoiceExpenseRecorder
            mode="despesa"
            catalogItems={catalog}
            customCategories={activeCategories}
            onParsed={handleVoiceParsed}
            exampleHint='Ex.: "Almoço trinta e dois reais" ou "Comprei detergente por doze e cinquenta".'
          />

          <form onSubmit={handleEntrySubmit} className="space-y-3">
            {catalog.length > 0 && (
              <div>
                <label className="block text-xs font-semibold text-[#142333] mb-1">
                  Selecionar item pré-cadastrado
                </label>
                <select
                  value={selectedCatalogId}
                  onChange={(e) => handleSelectCatalogItem(e.target.value)}
                  className="w-full min-h-[44px] px-3 py-2 rounded-lg border border-[#DFE4EA] bg-white text-sm text-[#142333]"
                >
                  <option value="">-- Digitar item avulso ou escolher da lista --</option>
                  {catalog.map((item) => {
                    const meta = getCategoryMeta(item.colorCategory);
                    return (
                      <option key={item.id} value={item.id}>
                        [{meta.colorName} - {meta.label}] {item.name}
                        {item.defaultAmount ? ` (${formatBRL(item.defaultAmount)})` : ''}
                      </option>
                    );
                  })}
                </select>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
              <div className="sm:col-span-5">
                <label className="block text-xs font-semibold text-[#142333] mb-1">
                  Item da despesa
                </label>
                <input
                  type="text"
                  value={entryName}
                  onChange={(e) => setEntryName(e.target.value)}
                  placeholder="Nome do item"
                  maxLength={120}
                  className="w-full min-h-[44px] px-3 py-2 rounded-lg border border-[#DFE4EA] text-sm text-[#142333]"
                />
              </div>

              <div className="sm:col-span-3">
                <label className="block text-xs font-semibold text-[#142333] mb-1">
                  Valor (R$)
                </label>
                <input
                  type="text"
                  inputMode="decimal"
                  value={entryAmount}
                  onChange={(e) => setEntryAmount(e.target.value)}
                  placeholder="0,00"
                  className="w-full min-h-[44px] px-3 py-2 rounded-lg border border-[#DFE4EA] text-sm font-mono tabular-nums text-[#142333]"
                />
              </div>

              <div className="sm:col-span-4">
                <label className="block text-xs font-semibold text-[#142333] mb-1">Data</label>
                <input
                  type="date"
                  value={entryDate}
                  onChange={(e) => setEntryDate(e.target.value)}
                  className="w-full min-h-[44px] px-3 py-2 rounded-lg border border-[#DFE4EA] text-sm text-[#142333]"
                />
              </div>
            </div>

            <div>
              <span className="block text-xs font-semibold text-[#142333] mb-1.5">
                Cor da Categoria
              </span>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {activeCategories.map((cat) => {
                  const meta = getCategoryMeta(cat.code);
                  const selected = entryColor === cat.code;
                  return (
                    <button
                      key={cat.code}
                      type="button"
                      onClick={() => setEntryColor(cat.code)}
                      style={{
                        borderColor: selected ? meta.hex : isDark ? '#253348' : '#DFE4EA',
                        backgroundColor: selected ? meta.softBg : undefined,
                      }}
                      className="min-h-[42px] px-2.5 py-1.5 rounded-lg border-2 bg-white flex items-center gap-2 cursor-pointer"
                    >
                      <span
                        className="w-3 h-3 rounded-full shrink-0"
                        style={{ backgroundColor: meta.hex }}
                      />
                      <span className="text-xs font-semibold text-[#142333] truncate">
                        {meta.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex justify-end pt-1">
              <button
                type="submit"
                disabled={entrySaving}
                className="w-full sm:w-auto min-h-[44px] px-5 py-2.5 rounded-lg bg-[#1A3147] hover:bg-[#122334] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                {entrySaving ? 'Registrando...' : 'Registrar despesa'}
              </button>
            </div>

            {entryError && <p className="text-xs text-red-600 font-medium">{entryError}</p>}
          </form>
        </div>
      </div>

      {/* Registered Despesa Entries Table */}
      <div className="bg-white border border-[#DFE4EA] rounded-xl overflow-hidden">
        <div className="p-4 border-b border-[#DFE4EA] flex items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-[#142333]">
            Despesas registradas no mês ({monthEntries.length})
          </h3>
          <span className="text-sm font-bold font-mono tabular-nums text-[#1A3147]">
            Total: {formatBRL(totalRegistered)}
          </span>
        </div>

        {monthEntries.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <ShoppingBag className="w-8 h-8 text-[#94A3B8] mx-auto" />
            <p className="text-sm font-semibold text-[#142333]">Nenhuma despesa lançada neste mês</p>
            <p className="text-xs text-[#526273]">
              Faça o cadastro prévio de itens ao lado e registre suas despesas por texto ou voz.
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-[#EEF1F4]">
            {monthEntries.map((entry) => {
              const meta = getCategoryMeta(entry.colorCategory);
              return (
                <li
                  key={entry.id}
                  className="px-4 py-3.5 flex items-center justify-between gap-3 hover:bg-[#F8FAFC]"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className="w-2.5 h-8 rounded-full shrink-0"
                      style={{ backgroundColor: meta.hex }}
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-semibold text-[#142333] truncate">
                          {entry.name}
                        </span>
                        <span
                          className="text-[11px] font-bold px-2 py-0.5 rounded border"
                          style={{
                            color: meta.text,
                            backgroundColor: meta.softBg,
                            borderColor: meta.border,
                          }}
                        >
                          {meta.colorName} · {meta.label}
                        </span>
                        {entry.inputMethod === 'voz' && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-medium px-1.5 py-0.5 rounded bg-[#EEF1F4] text-[#526273]">
                            <Mic className="w-3 h-3 text-[#1A3147]" /> Voz
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-[#526273] mt-0.5">
                        {formatDateBR(entry.date)}
                        {entry.transcript ? ` · "${entry.transcript}"` : ''}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <span className="text-sm font-bold font-mono tabular-nums text-[#142333]">
                      {formatBRL(entry.amount)}
                    </span>
                    <button
                      type="button"
                      onClick={() => onDeleteEntry(entry.id)}
                      aria-label={`Excluir ${entry.name}`}
                      className="p-2 rounded-lg text-[#64748B] hover:text-red-600 hover:bg-red-50 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
};
