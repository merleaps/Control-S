import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowDownRight,
  ArrowRight,
  Banknote,
  Check,
  Copy,
  MinusCircle,
  Plus,
  PlusCircle,
  Trash2,
  TrendingDown,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import { ExpenseDataset, ExpenseTab, IncomeLineItem } from '../types/expenses';
import { DEFAULT_ADMIN_CONFIG, TabLabelsConfig } from '../types/adminConfig';
import { formatBRL, formatMonthLabel, parseMoneyInput, shiftMonthKey } from '../lib/format';

interface GanhosTabProps {
  selectedMonth: string;
  data: ExpenseDataset;
  tabLabels?: TabLabelsConfig;
  onSaveIncome: (input: {
    monthKey: string;
    grossSalary: number;
    deductions: IncomeLineItem[];
    extraIncomes: IncomeLineItem[];
    notes?: string;
  }) => Promise<void>;
  onNavigateTab: (tab: ExpenseTab) => void;
}

const DEDUCTION_PRESETS = [
  'INSS',
  'IRRF',
  'Plano de Saúde',
  'Vale Transporte',
  'Vale Alimentação',
  'Consignado',
  'Sindicato',
];

const EXTRA_PRESETS = ['Hora Extra', 'Bônus', '13º Salário', 'Freela', 'Comissão'];

function makeItemId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

function formatMoneyInputValue(amount: number): string {
  if (!Number.isFinite(amount) || amount <= 0) return '';
  return amount.toFixed(2).replace('.', ',');
}

