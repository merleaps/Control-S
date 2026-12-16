import React, { useMemo, useState } from 'react';
import {
  Bar,
  CartesianGrid,
  Cell,
  ComposedChart,
  LabelList,
  Legend,
  Line,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ArrowDownRight,
  ArrowUpRight,
  Landmark,
  Minus,
  RotateCcw,
  Sparkles,
  Trash2,
  TrendingUp,
} from 'lucide-react';
import { ExpenseDataset, ExpenseTab } from '../types/expenses';
import { DEFAULT_ADMIN_CONFIG, TabLabelsConfig } from '../types/adminConfig';
import {
  addDaysISO,
  billToEffectiveDate,
  formatBRL,
  formatBRLCompact,
  formatDateBR,
  formatMonthLabel,
  formatMonthShort,
  getLastNMonthKeys,
  getStartOfWeekISO,
  getWeekOfMonth,
  shiftMonthKey,
} from '../lib/format';

interface DashboardTabProps {
  selectedMonth: string;
  data: ExpenseDataset;
  isLocalMode: boolean;
  isDark?: boolean;
  tabLabels?: TabLabelsConfig;
  totalRecordCount: number;
  onNavigateTab: (tab: ExpenseTab) => void;
  onLoadSampleData: () => void;
  onResetAllRecords: () => Promise<void>;
  onOpenNubankImport: () => void;
}

const MODULE_COLORS = {
  contas: '#DC2626',      // Vermelho
  despesa: '#16A34A',     // Verde
  diaADia: '#38BDF8',     // Azul Claro
  imprevistos: '#7C3AED', // Roxo
  internet: '#EAB308',    // Amarelo
} as const;

const MODULE_BASE = [
  { key: 'contas', defaultLabel: 'Contas do Mês', color: MODULE_COLORS.contas, tab: 'contas_mes' as const },
  { key: 'despesa', defaultLabel: 'Despesa', color: MODULE_COLORS.despesa, tab: 'despesa' as const },
  { key: 'diaADia', defaultLabel: 'Dia a Dia', color: MODULE_COLORS.diaADia, tab: 'dia_a_dia' as const },
  { key: 'imprevistos', defaultLabel: 'Imprevistos', color: MODULE_COLORS.imprevistos, tab: 'imprevistos' as const },
  { key: 'internet', defaultLabel: 'Internet', color: MODULE_COLORS.internet, tab: 'internet' as const },
] as const;

type ModuleKey = (typeof MODULE_BASE)[number]['key'];

interface UnifiedRecord {
  id: string;
  module: ModuleKey;
  moduleLabel: string;
  color: string;
  title: string;
  date: string; // YYYY-MM-DD
  monthKey: string; // YYYY-MM
  amount: number;
}

function calcDelta(current: number, previous: number) {
  const diff = Math.round((current - previous) * 100) / 100;
  if (previous <= 0) {
    return { diff, pct: current > 0 ? 100 : 0, direction: current > 0 ? 'up' : 'flat' as const };
  }
  const pct = Math.round(((current - previous) / previous) * 1000) / 10;
  return {
    diff,
    pct,
    direction: diff > 0 ? ('up' as const) : diff < 0 ? ('down' as const) : ('flat' as const),
  };
}

interface BarTotalLabelProps {
  x?: number | string;
  y?: number | string;
  value?: number | string;
  isDark?: boolean;
}

const BarTotalLabel: React.FC<BarTotalLabelProps> = ({ x, y, value, isDark = false }) => {
  const numVal = Number(value ?? 0);
  if (!Number.isFinite(numVal) || numVal <= 0) return null;
  const cx = Number(x ?? 0);
  const cy = Number(y ?? 0);
  return (
    <text
      x={cx}
      y={cy - 8}
      textAnchor="middle"
      fill={isDark ? '#F1F5F9' : '#142333'}
      fontSize={10.5}
      fontWeight={700}
      style={{ fontVariantNumeric: 'tabular-nums' }}
    >
      {formatBRL(numVal)}
    </text>
  );
};

