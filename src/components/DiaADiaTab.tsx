import React, { useMemo, useState } from 'react';
import { Coffee, Mic, Plus, Search, Trash2, Keyboard } from 'lucide-react';
import { DailyExpense, InputMethod, VoiceParsedResult } from '../types/expenses';
import { formatBRL, formatDateBR, getTodayISO, parseMoneyInput } from '../lib/format';
import { VoiceExpenseRecorder } from './VoiceExpenseRecorder';

interface DiaADiaTabProps {
  selectedMonth: string;
  expenses: DailyExpense[];
  quickOptions?: string[];
  showQuickShortcuts?: boolean;
  onAdd: (input: {
    description: string;
    amount: number;
    date: string;
    inputMethod: InputMethod;
    transcript?: string;
    notes?: string;
  }) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}

const DEFAULT_QUICK_SUGGESTIONS = [
  'Café',
  'Doce',
  'Passagem de ônibus',
  'Água mineral',
  'Pão de queijo',
  'Estacionamento',
];

export const DiaADiaTab: React.FC<DiaADiaTabProps> = ({
  selectedMonth,
  expenses,
  quickOptions = DEFAULT_QUICK_SUGGESTIONS,
  showQuickShortcuts = true,
  onAdd,
  onDelete,
}) => {
  const [description, setDescription] = useState('');
  const [amountStr, setAmountStr] = useState('');
  const [date, setDate] = useState(getTodayISO());
  const [notes, setNotes] = useState('');
  const [inputMethod, setInputMethod] = useState<InputMethod>('texto');
  const [transcript, setTranscript] = useState('');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');

  const monthExpenses = useMemo(() => {
    return expenses.filter((e) => e.date.startsWith(selectedMonth));
  }, [expenses, selectedMonth]);

  const filteredExpenses = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return monthExpenses;
    return monthExpenses.filter(
      (e) =>
        e.description.toLowerCase().includes(q) ||
        (e.notes && e.notes.toLowerCase().includes(q)) ||
        (e.transcript && e.transcript.toLowerCase().includes(q))
    );
  }, [monthExpenses, searchTerm]);

  const todayISO = getTodayISO();
  const totalToday = useMemo(
    () => expenses.filter((e) => e.date === todayISO).reduce((acc, item) => acc + item.amount, 0),
    [expenses, todayISO]
  );
  const totalMonth = useMemo(
    () => monthExpenses.reduce((acc, item) => acc + item.amount, 0),
    [monthExpenses]
  );
  const voiceCount = useMemo(
    () => monthExpenses.filter((e) => e.inputMethod === 'voz').length,
    [monthExpenses]
  );

  const handleVoiceParsed = (result: VoiceParsedResult) => {
    setDescription(result.description);
    if (result.amount > 0) {
      setAmountStr(result.amount.toFixed(2).replace('.', ','));
    }
    setDate(result.date);
    setNotes(result.notes);
    setTranscript(result.transcript);
    setInputMethod('voz');
    setFormError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const amount = parseMoneyInput(amountStr);
    if (!description.trim()) {
      setFormError('Informe o que você comprou ou gastou.');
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
        inputMethod,
        transcript: inputMethod === 'voz' ? transcript : undefined,
        notes: notes.trim() || undefined,
      });
      setDescription('');
      setAmountStr('');
      setNotes('');
      setTranscript('');
      setInputMethod('texto');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-[#DFE4EA] rounded-xl p-4">
          <p className="text-xs font-medium text-[#526273]">Gasto Hoje</p>
          <p className="text-2xl font-bold text-[#142333] mt-1 font-mono tabular-nums">
            {formatBRL(totalToday)}
          </p>
        </div>
        <div className="bg-white border border-[#DFE4EA] rounded-xl p-4">
          <p className="text-xs font-medium text-[#526273]">Total Dia a Dia no Mês</p>
          <p className="text-2xl font-bold text-[#1A3147] mt-1 font-mono tabular-nums">
            {formatBRL(totalMonth)}
          </p>
        </div>
        <div className="bg-white border border-[#DFE4EA] rounded-xl p-4">
          <p className="text-xs font-medium text-[#526273]">Lançamentos no Mês</p>
          <p className="text-2xl font-bold text-[#142333] mt-1 tabular-nums">
            {monthExpenses.length}{' '}
            <span className="text-xs font-medium text-[#526273]">({voiceCount} por voz)</span>
          </p>
        </div>
      </div>

      {/* Registration Panel (Voice + Typed) */}
      <div className="bg-white border border-[#DFE4EA] rounded-xl p-4 sm:p-5 space-y-5">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-[#142333]">Registrar gasto do Dia a Dia</h2>
            <p className="text-xs text-[#526273]">
              Anote pequenos gastos da rotina por voz ou digitando diretamente.
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-md bg-[#EEF1F4] text-[#142333]">
            {inputMethod === 'voz' ? <Mic className="w-3.5 h-3.5" /> : <Keyboard className="w-3.5 h-3.5" />}
            {inputMethod === 'voz' ? 'Via voz' : 'Digitado'}
          </span>
        </div>

        <VoiceExpenseRecorder
          mode="dia_a_dia"
          onParsed={handleVoiceParsed}
          exampleHint='Ex.: "Gastei oito e cinquenta num café" ou "Passagem de ônibus quatro e oitenta".'
        />

        {/* Quick presets */}
        {showQuickShortcuts && quickOptions.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-medium text-[#526273]">Atalhos rápidos:</span>
            {quickOptions.map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => {
                  setDescription(item);
                  setInputMethod('texto');
                  setTranscript('');
                }}
                className="px-2.5 py-1.5 rounded-lg border border-[#DFE4EA] bg-[#F8FAFC] hover:bg-[#EEF1F4] text-xs font-medium text-[#142333] transition-colors cursor-pointer"
              >
                {item}
              </button>
            ))}
          </div>
        )}

        <form onSubmit={handleSubmit} className="grid grid-cols-1 sm:grid-cols-12 gap-3">
          <div className="sm:col-span-5">
            <label className="block text-xs font-semibold text-[#142333] mb-1">
              Descrição do gasto
            </label>
            <input
              type="text"
              value={description}
              onChange={(e) => {
                setDescription(e.target.value);
                if (!transcript) setInputMethod('texto');
              }}
              placeholder="Ex.: Café, doce, passagem de ônibus..."
              maxLength={140}
              className="w-full min-h-[44px] px-3 py-2 rounded-lg border border-[#DFE4EA] bg-white text-sm text-[#142333] focus:border-[#1A3147]"
            />
          </div>

          <div className="sm:col-span-3">
            <label className="block text-xs font-semibold text-[#142333] mb-1">
              Valor (R$)
            </label>
            <input
              type="text"
              inputMode="decimal"
              value={amountStr}
              onChange={(e) => setAmountStr(e.target.value)}
              placeholder="0,00"
              className="w-full min-h-[44px] px-3 py-2 rounded-lg border border-[#DFE4EA] bg-white text-sm font-mono tabular-nums text-[#142333] focus:border-[#1A3147]"
            />
          </div>

          <div className="sm:col-span-4">
            <label className="block text-xs font-semibold text-[#142333] mb-1">Data</label>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full min-h-[44px] px-3 py-2 rounded-lg border border-[#DFE4EA] bg-white text-sm text-[#142333] focus:border-[#1A3147]"
            />
          </div>

          <div className="sm:col-span-9">
            <label className="block text-xs font-semibold text-[#142333] mb-1">
              Observação (opcional)
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Local ou detalhe extra..."
              maxLength={240}
              className="w-full min-h-[44px] px-3 py-2 rounded-lg border border-[#DFE4EA] bg-white text-sm text-[#142333] focus:border-[#1A3147]"
            />
          </div>

          <div className="sm:col-span-3 flex items-end">
            <button
              type="submit"
              disabled={saving}
              className="w-full min-h-[44px] px-4 py-2 rounded-lg bg-[#1A3147] hover:bg-[#122334] disabled:opacity-60 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              {saving ? 'Salvando...' : 'Adicionar gasto'}
            </button>
          </div>

          {formError && (
            <p className="sm:col-span-12 text-xs font-medium text-red-600">{formError}</p>
          )}
        </form>
      </div>

      {/* Expense Ledger */}
      <div className="bg-white border border-[#DFE4EA] rounded-xl overflow-hidden">
        <div className="p-4 border-b border-[#DFE4EA] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h3 className="text-sm font-bold text-[#142333]">Histórico do mês ({filteredExpenses.length})</h3>
          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 text-[#526273] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Buscar item..."
              className="w-full min-h-[40px] pl-9 pr-3 py-1.5 rounded-lg border border-[#DFE4EA] text-sm text-[#142333]"
            />
          </div>
        </div>

        {filteredExpenses.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <Coffee className="w-8 h-8 text-[#94A3B8] mx-auto" />
            <p className="text-sm font-semibold text-[#142333]">Nenhum gasto registrado neste mês</p>
            <p className="text-xs text-[#526273]">
              Use o botão de voz ou digite acima para registrar seu primeiro gasto da rotina.
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-[#EEF1F4]">
            {filteredExpenses.map((item) => (
              <li
                key={item.id}
                className="px-4 py-3.5 flex items-center justify-between gap-3 hover:bg-[#F8FAFC] transition-colors"
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-semibold text-[#142333] truncate">
                      {item.description}
                    </span>
                    <span className="inline-flex items-center gap-1 text-[11px] font-medium px-1.5 py-0.5 rounded bg-[#EEF1F4] text-[#526273]">
                      {item.inputMethod === 'voz' ? (
                        <>
                          <Mic className="w-3 h-3 text-[#1A3147]" /> Voz
                        </>
                      ) : (
                        'Texto'
                      )}
                    </span>
                  </div>
                  <p className="text-xs text-[#526273]">
                    {formatDateBR(item.date)}
                    {item.notes ? ` · ${item.notes}` : ''}
                    {item.transcript && item.transcript !== item.description
                      ? ` · "${item.transcript}"`
                      : ''}
                  </p>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  <span className="text-sm font-bold font-mono tabular-nums text-[#142333]">
                    {formatBRL(item.amount)}
                  </span>
                  <button
                    type="button"
                    onClick={() => onDelete(item.id)}
                    aria-label={`Excluir ${item.description}`}
                    className="p-2 rounded-lg text-[#64748B] hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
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
