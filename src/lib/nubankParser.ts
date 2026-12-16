import {
  DespesaColorCode,
  ExpenseDataset,
  ExpenseTab,
} from '../types/expenses';

export type ImportTargetTab = Exclude<ExpenseTab, 'dashboard' | 'ganhos' | 'admin'>;

export interface ParsedNubankTransaction {
  id: string;
  date: string; // YYYY-MM-DD
  description: string;
  amount: number;
  suggestedTab: ImportTargetTab;
  despesaCategory: DespesaColorCode;
  storeName: string;
  notes: string;
  selected: boolean;
  isDuplicate: boolean;
  skipReason?: string;
  sourceKind: 'fatura_csv' | 'conta_csv' | 'ofx' | 'pdf_ou_print';
}

const INTERNET_KEYWORDS: Array<{ keyword: string; store: string }> = [
  { keyword: 'shopee', store: 'Shopee' },
  { keyword: 'mercado livre', store: 'Mercado Livre' },
  { keyword: 'mercadolivre', store: 'Mercado Livre' },
  { keyword: 'mercadopago*ml', store: 'Mercado Livre' },
  { keyword: 'mercpago*ml', store: 'Mercado Livre' },
  { keyword: 'amazon', store: 'Amazon' },
  { keyword: 'amzn', store: 'Amazon' },
  { keyword: 'aliexpress', store: 'AliExpress' },
  { keyword: 'shein', store: 'Shein' },
  { keyword: 'magalu', store: 'Magalu' },
  { keyword: 'magazine luiza', store: 'Magalu' },
  { keyword: 'kabum', store: 'KaBuM!' },
  { keyword: 'temu', store: 'Temu' },
  { keyword: 'netshoes', store: 'Netshoes' },
  { keyword: 'americanas', store: 'Americanas' },
  { keyword: 'casas bahia', store: 'Casas Bahia' },
  { keyword: 'pichau', store: 'Pichau' },
  { keyword: 'terabyte', store: 'Terabyte' },
  { keyword: 'steam', store: 'Steam' },
  { keyword: 'playstation', store: 'PlayStation' },
  { keyword: 'xbox', store: 'Xbox' },
];

const CONTAS_KEYWORDS = [
  'enel',
  'light',
  'cemig',
  'cpfl',
  'elektro',
  'celesc',
  'copel',
  'equatorial',
  'energisa',
  'sabesp',
  'copasa',
  'sanepar',
  'saneago',
  'cedae',
  'comgas',
  'naturgy',
  'vivo',
  'claro',
  'tim ',
  'tim*',
  'oi fibra',
  'netflix',
  'spotify',
  'disney',
  'prime video',
  'amazon prime',
  'globoplay',
  'hbo',
  'max.com',
  'youtube premium',
  'google one',
  'icloud',
  'apple.com/bill',
  'aluguel',
  'condominio',
  'condomínio',
  'iptu',
  'ipva',
  'unimed',
  'amil',
  'bradesco saude',
  'sulamerica',
  'hapvida',
  'plano de saude',
  'smart fit',
  'smartfit',
  'bluefit',
  'academia',
  'escola',
  'faculdade',
  'mensalidade',
  'seguro',
  'pagamento de boleto',
  'boleto',
];

const IMPREVISTOS_KEYWORDS = [
  'farmacia',
  'farmácia',
  'drogaria',
  'drogasil',
  'droga raia',
  'pague menos',
  'panvel',
  'ultrafarma',
  'hospital',
  'clinica',
  'clínica',
  'laboratorio',
  'laboratório',
  'dentista',
  'odonto',
  'medico',
  'médico',
  'oficina',
  'mecanica',
  'mecânica',
  'auto pecas',
  'autopeças',
  'borracharia',
  'guincho',
  'chaveiro',
  'veterinario',
  'veterinário',
  'petz',
  'cobasi',
  'emergencia',
];

