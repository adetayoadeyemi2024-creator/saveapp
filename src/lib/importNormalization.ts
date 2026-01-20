const suffixTokens = new Set(['london', 'uk', 'gb', 'card', 'payment']);

const toTitleCase = (value: string) =>
  value
    .split(' ')
    .filter(Boolean)
    .map((word) => word[0].toUpperCase() + word.slice(1))
    .join(' ');

const includesPattern = (value: string, pattern: string) => {
  const compact = value.replace(/\s+/g, '');
  const compactPattern = pattern.replace(/\s+/g, '');
  return value.includes(pattern) || compact.includes(compactPattern);
};

const resolveAlias = (cleaned: string) => {
  if (includesPattern(cleaned, 'google') && includesPattern(cleaned, 'youtube')) return 'YouTube Premium';
  if (includesPattern(cleaned, 'youtube premium')) return 'YouTube Premium';
  if (includesPattern(cleaned, 'netflix')) return 'Netflix';
  if (includesPattern(cleaned, 'spotify')) return 'Spotify';
  if (includesPattern(cleaned, 'amznprime') || includesPattern(cleaned, 'amazon prime')) return 'Amazon Prime';
  if (includesPattern(cleaned, 'disney')) return 'Disney+';
  if (includesPattern(cleaned, 'apple one')) return 'Apple One';
  if (includesPattern(cleaned, 'icloud')) return 'iCloud';
  if (includesPattern(cleaned, 'apple')) return 'Apple';
  if (includesPattern(cleaned, 'google')) return 'Google';
  if (includesPattern(cleaned, 'dropbox')) return 'Dropbox';
  if (includesPattern(cleaned, 'figma')) return 'Figma';
  if (includesPattern(cleaned, 'openai') || includesPattern(cleaned, 'chatgpt')) return 'ChatGPT';
  if (includesPattern(cleaned, 'revolut')) return 'Revolut';
  if (includesPattern(cleaned, 'monzo')) return 'Monzo';
  if (includesPattern(cleaned, 'microsoft')) return 'Microsoft';
  if (includesPattern(cleaned, 'adobe')) return 'Adobe';
  return null;
};

export type NormalizedMerchant = {
  cleaned: string;
  canonicalName: string;
  canonicalKey: string;
};

export const normalizeMerchant = (raw: string): NormalizedMerchant | null => {
  if (!raw) return null;

  let cleaned = raw.trim().toLowerCase();
  if (!cleaned) return null;

  cleaned = cleaned.replace(/[^a-z0-9\s]/gi, ' ');
  cleaned = cleaned.replace(/\s+/g, ' ').trim();
  cleaned = cleaned.replace(/\s+\d+$/g, '').trim();

  const tokens = cleaned.split(' ').filter((token) => token && !suffixTokens.has(token));
  cleaned = tokens.join(' ').replace(/\s+/g, ' ').trim();
  cleaned = cleaned.replace(/\s+\d+$/g, '').trim();
  if (!cleaned) return null;

  const canonicalName = resolveAlias(cleaned) ?? toTitleCase(cleaned);
  const canonicalKey = canonicalName.trim().toLowerCase().replace(/\s+/g, ' ');

  return { cleaned, canonicalName, canonicalKey };
};

export const getCanonicalMerchantKey = (raw: string) => {
  const normalized = normalizeMerchant(raw);
  if (normalized) return normalized.canonicalKey;
  return raw.trim().toLowerCase().replace(/\s+/g, ' ');
};
