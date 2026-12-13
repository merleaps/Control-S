import React, { useMemo, useState } from 'react';
import { Building2, Globe, Package, Plus, Trash2 } from 'lucide-react';
import { InternetCompany, InternetPurchase } from '../types/expenses';
import { formatBRL, formatDateBR, getTodayISO, parseMoneyInput } from '../lib/format';

import { CustomInternetPreset } from '../types/adminConfig';

interface InternetTabProps {
  selectedMonth: string;
  companies: InternetCompany[];
  purchases: InternetPurchase[];
  quickStores?: CustomInternetPreset[];
  showQuickShortcuts?: boolean;
  onAddCompany: (input: { name: string; website?: string }) => Promise<string | null>;
  onDeleteCompany: (id: string) => Promise<void>;
  onAddPurchase: (input: {
    companyId: string;
    companyName: string;
    itemName: string;
    amount: number;
    date: string;
    installments?: number;
    notes?: string;
  }) => Promise<void>;
  onDeletePurchase: (id: string) => Promise<void>;
}

const DEFAULT_POPULAR_COMPANIES: CustomInternetPreset[] = [
  { name: 'Shopee', website: 'shopee.com.br' },
  { name: 'Mercado Livre', website: 'mercadolivre.com.br' },
  { name: 'Amazon', website: 'amazon.com.br' },
  { name: 'Shein', website: 'shein.com' },
  { name: 'AliExpress', website: 'aliexpress.com' },
  { name: 'Magalu', website: 'magazineluiza.com.br' },
];

