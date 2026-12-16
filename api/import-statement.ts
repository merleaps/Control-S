import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

interface CustomCategoryCandidate {
  code: string;
  label: string;
  colorName?: string;
  description?: string;
}

interface ImportStatementRequest {
  fileBase64?: string;
  mimeType?: string;
  customCategories?: CustomCategoryCandidate[];
  todayDate?: string;
}

let aiClient: GoogleGenAI | null = null;
function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error(
      'GEMINI_API_KEY não configurada no servidor. Para importar PDF ou print do banco, configure a chave GEMINI_API_KEY (arquivos CSV e OFX funcionam sem chave!).'
    );
  }
  if (!aiClient) {
    aiClient = new GoogleGenAI({
      apiKey,
      apiVersion: 'v1beta',
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return aiClient;
}

async function withTransientRetry<T>(fn: () => Promise<T>, maxRetries = 2): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      const msg = err instanceof Error ? err.message : String(err);
      const isTransient =
        msg.includes('503') || msg.includes('UNAVAILABLE') || msg.includes('overloaded');
      if (!isTransient || attempt === maxRetries) {
        throw err;
      }
      await new Promise((resolve) => setTimeout(resolve, 700 * (attempt + 1)));
    }
  }
  throw lastError;
}

const ALLOWED_MIMES = new Set([
  'application/pdf',
  'image/png',
  'image/jpeg',
  'image/jpg',
  'image/webp',
]);

