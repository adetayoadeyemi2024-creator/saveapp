import { normalizeMerchant } from './importNormalization';

export type NormalizedTransaction = {
  date: Date;
  merchant: string;
  amount: number;
};

export type ImportCandidate = {
  id: string;
  name: string;
  typicalAmount: number;
  lastChargeDate: string;
  nextRenewalDate: string;
  billingCycle: 'monthly' | 'yearly';
  notes: string;
};

const headerAliases = {
  date: ['date', 'started date', 'transaction date'],
  merchant: ['name', 'merchant', 'description', 'payee'],
  amount: ['amount', 'money', 'total', 'value']
};

const formatDateInput = (date: Date) => date.toISOString().slice(0, 10);

const addDays = (date: Date, days: number) => {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
};

const normalizeHeader = (value: string) => value.trim().toLowerCase();

const parseCsvLine = (line: string) => {
  const cells: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i += 1) {
    const char = line[i];

    if (char === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
      continue;
    }

    if (char === ',' && !inQuotes) {
      cells.push(current.trim());
      current = '';
      continue;
    }

    current += char;
  }

  cells.push(current.trim());
  return cells;
};

const parseCsv = (text: string) => {
  const normalized = text.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  return normalized
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.length > 0)
    .map(parseCsvLine);
};

const detectHeaderMap = (row: string[]) => {
  const normalized = row.map(normalizeHeader);
  const map = { date: -1, merchant: -1, amount: -1 };

  normalized.forEach((cell, index) => {
    if (map.date === -1 && headerAliases.date.includes(cell)) map.date = index;
    if (map.merchant === -1 && headerAliases.merchant.includes(cell)) map.merchant = index;
    if (map.amount === -1 && headerAliases.amount.includes(cell)) map.amount = index;
  });

  const hasAny = map.date >= 0 || map.merchant >= 0 || map.amount >= 0;
  if (!hasAny) return null;
  if (map.date < 0 || map.merchant < 0 || map.amount < 0) return null;
  return map;
};

const parseAmount = (raw: string) => {
  if (!raw) return null;
  const cleaned = raw.replace(/[^0-9.\-()]/g, '');
  if (!cleaned) return null;
  const numeric = parseFloat(cleaned.replace(/[()]/g, ''));
  if (Number.isNaN(numeric)) return null;
  return Math.abs(numeric);
};

const parseDate = (raw: string) => {
  if (!raw) return null;
  const direct = new Date(raw);
  if (!Number.isNaN(direct.getTime())) return direct;

  const match = raw.trim().match(/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{2,4})$/);
  if (match) {
    const [, month, day, year] = match;
    const fullYear = year.length === 2 ? `20${year}` : year;
    const candidate = new Date(`${fullYear}-${month}-${day}`);
    if (!Number.isNaN(candidate.getTime())) return candidate;
  }

  return null;
};

const median = (values: number[]) => {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 0) {
    return (sorted[mid - 1] + sorted[mid]) / 2;
  }
  return sorted[mid];
};

const computeMedianGapDays = (dates: Date[]) => {
  if (dates.length < 2) return null;
  const sorted = [...dates].sort((a, b) => a.getTime() - b.getTime());
  const gaps = [];
  const msPerDay = 1000 * 60 * 60 * 24;

  for (let i = 1; i < sorted.length; i += 1) {
    const diff = Math.round((sorted[i].getTime() - sorted[i - 1].getTime()) / msPerDay);
    if (diff >= 5) gaps.push(diff);
  }

  if (gaps.length === 0) return null;
  return median(gaps);
};

const buildNormalizedTransactions = (rows: string[][]): NormalizedTransaction[] => {
  if (rows.length === 0) return [];

  const headerMap = detectHeaderMap(rows[0]);
  const startIndex = headerMap ? 1 : 0;
  const indices = headerMap ?? { date: 0, merchant: 1, amount: 2 };

  return rows.slice(startIndex).reduce<NormalizedTransaction[]>((acc, row) => {
    const dateRaw = row[indices.date];
    const merchantRaw = row[indices.merchant];
    const amountRaw = row[indices.amount];

    const date = parseDate(dateRaw ?? '');
    const merchant = merchantRaw?.trim();
    const amount = parseAmount(amountRaw ?? '');

    if (!date || !merchant || amount === null) return acc;

    acc.push({ date, merchant, amount });
    return acc;
  }, []);
};

export const detectSubscriptionCandidates = (csvText: string): ImportCandidate[] => {
  const rows = parseCsv(csvText);
  const normalized = buildNormalizedTransactions(rows);
  const grouped = new Map<
    string,
    { name: string; amounts: number[]; dates: Date[] }
  >();

  normalized.forEach((entry) => {
    const merchant = normalizeMerchant(entry.merchant);
    if (!merchant) return;
    const key = merchant.canonicalKey;
    const existing = grouped.get(key);
    if (!existing) {
      grouped.set(key, {
        name: merchant.canonicalName,
        amounts: [entry.amount],
        dates: [entry.date]
      });
      return;
    }

    existing.amounts.push(entry.amount);
    existing.dates.push(entry.date);
  });

  return Array.from(grouped.entries())
    .map(([key, group]) => {
      if (group.amounts.length < 2) return null;
      const amounts = group.amounts;
      const max = Math.max(...amounts);
      const min = Math.min(...amounts);
      const avg = amounts.reduce((sum, value) => sum + value, 0) / amounts.length;
      const threshold = Math.max(avg * 0.15, 2);
      if (max - min > threshold) return null;

      const lastChargeDate = group.dates.reduce((latest, current) =>
        current > latest ? current : latest
      );
      const typicalAmount = median(amounts);
      const medianGapDays = computeMedianGapDays(group.dates);
      let billingCycle: ImportCandidate['billingCycle'] = 'monthly';

      if (medianGapDays !== null && medianGapDays >= 330 && medianGapDays <= 420) {
        billingCycle = 'yearly';
      } else if (medianGapDays !== null && medianGapDays >= 20 && medianGapDays <= 40) {
        billingCycle = 'monthly';
      }

      const nextRenewal = addDays(
        lastChargeDate,
        medianGapDays ?? (billingCycle === 'yearly' ? 365 : 30)
      );

      return {
        id: key,
        name: group.name,
        typicalAmount,
        lastChargeDate: formatDateInput(lastChargeDate),
        nextRenewalDate: formatDateInput(nextRenewal),
        billingCycle,
        notes: 'Imported from CSV'
      } as ImportCandidate;
    })
    .filter((item): item is ImportCandidate => item !== null);
};
