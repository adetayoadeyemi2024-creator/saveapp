import AsyncStorage from '@react-native-async-storage/async-storage';
import type { BillingCycle } from './subscriptions';

export type SavingsEvent = {
  id: string;
  type: 'cancelled' | 'paused' | 'resumed' | 'created' | 'edited' | 'imported';
  subscriptionId: string;
  nameSnapshot: string;
  monthlyEquivalentSnapshot: number;
  at: string;
};

const STORAGE_KEY = 'saveapp_savings_events_v1';
// MVP: cap cancelled savings to 12 full months after the event date.
const MAX_MONTHS_SAVED = 12;

const generateId = () => `${Date.now()}-${Math.floor(Math.random() * 100000)}`;

const parseIsoDate = (value: string) => {
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
};

const fullMonthsBetweenUtc = (start: Date, end: Date) => {
  const startUtc = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), start.getUTCDate()));
  const endUtc = new Date(Date.UTC(end.getUTCFullYear(), end.getUTCMonth(), end.getUTCDate()));
  let months =
    (endUtc.getUTCFullYear() - startUtc.getUTCFullYear()) * 12 + (endUtc.getUTCMonth() - startUtc.getUTCMonth());
  if (endUtc.getUTCDate() < startUtc.getUTCDate()) {
    months -= 1;
  }
  return Math.max(0, months);
};

const formatMonthLabel = (date: Date) =>
  date.toLocaleString('en-GB', { month: 'short', year: 'numeric', timeZone: 'UTC' });

export const loadSavingsEvents = async (): Promise<SavingsEvent[]> => {
  try {
    const stored = await AsyncStorage.getItem(STORAGE_KEY);
    if (!stored) return [];
    const parsed = JSON.parse(stored);
    return Array.isArray(parsed) ? (parsed as SavingsEvent[]) : [];
  } catch (error) {
    console.warn('Failed to load savings events', error);
    return [];
  }
};

const persistSavingsEvents = async (events: SavingsEvent[]) => {
  try {
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(events));
  } catch (error) {
    console.warn('Failed to persist savings events', error);
  }
};

export const addSavingsEvent = async (event: Omit<SavingsEvent, 'id'>): Promise<void> => {
  const existing = await loadSavingsEvents();
  const next: SavingsEvent = { ...event, id: generateId() };
  await persistSavingsEvents([next, ...existing]);
};

export const clearSavingsEvents = async (): Promise<void> => {
  await persistSavingsEvents([]);
};

export const getMonthlyEquivalent = (amount: number, billingCycle: BillingCycle) =>
  billingCycle === 'yearly' ? amount / 12 : amount;

export const computeLifetimeSavings = (events: SavingsEvent[]): number => {
  const now = new Date();
  return events.reduce((sum, event) => {
    if (event.type !== 'cancelled') return sum;
    const eventDate = parseIsoDate(event.at);
    if (!eventDate) return sum;
    const monthsSinceCancelled = Math.min(MAX_MONTHS_SAVED, Math.max(1, fullMonthsBetweenUtc(eventDate, now)));
    return sum + event.monthlyEquivalentSnapshot * monthsSinceCancelled;
  }, 0);
};

export const loadLifetimeSavings = async () => {
  const events = await loadSavingsEvents();
  return computeLifetimeSavings(events);
};

export const groupEventsByMonth = (events: SavingsEvent[]) => {
  const sorted = [...events].sort((a, b) => {
    const aTime = parseIsoDate(a.at)?.getTime() ?? 0;
    const bTime = parseIsoDate(b.at)?.getTime() ?? 0;
    return bTime - aTime;
  });

  const groups: { title: string; items: SavingsEvent[] }[] = [];
  sorted.forEach((event) => {
    const eventDate = parseIsoDate(event.at);
    const title = eventDate ? formatMonthLabel(eventDate) : 'Unknown date';
    const current = groups[groups.length - 1];
    if (!current || current.title !== title) {
      groups.push({ title, items: [event] });
    } else {
      current.items.push(event);
    }
  });

  return groups;
};
