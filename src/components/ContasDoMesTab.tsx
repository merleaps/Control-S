import React, { useMemo, useState } from 'react';
import { CalendarCheck2, CheckCircle2, Circle, Plus, Trash2 } from 'lucide-react';
import {
  BILL_PRIORITY_META,
  COLOR_ORDER,
  ColorCode,
  MonthlyBill,
} from '../types/expenses';
import { formatBRL, formatMonthLabel, parseMoneyInput } from '../lib/format';
import { hexToRgba } from '../types/adminConfig';

interface ContasDoMesTabProps {
  selectedMonth: string;
  bills: MonthlyBill[];
  isDark?: boolean;
  onAdd: (input: {
    name: string;
    amount: number;
    priority: ColorCode;
    dueDay: number;
    paid?: boolean;
    monthKey: string;
    notes?: string;
  }) => Promise<void>;
  onTogglePaid: (bill: MonthlyBill) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}

export const ContasDoMesTab: React.FC<ContasDoMesTabProps> = ({
  selectedMonth,
  bills,
  isDark = false,
  onAdd,
  onTogglePaid,
  onDelete,
}) => {
  const [name, setName] = useState('');
  const [amountStr, setAmountStr] = useState('');
  const [dueDay, setDueDay] = useState('10');
  const [priority, setPriority] = useState<ColorCode>('vermelho');
  const [notes, setNotes] = useState('');
  const [filterPriority, setFilterPriority] = useState<ColorCode | 'all'>('all');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const monthBills = useMemo(() => {
    const priorityRank: Record<ColorCode, number> = {
      vermelho: 0,
      amarelo: 1,
      azul: 2,
      verde: 3,
    };
    return bills
      .filter((b) => b.monthKey === selectedMonth)
      .sort((a, b) => priorityRank[a.priority] - priorityRank[b.priority] || a.dueDay - b.dueDay);
  }, [bills, selectedMonth]);

  const filteredBills = useMemo(() => {
    if (filterPriority === 'all') return monthBills;
    return monthBills.filter((b) => b.priority === filterPriority);
  }, [monthBills, filterPriority]);

  const totalMonth = useMemo(
    () => monthBills.reduce((acc, b) => acc + b.amount, 0),
    [monthBills]
  );
  const totalPaid = useMemo(
    () => monthBills.filter((b) => b.paid).reduce((acc, b) => acc + b.amount, 0),
    [monthBills]
  );
  const totalPending = Math.max(0, totalMonth - totalPaid);
  const paidPct = totalMonth > 0 ? Math.round((totalPaid / totalMonth) * 100) : 0;

  const totalsByPriority = useMemo(() => {
    const map: Record<ColorCode, { total: number; count: number }> = {
      vermelho: { total: 0, count: 0 },
      amarelo: { total: 0, count: 0 },
      azul: { total: 0, count: 0 },
      verde: { total: 0, count: 0 },
    };
    for (const bill of monthBills) {
      map[bill.priority].total += bill.amount;
      map[bill.priority].count += 1;
    }
    return map;
  }, [monthBills]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const amount = parseMoneyInput(amountStr);
    const parsedDay = Number.parseInt(dueDay, 10);

    if (!name.trim()) {
      setFormError('Informe o nome da conta (ex.: Aluguel, Luz, Internet).');
      return;
    }
    if (amount < 0.01) {
      setFormError('Informe um valor válido maior que R$ 0,00.');
      return;
    }
    if (!Number.isFinite(parsedDay) || parsedDay < 1 || parsedDay > 31) {
      setFormError('Informe um dia de vencimento entre 1 e 31.');
      return;
    }

    setSaving(true);
    try {
      await onAdd({
        name: name.trim(),
        amount,
        priority,
        dueDay: parsedDay,
        paid: false,
        monthKey: selectedMonth,
        notes: notes.trim() || undefined,
      });
      setName('');
      setAmountStr('');
      setNotes('');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Progress Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-[#DFE4EA] rounded-xl p-4">
          <p className="text-xs font-medium text-[#526273]">Total de Contas ({formatMonthLabel(selectedMonth)})</p>
          <p className="text-2xl font-bold text-[#142333] mt-1 font-mono tabular-nums">
            {formatBRL(totalMonth)}
          </p>
        </div>
        <div className="bg-white border border-[#DFE4EA] rounded-xl p-4">
          <p className="text-xs font-medium text-[#526273]">Já Pago ({paidPct}%)</p>
          <p className="text-2xl font-bold text-emerald-700 mt-1 font-mono tabular-nums">
            {formatBRL(totalPaid)}
          </p>
        </div>
        <div className="bg-white border border-[#DFE4EA] rounded-xl p-4">
          <p className="text-xs font-medium text-[#526273]">Falta Pagar</p>
          <p className="text-2xl font-bold text-red-700 mt-1 font-mono tabular-nums">
            {formatBRL(totalPending)}
          </p>
        </div>
      </div>

      {/* Priority Color Filter Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {COLOR_ORDER.map((code) => {
          const meta = BILL_PRIORITY_META[code];
          const stat = totalsByPriority[code];
          const active = filterPriority === code;
          const cardBg = active
            ? isDark
              ? hexToRgba(meta.hex, 0.22)
              : meta.softBg
            : undefined;
          const cardBorder = active
            ? meta.hex
            : isDark
              ? hexToRgba(meta.hex, 0.45)
              : meta.border;
          return (
            <button
              key={code}
              type="button"
              onClick={() => setFilterPriority(active ? 'all' : code)}
              style={{
                borderColor: cardBorder,
                backgroundColor: cardBg,
              }}
              className="text-left p-3.5 rounded-xl border-2 bg-white transition-all cursor-pointer"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-2 text-xs font-bold text-[#142333]">
                  <span
                    className="w-3 h-3 rounded-full shrink-0"
                    style={{ backgroundColor: meta.hex }}
                  />
                  {meta.colorName} — {meta.label}
                </span>
                <span className="text-[11px] font-mono text-[#526273] tabular-nums">
                  {stat.count}
                </span>
              </div>
              <p
                className="text-lg font-bold font-mono tabular-nums mt-2"
                style={{ color: isDark ? '#F1F5F9' : meta.text }}
              >
                {formatBRL(stat.total)}
              </p>
            </button>
          );
        })}
      </div>

      {/* Bill Registration Form */}
      <div className="bg-white border border-[#DFE4EA] rounded-xl p-4 sm:p-5 space-y-4">
        <div>
          <h2 className="text-base font-bold text-[#142333]">Cadastrar Conta do Mês</h2>
          <p className="text-xs text-[#526273]">
            Cadastre todas as contas de {formatMonthLabel(selectedMonth)} e classifique por cor de prioridade.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
            <div className="sm:col-span-5">
              <label className="block text-xs font-semibold text-[#142333] mb-1">
                Nome da conta
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ex.: Aluguel, Energia, Água, Internet..."
                maxLength={120}
                className="w-full min-h-[44px] px-3 py-2 rounded-lg border border-[#DFE4EA] text-sm text-[#142333]"
              />
            </div>

            <div className="sm:col-span-3">
              <label className="block text-xs font-semibold text-[#142333] mb-1">Valor (R$)</label>
              <input
                type="text"
                inputMode="decimal"
                value={amountStr}
                onChange={(e) => setAmountStr(e.target.value)}
                placeholder="0,00"
                className="w-full min-h-[44px] px-3 py-2 rounded-lg border border-[#DFE4EA] text-sm font-mono tabular-nums text-[#142333]"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-[#142333] mb-1">
                Dia venc.
              </label>
              <input
                type="number"
                min={1}
                max={31}
                value={dueDay}
                onChange={(e) => setDueDay(e.target.value)}
                className="w-full min-h-[44px] px-3 py-2 rounded-lg border border-[#DFE4EA] text-sm font-mono tabular-nums text-[#142333]"
              />
            </div>

            <div className="sm:col-span-2 flex items-end">
              <button
                type="submit"
                disabled={saving}
                className="w-full min-h-[44px] px-3 py-2 rounded-lg bg-[#1A3147] hover:bg-[#122334] disabled:opacity-60 text-white text-sm font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                {saving ? 'Salvando' : 'Cadastrar'}
              </button>
            </div>
          </div>

          <div>
            <span className="block text-xs font-semibold text-[#142333] mb-2">
              Nível de Prioridade (Cor)
            </span>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {COLOR_ORDER.map((code) => {
                const meta = BILL_PRIORITY_META[code];
                const selected = priority === code;
                return (
                  <button
                    key={code}
                    type="button"
                    onClick={() => setPriority(code)}
                    style={{
                      borderColor: selected ? meta.hex : isDark ? '#253348' : '#DFE4EA',
                      backgroundColor: selected
                        ? isDark
                          ? hexToRgba(meta.hex, 0.22)
                          : meta.softBg
                        : undefined,
                    }}
                    className="min-h-[44px] px-3 py-2 rounded-lg border-2 bg-white flex items-center gap-2 text-left transition-colors cursor-pointer"
                  >
                    <span
                      className="w-3.5 h-3.5 rounded-full shrink-0"
                      style={{ backgroundColor: meta.hex }}
                    />
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-[#142333] leading-tight">
                        {meta.colorName}
                      </p>
                      <p
                        className="text-[11px] font-medium leading-tight"
                        style={{ color: isDark ? '#CBD5E1' : meta.text }}
                      >
                        {meta.label}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Observação opcional (ex.: débito automático, boleto no e-mail...)"
              maxLength={240}
              className="w-full min-h-[40px] px-3 py-2 rounded-lg border border-[#DFE4EA] text-sm text-[#142333]"
            />
          </div>

          {formError && <p className="text-xs font-medium text-red-600">{formError}</p>}
        </form>
      </div>

      {/* Bills List */}
      <div className="bg-white border border-[#DFE4EA] rounded-xl overflow-hidden">
        <div className="p-4 border-b border-[#DFE4EA] flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-[#142333]">
            Contas cadastradas ({filteredBills.length})
          </h3>
          {filterPriority !== 'all' && (
            <button
              type="button"
              onClick={() => setFilterPriority('all')}
              className="text-xs font-semibold text-[#1A3147] underline cursor-pointer"
            >
              Mostrar todas as prioridades
            </button>
          )}
        </div>

        {filteredBills.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <CalendarCheck2 className="w-8 h-8 text-[#94A3B8] mx-auto" />
            <p className="text-sm font-semibold text-[#142333]">Nenhuma conta neste filtro</p>
            <p className="text-xs text-[#526273]">
              Cadastre suas contas mensais acima para acompanhar vencimentos e prioridades por cor.
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-[#EEF1F4]">
            {filteredBills.map((bill) => {
              const meta = BILL_PRIORITY_META[bill.priority];
              return (
                <li
                  key={bill.id}
                  className="px-4 py-3.5 flex items-center justify-between gap-3 hover:bg-[#F8FAFC] transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <button
                      type="button"
                      onClick={() => onTogglePaid(bill)}
                      aria-label={bill.paid ? 'Marcar como pendente' : 'Marcar como pago'}
                      className="p-1 rounded-lg hover:bg-[#EEF1F4] transition-colors cursor-pointer shrink-0"
                    >
                      {bill.paid ? (
                        <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                      ) : (
                        <Circle className="w-5 h-5 text-[#94A3B8]" />
                      )}
                    </button>

                    <span
                      className="w-2.5 h-8 rounded-full shrink-0"
                      style={{ backgroundColor: meta.hex }}
                      aria-hidden="true"
                    />

                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span
                          className={`text-sm font-semibold truncate ${
                            bill.paid ? 'line-through text-[#64748B]' : 'text-[#142333]'
                          }`}
                        >
                          {bill.name}
                        </span>
                        <span
                          className="text-[11px] font-bold px-2 py-0.5 rounded border"
                          style={{
                            color: isDark ? '#F1F5F9' : meta.text,
                            backgroundColor: isDark ? hexToRgba(meta.hex, 0.22) : meta.softBg,
                            borderColor: isDark ? hexToRgba(meta.hex, 0.48) : meta.border,
                          }}
                        >
                          {meta.colorName} · {meta.label}
                        </span>
                      </div>
                      <p className="text-xs text-[#526273] mt-0.5">
                        Vence dia {String(bill.dueDay).padStart(2, '0')} ·{' '}
                        {bill.paid ? 'Pago' : 'Pendente'}
                        {bill.notes ? ` · ${bill.notes}` : ''}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <span className="text-sm font-bold font-mono tabular-nums text-[#142333]">
                      {formatBRL(bill.amount)}
                    </span>
                    <button
                      type="button"
                      onClick={() => onDelete(bill.id)}
                      aria-label={`Excluir ${bill.name}`}
                      className="p-2 rounded-lg text-[#64748B] hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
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
