import React, { useMemo, useState } from 'react';
import { AlertTriangle, Plus, Trash2 } from 'lucide-react';
import { UnplannedExpense } from '../types/expenses';
import { formatBRL, formatDateBR, getTodayISO, parseMoneyInput } from '../lib/format';

interface ImprevistosTabProps {
  selectedMonth: string;
  expenses: UnplannedExpense[];
  onAdd: (input: {
    description: string;
    amount: number;
    date: string;
    reason?: string;
  }) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}

export const ImprevistosTab: React.FC<ImprevistosTabProps> = ({
  selectedMonth,
  expenses,
  onAdd,
  onDelete,
}) => {
  const [description, setDescription] = useState('');
  const [amountStr, setAmountStr] = useState('');
  const [date, setDate] = useState(getTodayISO());
  const [reason, setReason] = useState('');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const monthExpenses = useMemo(
    () => expenses.filter((e) => e.date.startsWith(selectedMonth)),
    [expenses, selectedMonth]
  );

  const totalMonth = useMemo(
    () => monthExpenses.reduce((acc, e) => acc + e.amount, 0),
    [monthExpenses]
  );
  const avgOccurrence = monthExpenses.length > 0 ? totalMonth / monthExpenses.length : 0;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const amount = parseMoneyInput(amountStr);
    if (!description.trim()) {
      setFormError('Descreva qual foi o gasto imprevisto.');
      return;
    }
    if (amount < 0.01) {
      setFormError('Informe um valor válido maior que R$ 0,00.');
      return;
    }

    setSaving(true);
    try {
      await onAdd({
        description: description.trim(),
        amount,
        date,
        reason: reason.trim() || undefined,
      });
      setDescription('');
      setAmountStr('');
      setReason('');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-red-200 rounded-xl p-4">
          <p className="text-xs font-medium text-[#526273]">Total de Imprevistos no Mês</p>
          <p className="text-2xl font-bold text-red-700 mt-1 font-mono tabular-nums">
            {formatBRL(totalMonth)}
          </p>
        </div>
        <div className="bg-white border border-[#DFE4EA] rounded-xl p-4">
          <p className="text-xs font-medium text-[#526273]">Ocorrências no Mês</p>
          <p className="text-2xl font-bold text-[#142333] mt-1 tabular-nums">
            {monthExpenses.length}
          </p>
        </div>
        <div className="bg-white border border-[#DFE4EA] rounded-xl p-4">
          <p className="text-xs font-medium text-[#526273]">Média por Imprevisto</p>
          <p className="text-2xl font-bold text-[#142333] mt-1 font-mono tabular-nums">
            {formatBRL(avgOccurrence)}
          </p>
        </div>
      </div>

      {/* Form */}
      <div className="bg-white border border-[#DFE4EA] rounded-xl p-4 sm:p-5 space-y-4">
        <div>
          <h2 className="text-base font-bold text-[#142333]">Registrar Gasto Imprevisto</h2>
          <p className="text-xs text-[#526273]">
            Registre aqui gastos repentinos que não estavam nos planos (remédios, consertos, emergências).
          </p>
        </div>

        <form onSubmit={handleSubmit} className="grid grid-cols-1 sm:grid-cols-12 gap-3">
          <div className="sm:col-span-5">
            <label className="block text-xs font-semibold text-[#142333] mb-1">
              O que aconteceu / gasto
            </label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Ex.: Farmácia, conserto pneu, chaveiro..."
              maxLength={140}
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
              className="w-full min-h-[44px] px-3 py-2 rounded-lg border border-[#DFE4EA] text-sm font-mono tabular-nums"
            />
          </div>

          <div className="sm:col-span-4">
            <label className="block text-xs font-semibold text-[#142333] mb-1">Data</label>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full min-h-[44px] px-3 py-2 rounded-lg border border-[#DFE4EA] text-sm text-[#142333]"
            />
          </div>

          <div className="sm:col-span-9">
            <label className="block text-xs font-semibold text-[#142333] mb-1">
              Motivo / contexto (opcional)
            </label>
            <input
              type="text"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Ex.: Reparo urgente fora do orçamento previsto"
              maxLength={240}
              className="w-full min-h-[44px] px-3 py-2 rounded-lg border border-[#DFE4EA] text-sm text-[#142333]"
            />
          </div>

          <div className="sm:col-span-3 flex items-end">
            <button
              type="submit"
              disabled={saving}
              className="w-full min-h-[44px] px-4 py-2 rounded-lg bg-[#1A3147] hover:bg-[#122334] disabled:opacity-60 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              {saving ? 'Salvando...' : 'Registrar'}
            </button>
          </div>

          {formError && (
            <p className="sm:col-span-12 text-xs text-red-600 font-medium">{formError}</p>
          )}
        </form>
      </div>

      {/* Ledger */}
      <div className="bg-white border border-[#DFE4EA] rounded-xl overflow-hidden">
        <div className="p-4 border-b border-[#DFE4EA] flex items-center justify-between">
          <h3 className="text-sm font-bold text-[#142333]">
            Imprevistos do mês ({monthExpenses.length})
          </h3>
        </div>

        {monthExpenses.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <AlertTriangle className="w-8 h-8 text-[#94A3B8] mx-auto" />
            <p className="text-sm font-semibold text-[#142333]">
              Nenhum imprevisto registrado neste mês
            </p>
            <p className="text-xs text-[#526273]">
              Ótimo sinal! Caso ocorra algum gasto inesperado, registre acima para manter o Dashboard exato.
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-[#EEF1F4]">
            {monthExpenses.map((item) => (
              <li
                key={item.id}
                className="px-4 py-3.5 flex items-center justify-between gap-3 hover:bg-[#F8FAFC]"
              >
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[#142333] truncate">
                    {item.description}
                  </p>
                  <p className="text-xs text-[#526273] mt-0.5">
                    {formatDateBR(item.date)}
                    {item.reason ? ` · ${item.reason}` : ''}
                  </p>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  <span className="text-sm font-bold font-mono tabular-nums text-red-700">
                    {formatBRL(item.amount)}
                  </span>
                  <button
                    type="button"
                    onClick={() => onDelete(item.id)}
                    aria-label={`Excluir ${item.description}`}
                    className="p-2 rounded-lg text-[#64748B] hover:text-red-600 hover:bg-red-50 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
};