export const InternetTab: React.FC<InternetTabProps> = ({
  selectedMonth,
  companies,
  purchases,
  quickStores = DEFAULT_POPULAR_COMPANIES,
  showQuickShortcuts = true,
  onAddCompany,
  onDeleteCompany,
  onAddPurchase,
  onDeletePurchase,
}) => {
  // Company pre-registration state
  const [companyName, setCompanyName] = useState('');
  const [companySite, setCompanySite] = useState('');
  const [compSaving, setCompSaving] = useState(false);
  const [compError, setCompError] = useState<string | null>(null);

  // Purchase registration state
  const [selectedCompanyId, setSelectedCompanyId] = useState('');
  const [itemName, setItemName] = useState('');
  const [amountStr, setAmountStr] = useState('');
  const [date, setDate] = useState(getTodayISO());
  const [installments, setInstallments] = useState('1');
  const [notes, setNotes] = useState('');
  const [purchaseSaving, setPurchaseSaving] = useState(false);
  const [purchaseError, setPurchaseError] = useState<string | null>(null);

  // Filter
  const [filterCompanyId, setFilterCompanyId] = useState<string>('all');

  const monthPurchases = useMemo(
    () => purchases.filter((p) => p.date.startsWith(selectedMonth)),
    [purchases, selectedMonth]
  );

  const filteredPurchases = useMemo(() => {
    if (filterCompanyId === 'all') return monthPurchases;
    return monthPurchases.filter((p) => p.companyId === filterCompanyId);
  }, [monthPurchases, filterCompanyId]);

  const totalMonth = useMemo(
    () => monthPurchases.reduce((acc, p) => acc + p.amount, 0),
    [monthPurchases]
  );

  const totalsByCompany = useMemo(() => {
    const map = new Map<string, { id: string; name: string; total: number; count: number }>();
    for (const c of companies) {
      map.set(c.id, { id: c.id, name: c.name, total: 0, count: 0 });
    }
    for (const p of monthPurchases) {
      const existing = map.get(p.companyId);
      if (existing) {
        existing.total += p.amount;
        existing.count += 1;
      } else {
        map.set(p.companyId, { id: p.companyId, name: p.companyName, total: p.amount, count: 1 });
      }
    }
    return Array.from(map.values()).sort((a, b) => b.total - a.total || a.name.localeCompare(b.name));
  }, [companies, monthPurchases]);

  const activeCompanyId =
    selectedCompanyId && companies.some((c) => c.id === selectedCompanyId)
      ? selectedCompanyId
      : companies[0]?.id ?? '';

  const handleAddCompany = async (e: React.FormEvent) => {
    e.preventDefault();
    setCompError(null);
    const trimmed = companyName.trim();
    if (!trimmed) {
      setCompError('Digite o nome da empresa (ex.: Shopee, Mercado Livre).');
      return;
    }
    if (companies.some((c) => c.name.toLowerCase() === trimmed.toLowerCase())) {
      setCompError('Esta empresa já está cadastrada.');
      return;
    }
    setCompSaving(true);
    try {
      const createdId = await onAddCompany({
        name: trimmed,
        website: companySite.trim() || undefined,
      });
      if (createdId) setSelectedCompanyId(createdId);
      setCompanyName('');
      setCompanySite('');
    } finally {
      setCompSaving(false);
    }
  };

  const handleQuickAddCompany = async (preset: { name: string; website: string }) => {
    if (companies.some((c) => c.name.toLowerCase() === preset.name.toLowerCase())) return;
    const createdId = await onAddCompany(preset);
    if (createdId) setSelectedCompanyId(createdId);
  };

  const handleAddPurchase = async (e: React.FormEvent) => {
    e.preventDefault();
    setPurchaseError(null);
    const company = companies.find((c) => c.id === activeCompanyId);
    if (!company) {
      setPurchaseError('Cadastre e selecione uma empresa primeiro (ex.: Shopee, Mercado Livre).');
      return;
    }
    const amount = parseMoneyInput(amountStr);
    if (!itemName.trim()) {
      setPurchaseError('Informe o nome do item comprado.');
      return;
    }
    if (amount < 0.01) {
      setPurchaseError('Informe um valor válido maior que R$ 0,00.');
      return;
    }

    setPurchaseSaving(true);
    try {
      await onAddPurchase({
        companyId: company.id,
        companyName: company.name,
        itemName: itemName.trim(),
        amount,
        date,
        installments: Number.parseInt(installments, 10) || 1,
        notes: notes.trim() || undefined,
      });
      setItemName('');
      setAmountStr('');
      setInstallments('1');
      setNotes('');
    } finally {
      setPurchaseSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-[#DFE4EA] rounded-xl p-4">
          <p className="text-xs font-medium text-[#526273]">Total Compras Online no Mês</p>
          <p className="text-2xl font-bold text-[#1A3147] mt-1 font-mono tabular-nums">
            {formatBRL(totalMonth)}
          </p>
        </div>
        <div className="bg-white border border-[#DFE4EA] rounded-xl p-4">
          <p className="text-xs font-medium text-[#526273]">Empresas Pré-Cadastradas</p>
          <p className="text-2xl font-bold text-[#142333] mt-1 tabular-nums">{companies.length}</p>
        </div>
        <div className="bg-white border border-[#DFE4EA] rounded-xl p-4">
          <p className="text-xs font-medium text-[#526273]">Pedidos no Mês</p>
          <p className="text-2xl font-bold text-[#142333] mt-1 tabular-nums">
            {monthPurchases.length}
          </p>
        </div>
      </div>

      {/* Two-Column Setup: 1) Register Companies, 2) Register Item Purchase */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Pre-register Companies */}
        <div className="lg:col-span-5 bg-white border border-[#DFE4EA] rounded-xl p-4 sm:p-5 space-y-4">
          <div className="flex items-center gap-2">
            <Building2 className="w-4 h-4 text-[#1A3147]" />
            <div>
              <h2 className="text-sm font-bold text-[#142333]">
                1. Cadastro Prévio de Empresas
              </h2>
              <p className="text-xs text-[#526273]">
                Adicione Shopee, Mercado Livre e outras lojas onde você compra.
              </p>
            </div>
          </div>

          {showQuickShortcuts && quickStores.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {quickStores.map((preset) => {
                const exists = companies.some(
                  (c) => c.name.toLowerCase() === preset.name.toLowerCase()
                );
                return (
                  <button
                    key={preset.name}
                    type="button"
                    disabled={exists}
                    onClick={() => handleQuickAddCompany(preset)}
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                      exists
                        ? 'bg-[#EEF1F4] border-[#DFE4EA] text-[#94A3B8] cursor-default'
                        : 'bg-[#F8FAFC] border-[#DFE4EA] text-[#142333] hover:bg-[#1A3147] hover:text-white cursor-pointer'
                    }`}
                  >
                    {exists ? `✓ ${preset.name}` : `+ ${preset.name}`}
                  </button>
                );
              })}
            </div>
          )}

          <form onSubmit={handleAddCompany} className="space-y-3">
            <div>
              <label className="block text-xs font-semibold text-[#142333] mb-1">
                Nome da empresa / loja
              </label>
              <input
                type="text"
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                placeholder="Ex.: Shopee, Mercado Livre, Kabum..."
                maxLength={80}
                className="w-full min-h-[44px] px-3 py-2 rounded-lg border border-[#DFE4EA] text-sm text-[#142333]"
              />
            </div>

            <div className="grid grid-cols-12 gap-2">
              <div className="col-span-7">
                <label className="block text-xs font-semibold text-[#142333] mb-1">
                  Site (opcional)
                </label>
                <input
                  type="text"
                  value={companySite}
                  onChange={(e) => setCompanySite(e.target.value)}
                  placeholder="loja.com.br"
                  maxLength={160}
                  className="w-full min-h-[44px] px-3 py-2 rounded-lg border border-[#DFE4EA] text-sm text-[#142333]"
                />
              </div>
              <div className="col-span-5 flex items-end">
                <button
                  type="submit"
                  disabled={compSaving}
                  className="w-full min-h-[44px] px-3 py-2 rounded-lg bg-[#1A3147] hover:bg-[#122334] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  Cadastrar
                </button>
              </div>
            </div>

            {compError && <p className="text-xs text-red-600 font-medium">{compError}</p>}
          </form>

          <div className="pt-2 border-t border-[#EEF1F4] space-y-2">
            <p className="text-xs font-semibold text-[#526273]">
              Empresas cadastradas ({companies.length})
            </p>
            {companies.length === 0 ? (
              <p className="text-xs text-[#64748B] py-2">
                Clique nos atalhos acima ou digite uma empresa para começar.
              </p>
            ) : (
              <ul className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
                {totalsByCompany.map((comp) => (
                  <li
                    key={comp.id}
                    className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg border border-[#EEF1F4] bg-[#F8FAFC]"
                  >
                    <button
                      type="button"
                      onClick={() =>
                        setFilterCompanyId(filterCompanyId === comp.id ? 'all' : comp.id)
                      }
                      className="flex-1 min-w-0 text-left cursor-pointer"
                    >
                      <p className="text-xs font-bold text-[#142333] truncate">{comp.name}</p>
                      <p className="text-[11px] text-[#526273] font-mono tabular-nums">
                        {formatBRL(comp.total)} · {comp.count}{' '}
                        {comp.count === 1 ? 'item' : 'itens'} no mês
                      </p>
                    </button>
                    {companies.some((c) => c.id === comp.id) && (
                      <button
                        type="button"
                        onClick={() => onDeleteCompany(comp.id)}
                        aria-label={`Remover empresa ${comp.name}`}
                        className="p-1.5 rounded text-[#64748B] hover:text-red-600 hover:bg-red-50 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        {/* Register Item Purchase */}
        <div className="lg:col-span-7 bg-white border border-[#DFE4EA] rounded-xl p-4 sm:p-5 space-y-4">
          <div className="flex items-center gap-2">
            <Package className="w-4 h-4 text-[#1A3147]" />
            <div>
              <h2 className="text-sm font-bold text-[#142333]">
                2. Registrar Compra por Empresa
              </h2>
              <p className="text-xs text-[#526273]">
                Escolha a empresa cadastrada e informe o item e valor pago.
              </p>
            </div>
          </div>

          <form onSubmit={handleAddPurchase} className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
              <div className="sm:col-span-5">
                <label className="block text-xs font-semibold text-[#142333] mb-1">
                  Empresa / Loja
                </label>
                <select
                  value={activeCompanyId}
                  onChange={(e) => setSelectedCompanyId(e.target.value)}
                  className="w-full min-h-[44px] px-3 py-2 rounded-lg border border-[#DFE4EA] bg-white text-sm text-[#142333]"
                >
                  {companies.length === 0 ? (
                    <option value="">Cadastre uma empresa ao lado</option>
                  ) : (
                    companies.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))
                  )}
                </select>
              </div>

              <div className="sm:col-span-7">
                <label className="block text-xs font-semibold text-[#142333] mb-1">
                  Item comprado
                </label>
                <input
                  type="text"
                  value={itemName}
                  onChange={(e) => setItemName(e.target.value)}
                  placeholder="Ex.: Fone Bluetooth, Cabo USB-C, Tênis..."
                  maxLength={140}
                  className="w-full min-h-[44px] px-3 py-2 rounded-lg border border-[#DFE4EA] text-sm text-[#142333]"
                />
              </div>

              <div className="sm:col-span-4">
                <label className="block text-xs font-semibold text-[#142333] mb-1">
                  Valor total (R$)
                </label>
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

              <div className="sm:col-span-4">
                <label className="block text-xs font-semibold text-[#142333] mb-1">
                  Parcelas
                </label>
                <select
                  value={installments}
                  onChange={(e) => setInstallments(e.target.value)}
                  className="w-full min-h-[44px] px-3 py-2 rounded-lg border border-[#DFE4EA] bg-white text-sm text-[#142333]"
                >
                  {[1, 2, 3, 4, 5, 6, 8, 10, 12].map((n) => (
                    <option key={n} value={String(n)}>
                      {n === 1 ? 'À vista (1x)' : `${n}x`}
                    </option>
                  ))}
                </select>
              </div>

              <div className="sm:col-span-8">
                <label className="block text-xs font-semibold text-[#142333] mb-1">
                  Observação / frete (opcional)
                </label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Ex.: Frete grátis, cupom aplicado..."
                  maxLength={240}
                  className="w-full min-h-[44px] px-3 py-2 rounded-lg border border-[#DFE4EA] text-sm text-[#142333]"
                />
              </div>

              <div className="sm:col-span-4 flex items-end">
                <button
                  type="submit"
                  disabled={purchaseSaving || companies.length === 0}
                  className="w-full min-h-[44px] px-4 py-2 rounded-lg bg-[#1A3147] hover:bg-[#122334] disabled:opacity-50 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  {purchaseSaving ? 'Salvando...' : 'Registrar item'}
                </button>
              </div>
            </div>

            {purchaseError && <p className="text-xs text-red-600 font-medium">{purchaseError}</p>}
          </form>
        </div>
      </div>

      {/* Purchases Ledger */}
      <div className="bg-white border border-[#DFE4EA] rounded-xl overflow-hidden">
        <div className="p-4 border-b border-[#DFE4EA] flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-[#142333]">
            Compras online no mês ({filteredPurchases.length})
          </h3>
          {filterCompanyId !== 'all' && (
            <button
              type="button"
              onClick={() => setFilterCompanyId('all')}
              className="text-xs font-semibold text-[#1A3147] underline cursor-pointer"
            >
              Limpar filtro de empresa
            </button>
          )}
        </div>

        {filteredPurchases.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <Globe className="w-8 h-8 text-[#94A3B8] mx-auto" />
            <p className="text-sm font-semibold text-[#142333]">
              Nenhuma compra online registrada neste mês
            </p>
            <p className="text-xs text-[#526273]">
              Cadastre suas lojas favoritas (Shopee, Mercado Livre, etc.) e lance cada item comprado.
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-[#EEF1F4]">
            {filteredPurchases.map((p) => (
              <li
                key={p.id}
                className="px-4 py-3.5 flex items-center justify-between gap-3 hover:bg-[#F8FAFC]"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-[#EEF1F4] text-[#1A3147]">
                      {p.companyName}
                    </span>
                    <span className="text-sm font-semibold text-[#142333] truncate">
                      {p.itemName}
                    </span>
                    {p.installments > 1 && (
                      <span className="text-[11px] font-mono text-[#526273] tabular-nums">
                        ({p.installments}x de {formatBRL(p.amount / p.installments)})
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-[#526273] mt-0.5">
                    {formatDateBR(p.date)}
                    {p.notes ? ` · ${p.notes}` : ''}
                  </p>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  <span className="text-sm font-bold font-mono tabular-nums text-[#142333]">
                    {formatBRL(p.amount)}
                  </span>
                  <button
                    type="button"
                    onClick={() => onDeletePurchase(p.id)}
                    aria-label={`Excluir ${p.itemName}`}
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
