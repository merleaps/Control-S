import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;

let aiClient: GoogleGenAI | null = null;
function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY não configurada no servidor.');
  }
  if (!aiClient) {
    // @google/genai >= 3.0 defaults to v1; v1beta is required for gemini-3.5-transcribe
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
      const isTransient = msg.includes('503') || msg.includes('UNAVAILABLE') || msg.includes('overloaded');
      if (!isTransient || attempt === maxRetries) {
        throw err;
      }
      await new Promise((resolve) => setTimeout(resolve, 700 * (attempt + 1)));
    }
  }
  throw lastError;
}

interface CatalogCandidate {
  id: string;
  name: string;
  colorCategory: string;
}

interface CustomCategoryCandidate {
  code: string;
  label: string;
  colorName?: string;
  description?: string;
}

interface VoiceExpenseRequest {
  audioBase64?: string;
  mimeType?: string;
  transcriptText?: string;
  mode?: 'dia_a_dia' | 'despesa';
  catalogItems?: CatalogCandidate[];
  customCategories?: CustomCategoryCandidate[];
  todayDate?: string;
}

const DEFAULT_DESPESA_RULES: CustomCategoryCandidate[] = [
  {
    code: 'vermelho',
    label: 'Refeição',
    colorName: 'Vermelho',
    description: 'almoço, jantar, prato feito, arroz, feijão, carne, restaurante, marmita, feira principal',
  },
  {
    code: 'amarelo',
    label: 'Lanche',
    colorName: 'Amarelo',
    description: 'café, pão, salgado, doce, biscoito, açaí, sorvete, suco, lanche rápido',
  },
  {
    code: 'azul',
    label: 'Limpeza',
    colorName: 'Azul',
    description: 'detergente, sabão em pó, desinfetante, água sanitária, esponja, amaciante, produtos de limpeza da casa',
  },
  {
    code: 'azul_claro',
    label: 'Higiene Pessoal',
    colorName: 'Azul Claro',
    description: 'sabonete, shampoo, condicionador, creme dental, escova de dente, desodorante, papel higiênico, absorvente, perfume, hidratante',
  },
  {
    code: 'marrom',
    label: 'Condimentos',
    colorName: 'Marrom',
    description: 'sal, açúcar, azeite, óleo, vinagre, molho de tomate, shoyu, pimenta, alho, orégano, temperos e condimentos',
  },
  {
    code: 'verde',
    label: 'Opcional',
    colorName: 'Verde',
    description: 'outros itens não essenciais ou supérfluos',
  },
];

