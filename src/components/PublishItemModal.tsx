import { Check, ImagePlus, Plus, Trash2, Upload, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  BRAZIL_STATES,
  CATEGORY_LABELS,
  CONDITION_LABELS,
  DELIVERY_LABELS,
  FIELD_LIMITS,
  NEGOTIATION_MODES,
  VALID_CATEGORIES,
  VALID_CONDITIONS,
  type DeliveryMode,
  type ItemCategory,
  type ItemCondition,
  type NegotiationMode,
} from '../lib/validation';
import {
  MAX_ACTIVE_ITEMS_PER_USER,
  createTradeItem,
  updateTradeItemDetails,
} from '../lib/firestoreService';
import type { TradeItem } from '../types/feira';

interface PublishItemModalProps {
  open: boolean;
  editingItem: TradeItem | null;
  userItems: TradeItem[];
  announcedItems: TradeItem[];
  onSelectEditingItem: (item: TradeItem | null) => void;
  onClose: () => void;
  user: User | null;
  defaultCity?: string;
  defaultState?: string;
  onSignIn: () => void;
  onSaved: () => void;
}

const OTHER_WANTED_VALUE = '__outro__';
const MAX_WANTED_SELECTIONS = 3;
const MAX_RAW_FILE_BYTES = 15 * 1024 * 1024;
const TARGET_MAX_DATA_URL_LENGTH = 150000;

function extractFirstWord(itemTitle: string): string {
  const cleaned = itemTitle.trim();
  if (!cleaned) return '';
  const firstToken = cleaned.split(/\s+/)[0] ?? '';
  return firstToken.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '') || firstToken;
}

function parseSavedWantedFirstWords(wantedInTrade: string): string[] {
  const parts = wantedInTrade
    .split(/[,;·/]+|\s+ou\s+/i)
    .map((part) => extractFirstWord(part))
    .filter((word) => word.length >= 2);

  const unique: string[] = [];
  const seen = new Set<string>();
  for (const word of parts) {
    const key = word.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      unique.push(word);
      if (unique.length >= MAX_WANTED_SELECTIONS) break;
    }
  }
  return unique;
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Não foi possível ler a imagem selecionada.'));
      }
    };
    reader.onerror = () => reject(new Error('Não foi possível ler o arquivo da galeria.'));
    reader.readAsDataURL(file);
  });
}

function loadHtmlImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Formato de imagem não suportado pelo navegador.'));
    img.src = src;
  });
}

async function compressGalleryImage(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Selecione um arquivo de imagem válido (JPG, PNG ou WebP).');
  }
  if (file.size > MAX_RAW_FILE_BYTES) {
    throw new Error('A foto escolhida é muito grande. Selecione uma imagem de até 15 MB.');
  }

  const rawDataUrl = await readFileAsDataUrl(file);
  const img = await loadHtmlImage(rawDataUrl);

  const renderResized = (maxWidth: number, maxHeight: number, quality: number): string => {
    const scale = Math.min(1, maxWidth / img.width, maxHeight / img.height);
    const width = Math.max(1, Math.round(img.width * scale));
    const height = Math.max(1, Math.round(img.height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Não foi possível processar a imagem neste navegador.');
    }
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(img, 0, 0, width, height);
    return canvas.toDataURL('image/jpeg', quality);
  };

  for (const quality of [0.78, 0.64, 0.5, 0.38]) {
    const candidate = renderResized(640, 480, quality);
    if (candidate.length <= TARGET_MAX_DATA_URL_LENGTH) {
      return candidate;
    }
  }

  const fallback = renderResized(480, 360, 0.52);
  if (fallback.length <= FIELD_LIMITS.imageUrlMax) {
    return fallback;
  }

  throw new Error('Não foi possível otimizar a foto escolhida. Tente outra imagem da galeria.');
}

