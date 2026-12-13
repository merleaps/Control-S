import type { SiteConfig } from '../lib/siteConfig';

interface HowItWorksViewProps {
  onOpenPublish: () => void;
  onGoCatalog: () => void;
  siteConfig: SiteConfig;
}

export function HowItWorksView({ onOpenPublish, onGoCatalog, siteConfig }: HowItWorksViewProps) {
  return (
    <section className="max-w-[960px] mx-auto px-4 sm:px-6 py-12 pb-20 space-y-12">
      <div className="border-b border-[#DFE4EA] pb-8">
        <p className="text-xs font-semibold text-[#C25B3A] mb-2">Guia da comunidade</p>
        <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#142333]">
          Como funciona a Feira do Rolo
        </h1>
        <p className="mt-3 text-base text-[#526273] leading-relaxed max-w-2xl">
          Um espaço dedicado exclusivamente a trocas de objetos e equipamentos usados. Sem venda
          direta em dinheiro, sem taxas escondidas e com transparência total sobre o estado real de
          cada item.
        </p>
      </div>

      {/* Objetivo */}
      <div className="bg-white border border-[#DFE4EA] rounded-xl p-6 sm:p-8">
        <h2 className="font-display text-xl font-bold text-[#142333]">Objetivo:</h2>
        <p className="mt-2.5 text-base text-[#526273] leading-relaxed">
          {siteConfig.howItWorksObjective}
        </p>
      </div>

      {/* 5 Regras Principais */}
      <div className="space-y-5">
        <h2 className="font-display text-2xl font-bold text-[#142333]">
          5 Regras Principais:
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-6 gap-6">
          <div className="md:col-span-2 bg-white border border-[#DFE4EA] rounded-xl p-6">
            <p className="font-display text-lg font-bold text-[#1A3147]">1ª Regra</p>
            <p className="mt-2.5 text-sm text-[#526273] leading-relaxed">{siteConfig.rule1}</p>
          </div>

          <div className="md:col-span-2 bg-white border border-[#DFE4EA] rounded-xl p-6">
            <p className="font-display text-lg font-bold text-[#1A3147]">2ª Regra</p>
            <p className="mt-2.5 text-sm text-[#526273] leading-relaxed">{siteConfig.rule2}</p>
          </div>

          <div className="md:col-span-2 bg-white border border-[#DFE4EA] rounded-xl p-6">
            <p className="font-display text-lg font-bold text-[#1A3147]">3ª Regra</p>
            <p className="mt-2.5 text-sm text-[#526273] leading-relaxed">{siteConfig.rule3}</p>
          </div>

          <div className="md:col-span-3 bg-white border border-[#DFE4EA] rounded-xl p-6">
            <p className="font-display text-lg font-bold text-[#1A3147]">4ª Regra</p>
            <p className="mt-2.5 text-sm text-[#526273] leading-relaxed">{siteConfig.rule4}</p>
          </div>

          <div className="md:col-span-3 bg-white border border-[#DFE4EA] rounded-xl p-6">
            <p className="font-display text-lg font-bold text-[#1A3147]">5ª Regra</p>
            <p className="mt-2.5 text-sm text-[#526273] leading-relaxed">{siteConfig.rule5}</p>
          </div>
        </div>
      </div>

      {/* Condition Reference Table */}
      <div className="bg-white border border-[#DFE4EA] rounded-xl p-6 sm:p-8">
        <h2 className="font-display text-xl font-bold text-[#142333]">
          Escala de estado de conservação
        </h2>
        <p className="mt-1 text-sm text-[#526273]">
          Use a classificação abaixo ao anunciar seus objetos e equipamentos:
        </p>

        <dl className="mt-6 divide-y divide-[#EEF1F4] text-sm">
          <div className="py-3.5 grid grid-cols-1 sm:grid-cols-4 gap-2">
            <dt className="font-semibold text-[#1A3147]">Novo</dt>
            <dd className="sm:col-span-3 text-[#526273]">
              Item sem uso, na embalagem original ou lacrado, em perfeito estado de funcionamento e
              aparência.
            </dd>
          </div>
          <div className="py-3.5 grid grid-cols-1 sm:grid-cols-4 gap-2">
            <dt className="font-semibold text-[#1A3147]">Seminovo</dt>
            <dd className="sm:col-span-3 text-[#526273]">
              Pouquíssimo uso, funcionamento impecável e aparência muito próxima de novo.
            </dd>
          </div>
          <div className="py-3.5 grid grid-cols-1 sm:grid-cols-4 gap-2">
            <dt className="font-semibold text-[#1A3147]">Bom estado</dt>
            <dd className="sm:col-span-3 text-[#526273]">
              Usado normalmente, 100% funcional, pode apresentar sinais discretos de manuseio.
            </dd>
          </div>
          <div className="py-3.5 grid grid-cols-1 sm:grid-cols-4 gap-2">
            <dt className="font-semibold text-[#1A3147]">Marcas de uso</dt>
            <dd className="sm:col-span-3 text-[#526273]">
              Equipamento funcionando bem, mas com riscos, patina ou desgaste estético visível.
            </dd>
          </div>
          <div className="py-3.5 grid grid-cols-1 sm:grid-cols-4 gap-2">
            <dt className="font-semibold text-[#1A3147]">Para restauro</dt>
            <dd className="sm:col-span-3 text-[#526273]">
              Precisa de revisão, peça de reposição ou manutenção — ideal para quem gosta de
              consertar e aproveitar peças.
            </dd>
          </div>
        </dl>
      </div>

      <div className="flex flex-wrap items-center gap-4">
        <button
          type="button"
          onClick={onOpenPublish}
          className="px-6 py-3 text-sm font-semibold text-white bg-[#C25B3A] hover:bg-[#A64B2E] rounded-lg transition-colors cursor-pointer"
        >
          Anunciar objeto para troca
        </button>
        <button
          type="button"
          onClick={onGoCatalog}
          className="px-5 py-3 text-sm font-semibold text-[#1A3147] hover:underline cursor-pointer"
        >
          Voltar à vitrine
        </button>
      </div>
    </section>
  );
}
