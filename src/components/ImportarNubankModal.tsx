import React, { useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  FileSpreadsheet,
  FileText,
  Image as ImageIcon,
  Landmark,
  Loader2,
  Upload,
  X,
} from 'lucide-react';
import {
  ColorCode,
  DespesaColorCode,
  ExpenseDataset,
  InputMethod,
} from '../types/expenses';
import {
  CustomDespesaCategory,
  DEFAULT_ADMIN_CONFIG,
  TabLabelsConfig,
} from '../types/adminConfig';
import {
  ImportTargetTab,
  ParsedNubankTransaction,
  markDuplicatesAgainstDataset,
  parseNubankCsvText,
  parseNubankOfxText,
} from '../lib/nubankParser';
import { formatBRL, formatDateBR, getTodayISO } from '../lib/format';

interface ImportarNubankModalProps {
  open: boolean;
  onClose: () => void;
  data: ExpenseDataset;
  tabLabels?: TabLabelsConfig;
  despesaCategories: CustomDespesaCategory[];
  onAddDailyExpense: (input: {
    description: string;
    amount: number;
    date: string;
    inputMethod: InputMethod;
    notes?: string;
  }) => Promise<void>;
  onAddMonthlyBill: (input: {
    name: string;
    amount: number;
    priority: ColorCode;
    dueDay: number;
    paid?: boolean;
    monthKey: string;
    notes?: string;
  }) => Promise<void>;
  onAddDespesaEntry: (input: {
    catalogItemId?: string;
    name: string;
    colorCategory: DespesaColorCode;
    amount: number;
    date: string;
    inputMethod: InputMethod;
  }) => Promise<void>;
  onAddInternetCompany: (input: { name: string; website?: string }) => Promise<string | null>;
  onAddInternetPurchase: (input: {
    companyId: string;
    companyName: string;
    itemName: string;
    amount: number;
    date: string;
    installments?: number;
    notes?: string;
  }) => Promise<void>;
  onAddUnplannedExpense: (input: {
    description: string;
    amount: number;
    date: string;
    reason?: string;
  }) => Promise<void>;
}

const TAB_COLORS: Record<ImportTargetTab, string> = {
  contas_mes: '#DC2626',
  despesa: '#16A34A',
  dia_a_dia: '#38BDF8',
  imprevistos: '#7C3AED',
  internet: '#EAB308',
};

function readFileAsBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const commaIdx = result.indexOf(',');
      resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
    };
    reader.onerror = () => reject(new Error('Não foi possível ler o arquivo selecionado.'));
    reader.readAsDataURL(file);
  });
}