export function PublishItemModal({
  open,
  editingItem,
  userItems,
  announcedItems,
  onSelectEditingItem,
  onClose,
  user,
  defaultCity = 'São Paulo',
  defaultState = 'SP',
  onSignIn,
  onSaved,
}: PublishItemModalProps) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<ItemCategory>('ferramentas');
  const [condition, setCondition] = useState<ItemCondition>('bom_estado');
  const [selectedWantedItems, setSelectedWantedItems] = useState<string[]>([]);
  const [wantedSelectValue, setWantedSelectValue] = useState('');
  const [customWantedText, setCustomWantedText] = useState('');
  const [wantedCategories, setWantedCategories] = useState<ItemCategory[]>(['ferramentas']);
  const [city, setCity] = useState(defaultCity);
  const [state, setState] = useState(defaultState);
  const [deliveryMode, setDeliveryMode] = useState<DeliveryMode>('metro');
  const [estimatedValue, setEstimatedValue] = useState<string>('');
  const [imageUrl, setImageUrl] = useState('');
  const [selectedFileName, setSelectedFileName] = useState('');
  const [processingImage, setProcessingImage] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Active items announced by the current user (max 3 per user)
  const activeUserItems = useMemo(
    () => userItems.filter((item) => item.status !== 'trocado'),
    [userItems]
  );
  const limitReached = activeUserItems.length >= MAX_ACTIVE_ITEMS_PER_USER;

  // Deduplicated main titles of all announced items (excluding item currently being edited)
  const announcedItemNames = useMemo(() => {
    const seen = new Set<string>();
    const names: string[] = [];
    for (const item of announcedItems) {
      if (editingItem && item.id === editingItem.id) continue;
      const mainName = item.title.trim();
      if (mainName && !seen.has(mainName)) {
        seen.add(mainName);
        names.push(mainName);
      }
    }
    return names;
  }, [announcedItems, editingItem]);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setSelectedFileName('');
    setProcessingImage(false);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }

    if (editingItem) {
      setTitle(editingItem.title);
      setDescription(editingItem.description);
      setCategory(editingItem.category);
      setCondition(editingItem.condition);

      const parsedWanted = parseSavedWantedFirstWords(editingItem.wantedInTrade);
      setSelectedWantedItems(parsedWanted);
      setWantedSelectValue('');
      setCustomWantedText('');

      setWantedCategories(
        editingItem.wantedCategories.length > 0 ? editingItem.wantedCategories : ['ferramentas']
      );
      setCity(editingItem.city);
      setState(editingItem.state);
      const isNewMode = (NEGOTIATION_MODES as readonly string[]).includes(editingItem.deliveryMode);
      if (isNewMode) {
        setDeliveryMode(editingItem.deliveryMode);
      } else if (editingItem.deliveryMode === 'envio') {
        setDeliveryMode('uber_entrega');
      } else if (editingItem.deliveryMode === 'ambos') {
        setDeliveryMode('ponto_referencia');
      } else {
        setDeliveryMode('local');
      }
      setEstimatedValue(
        editingItem.estimatedValue && editingItem.estimatedValue > 0
          ? String(editingItem.estimatedValue)
          : ''
      );
      setImageUrl(editingItem.imageUrl);
    } else {
      setTitle('');
      setDescription('');
      setCategory('ferramentas');
      setCondition('bom_estado');
      setSelectedWantedItems([]);
      setWantedSelectValue('');
      setCustomWantedText('');
      setWantedCategories(['eletronicos']);
      setCity(defaultCity);
      setState(defaultState);
      setDeliveryMode('metro');
      setEstimatedValue('');
      setImageUrl('');
    }
  }, [open, editingItem, defaultCity, defaultState]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const toggleWantedCategory = (cat: ItemCategory) => {
    setWantedCategories((prev) => {
      if (prev.includes(cat)) {
        return prev.length > 1 ? prev.filter((c) => c !== cat) : prev;
      }
      if (prev.length >= FIELD_LIMITS.wantedCategoriesMax) {
        return prev;
      }
      return [...prev, cat];
    });
  };

  const handleGalleryFile = async (file: File | undefined) => {
    if (!file) return;
    setError(null);
    setProcessingImage(true);
    try {
      const compressedDataUrl = await compressGalleryImage(file);
      setImageUrl(compressedDataUrl);
      setSelectedFileName(file.name);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao carregar foto da galeria.');
    } finally {
      setProcessingImage(false);
    }
  };

  const handleClearImage = () => {
    setImageUrl('');
    setSelectedFileName('');
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      onSignIn();
      return;
    }

    if (!editingItem && limitReached) {
      setError(
        `Limite de ${MAX_ACTIVE_ITEMS_PER_USER} itens anunciados por usuário atingido. Selecione um dos seus itens acima para editar.`
      );
      return;
    }

    if (processingImage) {
      setError('Aguarde terminar o processamento da foto antes de publicar.');
      return;
    }

    const addWantedFirstWord = (rawLabel: string): string[] => {
      const firstWord = extractFirstWord(rawLabel);
      if (firstWord.length < FIELD_LIMITS.wantedInTrade.min) return selectedWantedItems;
      const alreadyExists = selectedWantedItems.some(
        (existing) => existing.toLowerCase() === firstWord.toLowerCase()
      );
      if (alreadyExists || selectedWantedItems.length >= MAX_WANTED_SELECTIONS) {
        return selectedWantedItems;
      }
      return [...selectedWantedItems, firstWord];
    };

    const finalWantedList =
      wantedSelectValue === OTHER_WANTED_VALUE && customWantedText.trim().length > 0
        ? addWantedFirstWord(customWantedText)
        : selectedWantedItems;

    const resolvedWantedInTrade = finalWantedList.join(', ');

    if (finalWantedList.length === 0 || resolvedWantedInTrade.length < FIELD_LIMITS.wantedInTrade.min) {
      setError('Selecione pelo menos 1 item na lista "O que você aceita na troca?" (até 3 opções).');
      return;
    }

    setError(null);
    setSubmitting(true);

    const parsedValue = estimatedValue.trim() === '' ? 0 : Number(estimatedValue.replace(',', '.'));
    if (Number.isNaN(parsedValue) || parsedValue < 0 || parsedValue > 1000000) {
      setError('Informe um valor estimado válido entre 0 e 1.000.000.');
      setSubmitting(false);
      return;
    }

    const input = {
      ownerName: user.displayName || 'Participante da Feira',
      title,
      description,
      category,
      condition,
      wantedInTrade: resolvedWantedInTrade,
      wantedCategories,
      city,
      state,
      imageUrl,
      deliveryMode,
      estimatedValue: Math.round(parsedValue),
    };

    try {
      if (editingItem) {
        await updateTradeItemDetails(editingItem.id, editingItem, input);
      } else {
        await createTradeItem(input);
      }
      onSaved();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao salvar anúncio.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#142333]/60 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="publish-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white border border-[#DFE4EA] rounded-t-2xl sm:rounded-xl max-w-2xl w-full max-h-[92dvh] overflow-y-auto sm:my-auto pb-safe">
        <div className="sticky top-0 z-10 bg-white border-b border-[#DFE4EA] px-4 sm:px-6 py-3.5 sm:py-4 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 id="publish-modal-title" className="font-display text-lg sm:text-xl font-bold text-[#142333]">
              {editingItem ? 'Editar anúncio de troca' : 'Anunciar objeto usado para troca'}
            </h2>
            <p className="text-xs text-[#526273] mt-0.5">
              Sem preços em dinheiro — foco exclusivo em permutas diretas.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-w-[44px] min-h-[44px] flex items-center justify-center text-[#526273] hover:text-[#142333] hover:bg-[#EEF1F4] rounded-lg transition-colors cursor-pointer shrink-0 -mr-1.5"
            aria-label="Fechar formulário"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {!user ? (
          <div className="p-6 sm:p-8 text-center space-y-4">
            <p className="text-sm text-[#526273] max-w-md mx-auto">
              Para manter as trocas organizadas e permitir que interessados enviem propostas, entre
              com sua conta Google antes de publicar.
            </p>
            <button
              type="button"
              onClick={onSignIn}
              className="w-full sm:w-auto min-h-[44px] px-6 py-2.5 text-sm font-semibold text-white bg-[#1A3147] hover:bg-[#122334] rounded-lg transition-colors cursor-pointer"
            >
              Entrar com Google
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="p-4 sm:p-6 space-y-5">
            {/* Selectable Buttons for User's Announced Items (Limit: 3 items per user) */}
            <div className="bg-[#F7F8FA] border border-[#DFE4EA] rounded-xl p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-semibold text-[#142333]">
                  Seus itens anunciados (limite de {MAX_ACTIVE_ITEMS_PER_USER} itens por usuário)
                </p>
                <span
                  className={`px-2 py-0.5 text-[11px] font-bold rounded-md tabular-nums ${
                    limitReached
                      ? 'bg-[#C25B3A]/15 text-[#C25B3A]'
                      : 'bg-[#1A3147]/10 text-[#1A3147]'
                  }`}
                >
                  {activeUserItems.length} / {MAX_ACTIVE_ITEMS_PER_USER}
                </span>
              </div>

              <div className="flex flex-wrap gap-2" role="group" aria-label="Itens anunciados pelo usuário">
                {activeUserItems.slice(0, MAX_ACTIVE_ITEMS_PER_USER).map((item, idx) => {
                  const isSelected = editingItem?.id === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      aria-pressed={isSelected}
                      onClick={() => onSelectEditingItem(item)}
                      className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border transition-colors max-w-full cursor-pointer ${
                        isSelected
                          ? 'bg-[#1A3147] text-white border-[#1A3147]'
                          : 'bg-white text-[#142333] border-[#DFE4EA] hover:border-[#1A3147] hover:bg-[#EEF1F4]'
                      }`}
                    >
                      {isSelected ? (
                        <Check className="w-3.5 h-3.5 shrink-0" />
                      ) : (
                        <span className="text-[11px] font-bold text-[#C25B3A] shrink-0 tabular-nums">
                          {idx + 1}.
                        </span>
                      )}
                      <span className="truncate max-w-[210px]">{item.title}</span>
                    </button>
                  );
                })}

                <button
                  type="button"
                  disabled={limitReached}
                  aria-pressed={!editingItem && !limitReached}
                  onClick={() => onSelectEditingItem(null)}
                  className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap ${
                    limitReached
                      ? 'bg-[#EEF1F4] text-[#526273] border-[#DFE4EA] opacity-60 cursor-not-allowed'
                      : !editingItem
                        ? 'bg-[#C25B3A] text-white border-[#C25B3A] cursor-pointer'
                        : 'bg-white text-[#1A3147] border-dashed border-[#1A3147] hover:bg-[#EEF1F4] cursor-pointer'
                  }`}
                >
                  <Plus className="w-3.5 h-3.5 shrink-0" />
                  <span>Novo anúncio</span>
                </button>
              </div>

              {limitReached && !editingItem && (
                <p role="alert" className="text-xs font-medium text-[#C25B3A] leading-relaxed">
                  Você atingiu o limite de {MAX_ACTIVE_ITEMS_PER_USER} itens anunciados. Selecione
                  um dos seus itens acima para editar ou exclua/finalize um anúncio na aba Feira do
                  Rolo para liberar espaço.
                </p>
              )}
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label htmlFor="item-title" className="text-xs font-semibold text-[#142333]">
                  O que você está oferecendo para troca?
                </label>
                <span className="text-xs text-[#526273] tabular-nums">
                  {title.length}/{FIELD_LIMITS.title.max}
                </span>
              </div>
              <input
                id="item-title"
                type="text"
                required
                minLength={FIELD_LIMITS.title.min}
                maxLength={FIELD_LIMITS.title.max}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Ex.: Parafusadeira 18V Makita com duas baterias"
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#DFE4EA] rounded-lg text-[#142333] focus:border-[#1A3147] focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label htmlFor="item-category" className="block text-xs font-semibold text-[#142333] mb-1.5">
                  Categoria do item
                </label>
                <select
                  id="item-category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value as ItemCategory)}
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#DFE4EA] rounded-lg text-[#142333] focus:border-[#1A3147] focus:outline-none cursor-pointer"
                >
                  {VALID_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {CATEGORY_LABELS[cat]}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="item-condition" className="block text-xs font-semibold text-[#142333] mb-1.5">
                  Estado de conservação
                </label>
                <select
                  id="item-condition"
                  value={condition}
                  onChange={(e) => setCondition(e.target.value as ItemCondition)}
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#DFE4EA] rounded-lg text-[#142333] focus:border-[#1A3147] focus:outline-none cursor-pointer"
                >
                  {VALID_CONDITIONS.map((cond) => (
                    <option key={cond} value={cond}>
                      {CONDITION_LABELS[cond]}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="item-ref-value" className="block text-xs font-semibold text-[#142333] mb-1.5">
                  Valor referência (R$)
                </label>
                <input
                  id="item-ref-value"
                  type="number"
                  min={0}
                  max={1000000}
                  step={10}
                  value={estimatedValue}
                  onChange={(e) => setEstimatedValue(e.target.value)}
                  placeholder="Ex.: 850"
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#DFE4EA] rounded-lg text-[#142333] tabular-nums focus:border-[#1A3147] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label htmlFor="item-desc" className="text-xs font-semibold text-[#142333]">
                  Descrição honesta do objeto
                </label>
                <span className="text-xs text-[#526273] tabular-nums">
                  {description.length}/{FIELD_LIMITS.description.max}
                </span>
              </div>
              <textarea
                id="item-desc"
                rows={4}
                required
                minLength={FIELD_LIMITS.description.min}
                maxLength={FIELD_LIMITS.description.max}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Descreva tempo de uso, marcas de desgaste, funcionamento e acessórios que acompanham."
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#DFE4EA] rounded-lg text-[#142333] focus:border-[#1A3147] focus:outline-none resize-none"
              />
            </div>

            <div className="pt-4 border-t border-[#DFE4EA] space-y-4">
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <label htmlFor="item-wanted-select" className="block text-xs font-semibold text-[#142333]">
                    O que você aceita na troca?
                  </label>
                  <span
                    className={`text-xs font-semibold tabular-nums ${
                      selectedWantedItems.length >= MAX_WANTED_SELECTIONS
                        ? 'text-[#C25B3A]'
                        : 'text-[#526273]'
                    }`}
                  >
                    {selectedWantedItems.length}/{MAX_WANTED_SELECTIONS} opções
                  </span>
                </div>

                <select
                  id="item-wanted-select"
                  disabled={selectedWantedItems.length >= MAX_WANTED_SELECTIONS}
                  value={wantedSelectValue}
                  onChange={(e) => {
                    const chosen = e.target.value;
                    if (!chosen) {
                      setWantedSelectValue('');
                      return;
                    }
                    if (chosen === OTHER_WANTED_VALUE) {
                      setWantedSelectValue(OTHER_WANTED_VALUE);
                      return;
                    }
                    const firstWord = extractFirstWord(chosen);
                    if (firstWord.length >= FIELD_LIMITS.wantedInTrade.min) {
                      setSelectedWantedItems((prev) => {
                        if (prev.length >= MAX_WANTED_SELECTIONS) return prev;
                        if (prev.some((w) => w.toLowerCase() === firstWord.toLowerCase())) {
                          return prev;
                        }
                        return [...prev, firstWord];
                      });
                    }
                    setWantedSelectValue('');
                    setCustomWantedText('');
                    setError(null);
                  }}
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#DFE4EA] rounded-lg text-[#142333] focus:border-[#1A3147] focus:outline-none disabled:bg-[#EEF1F4] disabled:text-[#526273] disabled:cursor-not-allowed cursor-pointer"
                >
                  <option value="">
                    {selectedWantedItems.length >= MAX_WANTED_SELECTIONS
                      ? 'Limite de 3 opções selecionadas atingido'
                      : 'Selecione um item anunciado (até 3 opções)...'}
                  </option>
                  {announcedItemNames.map((itemName) => {
                    const shortName = extractFirstWord(itemName);
                    const alreadySelected = selectedWantedItems.some(
                      (w) => w.toLowerCase() === shortName.toLowerCase()
                    );
                    return (
                      <option key={itemName} value={itemName} disabled={alreadySelected}>
                        {itemName} {alreadySelected ? '(selecionado)' : ''}
                      </option>
                    );
                  })}
                  <option value={OTHER_WANTED_VALUE}>Outro item (digitar)</option>
                </select>

                {wantedSelectValue === OTHER_WANTED_VALUE &&
                  selectedWantedItems.length < MAX_WANTED_SELECTIONS && (
                    <div className="flex flex-col sm:flex-row gap-2">
                      <input
                        id="item-wanted-custom"
                        type="text"
                        maxLength={80}
                        value={customWantedText}
                        onChange={(e) => setCustomWantedText(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            const firstWord = extractFirstWord(customWantedText);
                            if (firstWord.length >= FIELD_LIMITS.wantedInTrade.min) {
                              setSelectedWantedItems((prev) => {
                                if (prev.length >= MAX_WANTED_SELECTIONS) return prev;
                                if (prev.some((w) => w.toLowerCase() === firstWord.toLowerCase())) {
                                  return prev;
                                }
                                return [...prev, firstWord];
                              });
                              setCustomWantedText('');
                              setWantedSelectValue('');
                              setError(null);
                            }
                          }
                        }}
                        placeholder="Digite o nome do item (ex.: SSD Kingston 240GB → vira SSD)"
                        className="flex-1 px-3.5 py-2 text-sm bg-white border border-[#DFE4EA] rounded-lg text-[#142333] focus:border-[#1A3147] focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const firstWord = extractFirstWord(customWantedText);
                          if (firstWord.length < FIELD_LIMITS.wantedInTrade.min) {
                            setError('Informe um nome válido para adicionar à lista de troca.');
                            return;
                          }
                          setSelectedWantedItems((prev) => {
                            if (prev.length >= MAX_WANTED_SELECTIONS) return prev;
                            if (prev.some((w) => w.toLowerCase() === firstWord.toLowerCase())) {
                              return prev;
                            }
                            return [...prev, firstWord];
                          });
                          setCustomWantedText('');
                          setWantedSelectValue('');
                          setError(null);
                        }}
                        className="px-4 py-2 text-xs font-semibold text-white bg-[#1A3147] hover:bg-[#122334] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                      >
                        Adicionar opção
                      </button>
                    </div>
                  )}

                {/* Selected First-Word Buttons Below Dropdown (Max 3 Multi-Choice) */}
                {selectedWantedItems.length > 0 ? (
                  <div
                    className="flex flex-wrap items-center gap-2 pt-1"
                    role="group"
                    aria-label="Itens aceitos na troca selecionados"
                  >
                    {selectedWantedItems.map((shortWord) => (
                      <button
                        key={shortWord}
                        type="button"
                        onClick={() =>
                          setSelectedWantedItems((prev) => prev.filter((w) => w !== shortWord))
                        }
                        title={`Clique para remover "${shortWord}"`}
                        aria-label={`Remover ${shortWord} das opções de troca`}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-[#C25B3A] hover:bg-[#A64B2E] rounded-lg transition-colors cursor-pointer"
                      >
                        <span>{shortWord}</span>
                        <X className="w-3.5 h-3.5 shrink-0" />
                      </button>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-[#526273]">
                    Selecione itens na lista acima para criar até {MAX_WANTED_SELECTIONS} botões de
                    múltipla escolha (ex.: SSD Kingston 240GB → SSD).
                  </p>
                )}
              </div>

              <div>
                <p className="text-xs font-semibold text-[#142333] mb-2">
                  Categorias de interesse (escolha de 1 a 4)
                </p>
                <div className="flex flex-wrap gap-2">
                  {VALID_CATEGORIES.map((cat) => {
                    const active = wantedCategories.includes(cat);
                    return (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => toggleWantedCategory(cat)}
                        className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                          active
                            ? 'bg-[#1A3147] text-white'
                            : 'bg-[#F7F8FA] border border-[#DFE4EA] text-[#526273] hover:text-[#142333]'
                        }`}
                      >
                        {CATEGORY_LABELS[cat]}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="pt-4 border-t border-[#DFE4EA] space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="sm:col-span-2">
                  <label htmlFor="item-city" className="block text-xs font-semibold text-[#142333] mb-1.5">
                    Cidade
                  </label>
                  <input
                    id="item-city"
                    type="text"
                    required
                    minLength={FIELD_LIMITS.city.min}
                    maxLength={FIELD_LIMITS.city.max}
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="São Paulo"
                    className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#DFE4EA] rounded-lg text-[#142333] focus:border-[#1A3147] focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="item-state" className="block text-xs font-semibold text-[#142333] mb-1.5">
                    Estado (UF)
                  </label>
                  <select
                    id="item-state"
                    value={state}
                    onChange={(e) => setState(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#DFE4EA] rounded-lg text-[#142333] focus:border-[#1A3147] focus:outline-none cursor-pointer"
                  >
                    {BRAZIL_STATES.map((uf) => (
                      <option key={uf} value={uf}>
                        {uf}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <p id="item-negotiation-label" className="text-xs font-semibold text-[#142333] mb-2">
                  Forma de negociação (troca)
                </p>
                <div
                  role="radiogroup"
                  aria-labelledby="item-negotiation-label"
                  className="flex flex-wrap gap-2"
                >
                  {NEGOTIATION_MODES.map((mode: NegotiationMode) => {
                    const active = deliveryMode === mode;
                    return (
                      <button
                        key={mode}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        onClick={() => setDeliveryMode(mode)}
                        className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                          active
                            ? 'bg-[#1A3147] text-white'
                            : 'bg-[#F7F8FA] border border-[#DFE4EA] text-[#526273] hover:text-[#142333] hover:border-[#1A3147]'
                        }`}
                      >
                        {DELIVERY_LABELS[mode]}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Gallery Photo Picker (replaces image URL input) */}
            <div className="pt-4 border-t border-[#DFE4EA] space-y-2.5">
              <label htmlFor="item-gallery-photo" className="block text-xs font-semibold text-[#142333]">
                Foto do objeto (opcional)
              </label>

              <input
                ref={fileInputRef}
                id="item-gallery-photo"
                type="file"
                accept="image/*"
                onChange={(e) => {
                  void handleGalleryFile(e.target.files?.[0]);
                }}
                className="sr-only"
              />

              {imageUrl ? (
                <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4 p-3.5 bg-[#F7F8FA] border border-[#DFE4EA] rounded-lg">
                  <div className="w-full sm:w-40 aspect-[4/3] rounded-md overflow-hidden bg-[#EEF1F4] border border-[#DFE4EA] shrink-0">
                    <img
                      src={imageUrl}
                      alt="Pré-visualização do item"
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="flex-1 min-w-0 space-y-2.5">
                    <div>
                      <p className="text-xs font-semibold text-[#142333] truncate">
                        {selectedFileName || 'Foto carregada da galeria'}
                      </p>
                      <p className="text-xs text-[#526273] mt-0.5">
                        Imagem pronta para exibição na vitrine e no carrossel.
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={processingImage}
                        onClick={() => fileInputRef.current?.click()}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#1A3147] bg-white border border-[#DFE4EA] hover:border-[#1A3147] rounded-lg transition-colors cursor-pointer disabled:opacity-60"
                      >
                        <Upload className="w-3.5 h-3.5" />
                        Trocar foto na galeria
                      </button>
                      <button
                        type="button"
                        disabled={processingImage}
                        onClick={handleClearImage}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#C25B3A] hover:bg-[#C25B3A]/10 rounded-lg transition-colors cursor-pointer disabled:opacity-60"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        Remover
                      </button>
                    </div>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  disabled={processingImage}
                  onClick={() => fileInputRef.current?.click()}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault();
                    void handleGalleryFile(e.dataTransfer.files?.[0]);
                  }}
                  className="w-full p-6 border-2 border-dashed border-[#DFE4EA] hover:border-[#1A3147] bg-[#F7F8FA] hover:bg-[#EEF1F4]/60 rounded-lg flex flex-col items-center justify-center gap-2 text-center transition-colors cursor-pointer disabled:opacity-60"
                >
                  <div className="w-10 h-10 rounded-lg bg-white border border-[#DFE4EA] flex items-center justify-center text-[#1A3147]">
                    <ImagePlus className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-[#142333]">
                      {processingImage ? 'Processando foto...' : 'Buscar foto na galeria'}
                    </p>
                    <p className="text-xs text-[#526273] mt-0.5">
                      Clique para escolher uma imagem do seu celular ou computador (JPG, PNG ou WebP)
                    </p>
                  </div>
                </button>
              )}
            </div>

            {error && (
              <p role="alert" className="text-xs font-medium text-[#C25B3A]">
                {error}
              </p>
            )}

            <div className="pt-3 flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2.5 sm:gap-3 border-t border-[#DFE4EA]">
              <button
                type="button"
                onClick={onClose}
                className="w-full sm:w-auto min-h-[44px] px-4 py-2.5 text-sm font-medium text-[#526273] hover:text-[#142333] rounded-lg transition-colors cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={submitting || processingImage || (!editingItem && limitReached)}
                className="w-full sm:w-auto min-h-[48px] px-6 py-2.5 text-sm font-semibold text-white bg-[#1A3147] hover:bg-[#122334] disabled:opacity-60 disabled:cursor-not-allowed rounded-lg transition-colors cursor-pointer"
              >
                {submitting
                  ? 'Salvando...'
                  : editingItem
                    ? 'Salvar alterações'
                    : limitReached
                      ? 'Limite de 3 itens atingido'
                      : 'Publicar para troca'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