export async function POST(request: Request): Promise<Response> {
  try {
    const body = ((await request.json().catch(() => ({}))) ?? {}) as ImportStatementRequest;
    const todayDate =
      typeof body.todayDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(body.todayDate)
        ? body.todayDate
        : new Date().toISOString().slice(0, 10);

    if (typeof body.fileBase64 !== 'string' || body.fileBase64.length === 0) {
      return Response.json({ error: 'Arquivo não enviado.' }, { status: 400 });
    }
    if (body.fileBase64.length > 14_000_000) {
      return Response.json(
        { error: 'Arquivo muito grande (limite ~10 MB). Tente exportar em CSV ou enviar um print menor.' },
        { status: 400 }
      );
    }

    const rawMime = (body.mimeType ?? '').split(';')[0].trim().toLowerCase();
    const mimeType = rawMime === 'image/jpg' ? 'image/jpeg' : rawMime;
    if (!ALLOWED_MIMES.has(mimeType)) {
      return Response.json(
        { error: 'Formato não suportado para leitura por IA. Envie PDF, PNG, JPG ou WebP.' },
        { status: 400 }
      );
    }

    const validCustomCategories = Array.isArray(body.customCategories)
      ? body.customCategories
          .slice(0, 12)
          .filter(
            (c): c is CustomCategoryCandidate =>
              Boolean(c) &&
              typeof c.code === 'string' &&
              /^[a-z0-9_]{2,32}$/.test(c.code) &&
              typeof c.label === 'string' &&
              c.label.trim().length > 0
          )
      : [];

    const allowedCategoryCodes =
      validCustomCategories.length > 0
        ? Array.from(new Set(validCustomCategories.map((c) => c.code)))
        : ['vermelho', 'amarelo', 'azul', 'azul_claro', 'marrom', 'verde'];

    const ai = getAiClient();
    const prompt = `Você é um extrator financeiro especialista em faturas de cartão, extratos bancários e comprovantes Pix/débito de bancos brasileiros (Nubank, Itaú, Bradesco, Banco do Brasil, Santander, Caixa, Inter, C6 Bank, Mercado Pago, PicPay, BTG, XP, Sicredi, Sicoob e outros).
Data de referência (hoje): ${todayDate}.

Analise o arquivo enviado (PDF de fatura/extrato bancário ou print/comprovante) e extraia SOMENTE os GASTOS/DESPESAS (saídas de dinheiro e compras no cartão).
IGNORE completamente:
- Pagamentos da própria fatura ("Pagamento recebido", "Pagamento de fatura")
- Entradas / Pix recebidos / salário / rendimentos / resgates de aplicação / caixinha / RDB / CDB
- Estornos ou créditos negativos
- Linhas de resumo, saldo anterior, saldo final ou total da fatura

Para cada gasto encontrado, retorne:
- date: data no formato YYYY-MM-DD (se faltar o ano na linha da fatura, use o ano da fatura ou de ${todayDate}).
- description: nome limpo e curto do estabelecimento ou gasto (ex.: "Supermercado Extra", "Shopee", "Padaria Central").
- amount: valor numérico positivo em reais (ex.: 45.90).
- suggestedTab: escolha a melhor aba entre: "dia_a_dia", "contas_mes", "despesa", "internet", "imprevistos".
  * "internet": compras online (Shopee, Mercado Livre, Amazon, Shein, AliExpress, Magalu, Kabum, etc.)
  * "contas_mes": contas fixas/mensais (energia, água, aluguel, internet, celular, streaming, academia, boletos)
  * "despesa": supermercado, refeição, iFood, restaurante, lanche, limpeza, higiene pessoal, condimentos
  * "imprevistos": farmácia, clínica, oficina mecânica, emergência, consertos
  * "dia_a_dia": padaria, café, Uber, transporte, gastos cotidianos
- despesaCategory: um dos códigos (${allowedCategoryCodes.map((c) => `"${c}"`).join(', ')}) — relevante principalmente quando suggestedTab = "despesa".
- storeName: nome da loja online se suggestedTab = "internet" (ex.: "Shopee", "Mercado Livre"), ou "" caso contrário.
- notes: observação curta (ex.: "Parcela 2/5" ou "Comprovante bancário"), ou "".`;

    const response = await withTransientRetry(() =>
      ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: {
          parts: [
            {
              inlineData: {
                mimeType,
                data: body.fileBase64 as string,
              },
            },
            { text: prompt },
          ],
        },
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              transactions: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    date: { type: Type.STRING },
                    description: { type: Type.STRING },
                    amount: { type: Type.NUMBER },
                    suggestedTab: {
                      type: Type.STRING,
                      enum: ['dia_a_dia', 'contas_mes', 'despesa', 'internet', 'imprevistos'],
                    },
                    despesaCategory: {
                      type: Type.STRING,
                      enum: allowedCategoryCodes,
                    },
                    storeName: { type: Type.STRING },
                    notes: { type: Type.STRING },
                  },
                  required: [
                    'date',
                    'description',
                    'amount',
                    'suggestedTab',
                    'despesaCategory',
                    'storeName',
                    'notes',
                  ],
                },
              },
            },
            required: ['transactions'],
          },
        },
      })
    );

    const rawJson = (response.text ?? '{}').trim();
    const parsed = JSON.parse(rawJson) as {
      transactions?: Array<{
        date?: string;
        description?: string;
        amount?: number;
        suggestedTab?: string;
        despesaCategory?: string;
        storeName?: string;
        notes?: string;
      }>;
    };

    const allowedTabs = new Set(['dia_a_dia', 'contas_mes', 'despesa', 'internet', 'imprevistos']);
    const allowedCats = new Set(allowedCategoryCodes);
    const fallbackCat = allowedCats.has('verde') ? 'verde' : (allowedCategoryCodes[0] ?? 'verde');

    const transactions = (Array.isArray(parsed.transactions) ? parsed.transactions : [])
      .slice(0, 150)
      .map((t, idx) => {
        const amount =
          typeof t.amount === 'number' && Number.isFinite(t.amount) && t.amount > 0
            ? Math.round(t.amount * 100) / 100
            : 0;
        const date =
          typeof t.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(t.date) ? t.date : todayDate;
        const description = typeof t.description === 'string' ? t.description.trim().slice(0, 120) : '';
        const suggestedTab =
          typeof t.suggestedTab === 'string' && allowedTabs.has(t.suggestedTab)
            ? t.suggestedTab
            : 'dia_a_dia';
        const despesaCategory =
          typeof t.despesaCategory === 'string' && allowedCats.has(t.despesaCategory)
            ? t.despesaCategory
            : fallbackCat;

        return {
          id: `bank_ai_${idx}_${date}_${Math.round(amount * 100)}`,
          date,
          description,
          amount,
          suggestedTab,
          despesaCategory,
          storeName: typeof t.storeName === 'string' ? t.storeName.trim().slice(0, 60) : '',
          notes: typeof t.notes === 'string' ? t.notes.trim().slice(0, 180) : 'Importado do banco',
        };
      })
      .filter((t) => t.description.length > 0 && t.amount >= 0.01);

    return Response.json({ transactions });
  } catch (error) {
    console.error('[api/import-statement] error:', error);
    const message =
      error instanceof Error ? error.message : 'Erro ao ler o arquivo bancário.';
    return Response.json({ error: message }, { status: 500 });
  }
}