export const ImportarNubankModal: React.FC<ImportarNubankModalProps> = ({
  open,
  onClose,
  data,
  tabLabels = DEFAULT_ADMIN_CONFIG.tabLabels,
  despesaCategories,
  onAddDailyExpense,
  onAddMonthlyBill,
  onAddDespesaEntry,
  onAddInternetCompany,
  onAddInternetPurchase,
  onAddUnplannedExpense,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [items, setItems] = useState<ParsedNubankTransaction[]>([]);
  const [fileName, setFileName] = useState<string>('');
  const [parsing, setParsing] = useState(false);
  const [importing, setImporting] = useState(false);
  const [importProgress, setImportProgress] = useState<{ done: number; total: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [successSummary, setSuccessSummary] = useState<{ count: number; total: number } | null>(
    null
  );
  const [dragActive, setDragActive] = useState(false);

  const selectedItems = useMemo(() => items.filter((i) => i.selected), [items]);
  const selectedTotal = useMemo(
    () => Math.round(selectedItems.reduce((sum, i) => sum + i.amount, 0) * 100) / 100,
    [selectedItems]
  );

  if (!open) return null;

  const resetState = () => {
    setItems([]);
    setFileName('');
    setError(null);
    setSuccessSummary(null);
    setImportProgress(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleClose = () => {
    if (importing) return;
    resetState();
    onClose();
  };

  const processFile = async (file: File) => {
    setError(null);
    setSuccessSummary(null);
    setItems([]);
    setFileName(file.name);
    setParsing(true);

    try {
      const lower = file.name.toLowerCase();
      const mime = (file.type || '').toLowerCase();

      if (lower.endsWith('.csv') || mime === 'text/csv') {
        const text = await file.text();
        const parsed = parseNubankCsvText(text, data);
        if (parsed.length === 0) {
          setError(
            'Nenhum gasto encontrado nesse CSV. Confira se o arquivo é o extrato da conta ou a fatura do cartão exportados pelo seu banco.'
          );
        } else {
          setItems(parsed);
        }
        return;
      }

      if (lower.endsWith('.ofx') || lower.endsWith('.qfx') || mime.includes('ofx')) {
        const text = await file.text();
        const parsed = parseNubankOfxText(text, data);
        if (parsed.length === 0) {
          setError('Nenhum gasto encontrado nesse arquivo OFX bancário.');
        } else {
          setItems(parsed);
        }
        return;
      }

      const isPdfOrImage =
        lower.endsWith('.pdf') ||
        lower.endsWith('.png') ||
        lower.endsWith('.jpg') ||
        lower.endsWith('.jpeg') ||
        lower.endsWith('.webp') ||
        mime === 'application/pdf' ||
        mime.startsWith('image/');

      if (!isPdfOrImage) {
        setError('Formato não suportado. Envie CSV, OFX, PDF ou print (PNG/JPG) do seu banco.');
        return;
      }

      if (file.size > 10 * 1024 * 1024) {
        setError('Arquivo muito grande (máximo 10 MB). Tente exportar em CSV ou enviar um print menor.');
        return;
      }

      const effectiveMime =
        mime ||
        (lower.endsWith('.pdf')
          ? 'application/pdf'
          : lower.endsWith('.png')
            ? 'image/png'
            : lower.endsWith('.webp')
              ? 'image/webp'
              : 'image/jpeg');

      const fileBase64 = await readFileAsBase64(file);
      const res = await fetch('/api/import-statement', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fileBase64,
          mimeType: effectiveMime,
          customCategories: despesaCategories.map((c) => ({
            code: c.code,
            label: c.label,
            colorName: c.colorName,
            description: c.description,
          })),
          todayDate: getTodayISO(),
        }),
      });

      const payload = (await res.json().catch(() => ({}))) as {
        transactions?: Array<{
          id: string;
          date: string;
          description: string;
          amount: number;
          suggestedTab: ImportTargetTab;
          despesaCategory: DespesaColorCode;
          storeName: string;
          notes: string;
        }>;
        error?: string;
      };

      if (!res.ok) {
        setError(payload.error || 'Não foi possível ler esse arquivo do banco.');
        return;
      }

      const rawList: ParsedNubankTransaction[] = (payload.transactions ?? []).map((t) => ({
        ...t,
        selected: true,
        isDuplicate: false,
        sourceKind: 'pdf_ou_print',
      }));

      if (rawList.length === 0) {
        setError('Nenhum gasto foi identificado nessa imagem ou PDF.');
        return;
      }

      setItems(markDuplicatesAgainstDataset(rawList, data));
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Erro ao processar o arquivo bancário.'
      );
    } finally {
      setParsing(false);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) void processFile(file);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragActive(false);
    const file = e.dataTransfer.files?.[0];
    if (file) void processFile(file);
  };

  const toggleItem = (id: string) => {
    setItems((prev) => prev.map((it) => (it.id === id ? { ...it, selected: !it.selected } : it)));
  };

  const updateItemTab = (id: string, tab: ImportTargetTab) => {
    setItems((prev) =>
      prev.map((it) =>
        it.id === id
          ? {
              ...it,
              suggestedTab: tab,
              storeName: tab === 'internet' && !it.storeName ? 'Loja Online' : it.storeName,
            }
          : it
      )
    );
  };

  const updateItemCategory = (id: string, cat: DespesaColorCode) => {
    setItems((prev) =>
      prev.map((it) => (it.id === id ? { ...it, despesaCategory: cat } : it))
    );
  };

  const selectAllNonDuplicates = () => {
    setItems((prev) => prev.map((it) => ({ ...it, selected: !it.isDuplicate && !it.skipReason })));
  };

  const clearSelection = () => {
    setItems((prev) => prev.map((it) => ({ ...it, selected: false })));
  };

  const handleImportSelected = async () => {
    if (selectedItems.length === 0 || importing) return;
    setImporting(true);
    setError(null);
    setImportProgress({ done: 0, total: selectedItems.length });

    try {
      // Track internet companies by lowercase name so we reuse IDs within the same import batch
      const companyMap = new Map<string, { id: string; name: string }>();
      for (const comp of data.internetCompanies) {
        companyMap.set(comp.name.trim().toLowerCase(), { id: comp.id, name: comp.name });
      }

      let importedCount = 0;
      let importedSum = 0;

      for (const item of selectedItems) {
        if (item.suggestedTab === 'dia_a_dia') {
          await onAddDailyExpense({
            description: item.description,
            amount: item.amount,
            date: item.date,
            inputMethod: 'texto',
            notes: item.notes || 'Importado do banco',
          });
        } else if (item.suggestedTab === 'contas_mes') {
          const day = Number.parseInt(item.date.slice(8, 10), 10) || 1;
          await onAddMonthlyBill({
            name: item.description,
            amount: item.amount,
            priority: 'amarelo',
            dueDay: Math.max(1, Math.min(31, day)),
            paid: true,
            monthKey: item.date.slice(0, 7),
            notes: item.notes || 'Importado do banco',
          });
        } else if (item.suggestedTab === 'despesa') {
          const validCat = despesaCategories.some((c) => c.code === item.despesaCategory)
            ? item.despesaCategory
            : (despesaCategories[0]?.code ?? 'verde');
          await onAddDespesaEntry({
            catalogItemId: '',
            name: item.description,
            colorCategory: validCat,
            amount: item.amount,
            date: item.date,
            inputMethod: 'texto',
          });
        } else if (item.suggestedTab === 'internet') {
          const desiredStore = (item.storeName || 'Compra Online').trim().slice(0, 80);
          const key = desiredStore.toLowerCase();
          let company = companyMap.get(key);
          if (!company) {
            const createdId = await onAddInternetCompany({ name: desiredStore });
            if (createdId) {
              company = { id: createdId, name: desiredStore };
              companyMap.set(key, company);
            }
          }
          if (company) {
            await onAddInternetPurchase({
              companyId: company.id,
              companyName: company.name,
              itemName: item.description,
              amount: item.amount,
              date: item.date,
              installments: 1,
              notes: item.notes || 'Importado do banco',
            });
          } else {
            await onAddDailyExpense({
              description: item.description,
              amount: item.amount,
              date: item.date,
              inputMethod: 'texto',
              notes: item.notes || 'Importado do banco',
            });
          }
        } else if (item.suggestedTab === 'imprevistos') {
          await onAddUnplannedExpense({
            description: item.description,
            amount: item.amount,
            date: item.date,
            reason: item.notes || 'Importado do banco',
          });
        }

        importedCount++;
        importedSum = Math.round((importedSum + item.amount) * 100) / 100;
        setImportProgress({ done: importedCount, total: selectedItems.length });
      }

      setSuccessSummary({ count: importedCount, total: importedSum });
      setItems([]);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Erro ao salvar alguns gastos importados.'
      );
    } finally {
      setImporting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="nubank-import-title"
      onClick={handleClose}
    >
      <div
        className="w-full max-w-3xl max-h-[90vh] flex flex-col rounded-2xl bg-white border border-[#DFE4EA] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 bg-[#1A3147] text-white flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-10 h-10 rounded-xl bg-white/15 border border-white/25 inline-flex items-center justify-center shrink-0">
              <Landmark className="w-5 h-5 text-white" />
            </span>
            <div className="min-w-0">
              <h2 id="nubank-import-title" className="text-base font-bold leading-tight truncate">
                Importar Banco — Extrato ou Fatura
              </h2>
              <p className="text-xs text-white/85 truncate">
                Compatível com qualquer banco (Nubank, Itaú, Bradesco, BB, Santander, Inter, Caixa, C6, Mercado Pago e mais)
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={importing}
            onClick={handleClose}
            aria-label="Fechar importação bancária"
            className="p-2 rounded-lg text-white/80 hover:text-white hover:bg-white/15 cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
          {/* Success Screen */}
          {successSummary && (
            <div className="rounded-xl border border-emerald-300 bg-emerald-50 p-5 text-center space-y-3">
              <CheckCircle2 className="w-10 h-10 text-emerald-600 mx-auto" />
              <div>
                <h3 className="text-base font-bold text-emerald-800">
                  {successSummary.count}{' '}
                  {successSummary.count === 1 ? 'gasto importado' : 'gastos importados'} com sucesso!
                </h3>
                <p className="text-xs text-emerald-700 mt-1">
                  Total adicionado ao Control-S:{' '}
                  <strong className="font-mono">{formatBRL(successSummary.total)}</strong> — já
                  atualizado no Dashboard e subtraído do seu saldo na aba Ganhos.
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={resetState}
                  className="min-h-[40px] px-4 rounded-lg border border-[#DFE4EA] bg-white text-xs font-semibold text-[#142333] cursor-pointer"
                >
                  Importar outro arquivo
                </button>
                <button
                  type="button"
                  onClick={handleClose}
                  className="min-h-[40px] px-5 rounded-lg bg-[#1A3147] hover:bg-[#122334] text-white text-xs font-bold cursor-pointer"
                >
                  Ver meus gastos
                </button>
              </div>
            </div>
          )}

          {/* Upload Zone + Quick Multi-Bank Instructions */}
          {!successSummary && items.length === 0 && (
            <>
              <div className="rounded-xl border border-[#DFE4EA] bg-[#F8FAFC] p-3.5 space-y-2 text-xs text-[#526273]">
                <p className="font-bold text-[#142333]">
                  Como importar do seu banco (100% gratuito e sem informar senha):
                </p>
                <ul className="space-y-1 list-disc list-inside">
                  <li>
                    <strong className="text-[#142333]">Fatura do Cartão de Crédito:</strong>{' '}
                    baixe a fatura no app ou site do seu banco em <strong>CSV</strong> ou{' '}
                    <strong>PDF</strong>.
                  </li>
                  <li>
                    <strong className="text-[#142333]">Extrato da Conta / Pix / Débito:</strong>{' '}
                    exporte o extrato mensal do seu banco em <strong>OFX</strong>,{' '}
                    <strong>CSV</strong> ou <strong>PDF</strong>.
                  </li>
                  <li>
                    <strong className="text-[#142333]">Comprovante avulso:</strong> tire um{' '}
                    <strong>print da tela</strong> do Pix ou compra e envie a imagem aqui.
                  </li>
                </ul>
              </div>

              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragActive(true);
                }}
                onDragLeave={() => setDragActive(false)}
                onDrop={handleDrop}
                onClick={() => !parsing && fileInputRef.current?.click()}
                className={`rounded-xl border-2 border-dashed p-7 text-center transition-colors cursor-pointer space-y-3 ${
                  dragActive
                    ? 'border-[#1A3147] bg-[#F8FAFC]'
                    : 'border-[#CBD5E1] bg-[#F8FAFC] hover:border-[#1A3147]'
                }`}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".csv,.ofx,.qfx,.pdf,image/png,image/jpeg,image/webp"
                  onChange={handleFileChange}
                  className="hidden"
                />

                {parsing ? (
                  <div className="space-y-2 py-2">
                    <Loader2 className="w-8 h-8 animate-spin mx-auto text-[#1A3147]" />
                    <p className="text-sm font-bold text-[#142333]">
                      Lendo e classificando {fileName}...
                    </p>
                    <p className="text-xs text-[#526273]">
                      Separando cada gasto nas abas e verificando duplicados.
                    </p>
                  </div>
                ) : (
                  <>
                    <div className="w-12 h-12 rounded-2xl bg-[#1A3147]/10 text-[#1A3147] inline-flex items-center justify-center mx-auto">
                      <Upload className="w-6 h-6" />
                    </div>
                    <div>
                      <p className="text-sm font-bold text-[#142333]">
                        Toque para escolher o extrato/fatura do seu banco ou arraste aqui
                      </p>
                      <p className="text-xs text-[#526273] mt-1">
                        Arquivos aceitos: <strong>CSV</strong>, <strong>OFX</strong>,{' '}
                        <strong>PDF</strong> ou <strong>Print (PNG/JPG)</strong>
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center justify-center gap-2 pt-1 text-[11px] font-semibold text-[#526273]">
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-[#DFE4EA]">
                        <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
                        CSV / OFX (instantâneo)
                      </span>
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-[#DFE4EA]">
                        <FileText className="w-3.5 h-3.5 text-red-600" />
                        PDF de Fatura/Extrato
                      </span>
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-[#DFE4EA]">
                        <ImageIcon className="w-3.5 h-3.5 text-sky-600" />
                        Print / Comprovante Pix
                      </span>
                    </div>
                  </>
                )}
              </div>
            </>
          )}

          {error && (
            <div className="rounded-xl border border-red-200 bg-red-50 p-3.5 flex items-start gap-2.5 text-xs text-red-700">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {/* Review & Edit Table */}
          {items.length > 0 && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#DFE4EA]">
                <div>
                  <p className="text-sm font-bold text-[#142333]">
                    {items.length} {items.length === 1 ? 'gasto encontrado' : 'gastos encontrados'}{' '}
                    em <span className="font-mono text-xs">{fileName}</span>
                  </p>
                  <p className="text-xs text-[#526273]">
                    Revise ou ajuste a aba de destino antes de confirmar. Duplicados já vêm desmarcados.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={selectAllNonDuplicates}
                    className="px-2.5 py-1.5 rounded-lg border border-[#DFE4EA] bg-[#F8FAFC] text-xs font-semibold text-[#142333] cursor-pointer"
                  >
                    Selecionar novos
                  </button>
                  <button
                    type="button"
                    onClick={clearSelection}
                    className="px-2.5 py-1.5 rounded-lg border border-[#DFE4EA] bg-[#F8FAFC] text-xs font-semibold text-[#526273] cursor-pointer"
                  >
                    Desmarcar tudo
                  </button>
                  <button
                    type="button"
                    onClick={resetState}
                    className="px-2.5 py-1.5 rounded-lg border border-[#DFE4EA] text-xs font-semibold text-[#526273] cursor-pointer"
                  >
                    Trocar arquivo
                  </button>
                </div>
              </div>

              <div className="space-y-2">
                {items.map((item) => (
                  <div
                    key={item.id}
                    className={`rounded-xl border p-3 transition-colors ${
                      item.selected
                        ? 'border-[#DFE4EA] bg-white'
                        : 'border-[#EEF1F4] bg-[#F8FAFC] opacity-70'
                    }`}
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                      <label className="flex items-start gap-2.5 min-w-0 cursor-pointer flex-1">
                        <input
                          type="checkbox"
                          checked={item.selected}
                          onChange={() => toggleItem(item.id)}
                          className="w-4 h-4 mt-0.5 accent-[#1A3147] cursor-pointer shrink-0"
                        />
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span
                              className="w-2 h-2 rounded-full shrink-0"
                              style={{ backgroundColor: TAB_COLORS[item.suggestedTab] }}
                            />
                            <p className="text-sm font-semibold text-[#142333] truncate">
                              {item.description}
                            </p>
                            {item.skipReason && (
                              <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-amber-100 text-amber-800">
                                {item.skipReason}
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-[#526273] mt-0.5">
                            {formatDateBR(item.date)}
                            {item.suggestedTab === 'internet' && item.storeName
                              ? ` · Loja: ${item.storeName}`
                              : ''}
                          </p>
                        </div>
                      </label>

                      <div className="flex flex-wrap items-center gap-2 sm:justify-end shrink-0 pl-6 sm:pl-0">
                        <select
                          aria-label={`Aba de destino para ${item.description}`}
                          value={item.suggestedTab}
                          onChange={(e) =>
                            updateItemTab(item.id, e.target.value as ImportTargetTab)
                          }
                          className="min-h-[34px] px-2 py-1 rounded-lg border border-[#DFE4EA] bg-[#F8FAFC] text-xs font-semibold text-[#142333]"
                        >
                          <option value="dia_a_dia">{tabLabels.dia_a_dia}</option>
                          <option value="contas_mes">{tabLabels.contas_mes}</option>
                          <option value="despesa">{tabLabels.despesa}</option>
                          <option value="internet">{tabLabels.internet}</option>
                          <option value="imprevistos">{tabLabels.imprevistos}</option>
                        </select>

                        {item.suggestedTab === 'despesa' && (
                          <select
                            aria-label={`Categoria de despesa para ${item.description}`}
                            value={item.despesaCategory}
                            onChange={(e) => updateItemCategory(item.id, e.target.value)}
                            className="min-h-[34px] px-2 py-1 rounded-lg border border-[#DFE4EA] bg-[#F8FAFC] text-xs font-semibold text-[#142333]"
                          >
                            {despesaCategories.map((cat) => (
                              <option key={cat.code} value={cat.code}>
                                {cat.label}
                              </option>
                            ))}
                          </select>
                        )}

                        <span className="font-mono text-sm font-bold text-[#142333] tabular-nums min-w-[82px] text-right">
                          {formatBRL(item.amount)}
                        </span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Sticky Footer when items are ready */}
        {items.length > 0 && (
          <div className="px-5 py-3.5 border-t border-[#DFE4EA] bg-[#F8FAFC] flex flex-col sm:flex-row sm:items-center justify-between gap-3 shrink-0">
            <div className="text-xs text-[#526273]">
              Selecionados:{' '}
              <strong className="text-[#142333] font-bold">{selectedItems.length}</strong> de{' '}
              {items.length} · Total:{' '}
              <strong className="font-mono text-sm text-[#142333]">
                {formatBRL(selectedTotal)}
              </strong>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={importing}
                onClick={handleClose}
                className="min-h-[42px] px-4 rounded-lg border border-[#DFE4EA] bg-white text-xs font-semibold text-[#526273] cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={selectedItems.length === 0 || importing}
                onClick={handleImportSelected}
                className="min-h-[42px] px-5 rounded-lg bg-[#1A3147] hover:bg-[#122334] text-white text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 transition-colors"
              >
                {importing ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Importando {importProgress?.done ?? 0}/{importProgress?.total ?? 0}...
                  </>
                ) : (
                  <>
                    <Check className="w-4 h-4" />
                    Importar {selectedItems.length}{' '}
                    {selectedItems.length === 1 ? 'gasto' : 'gastos'}
                  </>
                )}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