const DESPESA_REFEICAO_KEYWORDS = [
  'supermercado',
  'mercado',
  'atacadao',
  'atacadão',
  'assai',
  'assaí',
  'carrefour',
  'pao de acucar',
  'pão de açúcar',
  'extra ',
  'dia %',
  'hortifruti',
  'sacolao',
  'sacolão',
  'acougue',
  'açougue',
  'restaurante',
  'churrascaria',
  'almoco',
  'almoço',
  'jantar',
  'marmita',
  'ifood',
  'rappi',
  'ze delivery',
  'pizza',
  'pizzaria',
  'hamburguer',
  'burger king',
  'mcdonald',
  'subway',
  'outback',
  'bobs',
  'madero',
];

const DESPESA_LANCHE_KEYWORDS = [
  'lanchonete',
  'lanche',
  'salgado',
  'acai',
  'açaí',
  'sorvete',
  'sorveteria',
  'doceria',
  'confeitaria',
  'biscoito',
  'cacau show',
  'kopenhagen',
  'starbucks',
];

const DESPESA_LIMPEZA_KEYWORDS = [
  'limpeza',
  'detergente',
  'sabao',
  'sabão',
  'lavanderia',
];

const DESPESA_HIGIENE_KEYWORDS = [
  'boticario',
  'boticário',
  'natura',
  'perfumaria',
  'cosmetico',
  'cosmético',
  'higiene',
  'barbearia',
  'salao',
  'salão',
];

const INTERNAL_SKIP_KEYWORDS = [
  'pagamento recebido',
  'pagamento de fatura',
  'pagamento fatura',
  'aplicacao rdb',
  'aplicação rdb',
  'resgate rdb',
  'dinheiro guardado',
  'resgate de dinheiro guardado',
  'caixinha',
  'estorno de',
  'credito de fatura',
  'crédito de fatura',
];

