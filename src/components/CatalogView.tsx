import { ChevronLeft, ChevronRight, Search, SlidersHorizontal, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  CATEGORY_LABELS,
  CONDITION_LABELS,
  DELIVERY_LABELS,
  VALID_CATEGORIES,
  VALID_CONDITIONS,
  formatBRLValue,
  type ItemCategory,
  type ItemCondition,
} from '../lib/validation';
import type { SiteConfig } from '../lib/siteConfig';
import type { TradeItem } from '../types/feira';
import { ItemImage } from './ItemImage';

interface CatalogViewProps {
  items: TradeItem[];
  loading: boolean;
  onSelectItem: (item: TradeItem) => void;
  onOpenPublish: () => void;
  onGoHowItWorks: () => void;
  showHero?: boolean;
  siteConfig: SiteConfig;
}

export function CatalogView({
  items,
  loading,
  onSelectItem,
  onOpenPublish,
  onGoHowItWorks,
  showHero = true,
  siteConfig,
}: CatalogViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<ItemCategory | 'todas'>('todas');
  const [selectedCondition, setSelectedCondition] = useState<ItemCondition | 'todos'>('todos');

  // Hero Carousel State
  const [activeSlide, setActiveSlide] = useState(0);
  const [carouselPaused, setCarouselPaused] = useState(false);
  const touchStartXRef = useRef<number | null>(null);

  const carouselItems = items;
  const totalSlides = carouselItems.length;

  useEffect(() => {
    if (!showHero || totalSlides <= 1 || carouselPaused) return;
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    const timer = window.setInterval(() => {
      setActiveSlide((prev) => (prev + 1) % totalSlides);
    }, 4500);
    return () => window.clearInterval(timer);
  }, [showHero, totalSlides, carouselPaused]);

  useEffect(() => {
    if (activeSlide >= totalSlides && totalSlides > 0) {
      setActiveSlide(0);
    }
  }, [activeSlide, totalSlides]);

  const currentSlideItem = carouselItems[activeSlide] ?? null;

  const goPrevSlide = () => {
    if (totalSlides === 0) return;
    setActiveSlide((prev) => (prev - 1 + totalSlides) % totalSlides);
  };

  const goNextSlide = () => {
    if (totalSlides === 0) return;
    setActiveSlide((prev) => (prev + 1) % totalSlides);
  };

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return items.filter((item) => {
      if (selectedCategory !== 'todas' && item.category !== selectedCategory) return false;
      if (selectedCondition !== 'todos' && item.condition !== selectedCondition) return false;
      if (!q) return true;
      const haystack = [
        item.title,
        item.description,
        item.wantedInTrade,
        item.city,
        item.state,
        item.ownerName,
        CATEGORY_LABELS[item.category],
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [items, searchQuery, selectedCategory, selectedCondition]);

  const hasActiveFilters =
    searchQuery.trim() !== '' || selectedCategory !== 'todas' || selectedCondition !== 'todos';

  const resetFilters = () => {
    setSearchQuery('');
    setSelectedCategory('todas');
    setSelectedCondition('todos');
  };

  const renderHero = showHero && siteConfig.showHero;

  return (
    <div className={renderHero ? 'space-y-16 pb-20' : 'space-y-12 py-8 pb-20'}>
      {/* Section 1: Architectural Split Hero (Customizable Image Side & Copy) */}
      {renderHero && (
        <section className="bg-white border-b border-[#DFE4EA]">
          <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-10 lg:py-14">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
              {/* Hero Text Panel */}
              <div
                className={`lg:col-span-6 flex flex-col justify-center ${
                  siteConfig.heroImageSide === 'left' ? 'lg:order-2' : 'lg:order-1'
                }`}
              >
                <p className="text-xs font-medium text-[#526273] tracking-wide mb-3">
                  {siteConfig.heroEyebrow}
                </p>
                <h1 className="font-display text-[clamp(2.15rem,3.8vw,3.25rem)] font-bold leading-[1.08] tracking-tight text-[#142333] max-w-xl">
                  {siteConfig.heroTitle}
                </h1>
                <p className="mt-5 text-base text-[#526273] leading-relaxed max-w-lg">
                  {siteConfig.heroSubtitle}
                </p>

                <div className="mt-6 sm:mt-8 flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-3 sm:gap-4">
                  <button
                    type="button"
                    onClick={onOpenPublish}
                    className="w-full sm:w-auto min-h-[46px] px-6 py-3 text-sm font-semibold text-white bg-[#C25B3A] hover:bg-[#A64B2E] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {siteConfig.heroCtaLabel}
                  </button>
                  <a
                    href="#vitrine-trocas"
                    className="w-full sm:w-auto min-h-[44px] inline-flex items-center justify-center px-4 py-3 text-sm font-semibold text-[#1A3147] hover:text-[#C25B3A] transition-colors whitespace-nowrap shrink-0"
                  >
                    Explorar vitrine abaixo
                  </a>
                </div>

                <div className="mt-8 pt-6 border-t border-[#DFE4EA] flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#526273] tabular-nums">
                  <span>{items.length} itens ativos na vitrine</span>
                  <span aria-hidden="true">·</span>
                  <span>Zero comissão</span>
                  <span aria-hidden="true">·</span>
                  <button
                    type="button"
                    onClick={onGoHowItWorks}
                    className="text-[#1A3147] font-medium hover:underline cursor-pointer"
                  >
                    Regras de troca segura
                  </button>
                </div>
              </div>

              {/* Hero Image Carousel Panel */}
              <div
                className={`lg:col-span-6 flex ${
                  siteConfig.heroImageSide === 'left' ? 'lg:order-1' : 'lg:order-2'
                }`}
              >
                <div
                  className="relative w-full aspect-[4/3] lg:aspect-auto lg:min-h-[390px] rounded-xl overflow-hidden bg-[#EEF1F4] border border-[#DFE4EA] flex flex-col"
                  onMouseEnter={() => setCarouselPaused(true)}
                  onMouseLeave={() => setCarouselPaused(false)}
                  onFocus={() => setCarouselPaused(true)}
                  onBlur={() => setCarouselPaused(false)}
                  onTouchStart={(e) => {
                    touchStartXRef.current = e.touches[0]?.clientX ?? null;
                    setCarouselPaused(true);
                  }}
                  onTouchEnd={(e) => {
                    const startX = touchStartXRef.current;
                    const endX = e.changedTouches[0]?.clientX ?? null;
                    if (startX !== null && endX !== null) {
                      const delta = endX - startX;
                      if (Math.abs(delta) > 40) {
                        if (delta < 0) goNextSlide();
                        else goPrevSlide();
                      }
                    }
                    touchStartXRef.current = null;
                    setCarouselPaused(false);
                  }}
                  aria-roledescription="carousel"
                  aria-label="Itens cadastrados na Feira do Rolo"
                >
                  {currentSlideItem ? (
                    <>
                      {/* Active Slide Photo */}
                      <div
                        key={currentSlideItem.id}
                        className="absolute inset-0 transition-opacity duration-300"
                      >
                        <ItemImage
                          src={currentSlideItem.imageUrl}
                          alt={currentSlideItem.title}
                          category={currentSlideItem.category}
                        />
                      </div>

                      {/* Top Bar Overlay: Slide Counter & Clickable Value Button */}
                      <div className="relative z-10 flex items-start justify-between gap-3 p-3.5 sm:p-4">
                        <span className="px-2.5 py-1 text-xs font-mono font-medium text-white bg-black/55 backdrop-blur-xs rounded-md tabular-nums">
                          {activeSlide + 1} / {totalSlides}
                        </span>

                        <button
                          type="button"
                          onClick={() => onSelectItem(currentSlideItem)}
                          className="px-3.5 py-1.5 text-xs sm:text-sm font-semibold text-white bg-[#C25B3A] hover:bg-[#A64B2E] rounded-lg shadow-sm transition-colors whitespace-nowrap tabular-nums cursor-pointer"
                        >
                          Ref. {formatBRLValue(currentSlideItem.estimatedValue)}
                        </button>
                      </div>

                      {/* Prev / Next Controls */}
                      {totalSlides > 1 && (
                        <div className="relative z-10 my-auto px-2.5 sm:px-3 flex items-center justify-between pointer-events-none">
                          <button
                            type="button"
                            onClick={goPrevSlide}
                            aria-label="Item anterior"
                            className="pointer-events-auto w-11 h-11 rounded-full bg-black/50 hover:bg-black/75 text-white flex items-center justify-center transition-colors cursor-pointer"
                          >
                            <ChevronLeft className="w-5 h-5" />
                          </button>
                          <button
                            type="button"
                            onClick={goNextSlide}
                            aria-label="Próximo item"
                            className="pointer-events-auto w-11 h-11 rounded-full bg-black/50 hover:bg-black/75 text-white flex items-center justify-center transition-colors cursor-pointer"
                          >
                            <ChevronRight className="w-5 h-5" />
                          </button>
                        </div>
                      )}

                      {/* Measured Contrast Scrim Footer with Item Description */}
                      <div className="relative z-10 mt-auto bg-gradient-to-t from-black/90 via-black/65 to-transparent pt-12 pb-4 px-5 text-white">
                        <button
                          type="button"
                          onClick={() => onSelectItem(currentSlideItem)}
                          className="block w-full text-left group cursor-pointer"
                        >
                          <p className="text-xs text-white/80">
                            {CATEGORY_LABELS[currentSlideItem.category]} ·{' '}
                            {CONDITION_LABELS[currentSlideItem.condition]} · {currentSlideItem.city},{' '}
                            {currentSlideItem.state}
                          </p>
                          <h2 className="mt-1 font-display text-lg font-bold text-white leading-snug line-clamp-1 group-hover:underline">
                            {currentSlideItem.title}
                          </h2>
                          <p className="mt-1 text-xs sm:text-sm text-white/90 leading-snug line-clamp-2">
                            {currentSlideItem.description}
                          </p>
                        </button>

                        {/* Slide Indicators */}
                        {totalSlides > 1 && (
                          <div
                            className="mt-3 flex items-center gap-1.5"
                            role="tablist"
                            aria-label="Selecionar item do carrossel"
                          >
                            {carouselItems.slice(0, 10).map((slide, idx) => (
                              <button
                                key={slide.id}
                                type="button"
                                role="tab"
                                aria-selected={idx === activeSlide}
                                aria-label={`Ver ${slide.title}`}
                                onClick={() => setActiveSlide(idx)}
                                className={`h-1.5 rounded-full transition-all cursor-pointer ${
                                  idx === activeSlide
                                    ? 'w-6 bg-[#D49545]'
                                    : 'w-2 bg-white/45 hover:bg-white/75'
                                }`}
                              />
                            ))}
                          </div>
                        )}
                      </div>
                    </>
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-sm text-[#526273]">
                      Carregando itens da Feira do Rolo...
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Section 2: Search, Interactive Filters & Featured Swap Grid */}
      <section id="vitrine-trocas" className="max-w-[1200px] mx-auto px-4 sm:px-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-[#DFE4EA]">
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#142333]">
              {siteConfig.catalogTitle}
            </h2>
            <p className="mt-1 text-sm text-[#526273]">
              {siteConfig.catalogSubtitle}
            </p>
          </div>
          <p className="text-xs text-[#526273] tabular-nums whitespace-nowrap shrink-0">
            Exibindo {filteredItems.length} de {items.length} anúncios
          </p>
        </div>

        {/* Search & Condition Controls */}
        <div className="mt-6 flex flex-col md:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#526273] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar item, cidade ou o que aceitam na troca..."
              className="w-full pl-10 pr-4 py-2.5 text-sm bg-white border border-[#DFE4EA] rounded-lg text-[#142333] placeholder:text-[#526273] focus:border-[#1A3147] focus:outline-none"
            />
          </div>

          <div className="flex items-center gap-2 shrink-0 w-full md:w-auto">
            <SlidersHorizontal className="w-4 h-4 text-[#526273] shrink-0 hidden sm:block" />
            <label htmlFor="condition-filter" className="sr-only">
              Estado de conservação
            </label>
            <select
              id="condition-filter"
              value={selectedCondition}
              onChange={(e) => setSelectedCondition(e.target.value as ItemCondition | 'todos')}
              className="flex-1 md:flex-none min-h-[44px] py-2.5 px-3.5 text-sm bg-white border border-[#DFE4EA] rounded-lg text-[#142333] focus:border-[#1A3147] focus:outline-none cursor-pointer"
            >
              <option value="todos">Todos os estados</option>
              {VALID_CONDITIONS.map((cond) => (
                <option key={cond} value={cond}>
                  {CONDITION_LABELS[cond]}
                </option>
              ))}
            </select>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex items-center gap-1.5 min-h-[44px] px-3.5 py-2.5 text-sm font-medium text-[#526273] hover:text-[#142333] bg-[#EEF1F4] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
                Limpar
              </button>
            )}
          </div>
        </div>

        {/* Interactive Category Filter Tabs */}
        <div
          className="mt-4 flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1 -mx-4 px-4 sm:mx-0 sm:px-0"
          role="tablist"
          aria-label="Filtrar por categoria"
        >
          <button
            type="button"
            role="tab"
            aria-selected={selectedCategory === 'todas'}
            onClick={() => setSelectedCategory('todas')}
            className={`px-3.5 py-2 min-h-[40px] text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              selectedCategory === 'todas'
                ? 'bg-[#1A3147] text-white'
                : 'bg-white border border-[#DFE4EA] text-[#526273] hover:text-[#142333] hover:border-[#1A3147]'
            }`}
          >
            Todas as categorias
          </button>
          {VALID_CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              role="tab"
              aria-selected={selectedCategory === cat}
              onClick={() => setSelectedCategory(cat)}
              className={`px-3.5 py-2 min-h-[40px] text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                selectedCategory === cat
                  ? 'bg-[#1A3147] text-white'
                  : 'bg-white border border-[#DFE4EA] text-[#526273] hover:text-[#142333] hover:border-[#1A3147]'
              }`}
            >
              {CATEGORY_LABELS[cat]}
            </button>
          ))}
        </div>

        {/* Catalog Grid (3 columns desktop, 2 tablet, uniform 4:3 cards with Value Button & Description Footer on Photos) */}
        {loading ? (
          <div className="mt-8 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7">
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <div
                key={n}
                className="bg-white border border-[#DFE4EA] rounded-xl overflow-hidden animate-pulse"
              >
                <div className="aspect-[4/3] bg-[#EEF1F4]" />
                <div className="p-5 space-y-3">
                  <div className="h-3 w-1/2 bg-[#EEF1F4] rounded" />
                  <div className="h-5 w-4/5 bg-[#EEF1F4] rounded" />
                  <div className="h-4 w-full bg-[#EEF1F4] rounded" />
                </div>
              </div>
            ))}
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="mt-10 bg-white border border-[#DFE4EA] rounded-xl p-12 text-center">
            <p className="font-display text-xl font-bold text-[#142333]">
              Nenhum item encontrado com esses filtros
            </p>
            <p className="mt-2 text-sm text-[#526273] max-w-md mx-auto">
              Tente limpar os filtros ou publique o seu objeto usado para que outros participantes
              encontrem você.
            </p>
            <div className="mt-6 flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={resetFilters}
                className="px-4 py-2 text-sm font-semibold text-[#1A3147] bg-[#EEF1F4] hover:bg-[#DFE4EA] rounded-lg transition-colors cursor-pointer"
              >
                Limpar filtros
              </button>
              <button
                type="button"
                onClick={onOpenPublish}
                className="px-4 py-2 text-sm font-semibold text-white bg-[#1A3147] hover:bg-[#122334] rounded-lg transition-colors cursor-pointer"
              >
                Anunciar Troca
              </button>
            </div>
          </div>
        ) : (
          <div className="mt-8 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7">
            {filteredItems.map((item) => (
              <article
                key={item.id}
                onClick={() => onSelectItem(item)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelectItem(item);
                  }
                }}
                tabIndex={0}
                role="button"
                aria-label={`Ver detalhes para troca de ${item.title}`}
                className="group bg-white border border-[#DFE4EA] hover:border-[#1A3147] rounded-xl overflow-hidden flex flex-col transition-all duration-150 hover:-translate-y-0.5 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2"
              >
                {/* Uniform 4:3 Photo Frame with Value Button & Description Footer */}
                <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#EEF1F4]">
                  <ItemImage
                    src={item.imageUrl}
                    alt={item.title}
                    category={item.category}
                    className="group-hover:scale-[1.03] transition-transform duration-200"
                  />

                  {/* Value Button overlaid on photo */}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onSelectItem(item);
                    }}
                    className="absolute top-3 right-3 z-10 px-3 py-1.5 text-xs font-semibold text-white bg-[#1A3147]/95 hover:bg-[#C25B3A] rounded-lg shadow-sm transition-colors whitespace-nowrap tabular-nums cursor-pointer"
                  >
                    Ref. {formatBRLValue(item.estimatedValue)}
                  </button>

                  {/* Description Footer on Photo with Measured Contrast Scrim */}
                  <div className="absolute inset-x-0 bottom-0 z-10 bg-gradient-to-t from-black/85 via-black/55 to-transparent pt-10 pb-3 px-4">
                    <p className="text-xs text-white/95 leading-snug line-clamp-2">
                      {item.description}
                    </p>
                  </div>
                </div>

                {/* Identical Card Field Order & Zero-Pill Metadata */}
                <div className="p-5 flex-1 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center gap-1.5 text-xs text-[#526273] truncate">
                      <span className="font-medium text-[#1A3147]">
                        {CATEGORY_LABELS[item.category]}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{CONDITION_LABELS[item.condition]}</span>
                      <span aria-hidden="true">·</span>
                      <span className="truncate">
                        {item.city}, {item.state}
                      </span>
                    </div>

                    <h3 className="mt-2 font-display text-base font-bold text-[#142333] leading-snug line-clamp-2 group-hover:text-[#1A3147]">
                      {item.title}
                    </h3>

                    <div className="mt-3 pt-3 border-t border-[#EEF1F4]">
                      <p className="text-xs text-[#526273]">Aceita na troca</p>
                      <p className="mt-0.5 text-sm font-medium text-[#142333] line-clamp-2">
                        {item.wantedInTrade}
                      </p>
                    </div>
                  </div>

                  <div className="mt-5 pt-3 border-t border-[#EEF1F4] flex items-center justify-between gap-3 text-xs">
                    <span className="text-[#526273] truncate">
                      {item.ownerName} · {DELIVERY_LABELS[item.deliveryMode]}
                    </span>
                    <span className="font-semibold text-[#C25B3A] group-hover:text-[#1A3147] whitespace-nowrap shrink-0">
                      Propor troca →
                    </span>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* Section 3: Concise Barter Philosophy Strip */}
      <section className="max-w-[1200px] mx-auto px-4 sm:px-6">
        <div className="bg-white border border-[#DFE4EA] rounded-xl p-8 sm:p-10">
          <div className="max-w-2xl">
            <h2 className="font-display text-2xl font-bold text-[#142333]">
              Troca justa, direta e sem envolver dinheiro
            </h2>
            <p className="mt-2 text-sm text-[#526273] leading-relaxed">
              A Feira do Rolo foi criada para manter bons objetos e equipamentos em circulação.
              Todo anúncio indica honestamente o estado de uso, o valor de referência e o que o
              dono aceita em troca.
            </p>
          </div>

          <div className="mt-8 grid grid-cols-1 md:grid-cols-3 gap-8 pt-8 border-t border-[#DFE4EA]">
            <div>
              <p className="font-display text-base font-bold text-[#1A3147]">
                01. Descreva sem esconder marcas
              </p>
              <p className="mt-2 text-sm text-[#526273] leading-relaxed">
                Informe o estado real do equipamento, acessórios inclusos e o que você procura em
                troca para atrair propostas compatíveis.
              </p>
            </div>
            <div>
              <p className="font-display text-base font-bold text-[#1A3147]">
                02. Envie sua proposta de rolo
              </p>
              <p className="mt-2 text-sm text-[#526273] leading-relaxed">
                Escolha um objeto seu já anunciado ou descreva outro item usado que oferece em
                permuta direta.
              </p>
            </div>
            <div>
              <p className="font-display text-base font-bold text-[#1A3147]">
                03. Combine e teste pessoalmente
              </p>
              <p className="mt-2 text-sm text-[#526273] leading-relaxed">
                Use as mensagens da proposta para combinar o encontro em local público movimentado e
                conferir os equipamentos juntos.
              </p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
