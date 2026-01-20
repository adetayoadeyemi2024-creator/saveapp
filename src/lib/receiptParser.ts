// MVP receipt parsing: best-effort heuristics only (no inbox access, no guarantees).
export type DetectedSubscription = {
  name?: string;
  amount?: number;
  currency?: 'GBP' | 'USD';
  billingCycle?: 'monthly' | 'yearly';
  renewalDate?: string;
  trialEndDate?: string;
  confidence: number;
};

const DATE_ISO_PATTERN = /\b(\d{4})-(\d{2})-(\d{2})\b/;
const DATE_SLASH_PATTERN = /\b(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{2,4})\b/;
const DATE_TEXT_PATTERN = /\b([A-Za-z]{3,9})\s+(\d{1,2}),?\s+(\d{2,4})\b/;
const TRIAL_KEYWORDS = ['free trial', 'trial ends', 'trial will end'];
const RENEWAL_KEYWORDS = ['renen', 'next billing date', 'will renew'];
const BILLING_MONTHLY = ['per month', 'monthly'];
const BILLING_YEARLY = ['per year', 'annually', 'annual'];

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const KNOWN_SERVICES = [
  'Netflix',
  'Spotify',
  'Amazon',
  'Apple',
  'Adobe',
  'Google',
  'OpenAI',
  'Revolut',
  'Monzo',
  'Disney+',
  'YouTube',
  'Dropbox',
  'Notion',
  'Figma',
  'Microsoft',
  'GitHub'
];

const normalizeDate = (year: number, month: number, day: number) => {
  const candidate = new Date(Date.UTC(year, month, day));
  if (Number.isNaN(candidate.getTime())) return null;
  const yyyy = candidate.getUTCFullYear();
  const mm = String(candidate.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(candidate.getUTCDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
};

const parseMonthName = (value: string) => {
  const index = MONTHS.indexOf(value.trim().slice(0, 3).toLowerCase());
  return index >= 0 ? index : null;
};

const extractFirstDate = (text: string) => {
  const isoMatch = text.match(DATE_ISO_PATTERN);
  if (isoMatch) {
    const [, year, month, day] = isoMatch.map(Number);
    return normalizeDate(year, month - 1, day);
  }

  const slashMatch = text.match(DATE_SLASH_PATTERN);
  if (slashMatch) {
    const day = Number(slashMatch[1]);
    const month = Number(slashMatch[2]);
    const yearRaw = slashMatch[3];
    const year = yearRaw.length === 2 ? Number(`20${yearRaw}`) : Number(yearRaw);
    return normalizeDate(year, month - 1, day);
  }

  const textMatch = text.match(DATE_TEXT_PATTERN);
  if (textMatch) {
    const month = parseMonthName(textMatch[1]);
    const day = Number(textMatch[2]);
    const yearRaw = textMatch[3];
    const year = yearRaw.length === 2 ? Number(`20${yearRaw}`) : Number(yearRaw);
    if (month !== null) return normalizeDate(year, month, day);
  }

  return null;
};

const findKeywordIndex = (textLower: string, keywords: string[]) => {
  const indices = keywords.map((keyword) => textLower.indexOf(keyword)).filter((idx) => idx >= 0);
  if (indices.length === 0) return null;
  return Math.min(...indices);
};

const extractDateNearKeyword = (text: string, keywordIndex: number | null) => {
  if (keywordIndex === null) return null;
  const snippet = text.slice(keywordIndex);
  return extractFirstDate(snippet) ?? null;
};

const extractName = (text: string) => {
  for (const service of KNOWN_SERVICES) {
    const serviceRegex = new RegExp(`\\b${service.replace('+', '\\+')}\\b`, 'i');
    if (serviceRegex.test(text)) return service;
  }

  const patterns = [
    /your\s+(.+?)\s+subscription/i,
    /thanks for subscribing to\s+(.+?)(?:[.!?\n]|$)/i
  ];
  for (const pattern of patterns) {
    const match = text.match(pattern);
    if (match?.[1]) {
      const candidate = match[1].trim().replace(/["'“”]/g, '');
      if (candidate.length > 1) return candidate;
    }
  }
  return null;
};

const extractAmounts = (text: string) => {
  const regex = /([£$])\s?(\d{1,6}(?:[.,]\d{2})?)/g;
  const matches: Array<{ value: number; currency: 'GBP' | 'USD'; index: number }> = [];
  let match;
  while ((match = regex.exec(text)) !== null) {
    const symbol = match[1];
    const numeric = parseFloat(match[2].replace(',', '.'));
    if (Number.isNaN(numeric)) continue;
    const currency = symbol === '£' ? 'GBP' : 'USD';
    matches.push({ value: numeric, currency, index: match.index });
  }
  return matches;
};

const chooseAmount = (amounts: Array<{ value: number; currency: 'GBP' | 'USD'; index: number }>) => {
  if (amounts.length === 0) return null;
  const lowest = amounts.reduce((best, current) => {
    if (!best) return current;
    if (current.value < best.value) return current;
    if (current.value === best.value && current.index < best.index) return current;
    return best;
  }, amounts[0]);
  return lowest ?? amounts[0];
};

const detectBillingCycle = (textLower: string) => {
  const monthlyIndex = findKeywordIndex(textLower, BILLING_MONTHLY);
  const yearlyIndex = findKeywordIndex(textLower, BILLING_YEARLY);
  if (monthlyIndex !== null && yearlyIndex !== null) {
    return monthlyIndex <= yearlyIndex ? 'monthly' : 'yearly';
  }
  if (monthlyIndex !== null) return 'monthly';
  if (yearlyIndex !== null) return 'yearly';
  return undefined;
};

export const parseReceipt = (text: string): DetectedSubscription => {
  try {
    const safeText = text ?? '';
    const textLower = safeText.toLowerCase();
    const nameMatch = extractName(safeText);
    const nameDetected = Boolean(nameMatch);
    const name = nameMatch ?? 'Unknown subscription';
    const knownServiceMatched = KNOWN_SERVICES.some((service) =>
      new RegExp(`\\b${service.replace('+', '\\+')}\\b`, 'i').test(safeText)
    );

    const amounts = extractAmounts(safeText);
    const amountChoice = chooseAmount(amounts);
    const amount = amountChoice?.value;
    const currency = amountChoice?.currency;

    const billingCycle = detectBillingCycle(textLower);

    const trialIndex = findKeywordIndex(textLower, TRIAL_KEYWORDS);
    const renewalIndex = findKeywordIndex(textLower, RENEWAL_KEYWORDS);
    const trialEndDate = extractDateNearKeyword(safeText, trialIndex);
    const renewalDate = extractDateNearKeyword(safeText, renewalIndex);
    const dateDetected = Boolean(trialEndDate || renewalDate);

    let confidence = 0;
    if (amount !== undefined) confidence += 1;
    if (billingCycle) confidence += 1;
    if (dateDetected) confidence += 1;
    if (knownServiceMatched) confidence += 1;
    confidence = Math.min(4, confidence);

    return {
      name,
      amount,
      currency,
      billingCycle,
      renewalDate: renewalDate ?? undefined,
      trialEndDate: trialEndDate ?? undefined,
      confidence
    };
  } catch (error) {
    console.warn('Receipt parse failed', error);
    return {
      name: 'Unknown subscription',
      confidence: 0
    };
  }
};