function normalizeMimeType(raw?: string): string {
  if (!raw || typeof raw !== 'string') return 'audio/webm';
  const base = raw.split(';')[0].trim().toLowerCase();
  const allowed = ['audio/webm', 'audio/mp4', 'audio/mpeg', 'audio/mp3', 'audio/ogg', 'audio/wav', 'audio/aac', 'audio/x-m4a'];
  if (allowed.includes(base)) {
    return base === 'audio/x-m4a' ? 'audio/mp4' : base;
  }
  return 'audio/webm';
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '15mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.post('/api/voice-expense', async (req, res) => {
    try {
      const body = (req.body ?? {}) as VoiceExpenseRequest;
      const mode = body.mode === 'despesa' ? 'despesa' : 'dia_a_dia';
      const todayDate =
        typeof body.todayDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(body.todayDate)
          ? body.todayDate
          : new Date().toISOString().slice(0, 10);

      const catalogItems = Array.isArray(body.catalogItems)
        ? body.catalogItems
            .slice(0, 100)
            .filter((item) => item && typeof item.id === 'string' && typeof item.name === 'string')
        : [];

      const ai = getAiClient();
      let transcript = typeof body.transcriptText === 'string' ? body.transcriptText.trim() : '';

      if (typeof body.audioBase64 === 'string' && body.audioBase64.length > 0) {
        if (body.audioBase64.length > 14_000_000) {
          return res.status(400).json({ error: 'Áudio muito grande. Grave uma mensagem mais curta.' });
        }
        const mimeType = normalizeMimeType(body.mimeType);
        const transcribeResponse = await withTransientRetry(() =>
          ai.models.generateContent({
            model: 'gemini-3.5-transcribe',
            contents: {
              parts: [
                {
                  inlineData: {
                    mimeType,
                    data: body.audioBase64 as string,
                  },
                },
                {
                  text: 'Transcreva fielmente em português do Brasil o que foi falado neste áudio sobre um gasto financeiro. Retorne apenas a transcrição exata.',
                },
              ],
            },
          })
        );
        transcript = (transcribeResponse.text ?? '').trim();
      }

      if (!transcript) {
        return res.status(400).json({ error: 'Não foi possível identificar fala no áudio. Tente falar um pouco mais perto do microfone.' });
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
            .map((c) => ({
              code: c.code,
              label: c.label.trim().slice(0, 40),
              colorName: typeof c.colorName === 'string' ? c.colorName.trim().slice(0, 30) : c.code,
              description: typeof c.description === 'string' ? c.description.trim().slice(0, 140) : '',
            }))
        : [];

      const activeDespesaRules =
        validCustomCategories.length > 0 ? validCustomCategories : DEFAULT_DESPESA_RULES;
      const allowedCategoryCodes = Array.from(new Set(activeDespesaRules.map((c) => c.code)));
      const fallbackCategoryCode = allowedCategoryCodes.includes('verde')
        ? 'verde'
        : allowedCategoryCodes[0] ?? 'verde';

      const categoryRulesText = activeDespesaRules
        .map(
          (c) =>
            `- "${c.code}": ${c.label}${c.colorName ? ` (${c.colorName})` : ''}${c.description ? ` — ${c.description}` : ''}`
        )
        .join('\n');

      const catalogPrompt =
        mode === 'despesa' && catalogItems.length > 0
          ? `Itens pré-cadastrados pelo usuário na aba Despesa (use matchedCatalogItemId se corresponder claramente):\n${catalogItems
              .map((c) => `- id="${c.id}", nome="${c.name}", cor="${c.colorCategory}"`)
              .join('\n')}`
          : 'Nenhum item pré-cadastrado informado.';

      const extractionPrompt = `Você é um extrator de lançamentos financeiros pessoais em português do Brasil.
Data de hoje: ${todayDate}.
Aba destino: ${mode === 'despesa' ? 'Despesa' : 'Dia a Dia'}.
${catalogPrompt}

Regras de classificação de cor para a aba Despesa:
${categoryRulesText}

Transcrição do usuário:
"${transcript}"

Extraia os campos estruturados:
- description: nome curto e limpo do gasto em português (ex.: "Café expresso", "Passagem de ônibus", "Detergente").
- amount: valor numérico em reais (float positivo, ex.: 8.50). Se o usuário não falou nenhum valor, retorne 0.
- despesaCategory: um dos códigos permitidos (${allowedCategoryCodes.map((c) => `"${c}"`).join(', ')}). Se casar com um item pré-cadastrado, use a cor daquele item.
- matchedCatalogItemId: id exato do item pré-cadastrado correspondente ou "" se não houver correspondência clara.
- date: data no formato YYYY-MM-DD (use ${todayDate}, a menos que o usuário diga "ontem" ou uma data específica).
- notes: observação curta adicional se existir, ou "".`;

      const parsedResponse = await withTransientRetry(() =>
        ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: extractionPrompt,
          config: {
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                description: { type: Type.STRING },
                amount: { type: Type.NUMBER },
                despesaCategory: {
                  type: Type.STRING,
                  enum: allowedCategoryCodes,
                },
                matchedCatalogItemId: { type: Type.STRING },
                date: { type: Type.STRING },
                notes: { type: Type.STRING },
              },
              required: ['description', 'amount', 'despesaCategory', 'matchedCatalogItemId', 'date', 'notes'],
            },
          },
        })
      );

      const rawJson = (parsedResponse.text ?? '').trim();
      const parsed = JSON.parse(rawJson) as {
        description?: string;
        amount?: number;
        despesaCategory?: string;
        matchedCatalogItemId?: string;
        date?: string;
        notes?: string;
      };

      const validDate =
        typeof parsed.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(parsed.date)
          ? parsed.date
          : todayDate;

      const safeAmount =
        typeof parsed.amount === 'number' && Number.isFinite(parsed.amount) && parsed.amount >= 0
          ? Math.round(parsed.amount * 100) / 100
          : 0;

      const validColors = new Set(allowedCategoryCodes);
      const matchedCatalog = catalogItems.find((c) => c.id === parsed.matchedCatalogItemId);
      const despesaCategory = matchedCatalog && /^[a-z0-9_]{2,32}$/.test(matchedCatalog.colorCategory)
        ? matchedCatalog.colorCategory
        : parsed.despesaCategory && validColors.has(parsed.despesaCategory)
          ? parsed.despesaCategory
          : fallbackCategoryCode;

      return res.json({
        transcript,
        description: (parsed.description || transcript).slice(0, 120),
        amount: safeAmount,
        despesaCategory,
        matchedCatalogItemId: matchedCatalog ? matchedCatalog.id : '',
        date: validDate,
        notes: typeof parsed.notes === 'string' ? parsed.notes.slice(0, 240) : '',
      });
    } catch (error) {
      console.error('[voice-expense] error:', error);
      const message =
        error instanceof Error ? error.message : 'Erro ao processar áudio no servidor.';
      return res.status(500).json({ error: message });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