export const DashboardTab: React.FC<DashboardTabProps> = ({
  selectedMonth,
  data,
  isLocalMode,
  isDark = false,
  tabLabels = DEFAULT_ADMIN_CONFIG.tabLabels,
  totalRecordCount,
  onNavigateTab,
  onLoadSampleData,
  onResetAllRecords,
  onOpenNubankImport,
}) => {
  const [confirmReset, setConfirmReset] = useState(false);
  const [resetting, setResetting] = useState(false);

  const handleConfirmReset = async () => {
    setResetting(true);
    try {
      await onResetAllRecords();
      setConfirmReset(false);
    } finally {
      setResetting(false);
    }
  };
  const moduleMeta = useMemo(
    () =>
      MODULE_BASE.map((m) => ({
        ...m,
        label: tabLabels[m.tab] || m.defaultLabel,
      })),
    [tabLabels]
  );

  // Flatten all 5 modules into a unified chronological ledger
  const allRecords = useMemo<UnifiedRecord[]>(() => {
    const rows: UnifiedRecord[] = [];
    for (const item of data.dailyExpenses) {
      rows.push({
        id: `day_${item.id}`,
        module: 'diaADia',
        moduleLabel: tabLabels.dia_a_dia || 'Dia a Dia',
        color: MODULE_COLORS.diaADia,
        title: item.description,
        date: item.date,
        monthKey: item.date.slice(0, 7),
        amount: item.amount,
      });
    }
    for (const bill of data.monthlyBills) {
      const effectiveDate = billToEffectiveDate(bill.monthKey, bill.dueDay);
      rows.push({
        id: `bill_${bill.id}`,
        module: 'contas',
        moduleLabel: tabLabels.contas_mes || 'Contas do Mês',
        color: MODULE_COLORS.contas,
        title: bill.name,
        date: effectiveDate,
        monthKey: bill.monthKey,
        amount: bill.amount,
      });
    }
    for (const entry of data.despesaEntries) {
      rows.push({
        id: `desp_${entry.id}`,
        module: 'despesa',
        moduleLabel: tabLabels.despesa || 'Despesa',
        color: MODULE_COLORS.despesa,
        title: entry.name,
        date: entry.date,
        monthKey: entry.date.slice(0, 7),
        amount: entry.amount,
      });
    }
    for (const p of data.internetPurchases) {
      rows.push({
        id: `net_${p.id}`,
        module: 'internet',
        moduleLabel: tabLabels.internet || 'Internet',
        color: MODULE_COLORS.internet,
        title: `${p.companyName} · ${p.itemName}`,
        date: p.date,
        monthKey: p.date.slice(0, 7),
        amount: p.amount,
      });
    }
    for (const imp of data.unplannedExpenses) {
      rows.push({
        id: `imp_${imp.id}`,
        module: 'imprevistos',
        moduleLabel: tabLabels.imprevistos || 'Imprevistos',
        color: MODULE_COLORS.imprevistos,
        title: imp.description,
        date: imp.date,
        monthKey: imp.date.slice(0, 7),
        amount: imp.amount,
      });
    }
    return rows.sort((a, b) => b.date.localeCompare(a.date));
  }, [data, tabLabels]);

  const prevMonthKey = useMemo(() => shiftMonthKey(selectedMonth, -1), [selectedMonth]);

  const currentMonthRecords = useMemo(
    () => allRecords.filter((r) => r.monthKey === selectedMonth),
    [allRecords, selectedMonth]
  );

  const prevMonthRecords = useMemo(
    () => allRecords.filter((r) => r.monthKey === prevMonthKey),
    [allRecords, prevMonthKey]
  );

  const currentMonthTotal = useMemo(
    () => currentMonthRecords.reduce((acc, r) => acc + r.amount, 0),
    [currentMonthRecords]
  );

  const prevMonthTotal = useMemo(
    () => prevMonthRecords.reduce((acc, r) => acc + r.amount, 0),
    [prevMonthRecords]
  );

  const monthDelta = useMemo(
    () => calcDelta(currentMonthTotal, prevMonthTotal),
    [currentMonthTotal, prevMonthTotal]
  );

  // Rolling Current Week (Mon-Sun) vs Previous Week (Mon-Sun)
  const { currentWeekTotal, prevWeekTotal, currentWeekLabel, prevWeekLabel } = useMemo(() => {
    const startCur = getStartOfWeekISO(new Date());
    const endCur = addDaysISO(startCur, 6);
    const startPrev = addDaysISO(startCur, -7);
    const endPrev = addDaysISO(startCur, -1);

    const cur = allRecords
      .filter((r) => r.date >= startCur && r.date <= endCur)
      .reduce((acc, r) => acc + r.amount, 0);
    const prev = allRecords
      .filter((r) => r.date >= startPrev && r.date <= endPrev)
      .reduce((acc, r) => acc + r.amount, 0);

    return {
      currentWeekTotal: cur,
      prevWeekTotal: prev,
      currentWeekLabel: `${formatDateBR(startCur).slice(0, 5)} a ${formatDateBR(endCur).slice(0, 5)}`,
      prevWeekLabel: `${formatDateBR(startPrev).slice(0, 5)} a ${formatDateBR(endPrev).slice(0, 5)}`,
    };
  }, [allRecords]);

  const weekDelta = useMemo(
    () => calcDelta(currentWeekTotal, prevWeekTotal),
    [currentWeekTotal, prevWeekTotal]
  );

  // Weekly breakdown inside selectedMonth (Sem 1..Sem 5)
  const weeklyChartData = useMemo(() => {
    const buckets = [
      { week: 'Sem 1 (01-07)', diaADia: 0, contas: 0, despesa: 0, internet: 0, imprevistos: 0, total: 0 },
      { week: 'Sem 2 (08-14)', diaADia: 0, contas: 0, despesa: 0, internet: 0, imprevistos: 0, total: 0 },
      { week: 'Sem 3 (15-21)', diaADia: 0, contas: 0, despesa: 0, internet: 0, imprevistos: 0, total: 0 },
      { week: 'Sem 4 (22-28)', diaADia: 0, contas: 0, despesa: 0, internet: 0, imprevistos: 0, total: 0 },
      { week: 'Sem 5 (29-31)', diaADia: 0, contas: 0, despesa: 0, internet: 0, imprevistos: 0, total: 0 },
    ];
    for (const r of currentMonthRecords) {
      const idx = getWeekOfMonth(r.date) - 1;
      const bucket = buckets[idx];
      if (bucket) {
        bucket[r.module] = Math.round((bucket[r.module] + r.amount) * 100) / 100;
        bucket.total = Math.round((bucket.total + r.amount) * 100) / 100;
      }
    }
    return buckets;
  }, [currentMonthRecords]);

  // Monthly comparison across last 6 months ending at selectedMonth
  const monthlyChartData = useMemo(() => {
    const keys = getLastNMonthKeys(selectedMonth, 6);
    return keys.map((mk) => {
      const row = {
        monthKey: mk,
        month: formatMonthShort(mk),
        diaADia: 0,
        contas: 0,
        despesa: 0,
        internet: 0,
        imprevistos: 0,
        total: 0,
      };
      for (const r of allRecords) {
        if (r.monthKey === mk) {
          row[r.module] = Math.round((row[r.module] + r.amount) * 100) / 100;
          row.total = Math.round((row.total + r.amount) * 100) / 100;
        }
      }
      return row;
    });
  }, [allRecords, selectedMonth]);

  // Category comparison (Current Month vs Previous Month)
  const moduleComparison = useMemo(() => {
    return moduleMeta.map((mod) => {
      const cur = currentMonthRecords
        .filter((r) => r.module === mod.key)
        .reduce((acc, r) => acc + r.amount, 0);
      const prev = prevMonthRecords
        .filter((r) => r.module === mod.key)
        .reduce((acc, r) => acc + r.amount, 0);
      const share = currentMonthTotal > 0 ? Math.round((cur / currentMonthTotal) * 1000) / 10 : 0;
      return {
        ...mod,
        current: cur,
        previous: prev,
        share,
        delta: calcDelta(cur, prev),
      };
    });
  }, [moduleMeta, currentMonthRecords, prevMonthRecords, currentMonthTotal]);

  const pieData = useMemo(
    () => moduleComparison.filter((m) => m.current > 0),
    [moduleComparison]
  );

  // Bills status for selected month
  const billsSummary = useMemo(() => {
    const monthBills = data.monthlyBills.filter((b) => b.monthKey === selectedMonth);
    const paid = monthBills.filter((b) => b.paid).reduce((s, b) => s + b.amount, 0);
    const pending = monthBills.filter((b) => !b.paid).reduce((s, b) => s + b.amount, 0);
    return { count: monthBills.length, paid, pending };
  }, [data.monthlyBills, selectedMonth]);

  const dailyAverage = useMemo(() => {
    const [y, m] = selectedMonth.split('-').map(Number);
    const today = new Date();
    const isCurrentMonth = today.getFullYear() === y && today.getMonth() + 1 === m;
    const daysElapsed = isCurrentMonth ? Math.max(1, today.getDate()) : new Date(y, m, 0).getDate();
    return currentMonthTotal / daysElapsed;
  }, [selectedMonth, currentMonthTotal]);

  const isCompletelyEmpty = allRecords.length === 0;

  return (
    <div className="space-y-6">
      {/* Quick Bank Import Action Bar */}
      <div className="bg-white border border-[#DFE4EA] rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <span className="w-10 h-10 rounded-xl bg-[#1A3147] text-white inline-flex items-center justify-center shrink-0">
            <Landmark className="w-5 h-5" />
          </span>
          <div className="min-w-0">
            <h2 className="text-sm font-bold text-[#142333] leading-tight">
              Importar Banco (Extrato ou Fatura)
            </h2>
            <p className="text-xs text-[#526273] mt-0.5">
              Envie fatura ou extrato de qualquer banco (CSV, OFX, PDF ou print do Pix) — os gastos são separados automaticamente sem duplicar.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onOpenNubankImport}
          className="min-h-[42px] px-4 py-2 rounded-lg bg-[#1A3147] hover:bg-[#122334] text-white text-xs font-bold inline-flex items-center justify-center gap-2 shrink-0 cursor-pointer transition-colors"
        >
          <Landmark className="w-4 h-4" />
          Importar Banco
        </button>
      </div>

      {isCompletelyEmpty && isLocalMode && (
        <div className="bg-white border border-[#DFE4EA] rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-base font-bold text-[#142333]">
              Seu Dashboard financeiro está pronto
            </h2>
            <p className="text-xs text-[#526273]">
              Comece lançando gastos nas abas ao lado ou carregue um conjunto de exemplo para visualizar os gráficos semanal e mensal imediatamente.
            </p>
          </div>
          <button
            type="button"
            onClick={onLoadSampleData}
            className="min-h-[44px] px-4 py-2 rounded-lg bg-[#1A3147] hover:bg-[#122334] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 shrink-0 cursor-pointer"
          >
            <Sparkles className="w-4 h-4" />
            Carregar exemplo
          </button>
        </div>
      )}

      {/* Top KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-[#1A3147] text-white rounded-xl p-4 space-y-1">
          <p className="text-xs font-medium text-white/75">
            Total Geral — {formatMonthLabel(selectedMonth)}
          </p>
          <p className="text-2xl sm:text-3xl font-bold font-mono tabular-nums">
            {formatBRL(currentMonthTotal)}
          </p>
          <div className="flex items-center gap-1.5 text-xs pt-1 text-white/85">
            {monthDelta.direction === 'up' ? (
              <ArrowUpRight className="w-3.5 h-3.5 text-amber-300" />
            ) : monthDelta.direction === 'down' ? (
              <ArrowDownRight className="w-3.5 h-3.5 text-emerald-300" />
            ) : (
              <Minus className="w-3.5 h-3.5 text-white/60" />
            )}
            <span className="tabular-nums">
              {monthDelta.diff >= 0 ? '+' : ''}
              {formatBRL(monthDelta.diff)} ({monthDelta.pct >= 0 ? '+' : ''}
              {monthDelta.pct}%) vs. {formatMonthShort(prevMonthKey)}
            </span>
          </div>
        </div>

        <div className="bg-white border border-[#DFE4EA] rounded-xl p-4 space-y-1">
          <p className="text-xs font-medium text-[#526273]">
            Semana Atual ({currentWeekLabel})
          </p>
          <p className="text-2xl font-bold font-mono tabular-nums text-[#142333]">
            {formatBRL(currentWeekTotal)}
          </p>
          <p className="text-xs text-[#526273] tabular-nums">
            Ant. ({prevWeekLabel}):{' '}
            <span className="font-semibold text-[#142333]">{formatBRL(prevWeekTotal)}</span>{' '}
            <span
              className={`font-semibold ${
                weekDelta.direction === 'up'
                  ? 'text-red-600'
                  : weekDelta.direction === 'down'
                    ? 'text-emerald-700'
                    : 'text-[#526273]'
              }`}
            >
              ({weekDelta.pct >= 0 ? '+' : ''}
              {weekDelta.pct}%)
            </span>
          </p>
        </div>

        <div className="bg-white border border-[#DFE4EA] rounded-xl p-4 space-y-1">
          <p className="text-xs font-medium text-[#526273]">Média Diária no Mês</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-[#142333]">
            {formatBRL(dailyAverage)}
          </p>
          <p className="text-xs text-[#526273] tabular-nums">
            {currentMonthRecords.length}{' '}
            {currentMonthRecords.length === 1 ? 'lançamento somado' : 'lançamentos somados'}
          </p>
        </div>

        <div className="bg-white border border-[#DFE4EA] rounded-xl p-4 space-y-1">
          <p className="text-xs font-medium text-[#526273]">Contas do Mês Pendentes</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-red-700">
            {formatBRL(billsSummary.pending)}
          </p>
          <p className="text-xs text-[#526273] tabular-nums">
            Pago: <span className="font-semibold text-emerald-700">{formatBRL(billsSummary.paid)}</span>
          </p>
        </div>
      </div>

      {/* Main Comparison Charts: Weekly + Monthly */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        {/* Weekly Comparison Chart */}
        <div className="bg-white border border-[#DFE4EA] rounded-xl p-4 sm:p-5 space-y-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-[#142333]">
                Comparação Semanal ({formatMonthLabel(selectedMonth)})
              </h2>
              <p className="text-xs text-[#526273]">
                Distribuição de todos os gastos por semana do mês, empilhados por aba.
              </p>
            </div>
            <TrendingUp className="w-4 h-4 text-[#1A3147] shrink-0 mt-1" />
          </div>

          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={weeklyChartData} margin={{ top: 26, right: 12, left: 0, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E5E9F0" vertical={false} />
                <XAxis
                  dataKey="week"
                  tick={{ fill: '#526273', fontSize: 11 }}
                  axisLine={{ stroke: '#DFE4EA' }}
                  tickLine={false}
                />
                <YAxis
                  tickFormatter={(v) => formatBRLCompact(Number(v))}
                  tick={{ fill: '#526273', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  width={64}
                />
                <Tooltip
                  formatter={(value: unknown, name: unknown) => [
                    formatBRL(Number(value ?? 0)),
                    String(name),
                  ]}
                  contentStyle={{
                    borderRadius: '10px',
                    border: '1px solid #DFE4EA',
                    fontSize: '12px',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '11px' }} />
                {moduleMeta.map((mod) => (
                  <Bar
                    key={mod.key}
                    dataKey={mod.key}
                    name={mod.label}
                    stackId="weekly"
                    fill={mod.color}
                    maxBarSize={44}
                  />
                ))}
                <Line
                  type="monotone"
                  dataKey="total"
                  stroke="none"
                  dot={false}
                  activeDot={false}
                  legendType="none"
                  tooltipType="none"
                  isAnimationActive={false}
                >
                  <LabelList dataKey="total" content={<BarTotalLabel isDark={isDark} />} />
                </Line>
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Monthly Comparison Chart (Last 6 Months) */}
        <div className="bg-white border border-[#DFE4EA] rounded-xl p-4 sm:p-5 space-y-4">
          <div>
            <h2 className="text-base font-bold text-[#142333]">
              Comparação Mensal (Últimos 6 Meses)
            </h2>
            <p className="text-xs text-[#526273]">
              Evolução mensal consolidada de Dia a Dia, Contas, Despesa, Internet e Imprevistos.
            </p>
          </div>

          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={monthlyChartData} margin={{ top: 26, right: 12, left: 0, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E5E9F0" vertical={false} />
                <XAxis
                  dataKey="month"
                  tick={{ fill: '#526273', fontSize: 11, fontWeight: 600 }}
                  axisLine={{ stroke: '#DFE4EA' }}
                  tickLine={false}
                />
                <YAxis
                  tickFormatter={(v) => formatBRLCompact(Number(v))}
                  tick={{ fill: '#526273', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  width={64}
                />
                <Tooltip
                  formatter={(value: unknown, name: unknown) => [
                    formatBRL(Number(value ?? 0)),
                    String(name),
                  ]}
                  contentStyle={{
                    borderRadius: '10px',
                    border: '1px solid #DFE4EA',
                    fontSize: '12px',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '11px' }} />
                {moduleMeta.map((mod) => (
                  <Bar
                    key={mod.key}
                    dataKey={mod.key}
                    name={mod.label}
                    stackId="monthly"
                    fill={mod.color}
                    maxBarSize={44}
                  />
                ))}
                <Line
                  type="monotone"
                  dataKey="total"
                  stroke="none"
                  dot={false}
                  activeDot={false}
                  legendType="none"
                  tooltipType="none"
                  isAnimationActive={false}
                >
                  <LabelList dataKey="total" content={<BarTotalLabel isDark={isDark} />} />
                </Line>
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Category Breakdown + Month-over-Month Table */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white border border-[#DFE4EA] rounded-xl overflow-hidden">
          <div className="p-4 border-b border-[#DFE4EA]">
            <h3 className="text-sm font-bold text-[#142333]">
              Comparativo por Aba ({formatMonthShort(selectedMonth)} vs. {formatMonthShort(prevMonthKey)})
            </h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#EEF1F4] bg-[#F8FAFC] text-[11px] font-semibold uppercase tracking-wider text-[#526273]">
                  <th className="py-2.5 px-4">Aba</th>
                  <th className="py-2.5 px-3 text-right">Mês Atual</th>
                  <th className="py-2.5 px-3 text-right">Mês Ant.</th>
                  <th className="py-2.5 px-4 text-right">Variação</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF1F4] text-sm">
                {moduleComparison.map((row) => (
                  <tr
                    key={row.key}
                    onClick={() => onNavigateTab(row.tab)}
                    className="hover:bg-[#F8FAFC] cursor-pointer transition-colors"
                  >
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2.5">
                        <span
                          className="w-3 h-3 rounded-full shrink-0"
                          style={{ backgroundColor: row.color }}
                        />
                        <div>
                          <p className="font-semibold text-[#142333]">{row.label}</p>
                          <p className="text-[11px] text-[#526273] tabular-nums">{row.share}% do total</p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-3 text-right font-mono font-bold tabular-nums text-[#142333]">
                      {formatBRL(row.current)}
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-[#526273]">
                      {formatBRL(row.previous)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-xs font-semibold tabular-nums">
                      <span
                        className={
                          row.delta.direction === 'up'
                            ? 'text-red-600'
                            : row.delta.direction === 'down'
                              ? 'text-emerald-700'
                              : 'text-[#526273]'
                        }
                      >
                        {row.delta.diff >= 0 ? '+' : ''}
                        {formatBRL(row.delta.diff)}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Share Donut */}
        <div className="lg:col-span-5 bg-white border border-[#DFE4EA] rounded-xl p-4 sm:p-5 flex flex-col justify-between space-y-4">
          <div>
            <h3 className="text-sm font-bold text-[#142333]">Participação por Categoria</h3>
            <p className="text-xs text-[#526273]">
              Quanto cada aba representa no seu total de {formatMonthLabel(selectedMonth)}.
            </p>
          </div>

          <div className="h-56 w-full">
            {pieData.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-[#526273]">
                Sem lançamentos neste mês.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={pieData}
                    dataKey="current"
                    nameKey="label"
                    cx="50%"
                    cy="50%"
                    innerRadius={50}
                    outerRadius={84}
                    paddingAngle={3}
                  >
                    {pieData.map((entry) => (
                      <Cell key={entry.key} fill={entry.color} />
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

          <div className="grid grid-cols-2 gap-2 text-xs">
            {moduleComparison.map((m) => (
              <div key={m.key} className="flex items-center justify-between gap-2 px-2 py-1 rounded bg-[#F8FAFC]">
                <span className="flex items-center gap-1.5 truncate">
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: m.color }}
                  />
                  <span className="text-[#142333] font-medium truncate">{m.label}</span>
                </span>
                <span className="font-mono font-semibold text-[#526273] tabular-nums">{m.share}%</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Unified Recent Activity Ledger */}
      <div className="bg-white border border-[#DFE4EA] rounded-xl overflow-hidden">
        <div className="p-4 border-b border-[#DFE4EA] flex items-center justify-between">
          <h3 className="text-sm font-bold text-[#142333]">
            Últimos lançamentos consolidados ({Math.min(10, currentMonthRecords.length)} de{' '}
            {currentMonthRecords.length})
          </h3>
        </div>
        {currentMonthRecords.length === 0 ? (
          <div className="p-8 text-center text-xs text-[#526273]">
            Nenhum gasto lançado em {formatMonthLabel(selectedMonth)}.
          </div>
        ) : (
          <ul className="divide-y divide-[#EEF1F4]">
            {currentMonthRecords.slice(0, 10).map((item) => (
              <li
                key={item.id}
                className="px-4 py-3 flex items-center justify-between gap-3 hover:bg-[#F8FAFC]"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: item.color }}
                  />
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#142333] truncate">{item.title}</p>
                    <p className="text-xs text-[#526273]">
                      {item.moduleLabel} · {formatDateBR(item.date)}
                    </p>
                  </div>
                </div>
                <span className="text-sm font-bold font-mono tabular-nums text-[#142333] shrink-0">
                  {formatBRL(item.amount)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Quick Reset All Saved Records Bar */}
      {totalRecordCount > 0 && (
        <div className="bg-white border border-[#DFE4EA] rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <p className="text-xs font-bold text-[#142333] flex items-center gap-1.5">
              <RotateCcw className="w-3.5 h-3.5 text-red-600" />
              Resetar registros salvos ({totalRecordCount})
            </p>
            <p className="text-[11px] text-[#526273] mt-0.5">
              Zera todos os ganhos, contas, despesas, compras na internet e imprevistos salvos para começar do zero.
            </p>
          </div>

          {!confirmReset ? (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="min-h-[40px] px-4 rounded-lg border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0 transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Zerar todos os registros
            </button>
          ) : (
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={resetting}
                onClick={() => setConfirmReset(false)}
                className="min-h-[40px] px-3 rounded-lg border border-[#DFE4EA] text-xs font-semibold text-[#526273] cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={resetting}
                onClick={handleConfirmReset}
                className="min-h-[40px] px-4 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-bold cursor-pointer disabled:opacity-60"
              >
                {resetting ? 'Zerando...' : 'Confirmar reset'}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