export const GanhosTab: React.FC<GanhosTabProps> = ({
  selectedMonth,
  data,
  tabLabels = DEFAULT_ADMIN_CONFIG.tabLabels,
  onSaveIncome,
  onNavigateTab,
}) => {
  const currentIncome = useMemo(
    () => data.monthlyIncomes.find((inc) => inc.monthKey === selectedMonth) ?? null,
    [data.monthlyIncomes, selectedMonth]
  );

  // Previous month (or most recent month with salary) for 1-click copy
  const fallbackSourceIncome = useMemo(() => {
    if (currentIncome) return null;
    const prevMonth = shiftMonthKey(selectedMonth, -1);
    const exactPrev = data.monthlyIncomes.find((inc) => inc.monthKey === prevMonth);
    if (exactPrev) return exactPrev;
    const others = data.monthlyIncomes
      .filter((inc) => inc.monthKey !== selectedMonth && inc.grossSalary > 0)
      .sort((a, b) => b.monthKey.localeCompare(a.monthKey));
    return others[0] ?? null;
  }, [currentIncome, data.monthlyIncomes, selectedMonth]);

  const grossSalary = currentIncome?.grossSalary ?? 0;
  const deductions = useMemo(() => currentIncome?.deductions ?? [], [currentIncome]);
  const extraIncomes = useMemo(() => currentIncome?.extraIncomes ?? [], [currentIncome]);

  // Salary form state
  const [grossInput, setGrossInput] = useState<string>(() => formatMoneyInputValue(grossSalary));
  const [salarySavedFeedback, setSalarySavedFeedback] = useState(false);
  const [salaryError, setSalaryError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // New deduction form state
  const [deductionName, setDeductionName] = useState('');
  const [deductionAmount, setDeductionAmount] = useState('');
  const [deductionError, setDeductionError] = useState<string | null>(null);

  // New extra income form state
  const [extraName, setExtraName] = useState('');
  const [extraAmount, setExtraAmount] = useState('');
  const [extraError, setExtraError] = useState<string | null>(null);

  useEffect(() => {
    setGrossInput(formatMoneyInputValue(currentIncome?.grossSalary ?? 0));
    setSalaryError(null);
    setDeductionError(null);
    setExtraError(null);
  }, [selectedMonth, currentIncome?.grossSalary]);

  // Totals: Income & Deductions
  const totalDeductions = useMemo(
    () => deductions.reduce((sum, item) => sum + item.amount, 0),
    [deductions]
  );

  const totalExtraIncomes = useMemo(
    () => extraIncomes.reduce((sum, item) => sum + item.amount, 0),
    [extraIncomes]
  );

  const totalGrossWithExtras = grossSalary + totalExtraIncomes;
  const netSalary = Math.max(0, Math.round((totalGrossWithExtras - totalDeductions) * 100) / 100);

  // Real-time expense totals across all 5 expense tabs for selectedMonth
  const expenseModules = useMemo(() => {
    const bills = data.monthlyBills.filter((b) => b.monthKey === selectedMonth);
    const despesas = data.despesaEntries.filter((e) => e.date.startsWith(selectedMonth));
    const daily = data.dailyExpenses.filter((e) => e.date.startsWith(selectedMonth));
    const unplanned = data.unplannedExpenses.filter((e) => e.date.startsWith(selectedMonth));
    const internet = data.internetPurchases.filter((p) => p.date.startsWith(selectedMonth));

    return [
      {
        tab: 'contas_mes' as ExpenseTab,
        label: tabLabels.contas_mes,
        color: '#DC2626',
        total: bills.reduce((sum, item) => sum + item.amount, 0),
        count: bills.length,
      },
      {
        tab: 'despesa' as ExpenseTab,
        label: tabLabels.despesa,
        color: '#16A34A',
        total: despesas.reduce((sum, item) => sum + item.amount, 0),
        count: despesas.length,
      },
      {
        tab: 'dia_a_dia' as ExpenseTab,
        label: tabLabels.dia_a_dia,
        color: '#38BDF8',
        total: daily.reduce((sum, item) => sum + item.amount, 0),
        count: daily.length,
      },
      {
        tab: 'imprevistos' as ExpenseTab,
        label: tabLabels.imprevistos,
        color: '#7C3AED',
        total: unplanned.reduce((sum, item) => sum + item.amount, 0),
        count: unplanned.length,
      },
      {
        tab: 'internet' as ExpenseTab,
        label: tabLabels.internet,
        color: '#EAB308',
        total: internet.reduce((sum, item) => sum + item.amount, 0),
        count: internet.length,
      },
    ];
  }, [data, selectedMonth, tabLabels]);

  const totalExpenses = useMemo(
    () => Math.round(expenseModules.reduce((sum, m) => sum + m.total, 0) * 100) / 100,
    [expenseModules]
  );

  const totalExpenseCount = useMemo(
    () => expenseModules.reduce((sum, m) => sum + m.count, 0),
    [expenseModules]
  );

  const remainingBalance = Math.round((netSalary - totalExpenses) * 100) / 100;
  const isNegative = remainingBalance < 0;
  const hasRegisteredIncome = totalGrossWithExtras > 0;

  const committedPercent =
    netSalary > 0 ? Math.min(100, Math.round((totalExpenses / netSalary) * 100)) : 0;
  const availablePercent = netSalary > 0 ? Math.max(0, 100 - committedPercent) : 0;

  const persistIncome = async (next: {
    grossSalary: number;
    deductions: IncomeLineItem[];
    extraIncomes: IncomeLineItem[];
  }) => {
    setSaving(true);
    try {
      await onSaveIncome({
        monthKey: selectedMonth,
        grossSalary: next.grossSalary,
        deductions: next.deductions,
        extraIncomes: next.extraIncomes,
        notes: currentIncome?.notes,
      });
    } finally {
      setSaving(false);
    }
  };

  const handleSaveGrossSalary = async (e: React.FormEvent) => {
    e.preventDefault();
    setSalaryError(null);
    const parsed = parseMoneyInput(grossInput);
    if (grossInput.trim() !== '' && parsed < 0) {
      setSalaryError('Informe um salário bruto válido.');
      return;
    }
    await persistIncome({
      grossSalary: parsed,
      deductions,
      extraIncomes,
    });
    setSalarySavedFeedback(true);
    window.setTimeout(() => setSalarySavedFeedback(false), 2000);
  };

  const handleCopyFromPreviousMonth = async () => {
    if (!fallbackSourceIncome) return;
    await persistIncome({
      grossSalary: fallbackSourceIncome.grossSalary,
      deductions: fallbackSourceIncome.deductions.map((item) => ({
        ...item,
        id: makeItemId('ded'),
      })),
      extraIncomes: [],
    });
  };

  const handleAddDeduction = async (e: React.FormEvent) => {
    e.preventDefault();
    setDeductionError(null);
    const name = deductionName.trim();
    const amount = parseMoneyInput(deductionAmount);
    if (!name) {
      setDeductionError('Digite o nome do desconto (ex.: INSS, IRRF, Plano de Saúde).');
      return;
    }
    if (amount <= 0) {
      setDeductionError('Informe um valor maior que zero para o desconto.');
      return;
    }
    if (deductions.length >= 30) {
      setDeductionError('Limite máximo de 30 descontos no mês atingido.');
      return;
    }

    const nextDeductions: IncomeLineItem[] = [
      ...deductions,
      { id: makeItemId('ded'), name: name.slice(0, 80), amount },
    ];

    const effectiveGross =
      grossSalary > 0 ? grossSalary : Math.max(0, parseMoneyInput(grossInput));

    await persistIncome({
      grossSalary: effectiveGross,
      deductions: nextDeductions,
      extraIncomes,
    });
    setDeductionName('');
    setDeductionAmount('');
  };

  const handleRemoveDeduction = async (id: string) => {
    const nextDeductions = deductions.filter((item) => item.id !== id);
    await persistIncome({
      grossSalary,
      deductions: nextDeductions,
      extraIncomes,
    });
  };

  const handleAddExtraIncome = async (e: React.FormEvent) => {
    e.preventDefault();
    setExtraError(null);
    const name = extraName.trim();
    const amount = parseMoneyInput(extraAmount);
    if (!name) {
      setExtraError('Digite a descrição do ganho extra (ex.: Hora Extra, Freela, Bônus).');
      return;
    }
    if (amount <= 0) {
      setExtraError('Informe um valor maior que zero.');
      return;
    }
    if (extraIncomes.length >= 20) {
      setExtraError('Limite máximo de 20 ganhos extras no mês atingido.');
      return;
    }

    const nextExtras: IncomeLineItem[] = [
      ...extraIncomes,
      { id: makeItemId('ext'), name: name.slice(0, 80), amount },
    ];

    const effectiveGross =
      grossSalary > 0 ? grossSalary : Math.max(0, parseMoneyInput(grossInput));

    await persistIncome({
      grossSalary: effectiveGross,
      deductions,
      extraIncomes: nextExtras,
    });
    setExtraName('');
    setExtraAmount('');
  };

  const handleRemoveExtraIncome = async (id: string) => {
    const nextExtras = extraIncomes.filter((item) => item.id !== id);
    await persistIncome({
      grossSalary,
      deductions,
      extraIncomes: nextExtras,
    });
  };

  return (
    <div className="space-y-6">
      {/* Top Row: Two Separate Panels — Valor Líquido & Valor que Sobrou */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Panel 1: Valor Líquido (Separate Visible Panel) */}
        <section
          aria-label="Painel de Valor Líquido"
          className="bg-[#1A3147] text-white rounded-xl p-5 flex flex-col justify-between gap-4"
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-white/75 flex items-center gap-1.5">
                <Wallet className="w-3.5 h-3.5" />
                Valor Líquido do Mês
              </p>
              <p className="text-3xl sm:text-4xl font-bold font-mono tabular-nums mt-1.5 tracking-tight">
                {formatBRL(netSalary)}
              </p>
            </div>
            <span className="text-[11px] font-semibold px-2.5 py-1 rounded-lg bg-white/10 border border-white/15 shrink-0">
              {formatMonthLabel(selectedMonth)}
            </span>
          </div>

          <div className="grid grid-cols-3 gap-2 pt-3 border-t border-white/15 text-xs">
            <div className="rounded-lg bg-white/10 px-2.5 py-2">
              <p className="text-[10px] uppercase tracking-wider text-white/70">Salário Bruto</p>
              <p className="font-mono font-bold tabular-nums mt-0.5 text-white">
                {formatBRL(grossSalary)}
              </p>
            </div>
            <div className="rounded-lg bg-white/10 px-2.5 py-2">
              <p className="text-[10px] uppercase tracking-wider text-white/70">
                Extras ({extraIncomes.length})
              </p>
              <p className="font-mono font-bold tabular-nums mt-0.5 text-emerald-300">
                +{formatBRL(totalExtraIncomes)}
              </p>
            </div>
            <div className="rounded-lg bg-white/10 px-2.5 py-2">
              <p className="text-[10px] uppercase tracking-wider text-white/70">
                Descontos ({deductions.length})
              </p>
              <p className="font-mono font-bold tabular-nums mt-0.5 text-red-300">
                -{formatBRL(totalDeductions)}
              </p>
            </div>
          </div>
        </section>

        {/* Panel 2: Valor que Sobrou (Separate Panel Subtracting All Expenses) */}
        <section
          aria-label="Painel de Valor que Sobrou"
          className={`rounded-xl border-2 p-5 flex flex-col justify-between gap-4 ${
            isNegative
              ? 'bg-red-50 border-red-300'
              : hasRegisteredIncome
                ? 'bg-emerald-50 border-emerald-300'
                : 'bg-white border-[#DFE4EA]'
          }`}
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <p
                className={`text-[11px] font-bold uppercase tracking-wider flex items-center gap-1.5 ${
                  isNegative
                    ? 'text-red-700'
                    : hasRegisteredIncome
                      ? 'text-emerald-700'
                      : 'text-[#526273]'
                }`}
              >
                {isNegative ? (
                  <TrendingDown className="w-3.5 h-3.5" />
                ) : (
                  <TrendingUp className="w-3.5 h-3.5" />
                )}
                Valor que Sobrou (Saldo Restante)
              </p>
              <p
                className={`text-3xl sm:text-4xl font-bold font-mono tabular-nums mt-1.5 tracking-tight ${
                  isNegative
                    ? 'text-red-700'
                    : hasRegisteredIncome
                      ? 'text-emerald-700'
                      : 'text-[#142333]'
                }`}
              >
                {formatBRL(remainingBalance)}
              </p>
            </div>

            <span
              className={`text-[11px] font-bold px-2.5 py-1 rounded-lg border shrink-0 ${
                isNegative
                  ? 'bg-white border-red-300 text-red-700'
                  : hasRegisteredIncome
                    ? 'bg-white border-emerald-300 text-emerald-700'
                    : 'bg-[#F8FAFC] border-[#DFE4EA] text-[#526273]'
              }`}
            >
              {isNegative
                ? 'Gastos acima do líquido'
                : hasRegisteredIncome
                  ? `${availablePercent}% disponível`
                  : 'Informe seu salário'}
            </span>
          </div>

          <div className="space-y-2.5 pt-3 border-t border-black/10">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="text-[#526273] font-medium">
                Líquido <strong className="font-mono text-[#142333]">{formatBRL(netSalary)}</strong>{' '}
                − Gastos{' '}
                <strong className="font-mono text-red-700">{formatBRL(totalExpenses)}</strong>
              </span>
              <span className="font-mono font-bold text-[#142333] tabular-nums">
                {netSalary > 0
                  ? `${Math.round((totalExpenses / netSalary) * 100)}% gasto`
                  : `${totalExpenseCount} lançamentos`}
              </span>
            </div>

            {/* Committed vs Available Progress Bar */}
            <div className="w-full h-2.5 rounded-full bg-white/80 border border-black/10 overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  isNegative
                    ? 'bg-red-600'
                    : committedPercent >= 80
                      ? 'bg-amber-500'
                      : 'bg-emerald-600'
                }`}
                style={{ width: `${Math.min(100, committedPercent)}%` }}
              />
            </div>
          </div>
        </section>
      </div>

      {/* Registration Module: Salário Bruto + Extras (Left) & Descontos (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: Salário Bruto + Ganhos Extras */}
        <div className="lg:col-span-6 space-y-6">
          {/* Salário Bruto Card */}
          <div className="bg-white border border-[#DFE4EA] rounded-xl p-4 sm:p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Banknote className="w-4 h-4 text-[#1A3147]" />
                <div>
                  <h3 className="text-sm font-bold text-[#142333]">
                    Cadastro do Salário Bruto
                  </h3>
                  <p className="text-xs text-[#526273]">
                    Referente a {formatMonthLabel(selectedMonth)}
                  </p>
                </div>
              </div>

              {fallbackSourceIncome && (
                <button
                  type="button"
                  onClick={handleCopyFromPreviousMonth}
                  disabled={saving}
                  className="min-h-[36px] px-3 py-1.5 rounded-lg border border-[#DFE4EA] bg-[#F8FAFC] hover:bg-[#EEF1F4] text-xs font-semibold text-[#142333] inline-flex items-center gap-1.5 cursor-pointer self-start sm:self-auto"
                >
                  <Copy className="w-3.5 h-3.5" />
                  Copiar de {formatMonthLabel(fallbackSourceIncome.monthKey)}
                </button>
              )}
            </div>

            <form onSubmit={handleSaveGrossSalary} className="space-y-3">
              <div>
                <label
                  htmlFor="gross-salary-input"
                  className="block text-xs font-semibold text-[#142333] mb-1"
                >
                  Salário Bruto (R$)
                </label>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    id="gross-salary-input"
                    type="text"
                    inputMode="decimal"
                    value={grossInput}
                    onChange={(e) => setGrossInput(e.target.value)}
                    placeholder="Ex.: 4500,00"
                    className="flex-1 min-h-[44px] px-3.5 py-2 rounded-lg border border-[#DFE4EA] text-base font-mono font-semibold text-[#142333]"
                  />
                  <button
                    type="submit"
                    disabled={saving}
                    className="min-h-[44px] px-5 rounded-lg bg-[#1A3147] hover:bg-[#122334] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer shrink-0 disabled:opacity-60"
                  >
                    {salarySavedFeedback ? (
                      <>
                        <Check className="w-4 h-4 text-emerald-300" />
                        Salvo!
                      </>
                    ) : (
                      'Salvar Salário'
                    )}
                  </button>
                </div>
              </div>
              {salaryError && <p className="text-xs text-red-600 font-medium">{salaryError}</p>}
            </form>
          </div>

          {/* Ganhos Extras Card (Optional) */}
          <div className="bg-white border border-[#DFE4EA] rounded-xl p-4 sm:p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <PlusCircle className="w-4 h-4 text-emerald-600" />
                <div>
                  <h3 className="text-sm font-bold text-[#142333]">
                    Ganhos Extras (Opcional)
                  </h3>
                  <p className="text-xs text-[#526273]">
                    Hora extra, bônus, 13º, freela ou renda adicional que soma ao líquido.
                  </p>
                </div>
              </div>
              <span className="text-xs font-mono font-bold text-emerald-700 shrink-0">
                +{formatBRL(totalExtraIncomes)}
              </span>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {EXTRA_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setExtraName(preset)}
                  className="px-2.5 py-1 rounded-lg border border-[#DFE4EA] bg-[#F8FAFC] hover:bg-[#EEF1F4] text-xs font-semibold text-[#142333] cursor-pointer transition-colors"
                >
                  + {preset}
                </button>
              ))}
            </div>

            <form onSubmit={handleAddExtraIncome} className="grid grid-cols-12 gap-2">
              <input
                type="text"
                value={extraName}
                onChange={(e) => setExtraName(e.target.value)}
                placeholder="Descrição (ex.: Freela)"
                maxLength={80}
                className="col-span-6 sm:col-span-6 min-h-[42px] px-3 py-2 rounded-lg border border-[#DFE4EA] text-sm text-[#142333]"
              />
              <input
                type="text"
                inputMode="decimal"
                value={extraAmount}
                onChange={(e) => setExtraAmount(e.target.value)}
                placeholder="Valor (R$)"
                className="col-span-4 sm:col-span-4 min-h-[42px] px-3 py-2 rounded-lg border border-[#DFE4EA] text-sm font-mono text-[#142333]"
              />
              <button
                type="submit"
                disabled={saving}
                aria-label="Adicionar ganho extra"
                className="col-span-2 min-h-[42px] rounded-lg bg-[#1A3147] hover:bg-[#122334] text-white text-xs font-semibold inline-flex items-center justify-center cursor-pointer disabled:opacity-60"
              >
                <Plus className="w-4 h-4" />
              </button>
              {extraError && (
                <p className="col-span-12 text-xs text-red-600 font-medium">{extraError}</p>
              )}
            </form>

            {extraIncomes.length > 0 && (
              <ul className="divide-y divide-[#EEF1F4] border-t border-[#EEF1F4]">
                {extraIncomes.map((item) => (
                  <li
                    key={item.id}
                    className="py-2.5 flex items-center justify-between gap-3 text-sm"
                  >
                    <span className="font-medium text-[#142333] truncate">{item.name}</span>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="font-mono font-bold text-emerald-700 tabular-nums">
                        +{formatBRL(item.amount)}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleRemoveExtraIncome(item.id)}
                        disabled={saving}
                        aria-label={`Remover ganho extra ${item.name}`}
                        className="p-1.5 rounded-lg text-[#64748B] hover:text-red-600 hover:bg-red-50 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        {/* Right Column: Descontos do Salário */}
        <div className="lg:col-span-6 bg-white border border-[#DFE4EA] rounded-xl p-4 sm:p-5 flex flex-col justify-between gap-4">
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <MinusCircle className="w-4 h-4 text-red-600" />
                <div>
                  <h3 className="text-sm font-bold text-[#142333]">
                    Descontos do Salário ({deductions.length})
                  </h3>
                  <p className="text-xs text-[#526273]">
                    Cadastre cada desconto para calcular seu valor líquido exato.
                  </p>
                </div>
              </div>
              <span className="text-xs font-mono font-bold text-red-700 shrink-0">
                -{formatBRL(totalDeductions)}
              </span>
            </div>

            {/* Quick Deduction Presets */}
            <div className="flex flex-wrap gap-1.5">
              {DEDUCTION_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setDeductionName(preset)}
                  className="px-2.5 py-1 rounded-lg border border-[#DFE4EA] bg-[#F8FAFC] hover:bg-[#EEF1F4] text-xs font-semibold text-[#142333] cursor-pointer transition-colors"
                >
                  {preset}
                </button>
              ))}
            </div>

            {/* Add Deduction Form */}
            <form onSubmit={handleAddDeduction} className="grid grid-cols-12 gap-2">
              <div className="col-span-12 sm:col-span-6">
                <label className="block text-[11px] font-semibold text-[#526273] mb-1">
                  Nome do desconto
                </label>
                <input
                  type="text"
                  value={deductionName}
                  onChange={(e) => setDeductionName(e.target.value)}
                  placeholder="Ex.: INSS, IRRF, Plano..."
                  maxLength={80}
                  className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-[#DFE4EA] text-sm text-[#142333]"
                />
              </div>
              <div className="col-span-8 sm:col-span-4">
                <label className="block text-[11px] font-semibold text-[#526273] mb-1">
                  Valor (R$)
                </label>
                <input
                  type="text"
                  inputMode="decimal"
                  value={deductionAmount}
                  onChange={(e) => setDeductionAmount(e.target.value)}
                  placeholder="Ex.: 480,00"
                  className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-[#DFE4EA] text-sm font-mono text-[#142333]"
                />
              </div>
              <div className="col-span-4 sm:col-span-2 flex items-end">
                <button
                  type="submit"
                  disabled={saving}
                  className="w-full min-h-[42px] px-2 rounded-lg bg-[#1A3147] hover:bg-[#122334] text-white text-xs font-semibold inline-flex items-center justify-center gap-1 cursor-pointer disabled:opacity-60"
                >
                  <Plus className="w-4 h-4" />
                  <span className="sm:hidden">Add</span>
                </button>
              </div>
              {deductionError && (
                <p className="col-span-12 text-xs text-red-600 font-medium">{deductionError}</p>
              )}
            </form>

            {/* Registered Deductions List */}
            {deductions.length === 0 ? (
              <div className="rounded-lg border border-dashed border-[#DFE4EA] bg-[#F8FAFC] p-5 text-center">
                <p className="text-xs font-semibold text-[#142333]">
                  Nenhum desconto cadastrado neste mês
                </p>
                <p className="text-[11px] text-[#526273] mt-1">
                  Toque em um atalho acima (INSS, IRRF, Plano de Saúde) ou digite o desconto e valor.
                </p>
              </div>
            ) : (
              <ul className="divide-y divide-[#EEF1F4] border-t border-[#EEF1F4]">
                {deductions.map((item) => (
                  <li
                    key={item.id}
                    className="py-2.5 flex items-center justify-between gap-3 text-sm"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="w-2 h-2 rounded-full bg-red-500 shrink-0" />
                      <span className="font-medium text-[#142333] truncate">{item.name}</span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="font-mono font-bold text-red-700 tabular-nums">
                        -{formatBRL(item.amount)}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleRemoveDeduction(item.id)}
                        disabled={saving}
                        aria-label={`Remover desconto ${item.name}`}
                        className="p-1.5 rounded-lg text-[#64748B] hover:text-red-600 hover:bg-red-50 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="pt-3 border-t border-[#DFE4EA] flex items-center justify-between text-xs">
            <span className="font-semibold text-[#526273]">Total de Descontos no Holerite</span>
            <span className="font-mono text-sm font-bold text-red-700 tabular-nums">
              -{formatBRL(totalDeductions)}
            </span>
          </div>
        </div>
      </div>

      {/* Automatic Expense Subtraction Breakdown */}
      <section
        aria-label="Gastos Subtraídos do Valor Líquido"
        className="bg-white border border-[#DFE4EA] rounded-xl p-4 sm:p-5 space-y-4"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ArrowDownRight className="w-4 h-4 text-red-600" />
            <div>
              <h3 className="text-sm font-bold text-[#142333]">
                Gastos Subtraídos Automaticamente do Valor Líquido
              </h3>
              <p className="text-xs text-[#526273]">
                Cada gasto registrado em qualquer aba de {formatMonthLabel(selectedMonth)} é abatido automaticamente do seu saldo.
              </p>
            </div>
          </div>
          <div className="text-left sm:text-right shrink-0">
            <p className="text-[11px] font-semibold text-[#526273]">Total de Gastos</p>
            <p className="text-base font-mono font-bold text-red-700 tabular-nums">
              -{formatBRL(totalExpenses)}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {expenseModules.map((mod) => {
            const pctOfNet =
              netSalary > 0 ? Math.round((mod.total / netSalary) * 100) : 0;
            return (
              <button
                key={mod.tab}
                type="button"
                onClick={() => onNavigateTab(mod.tab)}
                className="p-3.5 rounded-xl border border-[#DFE4EA] bg-[#F8FAFC] hover:border-[#94A3B8] text-left transition-all cursor-pointer flex flex-col justify-between gap-2.5 group"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-2 text-xs font-bold text-[#142333] truncate">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: mod.color }}
                    />
                    <span className="truncate">{mod.label}</span>
                  </span>
                  <ArrowRight className="w-3.5 h-3.5 text-[#64748B] group-hover:translate-x-0.5 transition-transform shrink-0" />
                </div>

                <div>
                  <p className="text-base font-mono font-bold text-[#142333] tabular-nums">
                    {mod.total > 0 ? `-${formatBRL(mod.total)}` : formatBRL(0)}
                  </p>
                  <p className="text-[11px] text-[#526273] mt-0.5">
                    {mod.count} {mod.count === 1 ? 'registro' : 'registros'}
                    {netSalary > 0 && mod.total > 0 ? ` · ${pctOfNet}% do líquido` : ''}
                  </p>
                </div>
              </button>
            );
          })}
        </div>

        {/* Final Summary Strip */}
        <div className="rounded-xl border border-[#DFE4EA] bg-[#F8FAFC] p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <span className="text-[#526273]">
              Líquido: <strong className="font-mono text-[#142333]">{formatBRL(netSalary)}</strong>
            </span>
            <span className="text-[#526273]">
              Gastos:{' '}
              <strong className="font-mono text-red-700">-{formatBRL(totalExpenses)}</strong>
            </span>
          </div>
          <div className="flex items-center gap-2">
            <span className="font-semibold text-[#526273]">Valor que sobrou:</span>
            <span
              className={`font-mono text-sm font-bold tabular-nums ${
                isNegative ? 'text-red-700' : 'text-emerald-700'
              }`}
            >
              {formatBRL(remainingBalance)}
            </span>
          </div>
        </div>
      </section>
    </div>
  );
};