function normalizeText(raw: string): string {
  return raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

export function classifyNubankDescription(description: string): {
  suggestedTab: ImportTargetTab;
  despesaCategory: DespesaColorCode;
  storeName: string;
} {
  const norm = normalizeText(description);

  for (const item of INTERNET_KEYWORDS) {
    if (norm.includes(item.keyword)) {
      return {
        suggestedTab: 'internet',
        despesaCategory: 'verde',
        storeName: item.store,
      };
    }
  }

  if (CONTAS_KEYWORDS.some((kw) => norm.includes(normalizeText(kw)))) {
    return {
      suggestedTab: 'contas_mes',
      despesaCategory: 'verde',
      storeName: '',
    };
  }

  if (IMPREVISTOS_KEYWORDS.some((kw) => norm.includes(normalizeText(kw)))) {
    return {
      suggestedTab: 'imprevistos',
      despesaCategory: 'verde',
      storeName: '',
    };
  }

  if (DESPESA_REFEICAO_KEYWORDS.some((kw) => norm.includes(normalizeText(kw)))) {
    return {
      suggestedTab: 'despesa',
      despesaCategory: 'vermelho',
      storeName: '',
    };
  }

  if (DESPESA_LANCHE_KEYWORDS.some((kw) => norm.includes(normalizeText(kw)))) {
    return {
      suggestedTab: 'despesa',
      despesaCategory: 'amarelo',
      storeName: '',
    };
  }

  if (DESPESA_LIMPEZA_KEYWORDS.some((kw) => norm.includes(normalizeText(kw)))) {
    return {
      suggestedTab: 'despesa',
      despesaCategory: 'azul',
      storeName: '',
    };
  }

  if (DESPESA_HIGIENE_KEYWORDS.some((kw) => norm.includes(normalizeText(kw)))) {
    return {
      suggestedTab: 'despesa',
      despesaCategory: 'azul_claro',
      storeName: '',
    };
  }

  return {
    suggestedTab: 'dia_a_dia',
    despesaCategory: 'verde',
    storeName: '',
  };
}

function cleanNubankDescription(raw: string): string {
  return raw
    .replace(/^Transfer[eê]ncia enviada pelo Pix\s*-\s*/i, 'Pix: ')
    .replace(/^Transfer[eê]ncia enviada\s*-\s*/i, 'Transferência: ')
    .replace(/^Compra no d[eé]bito\s*-\s*/i, '')
    .replace(/^Pagamento de boleto efetuado\s*-\s*/i, 'Boleto: ')
    .replace(/\s*-\s*•{3}\.\d{3}\.\d{3}-•{2}.*$/u, '')
    .replace(/\s*-\s*\d{2}\.\d{3}\.\d{3}\/\d{4}-\d{2}.*$/u, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 120);
}

function parseFlexibleDate(raw: string): string | null {
  const s = raw.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  const brMatch = s.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (brMatch) {
    return `${brMatch[3]}-${brMatch[2]}-${brMatch[1]}`;
  }
  const ofxMatch = s.match(/^(\d{4})(\d{2})(\d{2})/);
  if (ofxMatch) {
    return `${ofxMatch[1]}-${ofxMatch[2]}-${ofxMatch[3]}`;
  }
  return null;
}

function parseSignedNumber(raw: string): number {
  const cleaned = raw.trim().replace(/^"+|"+$/g, '').replace(/R\$/gi, '').replace(/\s+/g, '');
  if (!cleaned) return NaN;
  if (cleaned.includes(',') && cleaned.includes('.')) {
    return Number.parseFloat(cleaned.replace(/\./g, '').replace(',', '.'));
  }
  if (cleaned.includes(',')) {
    return Number.parseFloat(cleaned.replace(',', '.'));
  }
  return Number.parseFloat(cleaned);
}

function splitCsvLine(line: string, delimiter: string): string[] {
  const out: string[] = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === delimiter && !inQuotes) {
      out.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  out.push(current.trim());
  return out;
}

function buildExistingSignatureSet(data: ExpenseDataset): Set<string> {
  const set = new Set<string>();
  const addSig = (dateOrMonth: string, amount: number, text: string) => {
    const amt = Math.round(amount * 100);
    const shortText = normalizeText(text).slice(0, 24);
    set.add(`${dateOrMonth}|${amt}|${shortText}`);
    set.add(`${dateOrMonth}|${amt}`);
  };

  for (const d of data.dailyExpenses) addSig(d.date, d.amount, d.description);
  for (const e of data.despesaEntries) addSig(e.date, e.amount, e.name);
  for (const p of data.internetPurchases) addSig(p.date, p.amount, p.itemName);
  for (const u of data.unplannedExpenses) addSig(u.date, u.amount, u.description);
  for (const b of data.monthlyBills) addSig(b.monthKey, b.amount, b.name);

  return set;
}

export function markDuplicatesAgainstDataset(
  items: ParsedNubankTransaction[],
  data: ExpenseDataset
): ParsedNubankTransaction[] {
  const sigs = buildExistingSignatureSet(data);
  return items.map((item) => {
    const amt = Math.round(item.amount * 100);
    const shortText = normalizeText(item.description).slice(0, 24);
    const monthKey = item.date.slice(0, 7);
    const isDup =
      sigs.has(`${item.date}|${amt}|${shortText}`) ||
      sigs.has(`${monthKey}|${amt}|${shortText}`);
    if (!isDup) return item;
    return {
      ...item,
      isDuplicate: true,
      selected: false,
      skipReason: 'Possível duplicado (já lançado)',
    };
  });
}

export function parseNubankCsvText(
  csvText: string,
  existingData: ExpenseDataset
): ParsedNubankTransaction[] {
  const cleanedText = csvText.replace(/^\uFEFF/, '');
  const lines = cleanedText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  if (lines.length < 2) return [];

  const isDateHeader = (h: string) =>
    h === 'date' ||
    h === 'data' ||
    h === 'dt' ||
    h.startsWith('data ') ||
    h.includes('data lancamento') ||
    h.includes('data transacao') ||
    h.includes('data movimento') ||
    h.includes('data compra');

  const isTitleHeader = (h: string) =>
    h === 'title' ||
    h === 'descricao' ||
    h === 'historico' ||
    h === 'estabelecimento' ||
    h === 'lancamento' ||
    h === 'detalhes' ||
    h === 'memo' ||
    h === 'nome' ||
    h.includes('descricao') ||
    h.includes('historico') ||
    h.includes('estabelecimento') ||
    h.includes('beneficiario');

  const isAmountHeader = (h: string) =>
    h === 'amount' ||
    h === 'valor' ||
    h === 'debito' ||
    h === 'saida' ||
    h === 'quantia' ||
    h.startsWith('valor ') ||
    h.startsWith('valor(') ||
    h.includes('valor r$');

  // Scan the first 15 lines because many Brazilian banks (Inter, Itaú, Bradesco, BB, Santander)
  // put account metadata lines before the actual CSV header row.
  let headerRowIdx = -1;
  let delimiter = ',';
  let headers: string[] = [];
  let dateIdx = -1;
  let titleIdx = -1;
  let amountIdx = -1;
  let categoryIdx = -1;
  let typeIdx = -1;

  for (let row = 0; row < Math.min(15, lines.length - 1); row++) {
    const candidateLine = lines[row];
    const candidateDelim =
      (candidateLine.match(/;/g)?.length ?? 0) > (candidateLine.match(/,/g)?.length ?? 0)
        ? ';'
        : ',';
    const candidateHeaders = splitCsvLine(candidateLine, candidateDelim).map((h) =>
      normalizeText(h.replace(/^"+|"+$/g, ''))
    );
    const dIdx = candidateHeaders.findIndex(isDateHeader);
    const tIdx = candidateHeaders.findIndex(isTitleHeader);
    const aIdx = candidateHeaders.findIndex(isAmountHeader);
    if (dIdx !== -1 && tIdx !== -1 && aIdx !== -1) {
      headerRowIdx = row;
      delimiter = candidateDelim;
      headers = candidateHeaders;
      dateIdx = dIdx;
      titleIdx = tIdx;
      amountIdx = aIdx;
      categoryIdx = candidateHeaders.findIndex((h) => h === 'category' || h === 'categoria');
      typeIdx = candidateHeaders.findIndex(
        (h) => h === 'tipo' || h === 'type' || h === 'natureza' || h === 'd/c'
      );
      break;
    }
  }

  if (headerRowIdx === -1) {
    return [];
  }

  // Determine whether expenses are negative (account statements) or positive (credit card bills)
  const rawRows: Array<{
    rowIdx: number;
    date: string;
    rawDesc: string;
    signedVal: number;
    rawCat: string;
    rawType: string;
  }> = [];

  for (let i = headerRowIdx + 1; i < lines.length; i++) {
    const cols = splitCsvLine(lines[i], delimiter);
    if (cols.length <= Math.max(dateIdx, titleIdx, amountIdx)) continue;

    const date = parseFlexibleDate((cols[dateIdx] ?? '').replace(/^"+|"+$/g, ''));
    const rawDesc = (cols[titleIdx] ?? '').replace(/^"+|"+$/g, '').trim();
    const signedVal = parseSignedNumber(cols[amountIdx] ?? '');
    const rawCat =
      categoryIdx >= 0 ? (cols[categoryIdx] ?? '').replace(/^"+|"+$/g, '').trim() : '';
    const rawType =
      typeIdx >= 0 ? normalizeText((cols[typeIdx] ?? '').replace(/^"+|"+$/g, '')) : '';

    if (!date || !rawDesc || !Number.isFinite(signedVal) || signedVal === 0) continue;
    rawRows.push({ rowIdx: i, date, rawDesc, signedVal, rawCat, rawType });
  }

  const hasNegatives = rawRows.some((r) => r.signedVal < 0);
  const looksLikeCardCsv =
    headers.includes('title') ||
    headers.includes('estabelecimento') ||
    headers.includes('amount') ||
    !hasNegatives;
  const isAccountCsv = !looksLikeCardCsv;

  const results: ParsedNubankTransaction[] = [];

  for (const r of rawRows) {
    let isExpense: boolean;
    if (r.rawType) {
      isExpense =
        r.rawType === 'd' ||
        r.rawType.includes('debito') ||
        r.rawType.includes('saida') ||
        r.rawType.includes('compra');
    } else {
      isExpense = isAccountCsv ? r.signedVal < 0 : r.signedVal > 0;
    }
    if (!isExpense) continue;

    const amount = Math.round(Math.abs(r.signedVal) * 100) / 100;
    if (amount < 0.01) continue;

    const normRaw = normalizeText(r.rawDesc);
    const isInternal = INTERNAL_SKIP_KEYWORDS.some((kw) => normRaw.includes(normalizeText(kw)));

    const cleanDesc = cleanNubankDescription(r.rawDesc);
    const classified = classifyNubankDescription(`${cleanDesc} ${r.rawCat}`);

    results.push({
      id: `bank_csv_${r.rowIdx}_${r.date}_${Math.round(amount * 100)}`,
      date: r.date,
      description: cleanDesc || r.rawDesc.slice(0, 120),
      amount,
      suggestedTab: classified.suggestedTab,
      despesaCategory: classified.despesaCategory,
      storeName: classified.storeName,
      notes: isAccountCsv ? 'Importado do extrato bancário' : 'Importado da fatura do cartão',
      selected: !isInternal,
      isDuplicate: false,
      skipReason: isInternal ? 'Transferência/pagamento interno' : undefined,
      sourceKind: isAccountCsv ? 'conta_csv' : 'fatura_csv',
    });
  }

  return markDuplicatesAgainstDataset(results, existingData);
}

export function parseNubankOfxText(
  ofxText: string,
  existingData: ExpenseDataset
): ParsedNubankTransaction[] {
  const blocks = ofxText.match(/<STMTTRN>[\s\S]*?<\/STMTTRN>/gi) ?? [];
  const results: ParsedNubankTransaction[] = [];

  const extractTag = (block: string, tag: string): string => {
    const regex = new RegExp(`<${tag}>([^<\\r\\n]+)`, 'i');
    const match = block.match(regex);
    return match ? match[1].trim() : '';
  };

  blocks.forEach((block, idx) => {
    const dtRaw = extractTag(block, 'DTPOSTED');
    const amtRaw = extractTag(block, 'TRNAMT');
    const memo = extractTag(block, 'MEMO') || extractTag(block, 'NAME');
    const trnType = extractTag(block, 'TRNTYPE').toUpperCase();

    const date = parseFlexibleDate(dtRaw);
    const signedVal = parseSignedNumber(amtRaw);
    if (!date || !memo || !Number.isFinite(signedVal) || signedVal === 0) return;

    // In Nubank OFX (both account and credit card), expenses have negative TRNAMT or DEBIT type
    const isExpense = signedVal < 0 || trnType === 'DEBIT';
    if (!isExpense) return;

    const amount = Math.round(Math.abs(signedVal) * 100) / 100;
    if (amount < 0.01) return;

    const normRaw = normalizeText(memo);
    const isInternal = INTERNAL_SKIP_KEYWORDS.some((kw) => normRaw.includes(normalizeText(kw)));

    const cleanDesc = cleanNubankDescription(memo.replace(/&amp;/gi, '&'));
    const classified = classifyNubankDescription(cleanDesc);

    results.push({
      id: `bank_ofx_${idx}_${date}_${Math.round(amount * 100)}`,
      date,
      description: cleanDesc || memo.slice(0, 120),
      amount,
      suggestedTab: classified.suggestedTab,
      despesaCategory: classified.despesaCategory,
      storeName: classified.storeName,
      notes: 'Importado via OFX bancário',
      selected: !isInternal,
      isDuplicate: false,
      skipReason: isInternal ? 'Transferência/pagamento interno' : undefined,
      sourceKind: 'ofx',
    });
  });

  return markDuplicatesAgainstDataset(results, existingData);
}
